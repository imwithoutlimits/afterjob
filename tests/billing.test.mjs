// AfterJob Creem billing tests. Run: npm run test:billing
// Uses Node's built-in SQLite as a D1 stand-in (same SQL dialect; the
// atomic conditional UPDATEs under test are plain SQLite statements).
// No network, no real Creem keys, no live anything.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";

const {
  FOUNDING_TERMS, reserveLifetimeSpot, claimLifetimeSpot,
  lifetimeSpotsRemaining, createCheckout, handleCreemWebhook,
  verifyCreemSignature,
} = await import("./.build/billing.mjs");

/* ---- D1 shim over node:sqlite ---- */
function makeDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = OFF");
  for (const f of ["0001_better_auth.sql", "0002_app_data.sql", "0003_creem_billing.sql"]) {
    const sql = readFileSync(new URL(`../migrations/${f}`, import.meta.url), "utf8")
      .replaceAll("--> statement-breakpoint", ";");
    sqlite.exec(sql);
  }
  const prepare = (sql) => {
    let params = [];
    const stmt = {
      bind(...p) { params = p; return stmt; },
      async first() {
        const row = sqlite.prepare(sql).get(...params);
        return row ?? null;
      },
      async run() {
        const info = sqlite.prepare(sql).run(...params);
        return { success: true, meta: { changes: Number(info.changes) } };
      },
      async all() {
        return { results: sqlite.prepare(sql).all(...params) };
      },
    };
    return stmt;
  };
  return {
    sqlite,
    DB: {
      prepare,
      async batch(stmts) { const out = []; for (const s of stmts) out.push(await s.run()); return out; },
    },
  };
}

const SECRET = "whsec_test_secret_for_unit_tests";
function makeEnv(db, extra = {}) {
  return {
    DB: db.DB,
    BETTER_AUTH_SECRET: "test",
    BETTER_AUTH_URL: "https://afterjob.example.test",
    CREEM_API_KEY: "creem_test_dummy",
    CREEM_WEBHOOK_SECRET: SECRET,
    CREEM_PRODUCT_STARTER: "prod_launch_starter",
    CREEM_PRODUCT_PRO: "prod_launch_pro",
    CREEM_PRODUCT_GROWTH: "prod_launch_growth",
    CREEM_PRODUCT_STARTER_ANNUAL: "prod_launch_starter_annual",
    CREEM_PRODUCT_PRO_ANNUAL: "prod_launch_pro_annual",
    CREEM_PRODUCT_GROWTH_ANNUAL: "prod_launch_growth_annual",
    CREEM_PRODUCT_FOUNDING_499: "prod_founding_499",
    CREEM_FOUNDING_499_DISCOUNT_CODE: "FOUNDING59TEST",
    // Legacy grandfathered $29/$49 product IDs (webhook mapping only).
    CREEM_PRODUCT_FOUNDING_STARTER: "prod_starter",
    CREEM_PRODUCT_FOUNDING_PRO: "prod_pro",
    CREEM_PRODUCT_LIFETIME_PRO: "prod_lifetime",
    ...extra,
  };
}

function seedBusiness(db, n) {
  const now = Date.now();
  db.sqlite.prepare(
    "INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)",
  ).run(`user-${n}`, `Owner ${n}`, `owner${n}@example.test`, now, now);
  db.sqlite.prepare(
    `INSERT INTO business (id, user_id, company, trial_ends_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(`biz-${n}`, `user-${n}`, `Shop ${n}`, now + 14 * 864e5, now, now);
  return db.sqlite.prepare("SELECT * FROM business WHERE id = ?").get(`biz-${n}`);
}

function signedRequest(payloadObj, secret = SECRET) {
  const body = JSON.stringify(payloadObj);
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  return new Request("https://afterjob.example.test/api/billing/webhook", {
    method: "POST",
    headers: { "creem-signature": sig, "Content-Type": "application/json" },
    body,
  });
}

function lifetimeCheckoutEvent(bizId, eventId, orderId) {
  return {
    id: eventId,
    eventType: "checkout.completed",
    object: {
      id: `ch_${orderId}`,
      product: { id: "prod_lifetime" },
      customer: { id: "cust_1" },
      order: { id: orderId, amount: 99900 },
      metadata: { business_id: bizId, plan_key: "lifetime-pro" },
    },
  };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ok - ${name}`);
}

console.log("Creem billing tests");

