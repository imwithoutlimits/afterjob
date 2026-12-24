import type { Env } from "./auth";
import { industryVocab } from "./industries";
import { planAllows } from "./entitlement";
import { DEFAULT_SMS_MODEL, claimAiSlot, runChat } from "./lib/ai-run";
import {
  DANGER_NOTICE, buildAgentPrompt, buildFirstMessage, closingMessage, detectDanger, detectEmergency,
  emptyFields, handoffMessage, isHelp, isOptIn, isOptOut, isReady, leadAlertText, mergeFields,
  nextQuestion, normalizeUsPhone, parseAgentOutput, sanitizeReply, type LeadFields, type Urgency,
} from "./lib/sms";

/**
 * Lead Saver core: missed call -> deterministic first text -> short LLM
 * conversation that extracts {job, address, name, urgency} -> owner alert.
 * No auth/session imports here (testable with a D1 shim). The HTTP surface
 * is src/internal.ts (n8n) and src/automation-api.ts (the owner's app).
 *
 * n8n only moves Twilio events in and sends the SMS "actions" out; every
 * decision (filters, opt-outs, caps, safety rules) is made in this file.
 */

type Row = Record<string, unknown>;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const MAX_INBOUND_TURNS = 8;

export interface SmsAction { type: "sms"; messageId: string; from: string; to: string; body: string; purpose: string }
export interface FlowResult { ok: true; skipped?: string; actions: SmsAction[]; twiml?: string }

const TWIML_MISSED = `<?xml version="1.0" encoding="UTF-8"?><Response><Say>Sorry we missed your call. We are sending you a text message right now so we can help.</Say><Hangup/></Response>`;
const TWIML_BUSY = `<?xml version="1.0" encoding="UTF-8"?><Response><Say>Sorry, we cannot take your call right now. Please try again later.</Say><Hangup/></Response>`;

const uid = (p: string) => `${p}-${crypto.randomUUID()}`;
const skip = (reason: string, twiml?: string): FlowResult => ({ ok: true, skipped: reason, actions: [], twiml });

export async function businessByNumber(env: Env, to: unknown): Promise<Row | null> {
  const n = normalizeUsPhone(to);
  if (!n) return null;
  return env.DB.prepare("SELECT * FROM business WHERE twilio_number = ?").bind(n).first<Row>();
}

export async function isOptedOut(env: Env, businessId: string, phone: string): Promise<boolean> {
  const r = await env.DB.prepare("SELECT 1 AS x FROM sms_optout WHERE business_id = ? AND phone = ?").bind(businessId, phone).first();
  return !!r;
}

/** Inserts a queued outbound row and returns the statement + the action n8n will send. */
export function queueSms(env: Env, b: Row, p: {
  leadId?: string | null; reviewRequestId?: string | null; to: string; body: string; purpose: string; now: number;
}) {
  const id = uid("sm");
  const stmt = env.DB.prepare(
    `INSERT INTO sms_message (id, business_id, lead_id, review_request_id, phone, direction, purpose, body, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'out', ?, ?, 'queued', ?)`,
  ).bind(id, b.id, p.leadId ?? null, p.reviewRequestId ?? null, p.to, p.purpose, p.body, p.now);
  const action: SmsAction = { type: "sms", messageId: id, from: String(b.twilio_number), to: p.to, body: p.body, purpose: p.purpose };
  return { stmt, action };
}

/* ------------------------------------------------------------------ */
/* Missed call                                                         */
/* ------------------------------------------------------------------ */

