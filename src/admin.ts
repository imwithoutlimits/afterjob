import { createAuth, type Env } from "./auth";
import { isAdminEmail } from "./lib/admin-auth";
import { agencyStateOut, resolveAgencyGroupId, setAgencyGroupId } from "./lib/agency";

/**
 * Admin dashboard API — members/accounts overview for the owner only.
 * Gate: a real Better Auth session whose email is ADMIN_EMAIL.
 * Unauthenticated -> 401, signed-in non-admin -> 403. The client hiding
 * the nav entry is cosmetic; this check is the security boundary.
 * Never selects password hashes, tokens, or Creem secrets/ids.
 */

type Row = Record<string, unknown>;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

// Current founding-499 + grandfathered legacy $29/$49 keys.
const FOUNDING_KEYS = ["founding-499", "founding-starter", "founding-pro"];

function memberOut(r: Row) {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    emailVerified: !!r.email_verified,
    createdAt: r.user_created_at,
    lastSessionAt: r.last_session_at ?? null,
    business: r.business_id
      ? {
          id: r.business_id,
          company: r.company || "",
          industry: r.industry || "",
          industryLabel: r.industry_label || "",
          city: r.city || "",
          plan: r.plan || "trial",
          billingStatus: r.billing_status || "trial",
          planKey: r.billing_plan_key ?? null,
          priceCents: r.plan_price_cents ?? null,
          foundingLifetime: !!r.founding_lifetime,
          trialEndsAt: r.trial_ends_at ?? null,
          currentPeriodEndAt: r.current_period_end_at ?? null,
          onboardingComplete: !!r.onboarding_complete,
          googleStatus: r.google_status || "disconnected",
          googleLocationName: r.google_location_name || "",
          googleReviewLink: r.google_review_link || "",
          agencyAdded: r.agency_status === "verified",
          agencyAddedAt: r.agency_added_at ?? null,
          agency: agencyStateOut(r),
          createdAt: r.business_created_at,
        }
      : null,
  };
}

