import type { Env } from "./auth";
import { planAllowsPro } from "./entitlement";
import { isOptedOut, queueSms, type SmsAction } from "./lead-saver";
import { buildReviewRequestMessage, isQuietHours, normalizeUsPhone } from "./lib/sms";

/**
 * Outbound Google review requests (the half of AfterJob the inbox did not
 * cover). Rules baked in:
 *  - Everyone is asked. No "review gating" (Google prohibits steering only
 *    happy customers to Google).
 *  - One request per phone per 60 days.
 *  - Sends only between the business's quiet hours (default 08:00–21:00 local).
 *  - STOP is honoured immediately (sms_optout + queued requests cancelled).
 *  - Requires the owner to switch it on AND attest customers gave their number.
 */

type Row = Record<string, unknown>;
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
export const DEDUPE_WINDOW_MS = 60 * DAY;

const uid = () => `rr-${crypto.randomUUID()}`;

export function isRealReviewLink(link: unknown): link is string {
  return typeof link === "string" && /^https:\/\//i.test(link) && !link.includes("ChIJ-demo-");
}

export type ScheduleResult =
  | { ok: true; id: string; sendAt: number }
  | { ok: false; reason: "bad-phone" | "no-line" | "disabled" | "plan" | "no-review-link" | "opted-out" | "recent" | "no-consent" };

export async function scheduleReviewRequest(
  env: Env, b: Row,
  input: { phone: unknown; name?: unknown; jobRef?: unknown; leadId?: string | null; delayMin?: number; consent: boolean },
  now = Date.now(),
): Promise<ScheduleResult> {
  const phone = normalizeUsPhone(input.phone);
  if (!phone) return { ok: false, reason: "bad-phone" };
  if (!b.twilio_number) return { ok: false, reason: "no-line" };
  if (!b.review_requests_enabled) return { ok: false, reason: "disabled" };
  if (!planAllowsPro(b, now)) return { ok: false, reason: "plan" }; // Pro feature
  if (!isRealReviewLink(b.google_review_link)) return { ok: false, reason: "no-review-link" };
  if (!input.consent) return { ok: false, reason: "no-consent" };
  const businessId = String(b.id);
  if (await isOptedOut(env, businessId, phone)) return { ok: false, reason: "opted-out" };

  const recent = await env.DB.prepare(
    `SELECT 1 AS x FROM review_request WHERE business_id = ? AND phone = ? AND created_at > ?
       AND status IN ('scheduled','sending','sent')`,
  ).bind(businessId, phone, now - DEDUPE_WINDOW_MS).first();
  if (recent) return { ok: false, reason: "recent" };

  const delay = Math.min(Math.max(Math.round(input.delayMin ?? Number(b.review_request_delay_min ?? 120)), 0), 7 * 24 * 60);
  const id = uid();
  const sendAt = now + delay * MIN;
  const name = String(input.name ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 60);
  await env.DB.prepare(
    `INSERT INTO review_request (id, business_id, lead_id, phone, customer_name, job_ref, status, send_at, consent_attested, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, 1, ?, ?)`,
  ).bind(id, businessId, input.leadId ?? null, phone, name, String(input.jobRef ?? "").slice(0, 80), sendAt, now, now).run();
  return { ok: true, id, sendAt };
}

/**
 * Called by n8n on a 2-minute schedule. Atomically claims due requests
 * (scheduled -> sending) and returns the SMS actions to send. A row that
 * was claimed but never reported back within 15 minutes is marked failed
 * rather than retried, so a customer can never receive two texts.
 */
export async function claimDueReviewRequests(env: Env, now = Date.now(), max = 25): Promise<SmsAction[]> {
  await env.DB.prepare(
    "UPDATE review_request SET status = 'failed', error = 'claim-timeout', updated_at = ? WHERE status = 'sending' AND claimed_at < ?",
  ).bind(now, now - 15 * MIN).run();

  const due = await env.DB.prepare(
    `SELECT r.id, r.business_id, r.phone, r.customer_name,
            b.company, b.twilio_number, b.google_review_link, b.timezone, b.quiet_start, b.quiet_end,
            b.plan, b.trial_ends_at, b.founding_lifetime, b.billing_status, b.billing_plan_key, b.current_period_end_at
       FROM review_request r JOIN business b ON b.id = r.business_id
      WHERE r.status = 'scheduled' AND r.send_at <= ?
        AND b.review_requests_enabled = 1 AND b.twilio_number <> ''
      ORDER BY r.send_at ASC LIMIT 200`,
  ).bind(now).all<Row>();

  const actions: SmsAction[] = [];
  for (const r of due.results) {
    if (actions.length >= max) break;
    const mark = (status: string, error: string) =>
      env.DB.prepare("UPDATE review_request SET status = ?, error = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'").bind(status, error, now, r.id).run();

    if (!planAllowsPro(r, now)) { await mark("skipped", "plan"); continue; }
    if (isQuietHours(now, String(r.timezone), String(r.quiet_start), String(r.quiet_end))) continue; // stays scheduled
    if (await isOptedOut(env, String(r.business_id), String(r.phone))) { await mark("opted_out", ""); continue; }
    if (!isRealReviewLink(r.google_review_link)) { await mark("failed", "no-review-link"); continue; }

    const claim = await env.DB.prepare(
      "UPDATE review_request SET status = 'sending', claimed_at = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'",
    ).bind(now, now, r.id).run();
    if (!claim.meta.changes) continue; // another poller won

    const body = buildReviewRequestMessage({
      company: String(r.company || "our team").slice(0, 80), name: String(r.customer_name || ""), link: String(r.google_review_link),
    });
    const q = queueSms(env, { id: r.business_id, twilio_number: r.twilio_number }, {
      reviewRequestId: String(r.id), to: String(r.phone), body, purpose: "review-request", now,
    });
    await q.stmt.run();
    actions.push(q.action);
  }
  return actions;
}

export async function listReviewRequests(env: Env, businessId: string, limit = 50): Promise<Row[]> {
  const r = await env.DB.prepare(
    `SELECT id, phone, customer_name, status, send_at, sent_at, error, created_at
       FROM review_request WHERE business_id = ? ORDER BY created_at DESC LIMIT ?`,
  ).bind(businessId, limit).all<Row>();
  return r.results;
}
