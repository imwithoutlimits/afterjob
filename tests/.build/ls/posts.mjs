// src/entitlement.ts
function planAllows(business, now) {
  if (business.founding_lifetime) return true;
  const plan = String(business.plan || "trial");
  if (plan === "starter" || plan === "pro" || plan === "growth") return true;
  return typeof business.trial_ends_at === "number" && business.trial_ends_at > now;
}

// src/gbp.ts
var gbpPostingEnabled = (env) => env.GBP_POSTING_ENABLED === "true";
async function getGoogleAccessToken(env, userId, now = Date.now()) {
  const acct = await env.DB.prepare(
    "SELECT id, access_token, refresh_token, access_token_expires_at FROM account WHERE user_id = ? AND provider_id = 'google' LIMIT 1"
  ).bind(userId).first();
  if (!acct) return null;
  const exp = Number(acct.access_token_expires_at || 0);
  if (acct.access_token && exp > now + 6e4) return String(acct.access_token);
  if (!acct.refresh_token || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: String(acct.refresh_token),
      grant_type: "refresh_token"
    })
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.access_token) return null;
  await env.DB.prepare("UPDATE account SET access_token = ?, access_token_expires_at = ?, updated_at = ? WHERE id = ?").bind(data.access_token, now + (data.expires_in ?? 3600) * 1e3, now, acct.id).run();
  return data.access_token;
}
async function publishLocalPost(env, business, summary) {
  if (!gbpPostingEnabled(env)) return { ok: false, code: "posting-disabled", message: "Publishing from AfterJob is not enabled yet." };
  if (business.google_status !== "connected") return { ok: false, code: "google-not-connected", message: "Connect Google first." };
  const parent = String(business.google_location_id || "");
  if (!/^accounts\/\d+\/locations\/\d+$/.test(parent)) {
    return { ok: false, code: "location-id-format", message: "Google location is not set up for posting yet." };
  }
  const token = await getGoogleAccessToken(env, String(business.user_id));
  if (!token) return { ok: false, code: "no-google-token", message: "Google connection expired. Reconnect Google." };
  const res = await fetch(`https://mybusiness.googleapis.com/v4/${parent}/localPosts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      languageCode: "en-US",
      topicType: "STANDARD",
      summary,
      callToAction: { actionType: "CALL" }
    })
  });
  if (!res.ok) return { ok: false, code: `google-${res.status}`, message: "Google rejected the post. Copy it and post it manually." };
  const data = await res.json().catch(() => ({}));
  return { ok: true, externalId: String(data.name || "") };
}

// src/industries.ts
var INDUSTRY_IDS = [
  "hvac",
  "plumbing",
  "electrical",
  "roofing",
  "solar",
  "landscaping",
  "pest",
  "cleaning",
  "painting",
  "dental",
  "medspa",
  "chiro",
  "salon",
  "auto",
  "vet",
  "fitness",
  "restaurant",
  "other"
];
function isIndustryId(v) {
  return typeof v === "string" && INDUSTRY_IDS.includes(v);
}
var NOUNS = {
  hvac: { noun: "customer", jobNoun: "job", label: "HVAC company" },
  plumbing: { noun: "customer", jobNoun: "job", label: "plumbing company" },
  electrical: { noun: "customer", jobNoun: "job", label: "electrical contractor" },
  roofing: { noun: "customer", jobNoun: "project", label: "roofing company" },
  solar: { noun: "customer", jobNoun: "project", label: "solar installer" },
  landscaping: { noun: "customer", jobNoun: "service", label: "landscaping company" },
  pest: { noun: "customer", jobNoun: "treatment", label: "pest control company" },
  cleaning: { noun: "customer", jobNoun: "cleaning", label: "cleaning company" },
  painting: { noun: "customer", jobNoun: "project", label: "painting company" },
  dental: { noun: "patient", jobNoun: "visit", label: "dental practice" },
  medspa: { noun: "client", jobNoun: "appointment", label: "med spa" },
  chiro: { noun: "patient", jobNoun: "visit", label: "chiropractic clinic" },
  salon: { noun: "client", jobNoun: "appointment", label: "salon" },
  auto: { noun: "customer", jobNoun: "visit", label: "auto repair shop" },
  vet: { noun: "client", jobNoun: "visit", label: "veterinary clinic" },
  fitness: { noun: "member", jobNoun: "session", label: "fitness studio" },
  restaurant: { noun: "guest", jobNoun: "visit", label: "restaurant" },
  other: { noun: "customer", jobNoun: "job", label: "local service business" }
};
function industryVocab(id) {
  return NOUNS[isIndustryId(id) ? id : "other"];
}

// src/lib/ai-run.ts
var DEFAULT_POST_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
function extractText(r) {
  if (typeof r === "string") return r;
  const o = r;
  if (!o) return "";
  if (typeof o.response === "string") return o.response;
  if (typeof o.result?.response === "string") return o.result.response;
  const c = o.choices?.[0];
  if (typeof c?.message?.content === "string") return c.message.content;
  if (typeof c?.text === "string") return c.text;
  return "";
}
async function runChat(env, model, messages, opts = {}) {
  if (!env.AI) throw new Error("ai-unavailable");
  const res = await env.AI.run(model, {
    messages,
    max_tokens: opts.maxTokens ?? 400,
    temperature: opts.temperature ?? 0.4
  });
  return extractText(res).trim();
}
async function claimAiSlot(env, businessId, model, now, limit = 15, windowMs = 6e4) {
  const r = await env.DB.prepare(
    `INSERT INTO ai_draft_log (business_id, model, created_at)
     SELECT ?, ?, ?
     WHERE (SELECT COUNT(*) FROM ai_draft_log WHERE business_id = ? AND created_at > ?) < ?`
  ).bind(businessId, model, now, businessId, now - windowMs, limit).run();
  return !!r.meta.changes;
}

// src/lib/sms.ts
function stripThinking(s) {
  return s.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}
var POST_BAD = /https?:\/\/|www\.|\b\d{3}[-.\s)]*\d{3}[-.\s]*\d{4}\b|@\w+\.\w+|\$\s?\d|\b\d+\s?%|\b(free|discount|coupon|guarantee[ds]?|warranty|award[- ]winning|best in|#1|licensed and insured|years of experience|limited time)\b/i;
function validatePostText(raw) {
  let t = stripThinking(String(raw || "")).replace(/^["“”]+|["“”]+$/g, "").replace(/[*_#`]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (t.length < 60 || t.length > 1400) return null;
  if (POST_BAD.test(t)) return null;
  if ((t.match(/!/g) || []).length > 1) return null;
  return t;
}
var norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
function quotesAreVerbatim(post, review) {
  const spans = [...post.matchAll(/["“]([^"”]{12,})["”]/g)].map((m) => norm(m[1]));
  if (!spans.length) return false;
  const src = norm(review);
  return spans.every((s) => src.includes(s));
}

// src/posts.ts
var KINDS = ["tip", "spotlight", "testimonial"];
var DAY = 864e5;
var MAX_PENDING_DRAFTS = 5;
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var uid = () => `gp-${crypto.randomUUID()}`;
var isPostKind = (k) => typeof k === "string" && KINDS.includes(k);
async function eligibleReview(env, businessId) {
  return env.DB.prepare(
    `SELECT id, author, text FROM review
      WHERE business_id = ? AND rating >= 4 AND length(text) >= 40 AND length(text) <= 600
        AND external_id IS NOT NULL AND external_id NOT LIKE '%seed-%'
        AND id NOT IN (SELECT source_review_id FROM gbp_post WHERE business_id = ? AND source_review_id IS NOT NULL)
      ORDER BY review_created_at DESC LIMIT 1`
  ).bind(businessId, businessId).first();
}
function systemPrompt(label, city, voice, extra = "") {
  return [
    `You write Google Business Profile "What's new" posts for a single-location ${label}${city ? " in " + city : ""}.`,
    `Output ONLY the post text: 70-140 words, plain text, no markdown, no hashtags, no emojis, at most one exclamation mark.`,
    `Never include phone numbers, emails or web addresses.`,
    `Never invent facts: no discounts, prices, promotions, free offers, awards, years in business, licences, warranties or guarantees, and nothing about specific customers except a quoted review you are given.`,
    `Tone: helpful, local and plain, not salesy. Finish with one short sentence inviting readers to call.`,
    voice ? `Owner's voice notes: ${voice}` : "",
    extra
  ].filter(Boolean).join("\n");
}
async function generatePostDraft(env, b, opts = {}, now = Date.now()) {
  const businessId = String(b.id);
  if (!planAllows(b, now)) return { ok: false, code: "plan", error: "Your trial has ended." };
  if (!env.AI) return { ok: false, code: "ai-unavailable", error: "AI is not enabled on this deployment." };
  const pending = await env.DB.prepare("SELECT COUNT(*) AS c FROM gbp_post WHERE business_id = ? AND status = 'draft'").bind(businessId).first();
  if ((pending?.c ?? 0) >= MAX_PENDING_DRAFTS) return { ok: false, code: "too-many-drafts", error: "Approve or dismiss a few drafts first." };
  const model = env.AI_MODEL || DEFAULT_POST_MODEL;
  if (!await claimAiSlot(env, businessId, model, now)) return { ok: false, code: "rate-limited", error: "Too many requests. Try again in a minute." };
  const settings = await env.DB.prepare("SELECT ai_voice_notes FROM settings WHERE business_id = ?").bind(businessId).first();
  const vocab = industryVocab(b.industry);
  const city = String(b.city || "");
  const voice = String(settings?.ai_voice_notes || "").slice(0, 400);
  const month = MONTHS[new Date(now).getUTCMonth()];
  let kind = opts.kind ?? KINDS[Math.floor(now / DAY / 7) % KINDS.length];
  let review = null;
  if (kind === "testimonial") {
    review = await eligibleReview(env, businessId);
    if (!review) kind = "tip";
  }
  const userPrompt = kind === "testimonial" && review ? `Write a short thank-you post that quotes this ${vocab.noun}'s Google review. Quote exactly one sentence from it, verbatim, inside double quotes, and credit it to "${review.author}". Review text: """${String(review.text)}"""` : kind === "spotlight" ? `Write a post explaining one common service a ${vocab.label} provides and when a ${vocab.noun} should call about it.` : `Write a seasonal tip post for ${month}: one practical, safe tip a ${vocab.noun} of a ${vocab.label} would value.`;
  let text = null;
  for (let attempt = 0; attempt < 2 && !text; attempt++) {
    try {
      const raw = await runChat(env, model, [
        { role: "system", content: systemPrompt(vocab.label, city, voice, attempt ? "Your previous attempt broke a rule (offers, claims, contact details or a misquote). Follow every rule exactly." : "") },
        { role: "user", content: userPrompt }
      ], { maxTokens: 450, temperature: 0.6 });
      const v = validatePostText(raw);
      if (v && (kind !== "testimonial" || !review || quotesAreVerbatim(v, String(review.text)))) text = v;
    } catch {
      return { ok: false, code: "ai-error", error: "The AI service did not respond. Try again." };
    }
  }
  if (!text) return { ok: false, code: "draft-rejected", error: "The draft did not pass the safety checks. Try again." };
  const id = uid();
  await env.DB.prepare(
    `INSERT INTO gbp_post (id, business_id, kind, status, body, source_review_id, model, created_at, updated_at)
     VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?)`
  ).bind(id, businessId, kind, text, kind === "testimonial" && review ? review.id : null, model, now, now).run();
  const post = await env.DB.prepare("SELECT * FROM gbp_post WHERE id = ?").bind(id).first();
  return { ok: true, post };
}
async function runWeeklyPostDrafts(env, now = Date.now(), cap = 50) {
  const rows = await env.DB.prepare(
    "SELECT * FROM business WHERE posts_enabled = 1 AND onboarding_complete = 1 ORDER BY created_at ASC LIMIT 200"
  ).all();
  let generated = 0, skipped = 0;
  for (const b of rows.results) {
    if (generated >= cap) break;
    const recent = await env.DB.prepare(
      "SELECT 1 AS x FROM gbp_post WHERE business_id = ? AND created_at > ? AND status <> 'dismissed' LIMIT 1"
    ).bind(b.id, now - 6 * DAY).first();
    if (recent) {
      skipped++;
      continue;
    }
    const r = await generatePostDraft(env, b, {}, now);
    if (r.ok) generated++;
    else skipped++;
  }
  return { generated, skipped };
}
async function approvePost(env, b, postId, editedBody, now = Date.now()) {
  const post = await env.DB.prepare("SELECT * FROM gbp_post WHERE id = ? AND business_id = ?").bind(postId, b.id).first();
  if (!post) return { ok: false, code: "not-found", error: "Post not found." };
  if (post.status === "posted") return { ok: true, status: "posted", copyFallback: false };
  if (!["draft", "approved", "failed"].includes(String(post.status))) return { ok: false, code: "bad-state", error: "This post can't be approved." };
  const body = (typeof editedBody === "string" ? editedBody : String(post.body)).trim().slice(0, 1500);
  if (body.length < 20) return { ok: false, code: "empty", error: "Post is too short." };
  const claimed = await env.DB.prepare(
    "UPDATE gbp_post SET status = 'approved', body = ?, approved_at = COALESCE(approved_at, ?), error = '', updated_at = ? WHERE id = ? AND status IN ('draft','approved','failed')"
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
async function markPosted(env, businessId, postId, now = Date.now()) {
  const r = await env.DB.prepare(
    "UPDATE gbp_post SET status = 'posted', posted_at = COALESCE(posted_at, ?), updated_at = ? WHERE id = ? AND business_id = ? AND status IN ('approved','failed')"
  ).bind(now, now, postId, businessId).run();
  return !!r.meta.changes;
}
export {
  approvePost,
  generatePostDraft,
  isPostKind,
  markPosted,
  runWeeklyPostDrafts
};
