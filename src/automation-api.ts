import { createAuth, type Env } from "./auth";
import { ensureBusiness } from "./api";
import { planAllows, planAllowsLeadSaver, planAllowsPro } from "./entitlement";
import { gbpPostingEnabled } from "./gbp";
import { listReviewRequests, scheduleReviewRequest } from "./review-requests";
import { approvePost, generatePostDraft, isPostKind, markPosted } from "./posts";
import { isValidTimezone, maskPhone, normalizeUsPhone, parseHHMM } from "./lib/sms";

/**
 * Session-authenticated API for the owner's app: automation settings,
 * leads, review requests and Business Profile post drafts.
 */

type Row = Record<string, unknown>;
const DAY = 86_400_000;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

const leadOut = (l: Row) => ({
  id: l.id, phone: l.phone, name: l.name, jobType: l.job_type, address: l.address, urgency: l.urgency,
  preferredTime: l.preferred_time, status: l.status, source: l.source, summary: l.summary, turns: l.turns,
  createdAt: l.created_at, updatedAt: l.updated_at,
});
const postOut = (p: Row) => ({
  id: p.id, kind: p.kind, status: p.status, body: p.body, error: p.error, createdAt: p.created_at,
  approvedAt: p.approved_at, postedAt: p.posted_at, updatedAt: p.updated_at,
});
const requestOut = (r: Row) => ({
  id: r.id, phone: maskPhone(String(r.phone)), name: r.customer_name, status: r.status, sendAt: r.send_at,
  sentAt: r.sent_at, error: r.error,
});

const REASONS: Record<string, string> = {
  "bad-phone": "Not a valid US mobile number", "no-line": "Your AfterJob line isn't assigned yet",
  disabled: "Turn on review-request texts first", plan: "Review-request texts are a Pro feature",
  "no-review-link": "Add your real Google review link first (Request link page)",
  "opted-out": "This customer opted out", recent: "Already asked in the last 60 days",
  "no-consent": "Confirm customers gave you their number",
};

