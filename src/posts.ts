import type { Env } from "./auth";
import { planAllowsPro } from "./entitlement";
import { publishLocalPost, gbpPostingEnabled } from "./gbp";
import { industryVocab } from "./industries";
import { DEFAULT_POST_MODEL, claimAiSlot, runChat } from "./lib/ai-run";
import { quotesAreVerbatim, validatePostText } from "./lib/sms";

/**
 * Google Business Profile post drafts. Same rule as review replies:
 * AfterJob drafts, a human approves, nothing auto-posts.
 */

type Row = Record<string, unknown>;
export type PostKind = "tip" | "spotlight" | "testimonial";
const KINDS: PostKind[] = ["tip", "spotlight", "testimonial"];
const DAY = 86_400_000;
const MAX_PENDING_DRAFTS = 5;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const uid = () => `gp-${crypto.randomUUID()}`;
export const isPostKind = (k: unknown): k is PostKind => typeof k === "string" && (KINDS as string[]).includes(k);

async function eligibleReview(env: Env, businessId: string): Promise<Row | null> {
  return env.DB.prepare(
    `SELECT id, author, text FROM review
      WHERE business_id = ? AND rating >= 4 AND length(text) >= 40 AND length(text) <= 600
        AND external_id IS NOT NULL AND external_id NOT LIKE '%seed-%'
        AND id NOT IN (SELECT source_review_id FROM gbp_post WHERE business_id = ? AND source_review_id IS NOT NULL)
      ORDER BY review_created_at DESC LIMIT 1`,
  ).bind(businessId, businessId).first<Row>();
}

function systemPrompt(label: string, city: string, voice: string, extra = ""): string {
  return [
    `You write Google Business Profile "What's new" posts for a single-location ${label}${city ? " in " + city : ""}.`,
    `Output ONLY the post text: 70-140 words, plain text, no markdown, no hashtags, no emojis, at most one exclamation mark.`,
    `Never include phone numbers, emails or web addresses.`,
    `Never invent facts: no discounts, prices, promotions, free offers, awards, years in business, licences, warranties or guarantees, and nothing about specific customers except a quoted review you are given.`,
    `Tone: helpful, local and plain, not salesy. Finish with one short sentence inviting readers to call.`,
    voice ? `Owner's voice notes: ${voice}` : "",
    extra,
  ].filter(Boolean).join("\n");
}

export type GenerateResult =
  | { ok: true; post: Row }
  | { ok: false; code: "plan" | "ai-unavailable" | "rate-limited" | "too-many-drafts" | "draft-rejected" | "ai-error"; error: string };

export async function generatePostDraft(env: Env, b: Row, opts: { kind?: PostKind } = {}, now = Date.now()): Promise<GenerateResult> {
  const businessId = String(b.id);
  if (!planAllowsPro(b, now)) return { ok: false, code: "plan", error: "Google post drafts are a Pro feature. Upgrade to Pro to generate them." };
  if (!env.AI) return { ok: false, code: "ai-unavailable", error: "AI is not enabled on this deployment." };

  const pending = await env.DB.prepare("SELECT COUNT(*) AS c FROM gbp_post WHERE business_id = ? AND status = 'draft'").bind(businessId).first<{ c: number }>();
  if ((pending?.c ?? 0) >= MAX_PENDING_DRAFTS) return { ok: false, code: "too-many-drafts", error: "Approve or dismiss a few drafts first." };

  const model = env.AI_MODEL || DEFAULT_POST_MODEL;
  if (!(await claimAiSlot(env, businessId, model, now))) return { ok: false, code: "rate-limited", error: "Too many requests. Try again in a minute." };

  const settings = await env.DB.prepare("SELECT ai_voice_notes FROM settings WHERE business_id = ?").bind(businessId).first<Row>();
  const vocab = industryVocab(b.industry);
  const city = String(b.city || "");
  const voice = String(settings?.ai_voice_notes || "").slice(0, 400);
  const month = MONTHS[new Date(now).getUTCMonth()];

  let kind: PostKind = opts.kind ?? KINDS[Math.floor(now / DAY / 7) % KINDS.length];
  let review: Row | null = null;
  if (kind === "testimonial") {
    review = await eligibleReview(env, businessId);
    if (!review) kind = "tip";
  }

  const userPrompt = kind === "testimonial" && review
    ? `Write a short thank-you post that quotes this ${vocab.noun}'s Google review. Quote exactly one sentence from it, verbatim, inside double quotes, and credit it to "${review.author}". Review text: """${String(review.text)}"""`
    : kind === "spotlight"
      ? `Write a post explaining one common service a ${vocab.label} provides and when a ${vocab.noun} should call about it.`
      : `Write a seasonal tip post for ${month}: one practical, safe tip a ${vocab.noun} of a ${vocab.label} would value.`;

  let text: string | null = null;
  for (let attempt = 0; attempt < 2 && !text; attempt++) {
    try {
      const raw = await runChat(env, model, [
        { role: "system", content: systemPrompt(vocab.label, city, voice, attempt ? "Your previous attempt broke a rule (offers, claims, contact details or a misquote). Follow every rule exactly." : "") },
        { role: "user", content: userPrompt },
      ], { maxTokens: 450, temperature: 0.6 });
      const v = validatePostText(raw);
      if (v && (kind !== "testimonial" || !review || quotesAreVerbatim(v, String(review.text)))) text = v;
    } catch { return { ok: false, code: "ai-error", error: "The AI service did not respond. Try again." }; }
  }
  if (!text) return { ok: false, code: "draft-rejected", error: "The draft did not pass the safety checks. Try again." };

  const id = uid();
  await env.DB.prepare(
    `INSERT INTO gbp_post (id, business_id, kind, status, body, source_review_id, model, created_at, updated_at)
     VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?)`,
  ).bind(id, businessId, kind, text, kind === "testimonial" && review ? review.id : null, model, now, now).run();
  const post = await env.DB.prepare("SELECT * FROM gbp_post WHERE id = ?").bind(id).first<Row>();
  return { ok: true, post: post as Row };
}

