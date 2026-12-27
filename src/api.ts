import { createAuth, type Env } from "./auth";
import { isIndustryId } from "./industries";
import { agencyClaimedAt, agencyStateOut, normalizeAgencyStatus, resolveAgencyGroupId } from "./lib/agency";
import { planAllowsPro } from "./entitlement";
import { notifyLowReview, parseSubscription, sendToBusiness, vapidConfigured } from "./push";

/**
 * AfterJob app-data API (step 5).
 *
 * Everything here requires a real Better Auth session and is scoped to the
 * signed-in user's own business — a user can never read or write another
 * business's rows. One account = one business location in the MVP (PRD).
 *
 *   GET   /api/me              business + settings + reviews (creates the
 *                              business, settings and demo seed reviews on
 *                              first call)
 *   PUT   /api/me/business     profile / onboarding / plan / Google fields
 *   PUT   /api/me/settings     notification + AI voice settings
 *   POST  /api/me/reset-demo   wipe reviews back to the demo seed set
 *   POST  /api/reviews         add a review (demo simulation today; Google
 *                              sync writes here in a later phase)
 *   PATCH /api/reviews/:id     read state, draft, reply, status
 *   POST  /api/events          minimal analytics event log (PRD §12)
 *
 * Hard rule from the PRD, preserved here: nothing ever auto-posts a reply.
 * This API only stores drafts and human-approved reply text.
 */

const DAY = 24 * 60 * 60 * 1000;
const DEMO_COMPANY = "Ridgeline Heating & Cooling";
const DEMO_REVIEW_LINK =
  "https://search.google.com/local/writereview?placeid=ChIJ-demo-ridgeline-hvac-boise";