await test("terms are exactly the confirmed founding terms", async () => {
  // 2027-01-01: founding is ONLY $499 yr1 -> $59/mo + $999 Lifetime.
  assert.equal(FOUNDING_TERMS.plans["founding-499"].priceCents, 49900);
  assert.equal(FOUNDING_TERMS.plans["founding-499"].thenPriceCents, 5900);
  assert.equal(FOUNDING_TERMS.plans["founding-499"].plan, "growth"); // $499->$59 = Growth (2027-01-01)
  assert.equal(FOUNDING_TERMS.plans["founding-starter"], undefined);
  assert.equal(FOUNDING_TERMS.plans["founding-pro"], undefined);
  assert.equal(FOUNDING_TERMS.plans["lifetime-pro"].priceCents, 99900);
  assert.equal(FOUNDING_TERMS.plans["lifetime-pro"].plan, "growth"); // Lifetime = Growth incl. Lead Saver (2027-01-01)
  assert.equal(FOUNDING_TERMS.trialDays, 14); // regular plans
  assert.equal(FOUNDING_TERMS.foundingTrialDays, 0); // founding: no trial, charged today
  assert.equal(FOUNDING_TERMS.lifetimeSpotCap, 10);
});

await test("launch tiers: $49/$99/$199, annual 2 months free, founding separate", async () => {
  const P = FOUNDING_TERMS.plans;
  assert.equal(P.starter.priceCents, 4900);
  assert.equal(P.pro.priceCents, 9900);
  assert.equal(P.growth.priceCents, 19900);
  assert.equal(P.growth.plan, "growth");
  assert.equal(P["starter-annual"].priceCents, 49000);
  assert.equal(P["pro-annual"].priceCents, 99000);
  assert.equal(P["growth-annual"].priceCents, 199000);
  for (const k of ["starter","pro","growth"]) {
    assert.equal(P[k+"-annual"].priceCents, P[k].priceCents * 10); // 2 months free
    assert.equal(P[k].billingType, "recurring");
  }
  assert.equal(P["founding-499"].publicPriceCents, 19900); // Growth launch price
});

await test("growth-annual checkout maps to its Creem product", async () => {
  const db = makeDb(); const biz = seedBusiness(db, 1);
  let seenBody = null;
  const fetchFn = async (url, init) => { seenBody = JSON.parse(init.body);
    return Response.json({ id: "ch_g", checkout_url: "https://checkout.creem.io/ch_g" }); };
  const res = await createCheckout(makeEnv(db),
    { user: { id: "user-1", email: "owner1@example.test" }, business: biz, planKey: "growth-annual" },
    { fetchFn });
  assert.equal(res.status, 200);
  assert.equal(seenBody.product_id, "prod_launch_growth_annual");
  assert.equal(seenBody.metadata.plan_key, "growth-annual");
});

await test("happy path: lifetime checkout grants Growth (incl. Lead Saver) + spot 1", async () => {
  const db = makeDb(); const env = makeEnv(db); seedBusiness(db, 1);
  const res = await handleCreemWebhook(signedRequest(lifetimeCheckoutEvent("biz-1", "evt_1", "ord_1")), env);
  assert.equal(res.status, 200);
  const biz = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-1'").get();
  assert.equal(biz.plan, "growth"); // Lifetime = Growth incl. Lead Saver (2027-01-01)
  assert.equal(biz.billing_status, "lifetime");
  assert.equal(biz.founding_lifetime, 1);
  assert.equal(await lifetimeSpotsRemaining(env), 9);
});

await test("duplicate signed event is idempotent (same id, then manual resend new id)", async () => {
  const db = makeDb(); const env = makeEnv(db); seedBusiness(db, 1);
  const evt = lifetimeCheckoutEvent("biz-1", "evt_dup", "ord_dup");
  await handleCreemWebhook(signedRequest(evt), env);
  const again = await handleCreemWebhook(signedRequest(evt), env);
  assert.deepEqual(await again.json(), { ok: true, duplicate: true });
  // Manual dashboard resend: new event id, same order -> still duplicate.
  const resent = lifetimeCheckoutEvent("biz-1", "evt_resent_new_id", "ord_dup");
  const res2 = await handleCreemWebhook(signedRequest(resent), env);
  assert.deepEqual(await res2.json(), { ok: true, duplicate: true });
  const claimed = db.sqlite.prepare(
    "SELECT COUNT(*) n FROM founding_lifetime_spot WHERE status='claimed'").get();
  assert.equal(claimed.n, 1, "exactly one spot consumed");
  const events = db.sqlite.prepare("SELECT COUNT(*) n FROM billing_event").get();
  assert.equal(events.n, 1, "exactly one ledger row");
});

