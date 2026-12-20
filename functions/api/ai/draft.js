/* POST /api/ai/draft — AI reply draft via Workers AI.
   Rate limit: 15 calls/minute per user (PRD §9), logged in D1.
   Plan gating: trial (unexpired), starter or pro → allowed; an
   expired trial gets 402 so the client shows the upgrade path. */

import { json, requireUser, planAllowsAI } from "../_lib/auth.js";
import { generateDraft } from "../_lib/ai.js";

const RATE_LIMIT = 15;         // calls per minute
const WINDOW_MS = 60 * 1000;

export async function onRequestPost({ request, env }) {
  const { user, res } = await requireUser(env, request);
  if (!user) return res;

  if (!planAllowsAI(user)) {
    return json({ error: "Trial ended — renew your plan to generate AI drafts.", code: "trial-expired" }, 402);
  }

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid JSON body." }, 400); }
  const review = {
    rating: Math.max(1, Math.min(5, Number(body.rating) || 3)),
    text: String(body.text || "").slice(0, 4000),
    author: String(body.author || "Google user").slice(0, 80),
  };
  const variant = Number(body.variant) || 0;
  if (!review.text) return json({ error: "Review text is required." }, 400);

  // rate limiting on D1
  const cutoff = Date.now() - WINDOW_MS;
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM ai_log WHERE user_id = ? AND created_at > ?"
  ).bind(user.id, cutoff).first();
  if (recent && recent.n >= RATE_LIMIT) {
    return json({ error: "Draft limit reached (15/minute). Try again in a minute." }, 429);
  }

  const nounMap = {
    dental: { noun: "patient", jobNoun: "visit" },
    medspa: { noun: "client", jobNoun: "appointment" },
    chiro: { noun: "patient", jobNoun: "visit" },
    salon: { noun: "client", jobNoun: "appointment" },
    vet: { noun: "client", jobNoun: "visit" },
    fitness: { noun: "member", jobNoun: "session" },
    restaurant: { noun: "guest", jobNoun: "visit" },
    solar: { noun: "customer", jobNoun: "project" },
    landscaping: { noun: "customer", jobNoun: "service" },
    pest: { noun: "customer", jobNoun: "treatment" },
    cleaning: { noun: "customer", jobNoun: "cleaning" },
    painting: { noun: "customer", jobNoun: "project" },
  };

  try {
    const { draft, model } = await generateDraft(env, {
      company: String(body.company || user.company || "us").slice(0, 80),
      industryLabel: String(body.industryLabel || user.industry || "local service business").slice(0, 60),
      noun: (nounMap[body.industry] || {}).noun || "customer",
      jobNoun: (nounMap[body.industry] || {}).jobNoun || "job",
      city: String(body.city || user.city || "").slice(0, 80),
      phone: String(body.phone || user.phone || "").slice(0, 40),
      voiceNotes: String(body.voiceNotes || "").slice(0, 1000),
      voiceExample: String(body.voiceExample || "").slice(0, 1000),
      review,
    });
    // jitter the stored timestamp so identical-ms calls still count individually
    await env.DB.prepare("INSERT INTO ai_log (user_id, created_at, model) VALUES (?, ?, ?)").bind(user.id, Date.now() + (variant % 5), model).run();
    return json({ draft, model });
  } catch (err) {
    return json({ error: "AI is unavailable right now — the offline template engine was used on your device instead.", code: "ai-unavailable" }, 502);
  }
}
