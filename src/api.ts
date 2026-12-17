import { createAuth, type Env } from "./auth";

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
    phone: r.phone,
    plan: r.plan,
    trialEnds: r.trial_ends_at,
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

/* ---------- business bootstrap ---------- */

async function ensureBusiness(env: Env, userId: string): Promise<Row> {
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
  company: "company", vertical: "vertical", phone: "phone", plan: "plan",
  trialEnds: "trial_ends_at", onboardingStep: "onboarding_step",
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
    await applyPatch(env, "business", "id", businessId, BUSINESS_FIELDS, flat);
    return json({ ok: true });
  }

  if (path === "/api/me/settings" && request.method === "PUT") {
    await applyPatch(env, "settings", "business_id", businessId, SETTINGS_FIELDS, body);
    return json({ ok: true });
  }

  if (path === "/api/me/reset-demo" && request.method === "POST") {
    const now = Date.now();
    await env.DB.prepare("DELETE FROM review WHERE business_id = ?").bind(businessId).run();
    await insertSeedReviews(env, businessId, now);
    return json(await fullState(env, user));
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
    return json({ review: row ? reviewOut(row) : null }, 201);
  }

  const reviewMatch = path.match(/^\/api\/reviews\/([^/]+)$/);
  if (reviewMatch && request.method === "PATCH") {
    // Ownership: the review must belong to this user's business.
    const owned = await env.DB.prepare(
      "SELECT id FROM review WHERE id = ? AND business_id = ?",
    ).bind(reviewMatch[1], businessId).first();
    if (!owned) return json({ error: "Not found" }, 404);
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