export async function handleAdminApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session?.user) return json({ error: "Unauthorized" }, 401);
  if (!isAdminEmail(session.user.email)) return json({ error: "Forbidden" }, 403);

  if (url.pathname === "/api/admin/config" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Row;
    const id = await setAgencyGroupId(env, body.agencyGroupId).catch(() => null);
    if (!id) return json({ error: "Agency Group ID must be exactly 10 digits" }, 400);
    return json({ ok: true, agencyGroupId: id });
  }

  if (url.pathname === "/api/admin/agency/review" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Row;
    const businessId = String(body.businessId || "");
    const action = String(body.action || "");
    if (!businessId || !["verify", "reject"].includes(action)) {
      return json({ error: "businessId and action verify|reject are required" }, 400);
    }
    const business = await env.DB.prepare("SELECT * FROM business WHERE id = ?")
      .bind(businessId).first<Row>();
    if (!business) return json({ error: "Business not found" }, 404);
    if (business.agency_status !== "pending_verification") {
      return json({ error: "This business is not pending agency verification" }, 409);
    }
    const now = Date.now();
    const actor = session.user.email;
    if (action === "verify") {
      await env.DB.prepare(
        `UPDATE business SET agency_status = 'verified', agency_verified_at = ?,
           agency_rejected_at = NULL, agency_rejection_note = '',
           agency_reviewed_by = ?, agency_reviewed_at = ?, updated_at = ?
         WHERE id = ? AND agency_status = 'pending_verification'`,
      ).bind(now, actor, now, now, businessId).run();
    } else {
      const note = String(body.note || "").trim().slice(0, 500) ||
        "It looks like AfterJob has not been added yet, or it was not added correctly. Please try again with the Agency Group ID, or contact us and we'll help you get it done correctly.";
      await env.DB.prepare(
        `UPDATE business SET agency_status = 'rejected', agency_verified_at = NULL,
           agency_rejected_at = ?, agency_rejection_note = ?,
           agency_reviewed_by = ?, agency_reviewed_at = ?, updated_at = ?
         WHERE id = ? AND agency_status = 'pending_verification'`,
      ).bind(now, note, actor, now, now, businessId).run();
    }
    const fresh = await env.DB.prepare("SELECT * FROM business WHERE id = ?").bind(businessId).first<Row>();
    return json({ ok: true, businessId, agency: agencyStateOut(fresh || {}) });
  }

  if (url.pathname !== "/api/admin/members" || request.method !== "GET") {
    return json({ error: "Not found" }, 404);
  }

  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const status = (url.searchParams.get("status") || "").trim().toLowerCase();

  const rows = await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.email_verified, u.created_at AS user_created_at,
            (SELECT MAX(s.created_at) FROM session s WHERE s.user_id = u.id) AS last_session_at,
            b.id AS business_id, b.company, b.industry, b.industry_label, b.city,
            b.plan, b.billing_status, b.billing_plan_key, b.plan_price_cents,
            b.founding_lifetime, b.trial_ends_at, b.current_period_end_at,
            b.onboarding_complete, b.google_status, b.google_location_name,
            b.google_review_link, b.agency_status, b.agency_added_at,
            b.agency_verified_at, b.agency_rejected_at, b.agency_rejection_note,
            b.agency_profile_name, b.agency_profile_link, b.agency_reviewed_by,
            b.agency_reviewed_at,
            b.created_at AS business_created_at
       FROM user u
       LEFT JOIN business b ON b.user_id = u.id
      ORDER BY u.created_at DESC
      LIMIT 500`,
  ).all<Row>();

  const all = rows.results.map(memberOut);

  const lifetimeClaimed = await env.DB.prepare(
    "SELECT COUNT(*) AS c FROM founding_lifetime_spot WHERE status = 'claimed'",
  ).first<{ c: number }>().catch(() => null);

  const byStatus = (s: string) =>
    all.filter((m) => String(m.business?.billingStatus || "").toLowerCase() === s).length;

  const totals = {
    users: all.length,
    businesses: all.filter((m) => m.business).length,
    active: byStatus("active"),
    trialing: byStatus("trialing") + byStatus("trial"),
    cancelled: byStatus("cancelled") + byStatus("canceled") + byStatus("scheduled_cancel"),
    founding: all.filter(
      (m) => m.business?.planKey && FOUNDING_KEYS.includes(String(m.business.planKey)),
    ).length,
    foundingSpotsTotal: 20,
    lifetime: Math.max(
      lifetimeClaimed?.c ?? 0,
      all.filter((m) => m.business?.foundingLifetime).length,
    ),
    lifetimeSpotsTotal: 10,
    agencyAdded: all.filter((m) => m.business?.agency?.status === "verified").length,
    agencyPending: all.filter((m) => m.business?.agency?.status === "pending_verification").length,
    agencyRejected: all.filter((m) => m.business?.agency?.status === "rejected").length,
    agencyNotAdded: all.filter((m) => m.business && m.business.agency?.status === "not_added").length,
  };

  let members = all;
  if (q) {
    members = members.filter((m) =>
      [m.email, m.name, m.business?.company, m.business?.industry, m.business?.city, m.business?.agency?.profileName]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }
  if (status && status !== "all") {
    members = members.filter((m) => {
      const s = String(m.business?.billingStatus || "").toLowerCase();
      if (status === "trialing") return s === "trialing" || s === "trial";
      if (status === "cancelled") return ["cancelled","canceled","scheduled_cancel"].includes(s);
      if (status === "founding")
        return !!m.business?.planKey && FOUNDING_KEYS.includes(String(m.business.planKey));
      if (status === "lifetime") return !!m.business?.foundingLifetime;
      if (status === "agency-added" || status === "agency-verified") return m.business?.agency?.status === "verified";
      if (status === "agency-pending") return m.business?.agency?.status === "pending_verification";
      if (status === "agency-rejected") return m.business?.agency?.status === "rejected";
      if (status === "agency-not-added") return !!m.business && m.business.agency?.status === "not_added";
      return s === status;
    });
  }

  return json({ totals, members, agencyGroupId: await resolveAgencyGroupId(env) });
}
