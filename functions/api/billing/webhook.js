/* POST /api/billing/webhook — Creem.io → AfterJob.
   Verifies the `creem-signature` header (HMAC-SHA256 of the raw body,
   keyed by CREEM_WEBHOOK_SECRET), de-duplicates by event id, then
   applies the authoritative plan change:
     checkout.completed / subscription.active / subscription.paid / subscription.update
       → plan = starter|pro, subscription row updated
     subscription.canceled / subscription.scheduled_cancel
       → status canceled; access continues to the end of the paid period
     subscription.past_due / subscription.unpaid
       → status past_due; plan kept for now
     subscription.expired
       → plan back to trial (paywall), status expired
   Responds 200 to every verified request (2xx = delivered, per docs). */

import { json } from "../_lib/auth.js";
import { verifyWebhookSignature, resolvePlan, resolveCycle, extractMetaUserId } from "../_lib/creem.js";

export async function onRequestPost({ request, env }) {
  if (!env.CREEM_WEBHOOK_SECRET) {
    return json({ error: "Webhook secret not configured (CREEM_WEBHOOK_SECRET)." }, 503);
  }

  const raw = await request.text();
  const signature = request.headers.get("creem-signature") || "";
  const valid = await verifyWebhookSignature(raw, signature, env.CREEM_WEBHOOK_SECRET);
  if (!valid) return json({ error: "Invalid signature." }, 401);

  let event;
  try { event = JSON.parse(raw); } catch (e) { return json({ error: "Invalid JSON payload." }, 400); }

  const eventId = event.id || null;
  const eventType = event.eventType || "";
  const obj = event.object || {};

  // idempotency — Creem may retry deliveries
  if (eventId) {
    try {
      await env.DB.prepare("INSERT INTO webhook_events (id, event_type, received_at) VALUES (?, ?, ?)")
        .bind(eventId, eventType, Date.now()).run();
    } catch (e) {
      return json({ ok: true, duplicate: true });
    }
  }

  const plan = resolvePlan(env, obj);
  const cycle = resolveCycle(obj);
  const status = String(obj.status || "").toLowerCase();
  const subId = (obj.subscription && obj.subscription.id) || (obj.object === "subscription" ? obj.id : null) || null;
  const customerId = (obj.customer && obj.customer.id) || null;
  const productId = (obj.product && obj.product.id) || obj.product_id || null;
  const periodEndRaw = obj.current_period_end_date || null;
  const periodEnd = periodEndRaw ? Date.parse(periodEndRaw) || null : null;

  // find the user: metadata.userId first, then the paying email
  let userId = extractMetaUserId(obj);
  if (userId) {
    const exists = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first();
    if (!exists) userId = null;
  }
  if (!userId && obj.customer && obj.customer.email) {
    const byEmail = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(String(obj.customer.email).toLowerCase()).first();
    if (byEmail) userId = byEmail.id;
  }

  try {
    if (userId) {
      const planGained = eventType === "checkout.completed" || eventType === "subscription.active" ||
        eventType === "subscription.paid" || eventType === "subscription.update";
      const canceled = eventType === "subscription.canceled" || eventType === "subscription.scheduled_cancel";
      const pastDue = eventType === "subscription.past_due" || eventType === "subscription.unpaid";
      const expired = eventType === "subscription.expired";

      if (planGained && plan) {
        await env.DB.prepare("UPDATE users SET plan = ? WHERE id = ?").bind(plan, userId).run();
      } else if (expired) {
        // access genuinely over → back to an exhausted trial
        await env.DB.prepare("UPDATE users SET plan = 'trial', trial_ends = ? WHERE id = ?").bind(Date.now() - 1000, userId).run();
      }
      // canceled / past_due: keep the current plan until the period end / recovery

      if (subId) {
        const existing = await env.DB.prepare("SELECT id FROM subscriptions WHERE creem_subscription_id = ?").bind(subId).first();
        const subStatus = planGained ? "active" : canceled ? "canceled" : pastDue ? "past_due" : expired ? "expired" : status || "unknown";
        if (existing) {
          await env.DB.prepare(
            `UPDATE subscriptions SET status = ?, plan = COALESCE(?, plan), cycle = COALESCE(?, cycle),
             creem_customer_id = COALESCE(?, creem_customer_id), product_id = COALESCE(?, product_id),
             current_period_end = COALESCE(?, current_period_end), updated_at = ? WHERE id = ?`
          ).bind(subStatus, plan, cycle, customerId, productId, periodEnd, Date.now(), existing.id).run();
        } else {
          await env.DB.prepare(
            `INSERT INTO subscriptions (id, user_id, creem_checkout_id, creem_customer_id, creem_subscription_id, product_id, plan, cycle, status, current_period_end, created_at, updated_at)
             VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(crypto.randomUUID(), userId, customerId, subId, productId, plan, cycle, subStatus, periodEnd, Date.now(), Date.now()).run();
        }
      }
    }
  } catch (e) {
    // never fail a verified webhook hard — log and ack
    console.error("webhook apply error", eventType, e && e.message);
  }

  return json({ received: true, eventType });
}
