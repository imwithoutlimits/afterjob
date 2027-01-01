// Entitlement matrix: Lifetime = Growth incl. Lead Saver (2027-01-01).
import assert from "node:assert/strict";
import { planTier, planAllows, planAllowsPro, planAllowsLeadSaver } from "./.build/entitlement.mjs";
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
const now = Date.now();
t("lifetime is Growth tier 3 with Lead Saver", () => {
  const b = { founding_lifetime: 1, plan: "growth", billing_plan_key: "lifetime-pro" };
  assert.equal(planTier(b, now), 3);
  assert.equal(planAllows(b, now), true);
  assert.equal(planAllowsPro(b, now), true);
  assert.equal(planAllowsLeadSaver(b, now), true);
});
t("lifetime flag alone (legacy row, plan pro) still Growth", () => {
  const b = { founding_lifetime: 1, plan: "pro" };
  assert.equal(planTier(b, now), 3);
  assert.equal(planAllowsLeadSaver(b, now), true);
});
t("founding-499 is Growth incl. Lead Saver", () => {
  const b = { plan: "growth", billing_plan_key: "founding-499" };
  assert.equal(planTier(b, now), 3);
  assert.equal(planAllowsPro(b, now), true);
  assert.equal(planAllowsLeadSaver(b, now), true);
  // Even a stale row still labelled pro keeps Growth via plan key.
  assert.equal(planTier({ plan: "pro", billing_plan_key: "founding-499" }, now), 3);
});
t("starter/pro/growth tiers", () => {
  assert.equal(planTier({ plan: "starter" }, now), 1);
  assert.equal(planAllowsPro({ plan: "starter" }, now), false);
  assert.equal(planAllowsLeadSaver({ plan: "pro" }, now), false);
  assert.equal(planAllowsLeadSaver({ plan: "growth" }, now), true);
});
t("legacy founding keeps Lead Saver add-on eligibility", () => {
  assert.equal(planAllowsLeadSaver({ plan: "starter", billing_plan_key: "founding-starter" }, now), true);
});
t("expired trial / unpaid: nothing", () => {
  const b = { plan: "trial", trial_ends_at: now - 1 };
  assert.equal(planTier(b, now), 0);
  assert.equal(planAllows(b, now), false);
});
console.log(`\n${n} entitlement tests passed`);

t("founding-499 paid-trial status still Growth (Creem year-one model)", () => {
  const b = { plan: "growth", billing_plan_key: "founding-499", billing_status: "trialing", trial_ends_at: now + 86400000 };
  assert.equal(planTier(b, now), 3);
  assert.equal(planAllowsLeadSaver(b, now), true);
});
t("founding-499 canceled grants nothing", () => {
  assert.equal(planTier({ plan: "growth", billing_plan_key: "founding-499", billing_status: "canceled" }, now), 0);
});
t("canceled regular sub does not resurrect via future trial date", () => {
  assert.equal(planTier({ plan: "trial", billing_status: "canceled", trial_ends_at: now + 86400000 }, now), 0);
});
