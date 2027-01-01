import { createAuth, type Env } from "./auth";
import { ensureBusiness } from "./api";

/**
 * AfterJob billing — Creem only (creem.io), never Stripe.
 *
 * Launch pricing (Abayomi, 2026-12-23): Starter $49 / Pro $99 / Growth
 * $199 per month, launch prices rising after go-live; annual = 2 months
 * free ($490/$990/$1,990). Founding band separate (Abayomi, 2027-01-01):
 * ONLY $999 Lifetime + $499 for year one, then $59/mo locked while
 * subscribed. The old founding $29 Starter / $49 Pro monthly rates are
 * REMOVED from sale; earlier $29/$49 promises to prospects who accept are
 * honoured as grandfathered legacy plans (webhook-recognised below, never
 * checkout-able, never shown on site). $999 Lifetime = Growth in
 * full, Lead Saver included (Abayomi, confirmed 2027-01-01),
 * one location, fair-use.
 *   - Regular plans ($49/$99/$199, incl. annual): 14-day trial, CARD
 *     UPFRONT (Abayomi, 2026-12-24: business owners): trial configured
 *     on the regular Creem subscription products
 *     (trial_period_days = 14); card required at checkout, no charge for
 *     14 days, cancel anytime before day 14.
 *   - Founding plans ($499 year one then $59/mo locked, $999 lifetime): NO free
 *     trial (Abayomi, 2026-12-24 — the discount is the deal). The Creem
 *     founding products have trial_period_days removed, so the first
 *     month is charged today at checkout. foundingTrialDays: 0 records
 *     this; trialDays (14) remains the regular-plan trial and the
 *     webhook fallback for a regular subscription.trialing event.
 *   - 30-day money-back guarantee from first charge on every plan,
 *     founding included (2026-12-24: owners judge on a monthly review
 *     cycle; on regular plans trial + guarantee stack, on founding the
 *     guarantee runs from today's first charge).
 *   - Price-rise trigger: "Launch pricing is for the founding cohort.
 *     When the 20 founding spots fill — or January 31, whichever comes
 *     first — prices go up for everyone after. Founding members keep
 *     their rate for life." Never cross out invented future prices.
 *   - Optional Lifetime (Growth): $999 one-time, MAX 10 spots, one location,
 *     fair-use. The cap is enforced by the founding_lifetime_spot ledger
 *     (migration 0003): exactly 10 spot rows exist, each claimed by one
 *     atomic conditional UPDATE, so an 11th claim cannot succeed.
 *
 * Creem API facts verified against docs.creem.io on 2026-12-20:
 *   - Auth: `x-api-key` header. Production base https://api.creem.io/v1,
 *     test base https://test-api.creem.io/v1 (test keys are creem_test_*).
 *   - Create checkout: POST /v1/checkouts { product_id, request_id,
 *     success_url, customer: { email }, metadata } -> { id, checkout_url }.
 *     Metadata is returned in webhook events.
 *   - Webhooks: `creem-signature` header = hex HMAC-SHA256 of the RAW body
 *     with the webhook secret. Events include checkout.completed,
 *     subscription.trialing / active / paid / scheduled_cancel / canceled /
 *     past_due / unpaid / expired / paused. Delivery is at-least-once
 *     (5 attempts); automatic retries keep the event id, a manual resend
 *     gets a new id — hence the dedupe_key in billing_event.
 *   - Creem advises granting subscription access on subscription.paid
 *     (and subscription.trialing for trials), not subscription.active.
 *
 * LIVE-PAYMENT GATE: a live Creem key (not creem_test_*) is refused unless
 * CREEM_LIVE_PAYMENTS_APPROVED === "true" is set as a Worker var. That var
 * must only be set after Abayomi's separate, explicit go-live approval.
 * Test-mode keys always work. No live charges can happen by accident.
 *
 * Routes (wired in worker.ts):
 *   POST /api/billing/checkout  authenticated; { plan: PlanKey }
 *                               -> { checkoutUrl }
 *   GET  /api/billing/status    authenticated; plan + lifetime spots left
 *   POST /api/billing/webhook   Creem only; signature-verified, idempotent
 */

