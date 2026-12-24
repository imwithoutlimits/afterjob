// src/entitlement.ts
function planAllows(business, now) {
  if (business.founding_lifetime) return true;
  const plan = String(business.plan || "trial");
  if (plan === "starter" || plan === "pro" || plan === "growth") return true;
  return typeof business.trial_ends_at === "number" && business.trial_ends_at > now;
}

// src/lib/sms.ts
function normalizeUsPhone(raw) {
  if (typeof raw !== "string") return null;
  let n = raw.replace(/\D/g, "");
  if (n.length === 11 && n.startsWith("1")) n = n.slice(1);
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(n)) return null;
  return "+1" + n;
}
function isValidTimezone(tz) {
  if (typeof tz !== "string" || !tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
function parseHHMM(s) {
  const m = typeof s === "string" ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
function localMinutes(now, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(now));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h % 24 * 60 + m;
}
function isQuietHours(now, tz, start, end) {
  const s = parseHHMM(start) ?? 21 * 60;
  const e = parseHHMM(end) ?? 8 * 60;
  if (s === e) return false;
  const cur = localMinutes(now, isValidTimezone(tz) ? tz : "America/New_York");
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}
function firstNameOf(name) {
  const f = String(name || "").trim().split(/\s+/)[0] || "";
  return /^[\p{L}'’-]{1,30}$/u.test(f) ? f : "";
}
function buildReviewRequestMessage(p) {
  const first = firstNameOf(p.name);
  return `Hi${first ? " " + first : ""}, thanks for choosing ${p.company}! If we earned it, would you leave us a quick Google review? ${p.link} Reply STOP to opt out.`;
}

// src/lead-saver.ts
var HOUR = 36e5;
var DAY = 24 * HOUR;
var uid = (p) => `${p}-${crypto.randomUUID()}`;
async function isOptedOut(env, businessId, phone) {
  const r = await env.DB.prepare("SELECT 1 AS x FROM sms_optout WHERE business_id = ? AND phone = ?").bind(businessId, phone).first();
  return !!r;
}
function queueSms(env, b, p) {
  const id = uid("sm");
  const stmt = env.DB.prepare(
    `INSERT INTO sms_message (id, business_id, lead_id, review_request_id, phone, direction, purpose, body, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'out', ?, ?, 'queued', ?)`
  ).bind(id, b.id, p.leadId ?? null, p.reviewRequestId ?? null, p.to, p.purpose, p.body, p.now);
  const action = { type: "sms", messageId: id, from: String(b.twilio_number), to: p.to, body: p.body, purpose: p.purpose };
  return { stmt, action };
}

// src/review-requests.ts
var MIN = 6e4;
var DAY2 = 24 * 60 * MIN;
var DEDUPE_WINDOW_MS = 60 * DAY2;
var uid2 = () => `rr-${crypto.randomUUID()}`;
function isRealReviewLink(link) {
  return typeof link === "string" && /^https:\/\//i.test(link) && !link.includes("ChIJ-demo-");
}
async function scheduleReviewRequest(env, b, input, now = Date.now()) {
  const phone = normalizeUsPhone(input.phone);
  if (!phone) return { ok: false, reason: "bad-phone" };
  if (!b.twilio_number) return { ok: false, reason: "no-line" };
  if (!b.review_requests_enabled) return { ok: false, reason: "disabled" };
  if (!planAllows(b, now)) return { ok: false, reason: "plan" };
  if (!isRealReviewLink(b.google_review_link)) return { ok: false, reason: "no-review-link" };
  if (!input.consent) return { ok: false, reason: "no-consent" };
  const businessId = String(b.id);
  if (await isOptedOut(env, businessId, phone)) return { ok: false, reason: "opted-out" };
  const recent = await env.DB.prepare(
    `SELECT 1 AS x FROM review_request WHERE business_id = ? AND phone = ? AND created_at > ?
       AND status IN ('scheduled','sending','sent')`
  ).bind(businessId, phone, now - DEDUPE_WINDOW_MS).first();
  if (recent) return { ok: false, reason: "recent" };
  const delay = Math.min(Math.max(Math.round(input.delayMin ?? Number(b.review_request_delay_min ?? 120)), 0), 7 * 24 * 60);
  const id = uid2();
  const sendAt = now + delay * MIN;
  const name = String(input.name ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 60);
  await env.DB.prepare(
    `INSERT INTO review_request (id, business_id, lead_id, phone, customer_name, job_ref, status, send_at, consent_attested, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, 1, ?, ?)`
  ).bind(id, businessId, input.leadId ?? null, phone, name, String(input.jobRef ?? "").slice(0, 80), sendAt, now, now).run();
  return { ok: true, id, sendAt };
}
async function claimDueReviewRequests(env, now = Date.now(), max = 25) {
  await env.DB.prepare(
    "UPDATE review_request SET status = 'failed', error = 'claim-timeout', updated_at = ? WHERE status = 'sending' AND claimed_at < ?"
  ).bind(now, now - 15 * MIN).run();
  const due = await env.DB.prepare(
    `SELECT r.id, r.business_id, r.phone, r.customer_name,
            b.company, b.twilio_number, b.google_review_link, b.timezone, b.quiet_start, b.quiet_end,
            b.plan, b.trial_ends_at, b.founding_lifetime
       FROM review_request r JOIN business b ON b.id = r.business_id
      WHERE r.status = 'scheduled' AND r.send_at <= ?
        AND b.review_requests_enabled = 1 AND b.twilio_number <> ''
      ORDER BY r.send_at ASC LIMIT 200`
  ).bind(now).all();
  const actions = [];
  for (const r of due.results) {
    if (actions.length >= max) break;
    const mark = (status, error) => env.DB.prepare("UPDATE review_request SET status = ?, error = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'").bind(status, error, now, r.id).run();
    if (!planAllows(r, now)) {
      await mark("skipped", "plan");
      continue;
    }
    if (isQuietHours(now, String(r.timezone), String(r.quiet_start), String(r.quiet_end))) continue;
    if (await isOptedOut(env, String(r.business_id), String(r.phone))) {
      await mark("opted_out", "");
      continue;
    }
    if (!isRealReviewLink(r.google_review_link)) {
      await mark("failed", "no-review-link");
      continue;
    }
    const claim = await env.DB.prepare(
      "UPDATE review_request SET status = 'sending', claimed_at = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'"
    ).bind(now, now, r.id).run();
    if (!claim.meta.changes) continue;
    const body = buildReviewRequestMessage({
      company: String(r.company || "our team").slice(0, 80),
      name: String(r.customer_name || ""),
      link: String(r.google_review_link)
    });
    const q = queueSms(env, { id: r.business_id, twilio_number: r.twilio_number }, {
      reviewRequestId: String(r.id),
      to: String(r.phone),
      body,
      purpose: "review-request",
      now
    });
    await q.stmt.run();
    actions.push(q.action);
  }
  return actions;
}
async function listReviewRequests(env, businessId, limit = 50) {
  const r = await env.DB.prepare(
    `SELECT id, phone, customer_name, status, send_at, sent_at, error, created_at
       FROM review_request WHERE business_id = ? ORDER BY created_at DESC LIMIT ?`
  ).bind(businessId, limit).all();
  return r.results;
}
export {
  DEDUPE_WINDOW_MS,
  claimDueReviewRequests,
  isRealReviewLink,
  listReviewRequests,
  scheduleReviewRequest
};
