import { createAuth, type Env } from "./auth";
import { ensureBusiness } from "./api";
import { industryVocab } from "./industries";

/**
 * Workers AI reply drafts — ported from the multi-industry zip's
 * functions/api/ai/draft.js + _lib/ai.js into the single Worker.
 *
 * POST /api/ai/draft  (Better Auth session required, own business only)
 *   { rating, text, author, variant } -> { draft, model, source:"ai" }
 *   402 trial expired · 429 over 15/min · 502 AI unavailable (client
 *   falls back to the offline template engine in js/drafts.js)
 *
 * Differences from the zip version, deliberately:
 * - Identity/plan come from Better Auth + the normalized business row,
 *   never from client-supplied company/industry/voice fields (prompt
 *   injection + entitlement spoofing surface removed). Voice notes are
 *   read from the owner's own settings row.
 * - Rate limit is one atomic conditional INSERT, not count-then-log.
 * - No AI binding (local dev) -> clean 502, client template fallback.
 *
 * Hard rule (PRD): this only ever returns a DRAFT. Nothing auto-posts;
 * a human approves every reply before it can be sent anywhere.
 */

const RATE_LIMIT = 15;
const WINDOW_MS = 60 * 1000;
const DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function buildSystemPrompt(p: {
  label: string; noun: string; jobNoun: string; company: string;
  city: string; phone: string; voiceNotes: string; voiceExample: string;
}): string {
  const rules = [
    `You write public Google review replies for a single-location ${p.label}.`,
    `Write ONE reply. Output only the reply text — no preamble, no quotes, no explanations.`,
    `Positive reviews (4-5 stars): thank the ${p.noun} by first name if available, reference something specific they mentioned, invite them back.`,
    `Mixed reviews (3 stars): thank them for honest feedback, acknowledge the specific issue, invite an offline conversation.`,
    `Negative reviews (1-2 stars): acknowledge, take ownership without being defensive, invite them to call ${p.phone ? `at ${p.phone}` : "the business"} to make it right.`,
    `NEVER invent facts: no refunds, no discounts, no free services, no legal admissions, no promises you cannot keep.`,
    `NEVER be defensive, sarcastic or passive-aggressive. No emojis. No slang. Professional but warm.`,
    `Hard limit: under 120 words. Sign off with "— The team at ${p.company}".`,
    `Vocabulary: the people you serve are "${p.noun}s"; a unit of work is a "${p.jobNoun}".`,
  ];
  if (p.city) rules.push(`The business is in ${p.city}.`);
  if (p.voiceNotes) rules.push(`The owner's voice notes (follow them): ${p.voiceNotes}`);
  if (p.voiceExample) rules.push(`The owner saved this example reply as their preferred voice — match its style closely: ${p.voiceExample}`);
  return rules.join("\n");
}

function trimToWordCap(text: string, cap = 120): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= cap) return text.trim();
  return words.slice(0, cap).join(" ").replace(/[.,;!?]+$/, "") + ".";
}

function planAllowsAI(business: Record<string, unknown>, now: number): boolean {
  if (business.founding_lifetime) return true;
  const plan = String(business.plan || "trial");
  if (plan === "starter" || plan === "pro" || plan === "growth") return true;
  // Trial: full access until trial_ends_at (14-day founding trial).
  return typeof business.trial_ends_at === "number" && business.trial_ends_at > now;
}

export async function handleAiDraft(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Not found" }, 404);

  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session?.user) return json({ error: "Unauthorized" }, 401);
  const business = await ensureBusiness(env, session.user.id);
  const businessId = business.id as string;
  const now = Date.now();

  if (!planAllowsAI(business, now)) {
    return json({ error: "Trial ended — renew your plan to generate AI drafts.", code: "trial-expired" }, 402);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const rating = Math.max(1, Math.min(5, Number(body.rating) || 3));
  const text = String(body.text || "").slice(0, 4000);
  const author = String(body.author || "Google user").slice(0, 80);
  if (!text) return json({ error: "Review text is required." }, 400);

  if (!env.AI) {
    return json({ error: "AI is unavailable right now — the offline template engine was used on your device instead.", code: "ai-unavailable" }, 502);
  }

  // Atomic rate-limit claim: the row is inserted only if fewer than
  // RATE_LIMIT claims exist in the window. One statement, so concurrent
  // requests cannot both pass (the zip's count-then-log could).
  const model = env.AI_MODEL || DEFAULT_MODEL;
  const claim = await env.DB.prepare(
    `INSERT INTO ai_draft_log (business_id, model, created_at)
     SELECT ?, ?, ?
     WHERE (SELECT COUNT(*) FROM ai_draft_log
            WHERE business_id = ? AND created_at > ?) < ?`,
  ).bind(businessId, model, now, businessId, now - WINDOW_MS, RATE_LIMIT).run();
  if (!claim.meta.changes) {
    return json({ error: "Draft limit reached (15/minute). Try again in a minute." }, 429);
  }

  const settings = await env.DB.prepare(
    "SELECT ai_voice_notes, ai_voice_example FROM settings WHERE business_id = ?",
  ).bind(businessId).first<Record<string, unknown>>();
  const vocab = industryVocab(business.industry);

  try {
    const response: any = await env.AI.run(model as any, {
      messages: [
        {
          role: "system",
          content: buildSystemPrompt({
            label: vocab.label, noun: vocab.noun, jobNoun: vocab.jobNoun,
            company: String(business.company || "us").slice(0, 80),
            city: String(business.city || "").slice(0, 80),
            phone: String(business.phone || "").slice(0, 40),
            voiceNotes: String(settings?.ai_voice_notes || "").slice(0, 1000),
            voiceExample: String(settings?.ai_voice_example || "").slice(0, 1000),
          }),
        },
        {
          role: "user",
          content: `Write the public reply to this ${rating} out of 5 stars Google review.\n\nAuthor: ${author}\nReview: ${text}`,
        },
      ],
      max_tokens: 400,
      temperature: 0.6,
    });
    let draft = "";
    if (typeof response === "string") draft = response;
    else if (response && typeof response.response === "string") draft = response.response;
    draft = draft.trim().replace(/^["“”]+/, "").replace(/["“”]+$/, "").trim();
    if (!draft) throw new Error("Empty AI response");
    return json({ draft: trimToWordCap(draft), model, source: "ai" });
  } catch {
    return json({ error: "AI is unavailable right now — the offline template engine was used on your device instead.", code: "ai-unavailable" }, 502);
  }
}
