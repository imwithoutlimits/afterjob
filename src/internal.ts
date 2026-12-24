import type { Env } from "./auth";
import { handleInboundSms, handleMissedCall, recordDelivery } from "./lead-saver";
import { claimDueReviewRequests, scheduleReviewRequest } from "./review-requests";
import { normalizeUsPhone, timingSafeEqualStr, verifyTwilioSignature } from "./lib/sms";
import { businessByNumber } from "./lead-saver";

/**
 * /api/internal/* — the only surface n8n talks to.
 *  - Every route needs `Authorization: Bearer $N8N_SHARED_SECRET` (fails
 *    closed with 503 when the secret is not configured).
 *  - Routes that carry a Twilio webhook also re-verify X-Twilio-Signature
 *    here (n8n forwards the raw params, public URL and signature), so the
 *    Twilio auth token lives only in Cloudflare secrets, not in n8n.
 *  - Responses are "actions": n8n sends the SMS and reports back.
 */

type Row = Record<string, unknown>;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

interface TwilioEnvelope { url?: string; signature?: string; params?: Record<string, string> }

async function verified(env: Env, t: TwilioEnvelope | undefined): Promise<Record<string, string> | null> {
  if (!env.TWILIO_AUTH_TOKEN || !t?.params || typeof t.params !== "object") return null;
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(t.params)) params[k] = String(v ?? "");
  const ok = await verifyTwilioSignature(env.TWILIO_AUTH_TOKEN, String(t.url || ""), params, String(t.signature || ""));
  return ok ? params : null;
}

export async function handleInternal(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Not found" }, 404);
  if (!env.N8N_SHARED_SECRET) return json({ error: "Internal API not configured" }, 503);
  const auth = request.headers.get("Authorization") || "";
  if (!timingSafeEqualStr(auth, `Bearer ${env.N8N_SHARED_SECRET}`)) return json({ error: "Unauthorized" }, 401);

  const raw = await request.text();
  if (raw.length > 64_000) return json({ error: "Payload too large" }, 413);
  let body: Row = {};
  try { body = raw ? (JSON.parse(raw) as Row) : {}; } catch { return json({ error: "Invalid JSON" }, 400); }

  const path = new URL(request.url).pathname;

  if (path === "/api/internal/missed-call") {
    const p = await verified(env, body.twilio as TwilioEnvelope);
    if (!p) return json({ error: "Bad Twilio signature" }, 403);
    return json(await handleMissedCall(env, { to: p.To, from: p.From, callSid: p.CallSid, lineType: String(body.lineType || "") || undefined }));
  }

  if (path === "/api/internal/inbound-sms") {
    const p = await verified(env, body.twilio as TwilioEnvelope);
    if (!p) return json({ error: "Bad Twilio signature" }, 403);
    return json(await handleInboundSms(env, { to: p.To, from: p.From, body: p.Body, messageSid: p.MessageSid || p.SmsSid, optOutType: p.OptOutType }));
  }

  if (path === "/api/internal/status-callback") {
    const p = await verified(env, body.twilio as TwilioEnvelope);
    if (!p) return json({ error: "Bad Twilio signature" }, 403);
    return json(await recordDelivery(env, { sid: p.MessageSid || p.SmsSid, status: p.MessageStatus || p.SmsStatus, errorCode: p.ErrorCode }));
  }

  if (path === "/api/internal/delivery") {
    return json(await recordDelivery(env, {
      messageId: typeof body.messageId === "string" ? body.messageId : undefined,
      sid: typeof body.sid === "string" ? body.sid : undefined,
      status: String(body.status || ""), errorCode: body.errorCode as string | number | undefined,
    }));
  }

  if (path === "/api/internal/review-requests/claim") {
    return json({ ok: true, actions: await claimDueReviewRequests(env) });
  }

  // Ingest a "job completed" event from a field-service tool (via n8n).
  if (path === "/api/internal/review-requests") {
    const b = await businessByNumber(env, body.to);
    if (!b) return json({ ok: false, reason: "unknown-number" }, 404);
    const r = await scheduleReviewRequest(env, b, {
      phone: body.phone, name: body.name, jobRef: body.jobRef,
      consent: body.consent === true,
    });
    return json(r, r.ok ? 200 : 422);
  }

  // Operator provisioning: attach a purchased Twilio number to a customer.
  if (path === "/api/internal/businesses/assign-number") {
    const num = normalizeUsPhone(body.twilioNumber);
    if (!num) return json({ error: "twilioNumber must be a US number" }, 400);
    const email = String(body.email || "").trim().toLowerCase();
    const biz = email
      ? await env.DB.prepare("SELECT b.id FROM business b JOIN user u ON u.id = b.user_id WHERE lower(u.email) = ?").bind(email).first<Row>()
      : null;
    if (!biz) return json({ error: "No business for that email" }, 404);
    const mobile = body.ownerMobile ? normalizeUsPhone(body.ownerMobile) : null;
    if (body.ownerMobile && !mobile) return json({ error: "ownerMobile must be a US number" }, 400);
    try {
      await env.DB.prepare("UPDATE business SET twilio_number = ?, owner_mobile = CASE WHEN ? <> '' THEN ? ELSE owner_mobile END, updated_at = ? WHERE id = ?")
        .bind(num, mobile ?? "", mobile ?? "", Date.now(), biz.id).run();
    } catch { return json({ error: "That number is already assigned" }, 409); }
    return json({ ok: true, businessId: biz.id, twilioNumber: num });
  }

  return json({ error: "Not found" }, 404);
}