/** Weekly cron: one fresh draft for each business that opted in. */
export async function runWeeklyPostDrafts(env: Env, now = Date.now(), cap = 50): Promise<{ generated: number; skipped: number }> {
  const rows = await env.DB.prepare(
    "SELECT * FROM business WHERE posts_enabled = 1 AND onboarding_complete = 1 ORDER BY created_at ASC LIMIT 200",
  ).all<Row>();
  let generated = 0, skipped = 0;
  for (const b of rows.results) {
    if (generated >= cap) break;
    const recent = await env.DB.prepare(
      "SELECT 1 AS x FROM gbp_post WHERE business_id = ? AND created_at > ? AND status <> 'dismissed' LIMIT 1",
    ).bind(b.id, now - 6 * DAY).first();
    if (recent) { skipped++; continue; }
    const r = await generatePostDraft(env, b, {}, now);
    if (r.ok) generated++; else skipped++;
  }
  return { generated, skipped };
}

export type ApproveResult =
  | { ok: true; status: "posted" | "approved"; copyFallback: boolean; reason?: string }
  | { ok: false; code: "not-found" | "bad-state" | "empty" | "plan"; error: string };

/** Human approval. Publishes when Google is wired; otherwise leaves it approved for copy/paste. */
export async function approvePost(env: Env, b: Row, postId: string, editedBody?: string, now = Date.now()): Promise<ApproveResult> {
  // Pro feature at publish time too: a draft generated on trial/Pro must
  // not publish after a downgrade to Starter or a cancellation.
  if (!planAllowsPro(b, now)) return { ok: false, code: "plan", error: "Google post drafts are a Pro feature. Upgrade to Pro to approve them." };
  const post = await env.DB.prepare("SELECT * FROM gbp_post WHERE id = ? AND business_id = ?").bind(postId, b.id).first<Row>();
  if (!post) return { ok: false, code: "not-found", error: "Post not found." };
  if (post.status === "posted") return { ok: true, status: "posted", copyFallback: false };
  if (!["draft", "approved", "failed"].includes(String(post.status))) return { ok: false, code: "bad-state", error: "This post can't be approved." };

  const body = (typeof editedBody === "string" ? editedBody : String(post.body)).trim().slice(0, 1500);
  if (body.length < 20) return { ok: false, code: "empty", error: "Post is too short." };

  const claimed = await env.DB.prepare(
    "UPDATE gbp_post SET status = 'approved', body = ?, approved_at = COALESCE(approved_at, ?), error = '', updated_at = ? WHERE id = ? AND status IN ('draft','approved','failed')",
  ).bind(body, now, now, postId).run();
  if (!claimed.meta.changes) return { ok: false, code: "bad-state", error: "This post can't be approved." };

  if (!gbpPostingEnabled(env)) return { ok: true, status: "approved", copyFallback: true, reason: "posting-disabled" };
  const pub = await publishLocalPost(env, b, body);
  if (pub.ok) {
    await env.DB.prepare("UPDATE gbp_post SET status = 'posted', external_id = ?, posted_at = ?, updated_at = ? WHERE id = ?").bind(pub.externalId, now, now, postId).run();
    return { ok: true, status: "posted", copyFallback: false };
  }
  await env.DB.prepare("UPDATE gbp_post SET status = 'approved', error = ?, updated_at = ? WHERE id = ?").bind(pub.code, now, postId).run();
  return { ok: true, status: "approved", copyFallback: true, reason: pub.code };
}

export async function markPosted(env: Env, businessId: string, postId: string, now = Date.now()): Promise<boolean> {
  const r = await env.DB.prepare(
    "UPDATE gbp_post SET status = 'posted', posted_at = COALESCE(posted_at, ?), updated_at = ? WHERE id = ? AND business_id = ? AND status IN ('approved','failed')",
  ).bind(now, now, postId, businessId).run();
  return !!r.meta.changes;
}