export const FOUNDING_TERMS = {
  // Regular plans only: 14-day card-upfront trial (see header).
  trialDays: 14,
  // Founding $499->$59/mo and $999 lifetime: no free trial — charged today, 30-day
  // money-back guarantee still applies from that first charge.
  foundingTrialDays: 0,
  lifetimeSpotCap: 10,
  plans: {
    starter: { plan: "starter", priceCents: 4900, publicPriceCents: null, billingType: "recurring", envProductId: "CREEM_PRODUCT_STARTER" },
    pro: { plan: "pro", priceCents: 9900, publicPriceCents: null, billingType: "recurring", envProductId: "CREEM_PRODUCT_PRO" },
    growth: { plan: "growth", priceCents: 19900, publicPriceCents: null, billingType: "recurring", envProductId: "CREEM_PRODUCT_GROWTH" },
    "starter-annual": { plan: "starter", priceCents: 49000, publicPriceCents: null, billingType: "recurring", envProductId: "CREEM_PRODUCT_STARTER_ANNUAL" },
    "pro-annual": { plan: "pro", priceCents: 99000, publicPriceCents: null, billingType: "recurring", envProductId: "CREEM_PRODUCT_PRO_ANNUAL" },
    "growth-annual": { plan: "growth", priceCents: 199000, publicPriceCents: null, billingType: "recurring", envProductId: "CREEM_PRODUCT_GROWTH_ANNUAL" },
    // Founding $499 first year, then $59/mo locked (2027-01-01).
    // Growth scope incl. Lead Saver (Abayomi, confirmed 2027-01-01),
    // one location — same access as Lifetime, different payment shape.
    // Checkout stays gracefully disabled (503) until the Creem product
    // exists and CREEM_PRODUCT_FOUNDING_499 is set as a Worker var.
    // The Creem product itself must bill $499 for year one and $59/mo
    // after — if Creem cannot do that in one subscription product, the
    // month-12 switch needs a second product / manual migration.
    "founding-499": {
      plan: "growth",
      priceCents: 49900,
      thenPriceCents: 5900,
      publicPriceCents: 19900,
      billingType: "recurring",
      envProductId: "CREEM_PRODUCT_FOUNDING_499",
    },
    // Internal key/env name keep the historical "lifetime-pro" spelling
    // (Creem product + Worker var already exist under it); scope is
    // Growth incl. Lead Saver (2027-01-01).
    "lifetime-pro": {
      plan: "growth",
      priceCents: 99900,
      publicPriceCents: null,
      billingType: "onetime",
      envProductId: "CREEM_PRODUCT_LIFETIME_PRO",
    },
  },
} as const;

export type PlanKey = keyof typeof FOUNDING_TERMS.plans;

/**
 * Grandfathered legacy founding plans ($29 Starter / $49 Pro, removed
 * from sale 2027-01-01). Kept ONLY so webhook events for anyone who was
 * promised/accepted those rates still grant/renew/revoke correctly.
 * They are not in FOUNDING_TERMS.plans, so checkout rejects them.
 */
export const LEGACY_PLANS = {
  "founding-starter": {
    plan: "starter", priceCents: 2900, publicPriceCents: 4900,
    billingType: "recurring", envProductId: "CREEM_PRODUCT_FOUNDING_STARTER",
  },
  "founding-pro": {
    plan: "pro", priceCents: 4900, publicPriceCents: 9900,
    billingType: "recurring", envProductId: "CREEM_PRODUCT_FOUNDING_PRO",
  },
} as const;

export type LegacyPlanKey = keyof typeof LEGACY_PLANS;
export type KnownPlanKey = PlanKey | LegacyPlanKey;

function planTerms(key: KnownPlanKey) {
  return key in FOUNDING_TERMS.plans
    ? FOUNDING_TERMS.plans[key as PlanKey]
    : LEGACY_PLANS[key as LegacyPlanKey];
}

const DAY = 24 * 60 * 60 * 1000;
const LIFETIME_RESERVATION_MS = 30 * 60 * 1000;

