/**
 * Tier entitlements. Starter protects reputation, Pro grows reviews,
 * Growth recovers leads (Lead Saver). Founding $999 Lifetime = Growth
 * in full, Lead Saver included, one location, fair-use (Abayomi,
 * confirmed 2027-01-01) — it is NOT Pro-only and Lead Saver is not an
 * add-on for lifetime holders. Founding $499/yr1 -> $59/mo = Growth too.
 * Both founding doors are Growth incl. Lead Saver; they differ only
 * in payment shape, never sold against each other.
 * Live trial keeps full access (promised on the pricing page).
 *
 * PR #37 coordination: that branch's planTier mapped lifetime to Pro
 * (tier 2) with Lead Saver as a founding add-on. Whichever PR merges
 * second must keep the mapping below (lifetime = tier 3); do not
 * reintroduce the Pro-only lifetime gate.
 */
export type Tier = 0 | 1 | 2 | 3; // none | starter | pro | growth

export function planTier(business: Record<string, unknown>, now: number): Tier {
  if (business.founding_lifetime) return 3;
  if (String(business.billing_plan_key || "") === "founding-499") return 3;
  const plan = String(business.plan || "trial");
  if (plan === "growth") return 3;
  if (plan === "pro") return 2;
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
 * Lead Saver telephony: Growth, founding Lifetime (Growth incl. Lead
 * Saver), or live trial. Legacy grandfathered founding seats
 * ($29/$49, removed from sale 2027-01-01) keep add-on eligibility so
 * earlier promises still hold. Still needs the assigned line +
 * lead_saver_enabled switch — this only decides who may turn it on.
 */
export function planAllowsLeadSaver(business: Record<string, unknown>, now: number): boolean {
  if (planTier(business, now) >= 3) return true;
  const key = String(business.billing_plan_key || "");
  return key === "founding-starter" || key === "founding-pro";
}