type Row = Record<string, unknown>;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function id(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

/* ---------- row -> API shape (matches the front-end store) ---------- */

function businessOut(r: Row) {
  return {
    company: r.company,
    vertical: r.vertical,
    industry: r.industry ?? "hvac",
    industryLabel: r.industry_label ?? "",
    city: r.city ?? "",
    phone: r.phone,
    plan: r.plan,
    trialEnds: r.trial_ends_at,
    billing: {
      status: r.billing_status ?? "trial",
      planKey: r.billing_plan_key ?? null,
      priceCents: r.plan_price_cents ?? null,
      foundingLifetime: !!r.founding_lifetime,
      currentPeriodEndAt: r.current_period_end_at ?? null,
    },
    agency: agencyStateOut(r),
    onboardingStep: r.onboarding_step,
    onboardingComplete: !!r.onboarding_complete,
    createdAt: r.created_at,
    google: {
      status: r.google_status,
      locationName: r.google_location_name,
      locationId: r.google_location_id,
      reviewLink: r.google_review_link,
      lastSyncAt: r.google_last_sync_at,
    },
  };
}

function settingsOut(r: Row) {
  return {
    notifyEmailEveryNew: !!r.notify_email_every_new,
    notifyEmailNegative: !!r.notify_email_negative,
    notifySmsNegative: !!r.notify_sms_negative,
    notifyPush: !!r.notify_push,
    soundEnabled: !!r.sound_enabled,
    tonePositive: r.tone_positive,
    toneNegative: r.tone_negative,
    toneNegativeEnabled: !!r.tone_negative_enabled,
    volume: r.volume,
    aiVoiceNotes: r.ai_voice_notes,
    aiVoiceExample: r.ai_voice_example,
    dismissedBanners: r.dismissed_banners || "",
  };
}

function reviewOut(r: Row) {
  return {
    id: r.id,
    platform: r.platform,
    rating: r.rating,
    author: r.author,
    text: r.text,
    createdAt: r.review_created_at,
    isRead: !!r.is_read,
    status: r.status,
    replyText: r.reply_text,
    repliedAt: r.replied_at,
    aiDraft: r.ai_draft,
    aiDraftUpdatedAt: r.ai_draft_updated_at,
    draftVariant: r.draft_variant,
    isDemo: typeof r.external_id === "string" &&
      (r.external_id.startsWith("seed-") || r.external_id.startsWith("demo-seed-")),
  };
}

/* ---------- demo seed reviews (until Google sync lands) ---------- */

function seedReviews(now: number) {
  const M = 60 * 1000, H = 60 * M;
  const base = { platform: "google", replyText: "", repliedAt: null as number | null };
  return [
    { ...base, externalId: "seed-01", rating: 5, author: "Dana R.", createdAt: now - 20 * M, isRead: 1, status: "replied", repliedAt: now - 6 * M,
      text: "Mike showed up right when the text said he would. Replaced the blower motor and had the AC running again before my kids got home from school. Fair price, clean work.",
      replyText: "Thank you for the kind words, Dana! Mike will be glad to hear the AC was back up before the school run. We appreciate you trusting us with your home — call us anytime. — The team at " + DEMO_COMPANY },
    { ...base, externalId: "seed-02", rating: 1, author: "Carlos M.", createdAt: now - 2 * H, isRead: 0, status: "needs-reply",
      text: "Three-hour arrival window blew past five hours. Tech seemed distracted and left the old thermostat in my garage. Bill didn't match the estimate either." },
    { ...base, externalId: "seed-03", rating: 2, author: "Priya S.", createdAt: now - 5 * H, isRead: 0, status: "needs-reply",
      text: "AC was 'fixed' on Tuesday and quit again Friday. Took two more days to get someone back out. Disappointed for what we paid." },
    { ...base, externalId: "seed-04", rating: 5, author: "Jon & Kate W.", createdAt: now - DAY, isRead: 1, status: "needs-reply",
      text: "Burst pipe at 7am and they had someone here by 8:30. Kept us updated the whole time. Lifesavers." },
    { ...base, externalId: "seed-05", rating: 4, author: "Tom B.", createdAt: now - 2 * DAY, isRead: 1, status: "needs-reply",
      text: "Good work on the furnace tune-up. Only complaint is I had to call twice to get an appointment slot that worked for me." },
    { ...base, externalId: "seed-06", rating: 3, author: "Elaine F.", createdAt: now - 3 * DAY, isRead: 1, status: "needs-reply",
      text: "Water heater installed fine, but they tracked mud through the hallway without shoe covers. Little things matter." },
    { ...base, externalId: "seed-07", rating: 5, author: "Marcus D.", createdAt: now - 6 * DAY, isRead: 1, status: "replied", repliedAt: now - 6 * DAY + 3 * H,
      text: "Honest people. Told me my capacitor was fine when another company said I needed a whole new unit. Customer for life.",
      replyText: "Marcus, thank you — honest diagnostics are the standard we hold ourselves to. We're grateful for the trust and we'll be here next season. — The team at " + DEMO_COMPANY },
    { ...base, externalId: "seed-08", rating: 1, author: "R. Villanueva", createdAt: now - 9 * DAY, isRead: 1, status: "needs-reply",
      text: "Charged $189 diagnostic, then quoted $2,400 to repair a 6-year-old furnace. Second opinion: $180 part. Do your homework before calling these folks." },
    { ...base, externalId: "seed-09", rating: 4, author: "Hannah K.", createdAt: now - 14 * DAY, isRead: 1, status: "needs-reply",
      text: "Solid experience overall. Explained the options without upselling me once. Cleanup could have been a bit better." },
    { ...base, externalId: "seed-10", rating: 5, author: "Ben O.", createdAt: now - 21 * DAY, isRead: 1, status: "replied", repliedAt: now - 20 * DAY,
      text: "Fast, polite, and the invoice matched the estimate to the dollar. Thank you for squeezing us in during the heat wave.",
      replyText: "Ben, we're glad the invoice matched to the dollar — that's how it should work every time. Thanks for the trust during a busy week. — The team at " + DEMO_COMPANY },
  ];
}

async function insertSeedReviews(env: Env, businessId: string, now: number) {
  const stmt = env.DB.prepare(
    `INSERT INTO review (id, business_id, platform, external_id, rating, author, text,
       is_read, status, reply_text, replied_at, review_created_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  await env.DB.batch(
    seedReviews(now).map((r) =>
      stmt.bind(id("rv"), businessId, r.platform, r.externalId, r.rating, r.author, r.text,
        r.isRead, r.status, r.replyText, r.repliedAt, r.createdAt, now, now),
    ),
  );
}


/* Industry demo seeds arrive from the client catalog (js/industries.js)
   because the full catalog lives there. They are demo data for the
   owner's OWN business only: capped, validated, labelled via
   external_id prefix "demo-seed-". Real Google reviews (later phase)
   use platform external ids and are never touched by reseeding. */
async function insertDemoSeeds(env: Env, businessId: string, seeds: unknown, now: number) {
  if (!Array.isArray(seeds)) return 0;
  const rows = seeds.slice(0, 12).filter((r: any) => r && typeof r.text === "string" && r.text);
  const stmt = env.DB.prepare(
    `INSERT INTO review (id, business_id, platform, external_id, rating, author, text,
       is_read, status, reply_text, replied_at, review_created_at, created_at, updated_at)
     VALUES (?, ?, 'google', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  await env.DB.batch(rows.map((r: any, i: number) => {
    const replied = r.status === "replied" && typeof r.replyText === "string" && r.replyText;
    const created = typeof r.createdAt === "number" ? r.createdAt : now - (i + 1) * 3600000;
    return stmt.bind(id("rv"), businessId, `demo-seed-${i + 1}`,
      Math.max(1, Math.min(5, Number(r.rating) | 0 || 5)),
      String(r.author || "Google user").slice(0, 80),
      String(r.text).slice(0, 2000),
      r.isRead ? 1 : 0, replied ? "replied" : "needs-reply",
      replied ? String(r.replyText).slice(0, 2000) : "",
      replied ? created + 3600000 : null, created, now, now);
  }));
  return rows.length;
}

async function reseedDemo(env: Env, businessId: string, seeds: unknown, now: number, force = false) {
  await env.DB.prepare(
    "DELETE FROM review WHERE business_id = ? AND (external_id LIKE 'seed-%' OR external_id LIKE 'demo-seed-%')",
  ).bind(businessId).run();
  // Once the owner clears demo reviews, seeds never regenerate
  // (relogin, industry switch) unless they explicitly reset demo data.
  if (!force) {
    const biz = await env.DB.prepare("SELECT demo_cleared_at FROM business WHERE id = ?")
      .bind(businessId).first<Row>().catch(() => null);
    if (biz && biz.demo_cleared_at) return;
  }
  const n = await insertDemoSeeds(env, businessId, seeds, now);
  if (!n) await insertSeedReviews(env, businessId, now);
}

/* ---------- business bootstrap ---------- */

export async function ensureBusiness(env: Env, userId: string): Promise<Row> {
  const existing = await env.DB.prepare("SELECT * FROM business WHERE user_id = ?")
    .bind(userId).first<Row>();
  if (existing) return existing;

  const now = Date.now();
  const businessId = id("biz");
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO business (id, user_id, trial_ends_at, google_review_link, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(businessId, userId, now + 14 * DAY, DEMO_REVIEW_LINK, now, now),
    env.DB.prepare("INSERT INTO settings (business_id, updated_at) VALUES (?, ?)")
      .bind(businessId, now),
  ]);
  await insertSeedReviews(env, businessId, now);
  const created = await env.DB.prepare("SELECT * FROM business WHERE id = ?")
    .bind(businessId).first<Row>();
  return created as Row;
}

async function fullState(env: Env, user: { id: string; name: string; email: string }) {
  const business = await ensureBusiness(env, user.id);
  const settings = await env.DB.prepare("SELECT * FROM settings WHERE business_id = ?")
    .bind(business.id).first<Row>();
  const reviews = await env.DB.prepare(
    "SELECT * FROM review WHERE business_id = ? ORDER BY review_created_at DESC",
  ).bind(business.id).all<Row>();
  return {
    user: { id: user.id, name: user.name, email: user.email },
    business: businessOut(business),
    settings: settings ? settingsOut(settings) : {},
    reviews: reviews.results.map(reviewOut),
  };
}

/* ---------- field whitelists for updates ---------- */

const BUSINESS_FIELDS: Record<string, string> = {
  company: "company", vertical: "vertical", phone: "phone",
  industry: "industry", industryLabel: "industry_label", city: "city",
  // NOTE: plan / trial_ends_at are deliberately NOT client-writable.
  // Entitlement is set only by verified Creem webhooks (src/billing.ts);
  // a signed-in user must not be able to grant themselves Pro.
  onboardingStep: "onboarding_step",
  onboardingComplete: "onboarding_complete",
  googleStatus: "google_status", googleLocationName: "google_location_name",
  googleLocationId: "google_location_id", googleReviewLink: "google_review_link",
  googleLastSyncAt: "google_last_sync_at",
};

const SETTINGS_FIELDS: Record<string, string> = {
  notifyEmailEveryNew: "notify_email_every_new",
  notifyEmailNegative: "notify_email_negative",
  notifySmsNegative: "notify_sms_negative",
  notifyPush: "notify_push",
  soundEnabled: "sound_enabled",
  tonePositive: "tone_positive",
  toneNegative: "tone_negative",
  toneNegativeEnabled: "tone_negative_enabled",
  volume: "volume",
  aiVoiceNotes: "ai_voice_notes",
  aiVoiceExample: "ai_voice_example",
  dismissedBanners: "dismissed_banners",
};

const REVIEW_FIELDS: Record<string, string> = {
  isRead: "is_read", status: "status", replyText: "reply_text",
  repliedAt: "replied_at", aiDraft: "ai_draft",
  aiDraftUpdatedAt: "ai_draft_updated_at", draftVariant: "draft_variant",
};

function toDbValue(v: unknown): string | number | null {
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "string" || typeof v === "number") return v;
  return null;
}

async function applyPatch(
  env: Env, table: string, where: string, whereValue: string,
  fields: Record<string, string>, body: Row,
) {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, column] of Object.entries(fields)) {
    if (key in body) {
      sets.push(`${column} = ?`);
      values.push(toDbValue(body[key]));
    }
  }
  if (!sets.length) return;
  sets.push("updated_at = ?");
  values.push(Date.now(), whereValue);
  await env.DB.prepare(`UPDATE ${table} SET ${sets.join(", ")} WHERE ${where} = ?`)
    .bind(...values).run();
}