type Row = Record<string, unknown>;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function isPlanKey(v: unknown): v is PlanKey {
  return typeof v === "string" && v in FOUNDING_TERMS.plans;
}

function isKnownPlanKey(v: unknown): v is KnownPlanKey {
  return isPlanKey(v) || (typeof v === "string" && v in LEGACY_PLANS);
}

function productIdFor(env: Env, planKey: KnownPlanKey): string | undefined {
  const name = planTerms(planKey).envProductId;
  return (env as unknown as Record<string, string | undefined>)[name];
}

function planKeyForProductId(env: Env, productId: unknown): KnownPlanKey | null {
  if (typeof productId !== "string") return null;
  const keys = [
    ...Object.keys(FOUNDING_TERMS.plans),
    ...Object.keys(LEGACY_PLANS),
  ] as KnownPlanKey[];
  for (const key of keys) {
    if (productIdFor(env, key) === productId) return key;
  }
  return null;
}

export function creemBaseUrl(apiKey: string): string {
  return apiKey.startsWith("creem_test_")
    ? "https://test-api.creem.io/v1"
    : "https://api.creem.io/v1";
}

export function livePaymentsAllowed(env: Env): boolean {
  if (!env.CREEM_API_KEY) return false;
  if (env.CREEM_API_KEY.startsWith("creem_test_")) return true;
  return env.CREEM_LIVE_PAYMENTS_APPROVED === "true";
}

/* ---------- founding lifetime ledger (atomic claims) ---------- */

/**
 * Reserve one lifetime spot for a business at checkout time, so we never
 * take $999 from an 11th buyer. One conditional UPDATE: it only matches a
 * spot that is available or whose reservation expired, and the subquery
 * picks a single spot — concurrent reservations cannot take the same row,
 * and there are only ever 10 rows. Returns the spot number, or null if
 * the cap is reached. Re-reserving for the same business is idempotent.
 */
export async function reserveLifetimeSpot(
  env: Env, businessId: string, now = Date.now(),
): Promise<number | null> {
  const existing = await env.DB.prepare(
    "SELECT spot_number, status FROM founding_lifetime_spot WHERE business_id = ?",
  ).bind(businessId).first<Row>();
  if (existing) {
    if (existing.status === "claimed") return existing.spot_number as number;
    // Refresh our own reservation window.
    await env.DB.prepare(
      `UPDATE founding_lifetime_spot
          SET status = 'reserved', reserved_until = ?, updated_at = ?
        WHERE business_id = ? AND status = 'reserved'`,
    ).bind(now + LIFETIME_RESERVATION_MS, now, businessId).run();
    return existing.spot_number as number;
  }
  const row = await env.DB.prepare(
    `UPDATE founding_lifetime_spot
        SET status = 'reserved', business_id = ?, reserved_until = ?, updated_at = ?
      WHERE spot_number = (
              SELECT spot_number FROM founding_lifetime_spot
               WHERE status = 'available'
                  OR (status = 'reserved' AND reserved_until IS NOT NULL AND reserved_until < ?)
               ORDER BY spot_number LIMIT 1)
        AND (status = 'available'
             OR (status = 'reserved' AND reserved_until IS NOT NULL AND reserved_until < ?))
      RETURNING spot_number`,
  ).bind(businessId, now + LIFETIME_RESERVATION_MS, now, now, now).first<Row>();
  return row ? (row.spot_number as number) : null;
}

/**
 * Confirm a paid lifetime claim. Confirms our reservation if we still hold
 * one; otherwise attempts the same atomic claim directly (covers a
 * reservation that expired mid-checkout). Returns the spot number, or null
 * when the 10-spot cap is genuinely full — caller waitlists + flags refund.
 */