await test("invalid signature changes nothing at all", async () => {
  const db = makeDb(); const env = makeEnv(db); seedBusiness(db, 1);
  const res = await handleCreemWebhook(
    signedRequest(lifetimeCheckoutEvent("biz-1", "evt_bad", "ord_bad"), "wrong_secret"), env);
  assert.equal(res.status, 401);
  const biz = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-1'").get();
  assert.equal(biz.plan, "trial");
  assert.equal(biz.founding_lifetime, 0);
  assert.equal(db.sqlite.prepare("SELECT COUNT(*) n FROM billing_event").get().n, 0);
  assert.equal(await lifetimeSpotsRemaining(env), 10);
  assert.equal(await verifyCreemSignature("x", null, SECRET), false);
});

await test("cap: 10 claims succeed, 11th is waitlisted + refund-due, no entitlement", async () => {
  const db = makeDb(); const env = makeEnv(db);
  for (let i = 1; i <= 11; i++) seedBusiness(db, i);
  for (let i = 1; i <= 11; i++) {
    const res = await handleCreemWebhook(
      signedRequest(lifetimeCheckoutEvent(`biz-${i}`, `evt_${i}`, `ord_${i}`)), env);
    assert.equal(res.status, 200);
  }
  const claimed = db.sqlite.prepare(
    "SELECT COUNT(*) n FROM founding_lifetime_spot WHERE status='claimed'").get();
  assert.equal(claimed.n, 10);
  const eleventh = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-11'").get();
  assert.equal(eleventh.founding_lifetime, 0);
  assert.equal(eleventh.billing_status, "lifetime_waitlisted_refund_due");
  assert.equal(
    db.sqlite.prepare("SELECT COUNT(*) n FROM founding_lifetime_waitlist WHERE business_id='biz-11'").get().n, 1);
  assert.equal(await lifetimeSpotsRemaining(env), 0);
});

await test("concurrent claims for the last spot: exactly one wins", async () => {
  const db = makeDb(); const env = makeEnv(db);
  for (let i = 1; i <= 12; i++) seedBusiness(db, i);
  for (let i = 1; i <= 9; i++) await claimLifetimeSpot(env, `biz-${i}`, `ord_${i}`);
  // Two racers, one spot left (plus a third for good measure).
  const results = await Promise.all([
    claimLifetimeSpot(env, "biz-10", "ord_10"),
    claimLifetimeSpot(env, "biz-11", "ord_11"),
    claimLifetimeSpot(env, "biz-12", "ord_12"),
  ]);
  assert.equal(results.filter((r) => r !== null).length, 1, "exactly one winner");
  assert.equal(results.find((r) => r !== null), 10);
});

await test("reservation blocks an 11th checkout before money is taken", async () => {
  const db = makeDb(); const env = makeEnv(db);
  for (let i = 1; i <= 11; i++) seedBusiness(db, i);
  for (let i = 1; i <= 10; i++) {
    assert.notEqual(await reserveLifetimeSpot(env, `biz-${i}`), null);
  }
  assert.equal(await reserveLifetimeSpot(env, "biz-11"), null);
  // Idempotent re-reserve for an existing holder returns the same spot.
  const again = await reserveLifetimeSpot(env, "biz-1");
  assert.equal(again, 1);
});

await test("regular subscription trialing -> paid -> canceled lifecycle + 14-day trial", async () => {
  const db = makeDb(); const env = makeEnv(db); seedBusiness(db, 1);
  const sub = (eventType, id, extra = {}) => ({
    id, eventType,
    object: {
      id: "sub_1", product: { id: "prod_launch_pro" }, customer: { id: "cust_1" },
      metadata: { business_id: "biz-1", plan_key: "pro" }, ...extra,
    },
  });
  await handleCreemWebhook(signedRequest(sub("subscription.trialing", "evt_t")), env);
  let biz = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-1'").get();
  assert.equal(biz.plan, "pro");
  assert.equal(biz.billing_status, "trialing");
  assert.equal(biz.plan_price_cents, 9900);
  const trialDays = Math.round((biz.trial_ends_at - Date.now()) / 864e5);
  assert.equal(trialDays, 14);

  await handleCreemWebhook(signedRequest(sub("subscription.paid", "evt_p",
    { last_transaction: { id: "txn_1" } })), env);
  biz = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-1'").get();
  assert.equal(biz.billing_status, "active");

  await handleCreemWebhook(signedRequest(sub("subscription.canceled", "evt_c")), env);
  biz = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-1'").get();
  assert.equal(biz.billing_status, "canceled");
  assert.equal(biz.plan, "trial");
});

