/** Same rule as src/ai.ts planAllowsAI: paid plan, founding lifetime, or live trial. */
export function planAllows(business: Record<string, unknown>, now: number): boolean {
  if (business.founding_lifetime) return true;
  const plan = String(business.plan || "trial");
  if (plan === "starter" || plan === "pro" || plan === "growth") return true;
  return typeof business.trial_ends_at === "number" && business.trial_ends_at > now;
}