export async function claimLifetimeSpot(
  env: Env, businessId: string, orderId: string | null, now = Date.now(),
): Promise<number | null> {
  const confirmed = await env.DB.prepare(
    `UPDATE founding_lifetime_spot
        SET status = 'claimed', creem_order_id = ?, claimed_at = ?,
            reserved_until = NULL, updated_at = ?
      WHERE business_id = ? AND status IN ('reserved', 'claimed')
      RETURNING spot_number`,
  ).bind(orderId, now, now, businessId).first<Row>();
  if (confirmed) return confirmed.spot_number as number;

  const row = await env.DB.prepare(
    `UPDATE founding_lifetime_spot
        SET status = 'claimed', business_id = ?, creem_order_id = ?,
            claimed_at = ?, reserved_until = NULL, updated_at = ?
      WHERE spot_number = (
              SELECT spot_number FROM founding_lifetime_spot
               WHERE status = 'available'
                  OR (status = 'reserved' AND reserved_until IS NOT NULL AND reserved_until < ?)
               ORDER BY spot_number LIMIT 1)
        AND (status = 'available'
             OR (status = 'reserved' AND reserved_until IS NOT NULL AND reserved_until < ?))
      RETURNING spot_number`,
  ).bind(businessId, orderId, now, now, now, now).first<Row>();
  return row ? (row.spot_number as number) : null;
}