await test("checkout creation: test-mode URL, metadata, founding price; live gate holds", async () => {
  const db = makeDb(); const biz = seedBusiness(db, 1);
  let seenUrl = null; let seenBody = null;
  const fetchFn = async (url, init) => {
    seenUrl = url; seenBody = JSON.parse(init.body);
    assert.equal(init.headers["x-api-key"], "creem_test_dummy");
    return Response.json({ id: "ch_1", checkout_url: "https://checkout.creem.io/ch_1", discount: { discountCode: "FOUNDING59TEST", amount: 44100, duration: "forever" } });
  };
  const env = makeEnv(db);
  const res = await createCheckout(env,
    { user: { id: "user-1", email: "owner1@example.test" }, business: biz, planKey: "founding-499" },
    { fetchFn });
  assert.equal(res.status, 200);
  assert.equal(seenUrl, "https://test-api.creem.io/v1/checkouts");
  assert.equal(seenBody.product_id, "prod_founding_499");
  assert.equal(seenBody.metadata.business_id, "biz-1");
  assert.equal(seenBody.metadata.plan_key, "founding-499");
  assert.equal(seenBody.discount_code, "FOUNDING59TEST");

  // Live key without owner approval: refused before any Creem call.
  const liveEnv = makeEnv(db, { CREEM_API_KEY: "creem_live_dummy" });
  let called = false;
  const res2 = await createCheckout(liveEnv,
    { user: { id: "user-1", email: "owner1@example.test" }, business: biz, planKey: "founding-499" },
    { fetchFn: async () => { called = true; return Response.json({}); } });
  assert.equal(res2.status, 503);
  assert.equal(called, false);
});

await test("amount mismatch on lifetime order grants nothing", async () => {
  const db = makeDb(); const env = makeEnv(db); seedBusiness(db, 1);
  const evt = lifetimeCheckoutEvent("biz-1", "evt_amt", "ord_amt");
  evt.object.order.amount = 59900; // old $599 price must never grant
  const res = await handleCreemWebhook(signedRequest(evt), env);
  assert.equal((await res.json()).result, "ignored:amount-mismatch");
  assert.equal(await lifetimeSpotsRemaining(env), 10);
});

await test("founding-499 checkout disabled gracefully until Creem product set", async () => {
  const db = makeDb(); const biz = seedBusiness(db, 1);
  const env = makeEnv(db, { CREEM_PRODUCT_FOUNDING_499: undefined });
  let called = false;
  const res = await createCheckout(env,
    { user: { id: "user-1", email: "owner1@example.test" }, business: biz, planKey: "founding-499" },
    { fetchFn: async () => { called = true; return Response.json({}); } });
  assert.equal(res.status, 503);
  assert.equal(called, false);
  const body = await res.json();
  assert.equal(body.notConfigured, true);
  assert.match(body.error, /opening shortly/);
  // Existing checkout unaffected by the missing founding product.
  const res2 = await createCheckout(env,
    { user: { id: "user-1", email: "owner1@example.test" }, business: biz, planKey: "pro" },
    { fetchFn: async () => Response.json({ id: "ch_p", checkout_url: "https://checkout.creem.io/ch_p" }) });
  assert.equal(res2.status, 200);
});

await test("legacy founding $49 webhook still grants (grandfathered)", async () => {
  const db = makeDb(); const env = makeEnv(db); seedBusiness(db, 1);
  const evt = {
    id: "evt_legacy", eventType: "subscription.paid",
    object: {
      id: "sub_legacy", product: { id: "prod_pro" },
      customer: { id: "cust_legacy" },
      last_transaction: { id: "txn_legacy" },
      metadata: { business_id: "biz-1", plan_key: "founding-pro" },
    },
  };
  const res = await handleCreemWebhook(signedRequest(evt), env);
  assert.equal(res.status, 200);
  const biz = db.sqlite.prepare("SELECT * FROM business WHERE id='biz-1'").get();
  assert.equal(biz.plan, "pro");
  assert.equal(biz.billing_status, "active");
  assert.equal(biz.billing_plan_key, "founding-pro");
  assert.equal(biz.plan_price_cents, 4900);
});


await test("founding-499 guard: no discount code env = no checkout; missing discount in session = abort", async () => {
  const db = makeDb(); const biz = seedBusiness(db, 1);
  let called=false;
  const env1 = makeEnv(db, { CREEM_FOUNDING_499_DISCOUNT_CODE: undefined });
  const r1 = await createCheckout(env1,{user:{id:"user-1",email:"o@example.test"},business:biz,planKey:"founding-499"},{fetchFn:async()=>{called=true;return Response.json({});}});
  assert.equal(r1.status,503); assert.equal(called,false);
  const env2 = makeEnv(db);
  const r2 = await createCheckout(env2,{user:{id:"user-1",email:"o@example.test"},business:biz,planKey:"founding-499"},{fetchFn:async()=>Response.json({id:"ch_x",checkout_url:"https://checkout.creem.io/ch_x"})});
  assert.equal(r2.status,502);
  assert.equal((await r2.json()).discountGuard,true);
});

console.log(`\nAll ${passed} billing tests passed.`);