export async function handleMissedCall(
  env: Env, input: { to: unknown; from: unknown; callSid?: string; lineType?: string }, now = Date.now(),
): Promise<FlowResult> {
  const b = await businessByNumber(env, input.to);
  if (!b) return skip("unknown-number", TWIML_BUSY);
  const businessId = String(b.id);
  if (!b.lead_saver_enabled) return skip("disabled", TWIML_BUSY);
  if (!planAllows(b, now)) return skip("plan", TWIML_BUSY);

  const from = normalizeUsPhone(input.from);
  if (!from) return skip("no-caller-id", TWIML_BUSY);
  if (input.lineType === "landline") return skip("landline", TWIML_BUSY);
  if (from === b.owner_mobile || from === b.twilio_number) return skip("own-number", TWIML_BUSY);
  if (await isOptedOut(env, businessId, from)) return skip("opted-out", TWIML_BUSY);

  if (input.callSid) {
    const dup = await env.DB.prepare("SELECT 1 AS x FROM lead WHERE business_id = ? AND call_sid = ?").bind(businessId, input.callSid).first();
    if (dup) return skip("duplicate-call", TWIML_MISSED);
  }
  const active = await env.DB.prepare(
    `SELECT 1 AS x FROM lead WHERE business_id = ? AND phone = ? AND status IN ('engaged','qualified','handoff') AND updated_at > ?`,
  ).bind(businessId, from, now - DAY).first();
  if (active) return skip("active-thread", TWIML_MISSED);

  const leadId = uid("ld");
  const body = buildFirstMessage(String(b.company || "our team").slice(0, 80));
  const q = queueSms(env, b, { leadId, to: from, body, purpose: "lead-reply", now });
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO lead (id, business_id, phone, status, source, call_sid, created_at, updated_at)
       VALUES (?, ?, ?, 'engaged', 'missed-call', ?, ?, ?)`,
    ).bind(leadId, businessId, from, input.callSid ?? null, now, now),
    q.stmt,
  ]);
  return { ok: true, actions: [q.action], twiml: TWIML_MISSED };
}

/* ------------------------------------------------------------------ */
/* Inbound SMS                                                         */
/* ------------------------------------------------------------------ */

function leadFields(l: Row): LeadFields {
  return {
    name: String(l.name || ""), job_type: String(l.job_type || ""), address: String(l.address || ""),
    urgency: String(l.urgency || "") as Urgency, preferred_time: String(l.preferred_time || ""),
  };
}

function storeInbound(env: Env, b: Row, p: { leadId?: string | null; reviewRequestId?: string | null; phone: string; body: string; sid?: string; now: number }) {
  return env.DB.prepare(
    `INSERT INTO sms_message (id, business_id, lead_id, review_request_id, phone, direction, purpose, body, twilio_sid, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'in', 'inbound', ?, ?, 'received', ?)`,
  ).bind(uid("sm"), b.id, p.leadId ?? null, p.reviewRequestId ?? null, p.phone, p.body, p.sid ?? null, p.now);
}

async function runSmsAgent(env: Env, b: Row, fields: LeadFields, history: Row[], now: number): Promise<{ reply: string | null; fields: Partial<LeadFields> }> {
  const none = { reply: null, fields: {} as Partial<LeadFields> };
  if (!env.AI) return none;
  const model = env.SMS_AI_MODEL || DEFAULT_SMS_MODEL;
  // Shares the per-business AI budget (generous: an inbound flood cannot run up cost).
  if (!(await claimAiSlot(env, String(b.id), model, now, 40))) return none;
  const vocab = industryVocab(b.industry);
  const system = buildAgentPrompt({
    label: vocab.label, noun: vocab.noun, jobNoun: vocab.jobNoun,
    company: String(b.company || "the business").slice(0, 80), city: String(b.city || "").slice(0, 80), fields,
  });
  const msgs = history.slice(-12).map((m) => ({
    role: (m.direction === "in" ? "user" : "assistant") as "user" | "assistant",
    content: String(m.body || ""),
  }));
  // Qwen3 "thinking" off: slower and unnecessary for field extraction.
  if (model.includes("qwen3") && msgs.length && msgs[msgs.length - 1].role === "user") {
    msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content: msgs[msgs.length - 1].content + " /no_think" };
  }
  try {
    const raw = await runChat(env, model, [{ role: "system", content: system }, ...msgs], { maxTokens: 300, temperature: 0.2 });
    const parsed = parseAgentOutput(raw);
    if (!parsed) return none;
    return { reply: sanitizeReply(parsed.reply), fields: parsed.fields };
  } catch { return none; }
}

export async function handleInboundSms(
  env: Env, input: { to: unknown; from: unknown; body: unknown; messageSid?: string; optOutType?: string }, now = Date.now(),
): Promise<FlowResult> {
  const b = await businessByNumber(env, input.to);
  if (!b) return skip("unknown-number");
  const businessId = String(b.id);
  const from = normalizeUsPhone(input.from);
  if (!from) return skip("bad-sender");
  const body = String(input.body ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, 1000);

  if (input.messageSid) {
    const dup = await env.DB.prepare("SELECT 1 AS x FROM sms_message WHERE business_id = ? AND twilio_sid = ? AND direction = 'in'").bind(businessId, input.messageSid).first();
    if (dup) return skip("duplicate");
  }

  const optType = String(input.optOutType || "").toUpperCase();
  if (isOptOut(body) || optType === "STOP") {
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO sms_optout (business_id, phone, created_at) VALUES (?, ?, ?)").bind(businessId, from, now),
      env.DB.prepare("UPDATE lead SET status = 'opted_out', updated_at = ? WHERE business_id = ? AND phone = ? AND status IN ('engaged','qualified','handoff')").bind(now, businessId, from),
      env.DB.prepare("UPDATE review_request SET status = 'opted_out', updated_at = ? WHERE business_id = ? AND phone = ? AND status IN ('scheduled','sending')").bind(now, businessId, from),
      storeInbound(env, b, { phone: from, body, sid: input.messageSid, now }),
    ]);
    return skip("opt-out");
  }
  if (isOptIn(body) || optType === "START") {
    await env.DB.prepare("DELETE FROM sms_optout WHERE business_id = ? AND phone = ?").bind(businessId, from).run();
    return skip("opt-in");
  }
  if (isHelp(body)) return skip("help");
  if (!b.lead_saver_enabled || !planAllows(b, now)) return skip("disabled");
  if (await isOptedOut(env, businessId, from)) {
    await storeInbound(env, b, { phone: from, body, sid: input.messageSid, now }).run();
    return skip("opted-out");
  }

  // Flood control per sender.
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS c FROM sms_message WHERE business_id = ? AND phone = ? AND direction = 'in' AND created_at > ?",
  ).bind(businessId, from, now - HOUR).first<{ c: number }>();
  if ((recent?.c ?? 0) >= 12) {
    await storeInbound(env, b, { phone: from, body, sid: input.messageSid, now }).run();
    return skip("rate-limited");
  }

  let lead = await env.DB.prepare(
    `SELECT * FROM lead WHERE business_id = ? AND phone = ? AND status IN ('engaged','qualified','handoff') AND updated_at > ?
     ORDER BY created_at DESC LIMIT 1`,
  ).bind(businessId, from, now - 3 * DAY).first<Row>();

  const ownerMobile = String(b.owner_mobile || "");
  const alertFor = (leadId: string | null, text: string, purpose = "owner-alert") =>
    ownerMobile ? queueSms(env, b, { leadId, to: ownerMobile, body: text.slice(0, 320), purpose, now }) : null;

  // Reply to a review-request text: never start a lead conversation; tell the owner.
  if (!lead) {
    const rr = await env.DB.prepare(
      `SELECT id, customer_name FROM review_request WHERE business_id = ? AND phone = ? AND status = 'sent' AND sent_at > ?
       ORDER BY sent_at DESC LIMIT 1`,
    ).bind(businessId, from, now - 14 * DAY).first<Row>();
    if (rr) {
      const a = alertFor(null, `Reply to your review request from ${rr.customer_name || from}: "${body.slice(0, 160)}"`, "owner-alert");
      await env.DB.batch([storeInbound(env, b, { reviewRequestId: String(rr.id), phone: from, body, sid: input.messageSid, now }), ...(a ? [a.stmt] : [])]);
      return { ok: true, skipped: "review-request-reply", actions: a ? [a.action] : [] };
    }
  }

  if (!lead) {
    const id = uid("ld");
    await env.DB.prepare(
      `INSERT INTO lead (id, business_id, phone, status, source, created_at, updated_at) VALUES (?, ?, ?, 'engaged', 'inbound-text', ?, ?)`,
    ).bind(id, businessId, from, now, now).run();
    lead = (await env.DB.prepare("SELECT * FROM lead WHERE id = ?").bind(id).first<Row>()) as Row;
  }
  const leadId = String(lead.id);

  // Already qualified / handed off: just relay the customer's message to the owner (max 1 per 10 min).
  if (lead.status === "qualified" || lead.status === "handoff") {
    const stmts = [storeInbound(env, b, { leadId, phone: from, body, sid: input.messageSid, now }),
      env.DB.prepare("UPDATE lead SET last_inbound_at = ?, updated_at = ? WHERE id = ?").bind(now, now, leadId)];
    const lastAlert = await env.DB.prepare(
      "SELECT created_at FROM sms_message WHERE lead_id = ? AND purpose = 'owner-alert' ORDER BY created_at DESC LIMIT 1",
    ).bind(leadId).first<{ created_at: number }>();
    const a = !lastAlert || lastAlert.created_at < now - 10 * 60_000
      ? alertFor(leadId, `${lead.name || from} replied: "${body.slice(0, 200)}"`) : null;
    if (a) stmts.push(a.stmt);
    await env.DB.batch(stmts);
    return { ok: true, skipped: "relay-to-owner", actions: a ? [a.action] : [] };
  }

  // Active conversation.
  await storeInbound(env, b, { leadId, phone: from, body, sid: input.messageSid, now }).run();
  const hist = await env.DB.prepare(
    "SELECT direction, body FROM sms_message WHERE lead_id = ? AND purpose IN ('lead-reply','inbound') ORDER BY created_at ASC, rowid ASC",
  ).bind(leadId).all<Row>();
  const history = hist.results;
  const customerText = history.filter((m) => m.direction === "in").map((m) => String(m.body)).join(" ");
  const turns = Number(lead.turns || 0) + 1;

  const agent = await runSmsAgent(env, b, leadFields(lead), history, now);
  let fields = mergeFields(leadFields(lead), agent.fields);
  const emergency = detectEmergency(customerText) || fields.urgency === "emergency";
  if (emergency) fields = { ...fields, urgency: "emergency" };
  else if (!fields.urgency && isReady(fields)) fields = { ...fields, urgency: "routine" };

  const company = String(b.company || "our team").slice(0, 80);
  const vocab = industryVocab(b.industry);
  let status = "engaged";
  let reply: string;
  let alert: ReturnType<typeof alertFor> = null;
  let notifiedAt: number | null = (lead.owner_notified_at as number | null) ?? null;

  if (isReady(fields)) {
    status = "qualified";
    reply = closingMessage(fields, company);
    alert = alertFor(leadId, leadAlertText(fields, from, { urgent: emergency }));
    notifiedAt = alert ? now : notifiedAt;
  } else if (turns >= MAX_INBOUND_TURNS) {
    status = "handoff";
    reply = handoffMessage(company);
    alert = alertFor(leadId, leadAlertText(fields, from, { urgent: emergency, partial: true }));
    notifiedAt = alert ? now : notifiedAt;
  } else {
    reply = agent.reply || nextQuestion(fields, vocab.noun);
    if (emergency && !notifiedAt) {
      alert = alertFor(leadId, leadAlertText(fields, from, { urgent: true, partial: true }));
      notifiedAt = alert ? now : notifiedAt;
    }
  }

  if (detectDanger(customerText)) {
    const said = await env.DB.prepare("SELECT 1 AS x FROM sms_message WHERE lead_id = ? AND direction = 'out' AND body LIKE '%call 911%'").bind(leadId).first();
    if (!said) reply = `${reply} ${DANGER_NOTICE}`.trim();
  }

  const out = queueSms(env, b, { leadId, to: from, body: reply, purpose: "lead-reply", now });
  const summary = isReady(fields) || status === "handoff"
    ? [fields.job_type, fields.address].filter(Boolean).join(" — ") : String(lead.summary || "");
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE lead SET name = ?, job_type = ?, address = ?, urgency = ?, preferred_time = ?, status = ?, summary = ?,
              turns = ?, owner_notified_at = ?, last_inbound_at = ?, updated_at = ? WHERE id = ?`,
    ).bind(fields.name, fields.job_type, fields.address, fields.urgency, fields.preferred_time, status, summary, turns, notifiedAt, now, now, leadId),
    out.stmt,
    ...(alert ? [alert.stmt] : []),
  ]);
  return { ok: true, actions: [out.action, ...(alert ? [alert.action] : [])] };
}

