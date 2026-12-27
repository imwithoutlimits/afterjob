import assert from "node:assert";
import { planTier, planAllows, planAllowsPro, planAllowsLeadSaver } from "./.build/entitlement.mjs";
const now = 1_800_000_000_000;
const starter = { plan: "starter" }, pro = { plan: "pro" }, growth = { plan: "growth" };
const lifetime = { plan: "pro", founding_lifetime: 1, billing_plan_key: "lifetime-pro" };
const foundingStarter = { plan: "starter", billing_plan_key: "founding-starter" };
const trial = { plan: "trial", trial_ends_at: now + 1000 };
const expired = { plan: "trial", trial_ends_at: now - 1000 };
assert.equal(planTier(starter, now), 1); assert.equal(planTier(pro, now), 2);
assert.equal(planTier(growth, now), 3); assert.equal(planTier(lifetime, now), 3); // $999 Lifetime = Growth
assert.equal(planTier(trial, now), 3); assert.equal(planTier(expired, now), 0);
assert.ok(planAllows(starter, now) && !planAllows(expired, now));
// The audit gap: Starter must NOT unlock Pro features.
assert.ok(!planAllowsPro(starter, now) && !planAllowsPro(foundingStarter, now));
assert.ok(planAllowsPro(pro, now) && planAllowsPro(growth, now) && planAllowsPro(lifetime, now) && planAllowsPro(trial, now));
// Lead Saver: Growth incl. Lifetime, trial, founding $29/$49 add-on; never regular Starter/Pro.
assert.ok(planAllowsLeadSaver(growth, now) && planAllowsLeadSaver(trial, now));
assert.ok(planAllowsLeadSaver(foundingStarter, now) && planAllowsLeadSaver(lifetime, now));
assert.ok(!planAllowsLeadSaver(starter, now) && !planAllowsLeadSaver(pro, now) && !planAllowsLeadSaver(expired, now));
console.log("entitlement tests passed");