export async function lifetimeSpotsRemaining(env: Env, now = Date.now()): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM founding_lifetime_spot
      WHERE status = 'available'
         OR (status = 'reserved' AND reserved_until IS NOT NULL AND reserved_until < ?)`,
  ).bind(now).first<Row>();
  return (row?.n as number) ?? 0;
}

/* ---------- entitlement ---------- */

async function setEntitlement(
  env: Env, businessId: string,
  fields: {
    plan: string; billingStatus: string; planKey: KnownPlanKey | null;
    priceCents: number | null; foundingLifetime?: boolean;
    creemCustomerId?: string | null; creemSubscriptionId?: string | null;
    currentPeriodEndAt?: number | null; trialEndsAt?: number | null;
  },
) {
  const now = Date.now();
  await env.DB.prepare(
    `UPDATE business SET
       plan = ?, billing_status = ?, billing_plan_key = ?, plan_price_cents = ?,
       founding_lifetime = COALESCE(?, founding_lifetime),
       creem_customer_id = COALESCE(?, creem_customer_id),
       creem_subscription_id = COALESCE(?, creem_subscription_id),
       current_period_end_at = COALESCE(?, current_period_end_at),
       trial_ends_at = COALESCE(?, trial_ends_at),
       updated_at = ?
     WHERE id = ?`,
  ).bind(
    fields.plan, fields.billingStatus, fields.planKey, fields.priceCents,
    fields.foundingLifetime === undefined ? null : fields.foundingLifetime ? 1 : 0,
    fields.creemCustomerId ?? null, fields.creemSubscriptionId ?? null,
    fields.currentPeriodEndAt ?? null, fields.trialEndsAt ?? null,
    now, businessId,
  ).run();
}

async function businessById(env: Env, businessId: string): Promise<Row | null> {
  return env.DB.prepare("SELECT * FROM business WHERE id = ?")
    .bind(businessId).first<Row>();
}

/* ---------- checkout creation (authenticated) ---------- */

export interface CheckoutDeps {
  fetchFn?: typeof fetch;
  now?: number;
}

export async function createCheckout(
  env: Env,
  args: { user: { id: string; email: string }; business: Row; planKey: PlanKey },
  deps: CheckoutDeps = {},
): Promise<Response> {
  const now = deps.now ?? Date.now();
  const { business, planKey, user } = args;
  const businessId = business.id as string;
  const terms = FOUNDING_TERMS.plans[planKey];

  if (!env.CREEM_API_KEY) {
    return json({ error: "Billing is not configured yet (CREEM_API_KEY missing)." }, 503);
  }
  if (!livePaymentsAllowed(env)) {
    return json({
      error: "Live payments are not approved yet. Test mode only until the owner approves go-live.",
    }, 503);
  }
  const productId = productIdFor(env, planKey);
  if (!productId) {
    // Graceful disabled state: e.g. founding-499 before its Creem
    // product exists / CREEM_PRODUCT_FOUNDING_499 is set. Existing
    // checkouts are unaffected.
    return json({
      error: planKey === "founding-499"
        ? "Founding $499 checkout is opening shortly — email support@useafterjob.app and we will hold your seat."
        : `Billing is not configured yet (${terms.envProductId} missing).`,
      notConfigured: true,
    }, 503);
  }
  // Founding $499 mechanism: $500/mo list + 365-day paid trial $499 +
  // unpublished $441-off FOREVER discount => $59/mo from month 13.
  // Without the discount code a buyer would renew at $500/mo, so
  // checkout refuses to start at all (never risk that renewal).
  const foundingDiscount = planKey === "founding-499"
    ? env.CREEM_FOUNDING_499_DISCOUNT_CODE : undefined;
  if (planKey === "founding-499" && !foundingDiscount) {
    return json({
      error: "Founding $499 checkout is opening shortly — email support@useafterjob.app and we will hold your seat.",
      notConfigured: true,
    }, 503);
  }
  if (business.founding_lifetime) {
    return json({ error: "This business already holds a founding Lifetime spot." }, 409);
  }

  // Lifetime: reserve a spot BEFORE taking money. Full cap = no checkout,
  // offer the waitlist instead of charging an 11th buyer.
  let spot: number | null = null;
  if (planKey === "lifetime-pro") {
    spot = await reserveLifetimeSpot(env, businessId, now);
    if (spot === null) {
      await env.DB.prepare(
        `INSERT INTO founding_lifetime_waitlist (business_id, created_at) VALUES (?, ?)
         ON CONFLICT(business_id) DO NOTHING`,
      ).bind(businessId, now).run();
      return json({
        error: "All 10 founding lifetime spots are taken. You have been added to the waitlist.",
        waitlisted: true,
      }, 409);
    }
  }

  const requestId = `aj_${businessId}_${planKey}_${now}`;
  const successUrl = `${(env.BETTER_AUTH_URL || "").replace(/\/$/, "")}/#/app/settings/billing?checkout=success`;
  const fetchFn = deps.fetchFn ?? fetch;
  const res = await fetchFn(`${creemBaseUrl(env.CREEM_API_KEY)}/checkouts`, {
    method: "POST",
    headers: {
      "x-api-key": env.CREEM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      product_id: productId,
      ...(foundingDiscount ? { discount_code: foundingDiscount } : {}),
      request_id: requestId,
      success_url: successUrl,
      customer: { email: user.email },
      metadata: {
        business_id: businessId,
        user_id: user.id,
        plan_key: planKey,
        ...(spot !== null ? { founding_spot: String(spot) } : {}),
      },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Row;
  if (!res.ok || typeof data.checkout_url !== "string") {
    return json({ error: "Creem checkout could not be created.", detail: data }, 502);
  }
  let foundingEvidence: Record<string, unknown> | undefined;
  if (planKey === "founding-499") {
    // Abort guard: the created session must carry our forever discount,
    // otherwise month 13 renews at the $500 list price. Creem returns a
    // discount object on the checkout session; match code (any case) or
    // the $441 fixed amount. No match = never hand out the URL.
    // Creem's session shape is not documented; search the whole payload
    // for our code or the $441 amount rather than assuming one nesting.
    let retrieved: Row = {};
    if (typeof data.id === "string") {
      try {
        const gr = await fetchFn(
          `${creemBaseUrl(env.CREEM_API_KEY)}/checkouts?checkout_id=${encodeURIComponent(data.id)}`,
          { headers: { "x-api-key": env.CREEM_API_KEY } });
        retrieved = (await gr.json().catch(() => ({}))) as Row;
      } catch { /* guard below aborts on no evidence */ }
    }
    const flat = (JSON.stringify(data) + JSON.stringify(retrieved)).toUpperCase();
    // Numeric evidence for due-today verification (amounts only).
    foundingEvidence = {};
    const walk = (v: unknown, path: string) => {
      if (typeof v === "number")
        foundingEvidence![path] = v;
      else if (typeof v === "string" && /price|total|amount|discount|trial/i.test(path))
        foundingEvidence![path] = v;
      else if (v && typeof v === "object")
        for (const [k, x] of Object.entries(v as Row)) walk(x, path ? `${path}.${k}` : k);
    };
    walk(retrieved, "");
    const codeOk = flat.includes(String(foundingDiscount).toUpperCase());
    const amountOk = /44100|441\.0|\"441\"/.test(flat);
    if (!codeOk && !amountOk) {
      return json({
        error: "Founding checkout could not verify its locked $59/mo rate. Nothing was charged — email support@useafterjob.app and we will hold your seat.",
        discountGuard: true,
        // Shape diagnostic only (keys, never values/secrets) so a guard
        // abort is debuggable from the response alone.
        sessionKeys: Object.keys(data),
        discountKeys: retrieved.discount && typeof retrieved.discount === "object"
          ? Object.keys(retrieved.discount as Row) : null,
        retrievedKeys: Object.keys(retrieved),
      }, 502);
    }
  }

  await env.DB.prepare(
    `INSERT INTO checkout_attempt
       (request_id, business_id, plan_key, creem_product_id, creem_checkout_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'created', ?)
     ON CONFLICT(request_id) DO NOTHING`,
  ).bind(requestId, businessId, planKey, productId,
    typeof data.id === "string" ? data.id : null, now).run();

  return json({
    checkoutUrl: data.checkout_url,
    plan: planKey,
    priceCents: terms.priceCents,
    ...(spot !== null ? { foundingSpot: spot } : {}),
    ...(foundingEvidence ? { foundingEvidence } : {}),
    testMode: env.CREEM_API_KEY.startsWith("creem_test_"),
  });
}

/* ---------- webhook (Creem only, signature-verified) ---------- */

export async function verifyCreemSignature(
  rawBody: string, signature: string | null, secret: string,
): Promise<boolean> {
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = [...new Uint8Array(mac)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
  const given = signature.trim().toLowerCase();
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

function parseDateMs(v: unknown): number | null {
  if (typeof v === "number" && v > 0) return v > 1e12 ? v : v * 1000;
  if (typeof v === "string") {
    const t = Date.parse(v);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

/** Extract business/plan/product/customer ids defensively from a payload. */
function extract(env: Env, eventType: string, obj: Row) {
  const metadata = (obj.metadata ?? {}) as Row;
  const order = (obj.order ?? {}) as Row;
  const subscription = (obj.subscription ?? {}) as Row;
  const product = (obj.product ?? subscription.product ?? {}) as Row;
  const customer = (obj.customer ?? subscription.customer ?? {}) as Row;
  const productId = str(obj.product_id) ?? str(product.id) ?? str(subscription.product_id);
  const planKey = (isKnownPlanKey(metadata.plan_key) ? metadata.plan_key : null)
    ?? planKeyForProductId(env, productId);
  return {
    businessId: str(metadata.business_id) ?? str(metadata.businessId),
    planKey,
    productId,
    customerId: str(obj.customer_id) ?? str(customer.id),
    subscriptionId: str(obj.subscription_id) ?? str(subscription.id)
      ?? (eventType.startsWith("subscription.") ? str(obj.id) : null),
    orderId: str(order.id) ?? str(obj.order_id),
    orderAmountCents: typeof order.amount === "number" ? order.amount : null,
    periodEndAt: parseDateMs(obj.current_period_end_date ?? subscription.current_period_end_date),
    lastTransactionId: str(obj.last_transaction_id)
      ?? str(((obj.last_transaction ?? {}) as Row).id),
  };
}

export async function handleCreemWebhook(request: Request, env: Env): Promise<Response> {
  if (!env.CREEM_WEBHOOK_SECRET) {
    return json({ error: "Webhook secret not configured." }, 503);
  }
  const rawBody = await request.text();
  // Accept either endpoint's secret so the Creem webhook can move from
  // workers.dev to useafterjob.app with zero downtime: add the new
  // endpoint, put its secret in CREEM_WEBHOOK_SECRET_ALT, verify a test
  // event, then retire the old endpoint.
  const sig = request.headers.get("creem-signature");
  const ok = (await verifyCreemSignature(rawBody, sig, env.CREEM_WEBHOOK_SECRET))
    || (!!env.CREEM_WEBHOOK_SECRET_ALT
      && await verifyCreemSignature(rawBody, sig, env.CREEM_WEBHOOK_SECRET_ALT));
  // Invalid signature: change NOTHING — no event row, no entitlement.
  if (!ok) return json({ error: "Invalid signature" }, 401);

  let payload: Row;
  try {
    payload = JSON.parse(rawBody) as Row;
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const eventType = str(payload.eventType) ?? str(payload.type) ?? "unknown";
  const eventId = str(payload.id) ?? `evt_${crypto.randomUUID()}`;
  const obj = (payload.object ?? {}) as Row;
  const info = extract(env, eventType, obj);
  const now = Date.now();

  // Dedupe: event id for automatic retries; object key for manual resends
  // (which arrive with a fresh event id but the same order/transaction).
  const objectKey = eventType === "checkout.completed" && info.orderId
    ? `checkout:${info.orderId}`
    : eventType === "subscription.paid" && info.lastTransactionId
      ? `subpaid:${info.lastTransactionId}`
      : null;
  const dedupeKey = objectKey ?? `event:${eventId}`;

  try {
    await env.DB.prepare(
      `INSERT INTO billing_event (event_id, dedupe_key, event_type, business_id, result, payload_json, created_at)
       VALUES (?, ?, ?, ?, 'processing', ?, ?)`,
    ).bind(eventId, dedupeKey, eventType, info.businessId, rawBody, now).run();
  } catch {
    // Unique conflict on event_id or dedupe_key: already handled.
    return json({ ok: true, duplicate: true });
  }

  try {
    const result = await processEvent(env, eventType, obj, info, now);
    await env.DB.prepare(
      "UPDATE billing_event SET result = ?, processed_at = ? WHERE event_id = ?",
    ).bind(result, Date.now(), eventId).run();
    return json({ ok: true, result });
  } catch (err) {
    // Roll back the ledger row so Creem's retry can reprocess cleanly.
    await env.DB.prepare("DELETE FROM billing_event WHERE event_id = ?")
      .bind(eventId).run().catch(() => {});
    return json({ error: "Processing failed; retry expected." }, 500);
  }
}

async function processEvent(
  env: Env, eventType: string, _obj: Row,
  info: ReturnType<typeof extract>, now: number,
): Promise<string> {
  if (!info.businessId) return "ignored:no-business-metadata";
  const business = await businessById(env, info.businessId);
  if (!business) return "ignored:unknown-business";
  const businessId = info.businessId;

  // A lifetime holder never loses Growth to a subscription event.
  const isLifetime = !!business.founding_lifetime;

  if (eventType === "checkout.completed") {
    if (info.planKey !== "lifetime-pro") {
      // Subscription checkouts grant access via subscription.trialing/paid.
      return "recorded:subscription-checkout";
    }
    // Amount guard: order.amount is the product price in cents (pre-tax).
    if (info.orderAmountCents !== null
      && info.orderAmountCents !== FOUNDING_TERMS.plans["lifetime-pro"].priceCents) {
      return "ignored:amount-mismatch";
    }
    const spot = await claimLifetimeSpot(env, businessId, info.orderId, now);
    if (spot === null) {
      await env.DB.prepare(
        `INSERT INTO founding_lifetime_waitlist (business_id, creem_order_id, created_at)
         VALUES (?, ?, ?) ON CONFLICT(business_id) DO UPDATE SET creem_order_id = excluded.creem_order_id`,
      ).bind(businessId, info.orderId, now).run();
      await setEntitlement(env, businessId, {
        plan: business.plan as string, billingStatus: "lifetime_waitlisted_refund_due",
        planKey: "lifetime-pro", priceCents: FOUNDING_TERMS.plans["lifetime-pro"].priceCents,
        creemCustomerId: info.customerId,
      });
      return "waitlisted:cap-reached-refund-due";
    }
    await setEntitlement(env, businessId, {
      plan: "growth", billingStatus: "lifetime", planKey: "lifetime-pro",
      priceCents: FOUNDING_TERMS.plans["lifetime-pro"].priceCents,
      foundingLifetime: true, creemCustomerId: info.customerId,
    });
    return `granted:lifetime-spot-${spot}`;
  }

  if (!info.planKey || info.planKey === "lifetime-pro") {
    return "ignored:unknown-plan";
  }
  const terms = planTerms(info.planKey);

  switch (eventType) {
    case "subscription.trialing":
      await setEntitlement(env, businessId, {
        plan: terms.plan, billingStatus: "trialing", planKey: info.planKey,
        priceCents: terms.priceCents, creemCustomerId: info.customerId,
        creemSubscriptionId: info.subscriptionId,
        currentPeriodEndAt: info.periodEndAt,
        trialEndsAt: info.periodEndAt ?? now + FOUNDING_TERMS.trialDays * DAY,
      });
      return "granted:trialing";
    case "subscription.paid":
    case "subscription.active":
      await setEntitlement(env, businessId, {
        plan: terms.plan, billingStatus: "active", planKey: info.planKey,
        priceCents: terms.priceCents, creemCustomerId: info.customerId,
        creemSubscriptionId: info.subscriptionId,
        currentPeriodEndAt: info.periodEndAt,
      });
      return "granted:active";
    case "subscription.scheduled_cancel":
      // Access continues until current_period_end_date.
      if (!isLifetime) {
        await setEntitlement(env, businessId, {
          plan: terms.plan, billingStatus: "scheduled_cancel", planKey: info.planKey,
          priceCents: terms.priceCents, creemSubscriptionId: info.subscriptionId,
          currentPeriodEndAt: info.periodEndAt,
        });
      }
      return "recorded:scheduled-cancel";
    case "subscription.past_due":
    case "subscription.unpaid":
      if (!isLifetime) {
        await setEntitlement(env, businessId, {
          plan: terms.plan, billingStatus: "past_due", planKey: info.planKey,
          priceCents: terms.priceCents, creemSubscriptionId: info.subscriptionId,
        });
      }
      return "recorded:past-due";
    case "subscription.canceled":
    case "subscription.expired":
    case "subscription.paused":
      if (!isLifetime) {
        await setEntitlement(env, businessId, {
          plan: "trial", billingStatus: "canceled", planKey: info.planKey,
          priceCents: terms.priceCents, creemSubscriptionId: info.subscriptionId,
          currentPeriodEndAt: info.periodEndAt,
        });
      }
      return "revoked:canceled";
    default:
      return `recorded:${eventType}`;
  }
}

/* ---------- router (authenticated checkout/status + public webhook) ---------- */

export async function handleBilling(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/api/billing/webhook") {
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    return handleCreemWebhook(request, env);
  }

  const session = await createAuth(env).api.getSession({ headers: request.headers });
  if (!session?.user) return json({ error: "Unauthorized" }, 401);
  const business = await ensureBusiness(env, session.user.id);

  if (url.pathname === "/api/billing/status" && request.method === "GET") {
    return json({
      plan: business.plan,
      billingStatus: business.billing_status ?? "trial",
      planKey: business.billing_plan_key ?? null,
      priceCents: business.plan_price_cents ?? null,
      foundingLifetime: !!business.founding_lifetime,
      trialEnds: business.trial_ends_at,
      currentPeriodEndAt: business.current_period_end_at ?? null,
      lifetimeSpotsRemaining: await lifetimeSpotsRemaining(env),
      lifetimeSpotCap: FOUNDING_TERMS.lifetimeSpotCap,
      trialDays: FOUNDING_TERMS.trialDays,
      testMode: env.CREEM_API_KEY?.startsWith("creem_test_") ?? null,
      configured: !!env.CREEM_API_KEY,
      founding499Configured: !!env.CREEM_PRODUCT_FOUNDING_499 && !!env.CREEM_FOUNDING_499_DISCOUNT_CODE,
    });
  }

  if (url.pathname === "/api/billing/checkout" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Row;
    if (!isPlanKey(body.plan)) {
      return json({ error: "plan must be one of: " + Object.keys(FOUNDING_TERMS.plans).join(", ") }, 400);
    }
    return createCheckout(env, {
      user: { id: session.user.id, email: session.user.email },
      business, planKey: body.plan,
    });
  }

  return json({ error: "Not found" }, 404);
}