/* ---------- router ---------- */

export async function handleApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session?.user) return json({ error: "Unauthorized" }, 401);
  const user = session.user;
  const business = await ensureBusiness(env, user.id);
  const businessId = business.id as string;

  const body: Row = request.method === "GET"
    ? {}
    : ((await request.json().catch(() => ({}))) as Row);

  if (path === "/api/me" && request.method === "GET") {
    return json(await fullState(env, user));
  }

  if (path === "/api/me/agency" && request.method === "GET") {
    return json({
      agencyGroupId: await resolveAgencyGroupId(env),
      ...agencyStateOut(business),
      programmaticVerification: {
        available: false,
        reason: "Google Business Profile API agency-membership verification is not available yet; AfterJob verifies manually in the agency account.",
      },
    });
  }

  if (path === "/api/me/agency" && request.method === "POST") {
    const action = String(body.action || (body.added === true ? "claim" : body.added === false ? "reset" : ""));
    const now = Date.now();
    const currentStatus = normalizeAgencyStatus(business.agency_status);

    if (action === "reset" || action === "withdraw") {
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE business SET agency_status = 'not_added', agency_added_at = NULL,
             agency_verified_at = NULL, agency_rejected_at = NULL,
             agency_rejection_note = '', agency_reviewed_by = NULL,
             agency_reviewed_at = NULL, updated_at = ? WHERE id = ?`,
        ).bind(now, businessId),
      ]);
      const fresh = await env.DB.prepare("SELECT * FROM business WHERE id = ?").bind(businessId).first<Row>();
      return json({ ok: true, agencyGroupId: await resolveAgencyGroupId(env), ...agencyStateOut(fresh || {}) });
    }

    if (action !== "claim") return json({ error: "Unknown agency action" }, 400);
    if (currentStatus === "verified") {
      return json({ ok: true, agencyGroupId: await resolveAgencyGroupId(env), ...agencyStateOut(business) });
    }

    const profileName = String(body.profileName ?? business.agency_profile_name ?? "").trim().slice(0, 160);
    const profileLink = String(body.profileLink ?? business.agency_profile_link ?? "").trim().slice(0, 500);
    if (profileLink) {
      let parsed: URL;
      try { parsed = new URL(profileLink); } catch { return json({ error: "Google profile link is not a valid URL" }, 400); }
      if (parsed.protocol !== "https:") return json({ error: "Google profile link must start with https://" }, 400);
    }

    const claimedAt = agencyClaimedAt(currentStatus, business.agency_added_at, now);
    await env.DB.prepare(
        `UPDATE business SET agency_status = 'pending_verification',
           agency_added_at = ?, agency_verified_at = NULL, agency_rejected_at = NULL,
           agency_rejection_note = '', agency_profile_name = ?, agency_profile_link = ?,
           agency_reviewed_by = NULL, agency_reviewed_at = NULL, updated_at = ?
         WHERE id = ?`,
    ).bind(claimedAt, profileName, profileLink, now, businessId).run();
    const fresh = await env.DB.prepare("SELECT * FROM business WHERE id = ?").bind(businessId).first<Row>();
    return json({
      ok: true,
      agencyGroupId: await resolveAgencyGroupId(env),
      ...agencyStateOut(fresh || {}),
    });
  }

  if (path === "/api/me/business" && request.method === "PUT") {
    // Google fields may arrive nested ({google:{...}}) or flat.
    const flat: Row = { ...body };
    const g = body.google as Row | undefined;
    if (g) {
      flat.googleStatus = g.status;
      flat.googleLocationName = g.locationName;
      flat.googleLocationId = g.locationId;
      flat.googleReviewLink = g.reviewLink;
      flat.googleLastSyncAt = g.lastSyncAt;
    }
    if ("industry" in flat && !isIndustryId(flat.industry)) {
      return json({ error: "Unknown industry" }, 400);
    }
    await applyPatch(env, "business", "id", businessId, BUSINESS_FIELDS, flat);
    return json({ ok: true });
  }

  if (path === "/api/me/settings" && request.method === "PUT") {
    await applyPatch(env, "settings", "business_id", businessId, SETTINGS_FIELDS, body);
    return json({ ok: true });
  }

  if (path === "/api/me/reset-demo" && request.method === "POST") {
    await env.DB.prepare("UPDATE business SET demo_cleared_at = NULL WHERE id = ?")
      .bind(businessId).run().catch(() => {});
    await reseedDemo(env, businessId, body.seeds, Date.now(), true);
    return json(await fullState(env, user));
  }

  // Clear demo/seed reviews for good: real reviews stay, flag stops
  // regeneration on relogin or industry switch.
  if (path === "/api/me/clear-demo" && request.method === "POST") {
    const now = Date.now();
    const del = await env.DB.prepare(
      "DELETE FROM review WHERE business_id = ? AND (external_id LIKE 'seed-%' OR external_id LIKE 'demo-seed-%')",
    ).bind(businessId).run();
    await env.DB.prepare("UPDATE business SET demo_cleared_at = ?, updated_at = ? WHERE id = ?")
      .bind(now, now, businessId).run();
    return json({ ok: true, removed: del.meta?.changes ?? 0 });
  }

  // Industry switch / onboarding tailoring: set industry + swap demo seeds.
  if (path === "/api/me/reseed-industry" && request.method === "POST") {
    if (!isIndustryId(body.industry)) return json({ error: "Unknown industry" }, 400);
    const now = Date.now();
    await env.DB.prepare(
      "UPDATE business SET industry = ?, industry_label = ?, updated_at = ? WHERE id = ?",
    ).bind(body.industry, String(body.industryLabel || "").slice(0, 80), now, businessId).run();
    await reseedDemo(env, businessId, body.seeds, now);
    return json(await fullState(env, user));
  }

  // Web Push (Pro): config is safe to expose (public key only).
  if (path === "/api/push/config" && request.method === "GET") {
    const configured = vapidConfigured(env);
    return json({ configured, publicKey: configured ? env.VAPID_PUBLIC_KEY : null, pro: planAllowsPro(business, Date.now()) });
  }
  if (path === "/api/push/subscribe" && request.method === "POST") {
    if (!planAllowsPro(business, Date.now())) return json({ error: "Web push is a Pro feature. Upgrade to Pro to enable it." }, 402);
    const sub = parseSubscription(body);
    if (!sub) return json({ error: "Invalid push subscription" }, 400);
    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO push_subscription (id, business_id, user_id, endpoint, p256dh, auth, user_agent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET business_id=excluded.business_id, user_id=excluded.user_id,
         p256dh=excluded.p256dh, auth=excluded.auth, user_agent=excluded.user_agent, updated_at=excluded.updated_at`,
    ).bind(id("push"), businessId, user.id, sub.endpoint, sub.keys.p256dh, sub.keys.auth,
      (request.headers.get("user-agent") || "").slice(0, 300), now, now).run();
    return json({ ok: true, configured: vapidConfigured(env) });
  }
  if (path === "/api/push/unsubscribe" && request.method === "POST") {
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    if (endpoint) {
      await env.DB.prepare("DELETE FROM push_subscription WHERE endpoint = ? AND business_id = ?")
        .bind(endpoint, businessId).run();
    }
    return json({ ok: true });
  }
  if (path === "/api/push/test" && request.method === "POST") {
    if (!planAllowsPro(business, Date.now())) return json({ error: "Web push is a Pro feature. Upgrade to Pro to enable it." }, 402);
    if (!vapidConfigured(env)) return json({ ok: false, configured: false, sent: 0, error: "Push keys are not set on the server yet (docs/PUSH-SETUP.md)." }, 503);
    const out = await sendToBusiness(env, businessId, {
      title: "AfterJob test push", body: "Push works — 1–3★ reviews will land here. Tap to open your inbox.",
      url: "/#/app/inbox", tag: "afterjob-test",
    });
    return json({ ok: out.sent > 0, configured: true, ...out });
  }

  if (path === "/api/reviews" && request.method === "POST") {
    const now = Date.now();
    const reviewId = id("rv");
    const rating = Math.max(1, Math.min(5, Number(body.rating) | 0 || 5));
    await env.DB.prepare(
      `INSERT INTO review (id, business_id, platform, external_id, rating, author, text,
         is_read, status, review_created_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'needs-reply', ?, ?, ?)`,
    ).bind(
      reviewId, businessId,
      typeof body.platform === "string" ? body.platform : "google",
      typeof body.externalId === "string" ? body.externalId : null,
      rating,
      typeof body.author === "string" ? body.author : "Google user",
      typeof body.text === "string" ? body.text : "",
      now, now, now,
    ).run();
    const row = await env.DB.prepare("SELECT * FROM review WHERE id = ?")
      .bind(reviewId).first<Row>();
    // ≤3★ => real Web Push to the owner's devices (Pro, muted-aware,
    // no-op until VAPID secrets are set). Never blocks/fails the insert.
    let push: unknown = { sent: 0, skipped: "rating" };
    try {
      push = await notifyLowReview(env, business, {
        id: reviewId, rating,
        author: typeof body.author === "string" ? body.author : "Google user",
        text: typeof body.text === "string" ? body.text : "",
      });
    } catch (err) {
      console.error("push notify failed", err instanceof Error ? err.message : "unknown");
      push = { sent: 0, skipped: "error" };
    }
    return json({ review: row ? reviewOut(row) : null, push }, 201);
  }

  const reviewMatch = path.match(/^\/api\/reviews\/([^/]+)$/);
  if (reviewMatch && request.method === "PATCH") {
    // Ownership: the review must belong to this user's business.
    const owned = await env.DB.prepare(
      "SELECT id, is_read FROM review WHERE id = ? AND business_id = ?",
    ).bind(reviewMatch[1], businessId).first<Row>();
    if (!owned) return json({ error: "Not found" }, 404);
    // Read is read forever: server is source of truth and never lets a
    // stale client flip a read review back to unread.
    if (owned.is_read && body.isRead === false) delete body.isRead;
    await applyPatch(env, "review", "id", reviewMatch[1], REVIEW_FIELDS, body);
    return json({ ok: true });
  }

  if (path === "/api/events" && request.method === "POST") {
    if (typeof body.event === "string" && body.event) {
      await env.DB.prepare(
        "INSERT INTO analytics_event (id, business_id, event, meta_json, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(id("ev"), businessId, body.event.slice(0, 80),
        JSON.stringify(body.meta || {}).slice(0, 1000), Date.now()).run();
    }
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}
