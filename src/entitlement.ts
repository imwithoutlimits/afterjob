/**
 * Tier entitlements (2026-12-27 audit): Starter protects reputation,
 * Pro grows reviews, Growth recovers leads. Before this, planAllows was
 * boolean — any paid plan unlocked review requests, GBP post drafts and
 * Lead Saver enablement, so Starter ≈ Pro in code whatever the pricing
 * page said. Trial keeps full access (promised on the pricing page);
 * $999 founding lifetime is Growth incl. Lead Saver (owner decision 2026-12-27).
 *
 * Status matters, not just plan: a canceled/paused subscription must not
 * fall back to a still-future trial_ends_at (billing.ts sets plan='trial'
 * on cancel and COALESCE keeps the old trial date), and a waitlisted
 * lifetime buyer (refund due, no spot) holds no entitlement from the
 * billing_plan_key alone.
 */
export type Tier = 0 | 1 | 2 | 3; // none | starter | pro | growth

const REGULAR_KEYS = new Set(["starter", "pro", "growth", "starter-annual", "pro-annual", "growth-annual"]);

function ms(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function planTier(business: Record<string, unknown>, now: number): Tier {
  const plan = String(business.plan || "trial");
  const status = String(business.billing_status || "");
  const key = String(business.billing_plan_key || "");
  const lifetime = business.founding_lifetime === 1 || business.founding_lifetime === true;

  // $999 Lifetime = Growth, for life. A separate subscription cancel does
  // not revoke it (billing.ts guards that too); only the flag grants it —
  // billing_plan_key='lifetime-pro' alone may be a waitlisted refund.
  if (lifetime) return 3;

  // Dead subscriptions grant nothing, whatever plan/trial dates linger.
  if (status === "canceled" || status === "paused" || status === "lifetime_waitlisted_refund_due") return 0;

  // Founding $499 first year -> $59/mo = Growth incl. Lead Saver
  // (Abayomi 2027-01-01). Creem models year one as a PAID trial, so
  // status may read "trialing" — that is paid founding, not a free
  // trial, and must grant tier 3 while the subscription is live.
  if (key === "founding-499") {
    const periodEnd499 = ms(business.current_period_end_at);
    if (status === "scheduled_cancel" && periodEnd499 !== null && periodEnd499 <= now) return 0;
    return 3;
  }

  // Regular-plan card-upfront trial: full feature access (pricing copy),
  // even though billing.ts stores plan='starter'|'pro'|'growth' while
  // trialing. Founding has NO trial, so a founding key never elevates.
  const trialEnds = ms(business.trial_ends_at);
  if (status === "trialing" && REGULAR_KEYS.has(key)) {
    return trialEnds !== null && trialEnds > now ? 3 : 0;
  }

  // Scheduled cancel: access runs to the paid period end, then stops even
  // if the subscription.canceled webhook is delayed or missed.
  const periodEnd = ms(business.current_period_end_at);
  if (status === "scheduled_cancel" && periodEnd !== null && periodEnd <= now) return 0;

  if (plan === "growth") return 3;
  if (plan === "pro") return 2;
  if (plan === "starter") return 1;
  // Pre-checkout signup trial (plan='trial'): full access until it ends.
  // Unknown/garbage plan values get nothing.
  if (plan === "trial") return trialEnds !== null && trialEnds > now ? 3 : 0;
  return 0;
}

/** Any paid plan, founding lifetime, or live trial (inbox + AI drafts). */
export function planAllows(business: Record<string, unknown>, now: number): boolean {
  return planTier(business, now) >= 1;
}

/** Pro review-growth features: automated review requests, GBP post drafts, push, SMS alerts. */
export function planAllowsPro(business: Record<string, unknown>, now: number): boolean {
  return planTier(business, now) >= 2;
}

/**
 * Lead Saver telephony: Growth (incl. $999 Lifetime), live trial, or an
 * ACTIVE founding $29/$49 seat taking it as add-on (still needs assigned
 * line + lead_saver_enabled switch — this only decides who may turn it
 * on / keep it running). A stale founding key on a canceled or downgraded
 * account grants nothing: key and plan must still match.
 */
export function planAllowsLeadSaver(business: Record<string, unknown>, now: number): boolean {
  const tier = planTier(business, now);
  if (tier >= 3) return true;
  if (tier < 1) return false;
  const key = String(business.billing_plan_key || "");
  const plan = String(business.plan || "");
  return (key === "founding-starter" && plan === "starter")
    || (key === "founding-pro" && plan === "pro");
}
