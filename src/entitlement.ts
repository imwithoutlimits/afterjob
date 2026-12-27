/**
 * Tier entitlements (2026-12-27 audit): Starter protects reputation,
 * Pro grows reviews, Growth recovers leads. Before this, planAllows was
 * boolean — any paid plan unlocked review requests, GBP post drafts and
 * Lead Saver enablement, so Starter ≈ Pro in code whatever the pricing
 * page said. Trial keeps full access (promised on the pricing page);
 * founding lifetime is Pro (review suite), never Growth telephony.
 */
export type Tier = 0 | 1 | 2 | 3; // none | starter | pro | growth

export function planTier(business: Record<string, unknown>, now: number): Tier {
  const plan = String(business.plan || "trial");
  if (plan === "growth") return 3;
  if (plan === "pro" || business.founding_lifetime) return 2;
  if (plan === "starter") return 1;
  // Live trial (incl. regular-plan card-upfront trial): full access.
  return typeof business.trial_ends_at === "number" && business.trial_ends_at > now ? 3 : 0;
}

/** Any paid plan, founding lifetime, or live trial (inbox + AI drafts). */
export function planAllows(business: Record<string, unknown>, now: number): boolean {
  return planTier(business, now) >= 1;
}

/** Pro review-growth features: automated review requests, GBP post drafts. */
export function planAllowsPro(business: Record<string, unknown>, now: number): boolean {
  return planTier(business, now) >= 2;
}

/**
 * Lead Saver telephony: Growth, live trial, or a founding seat taking it
 * as the founding add-on (still needs the manually assigned line +
 * lead_saver_enabled switch — this only decides who may turn it on).
 */
export function planAllowsLeadSaver(business: Record<string, unknown>, now: number): boolean {
  if (planTier(business, now) >= 3) return true;
  const key = String(business.billing_plan_key || "");
  return !!business.founding_lifetime || key === "founding-starter" || key === "founding-pro" || key === "lifetime-pro";
}