/* ------------------------------------------------------------------ */
/* Delivery reports (n8n send result + Twilio status callbacks)        */
/* ------------------------------------------------------------------ */

const RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, failed: 3 };
const PERMANENT_FAIL = new Set(["21610", "21211", "21614", "21408", "30003", "30004", "30005", "30006"]);

export async function recordDelivery(
  env: Env, input: { messageId?: string; sid?: string; status?: string; errorCode?: string | number }, now = Date.now(),
): Promise<{ ok: true; matched: boolean }> {
  const msg = input.messageId
    ? await env.DB.prepare("SELECT * FROM sms_message WHERE id = ?").bind(input.messageId).first<Row>()
    : input.sid ? await env.DB.prepare("SELECT * FROM sms_message WHERE twilio_sid = ? AND direction = 'out'").bind(input.sid).first<Row>() : null;
  if (!msg) return { ok: true, matched: false };

  const raw = String(input.status || "").toLowerCase();
  const next = raw === "delivered" ? "delivered" : raw === "sent" || raw === "queued" || raw === "sending" || raw === "accepted" ? "sent"
    : raw === "failed" || raw === "undelivered" ? "failed" : "";
  if (!next) return { ok: true, matched: true };
  const code = input.errorCode == null ? "" : String(input.errorCode);
  const cur = String(msg.status);
  const status = (RANK[next] ?? 0) >= (RANK[cur] ?? 0) || next === "failed" && cur !== "delivered" ? next : cur;

  const stmts = [env.DB.prepare("UPDATE sms_message SET status = ?, twilio_sid = COALESCE(?, twilio_sid), error_code = ? WHERE id = ?")
    .bind(status, input.sid ?? null, code, msg.id)];
  const rrId = msg.review_request_id as string | null;
  if (rrId && msg.direction === "out") {
    if (status === "failed") {
      stmts.push(env.DB.prepare("UPDATE review_request SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status IN ('sending','sent','scheduled')").bind(code || "send-failed", now, rrId));
    } else {
      stmts.push(env.DB.prepare("UPDATE review_request SET status = 'sent', sent_at = COALESCE(sent_at, ?), updated_at = ? WHERE id = ? AND status IN ('sending','scheduled')").bind(now, now, rrId));
    }
  }
  if (status === "failed" && code === "21610") {
    stmts.push(env.DB.prepare("INSERT OR IGNORE INTO sms_optout (business_id, phone, created_at) VALUES (?, ?, ?)").bind(msg.business_id, msg.phone, now));
    stmts.push(env.DB.prepare("UPDATE lead SET status = 'opted_out', updated_at = ? WHERE business_id = ? AND phone = ? AND status IN ('engaged','qualified','handoff')").bind(now, msg.business_id, msg.phone));
  } else if (status === "failed" && PERMANENT_FAIL.has(code) && msg.lead_id) {
    stmts.push(env.DB.prepare("UPDATE lead SET summary = CASE WHEN summary = '' THEN 'Text could not be delivered' ELSE summary END, updated_at = ? WHERE id = ?").bind(now, msg.lead_id));
  }
  await env.DB.batch(stmts);
  return { ok: true, matched: true };
}