export async function handleAutomationApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session?.user) return json({ error: "Unauthorized" }, 401);
  const b = await ensureBusiness(env, session.user.id);
  const businessId = String(b.id);
  const now = Date.now();

  const mutating = request.method !== "GET";
  if (mutating && !(request.headers.get("Content-Type") || "").includes("application/json")) {
    return json({ error: "Content-Type must be application/json" }, 415);
  }
  const body: Row = mutating ? ((await request.json().catch(() => ({}))) as Row) : {};

  /* ---------- automation settings ---------- */
  if (path === "/api/me/automation" && request.method === "GET") {
    const since = now - 30 * DAY;
    const [leads, qualified, sent] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS c FROM lead WHERE business_id = ? AND created_at > ?").bind(businessId, since).first<{ c: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM lead WHERE business_id = ? AND created_at > ? AND status IN ('qualified','handoff','booked','completed')").bind(businessId, since).first<{ c: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM review_request WHERE business_id = ? AND sent_at > ?").bind(businessId, since).first<{ c: number }>(),
    ]);
    return json({
      automation: {
        twilioNumber: b.twilio_number, ownerMobile: b.owner_mobile,
        leadSaverEnabled: !!b.lead_saver_enabled, reviewRequestsEnabled: !!b.review_requests_enabled,
        reviewRequestDelayMin: b.review_request_delay_min, postsEnabled: !!b.posts_enabled,
        timezone: b.timezone, quietStart: b.quiet_start, quietEnd: b.quiet_end,
      },
      stats: { leads30: leads?.c ?? 0, qualified30: qualified?.c ?? 0, requestsSent30: sent?.c ?? 0 },
      gbp: { posting: gbpPostingEnabled(env), connected: b.google_status === "connected" },
      planActive: planAllows(b, now),
    });
  }

  if (path === "/api/me/automation" && request.method === "PUT") {
    const sets: string[] = [];
    const vals: (string | number)[] = [];
    const put = (col: string, v: string | number) => { sets.push(`${col} = ?`); vals.push(v); };

    if ("ownerMobile" in body) {
      const raw = String(body.ownerMobile || "").trim();
      const n = raw ? normalizeUsPhone(raw) : "";
      if (n === null) return json({ error: "Enter a valid US mobile number" }, 400);
      put("owner_mobile", n);
    }
    if ("timezone" in body) {
      if (!isValidTimezone(body.timezone)) return json({ error: "Unknown timezone" }, 400);
      put("timezone", String(body.timezone));
    }
    for (const [key, col] of [["quietStart", "quiet_start"], ["quietEnd", "quiet_end"]] as const) {
      if (key in body) {
        if (parseHHMM(body[key]) === null) return json({ error: "Times must look like 08:00" }, 400);
        put(col, String(body[key]));
      }
    }
    if ("reviewRequestDelayMin" in body) {
      const n = Math.round(Number(body.reviewRequestDelayMin));
      if (!Number.isFinite(n)) return json({ error: "Delay must be a number of minutes" }, 400);
      put("review_request_delay_min", Math.min(Math.max(n, 15), 1440));
    }
    for (const [key, col] of [["leadSaverEnabled", "lead_saver_enabled"], ["reviewRequestsEnabled", "review_requests_enabled"], ["postsEnabled", "posts_enabled"]] as const) {
      if (key in body) {
        const on = body[key] === true;
        if (on && key !== "leadSaverEnabled" && !planAllowsPro(b, now)) {
          return json({ error: "That is a Pro feature. Upgrade to Pro to turn it on." }, 402);
        }
        if (on && key === "leadSaverEnabled" && !planAllowsLeadSaver(b, now)) {
          return json({ error: "Lead Saver is a Growth feature (included for founding members). Upgrade to Growth to turn it on." }, 402);
        }
        if (on && key !== "postsEnabled" && !b.twilio_number) {
          return json({ error: "Your AfterJob line isn't assigned yet. Contact support to get your number." }, 409);
        }
        put(col, on ? 1 : 0);
      }
    }
    if (sets.length) {
      sets.push("updated_at = ?"); vals.push(now, businessId);
      await env.DB.prepare(`UPDATE business SET ${sets.join(", ")} WHERE id = ?`).bind(...vals).run();
    }
    return json({ ok: true });
  }

  /* ---------- leads ---------- */
  if (path === "/api/leads" && request.method === "GET") {
    const r = await env.DB.prepare("SELECT * FROM lead WHERE business_id = ? ORDER BY created_at DESC LIMIT 100").bind(businessId).all<Row>();
    return json({ leads: r.results.map(leadOut) });
  }

  const leadMatch = /^\/api\/leads\/([\w-]+)$/.exec(path);
  if (leadMatch) {
    const lead = await env.DB.prepare("SELECT * FROM lead WHERE id = ? AND business_id = ?").bind(leadMatch[1], businessId).first<Row>();
    if (!lead) return json({ error: "Not found" }, 404);

    if (request.method === "GET") {
      const m = await env.DB.prepare(
        "SELECT direction, purpose, body, status, created_at FROM sms_message WHERE lead_id = ? AND purpose IN ('lead-reply','inbound') ORDER BY created_at ASC, rowid ASC LIMIT 100",
      ).bind(lead.id).all<Row>();
      return json({ lead: leadOut(lead), messages: m.results.map((x) => ({ direction: x.direction, body: x.body, status: x.status, createdAt: x.created_at })) });
    }

    if (request.method === "PATCH") {
      const status = String(body.status || "");
      if (!["booked", "completed", "lost"].includes(status)) return json({ error: "status must be booked, completed or lost" }, 400);
      await env.DB.prepare("UPDATE lead SET status = ?, updated_at = ? WHERE id = ?").bind(status, now, lead.id).run();
      let review: { scheduled: boolean; reason?: string } | undefined;
      if (status === "completed") {
        const r = await scheduleReviewRequest(env, b, { phone: lead.phone, name: lead.name, leadId: String(lead.id), consent: true }, now);
        review = r.ok ? { scheduled: true } : { scheduled: false, reason: REASONS[r.reason] || r.reason };
      }
      return json({ ok: true, review });
    }
  }

  /* ---------- review requests ---------- */
  if (path === "/api/review-requests" && request.method === "GET") {
    return json({ requests: (await listReviewRequests(env, businessId)).map(requestOut) });
  }

  if (path === "/api/review-requests" && request.method === "POST") {
    if (body.consent !== true) return json({ error: REASONS["no-consent"] }, 400);
    const entries = Array.isArray(body.entries) ? (body.entries as Row[]).slice(0, 50) : [];
    if (!entries.length) return json({ error: "Add at least one customer" }, 400);
    const delay = body.delayMinutes == null ? undefined : Number(body.delayMinutes);
    const results: { name: string; scheduled: boolean; reason?: string }[] = [];
    for (const e of entries) {
      const r = await scheduleReviewRequest(env, b, { phone: e.phone, name: e.name, consent: true, delayMin: delay }, now);
      results.push({ name: String(e.name || e.phone || ""), scheduled: r.ok, reason: r.ok ? undefined : REASONS[r.reason] || r.reason });
    }
    return json({ ok: true, results });
  }

  /* ---------- Business Profile post drafts ---------- */
  if (path === "/api/posts" && request.method === "GET") {
    const r = await env.DB.prepare("SELECT * FROM gbp_post WHERE business_id = ? AND status <> 'dismissed' ORDER BY created_at DESC LIMIT 30").bind(businessId).all<Row>();
    return json({ posts: r.results.map(postOut) });
  }

  if (path === "/api/posts/generate" && request.method === "POST") {
    const res = await generatePostDraft(env, b, { kind: isPostKind(body.kind) ? body.kind : undefined }, now);
    if (!res.ok) return json({ error: res.error, code: res.code }, res.code === "rate-limited" ? 429 : res.code === "plan" ? 402 : 422);
    return json({ post: postOut(res.post) });
  }

  const postMatch = /^\/api\/posts\/([\w-]+)(?:\/(approve|mark-posted))?$/.exec(path);
  if (postMatch) {
    const [, postId, action] = postMatch;
    if (action === "approve" && request.method === "POST") {
      const r = await approvePost(env, b, postId, typeof body.body === "string" ? body.body : undefined, now);
      return r.ok ? json(r) : json({ error: r.error, code: r.code }, r.code === "not-found" ? 404 : r.code === "plan" ? 402 : 409);
    }
    if (action === "mark-posted" && request.method === "POST") {
      return json({ ok: await markPosted(env, businessId, postId, now) });
    }
    if (!action && request.method === "PATCH") {
      if (body.status === "dismissed") {
        await env.DB.prepare("UPDATE gbp_post SET status = 'dismissed', updated_at = ? WHERE id = ? AND business_id = ? AND status IN ('draft','approved','failed')").bind(now, postId, businessId).run();
        return json({ ok: true });
      }
      if (typeof body.body === "string") {
        // Persisted in D1 (gbp_post.body) scoped to the owner's business —
        // survives logout/login and is reloaded by GET /api/posts.
        const r = await env.DB.prepare("UPDATE gbp_post SET body = ?, updated_at = ? WHERE id = ? AND business_id = ? AND status IN ('draft','approved')").bind(body.body.slice(0, 1500), now, postId, businessId).run();
        if (!r.meta.changes) return json({ error: "Post not found or no longer editable" }, 404);
        const saved = await env.DB.prepare("SELECT * FROM gbp_post WHERE id = ? AND business_id = ?").bind(postId, businessId).first<Row>();
        return json({ ok: true, post: saved ? postOut(saved) : null });
      }
    }
  }

  return json({ error: "Not found" }, 404);
}
