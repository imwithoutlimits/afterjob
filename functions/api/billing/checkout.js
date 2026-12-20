/* POST /api/billing/checkout — create a Creem.io checkout session for a
   plan switch (Starter/Pro × monthly/annual) and redirect the browser.
   The webhook (POST /api/billing/webhook) does the authoritative
   plan change when Creem confirms payment. */

import { json, requireUser } from "../_lib/auth.js";
import { createCheckout, productFor } from "../_lib/creem.js";

export async function onRequestPost({ request, env }) {
  const { user, res } = await requireUser(env, request);
  if (!user) return res;

  if (!env.CREEM_API_KEY) {
    return json({ error: "Billing is not configured yet (CREEM_API_KEY missing — see docs/SETUP-CLOUDFLARE.md).", code: "billing-not-configured" }, 503);
  }

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid JSON body." }, 400); }

  const plan = body.plan === "starter" || body.plan === "pro" ? body.plan : null;
  const cycle = body.cycle === "annual" ? "annual" : "monthly";
  if (!plan) return json({ error: "plan must be 'starter' or 'pro'." }, 400);

  const productId = productFor(env, plan, cycle);
  if (!productId) {
    return json({ error: `No Creem product configured for ${plan} ${cycle}. Create the products in your Creem dashboard and set the CREEM_PRODUCT_* variables.`, code: "product-missing" }, 503);
  }

  const origin = new URL(request.url).origin;
  const successUrl = `${origin}/#/app/settings/billing`;
  const metadata = { userId: user.id, plan, cycle, product: `afterjob-${plan}-${cycle}` };

  try {
    const checkout = await createCheckout(env, {
      productId,
      successUrl,
      requestId: user.id,
      email: user.email,
      metadata,
    });

    await env.DB.prepare(
      `INSERT INTO subscriptions (id, user_id, creem_checkout_id, creem_customer_id, creem_subscription_id, product_id, plan, cycle, status, current_period_end, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, 'checkout_pending', NULL, ?, ?)`
    ).bind(crypto.randomUUID(), user.id, checkout.id, productId, plan, cycle, Date.now(), Date.now()).run();

    return json({ url: checkout.checkout_url, checkoutId: checkout.id });
  } catch (err) {
    return json({ error: err.message || "Could not create checkout." }, 502);
  }
}
