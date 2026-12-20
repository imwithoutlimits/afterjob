/* AfterJob — Creem.io integration (merchant-of-record payments).
   Checkout creation: POST {CREEM_API_BASE}/v1/checkouts with the
   x-api-key header. Webhook verification: HMAC-SHA256 hex digest
   of the raw request body, keyed by CREEM_WEBHOOK_SECRET, sent in
   the `creem-signature` header (per docs.creem.io). */

import { bufToHex } from "./auth.js";

export function apiBase(env) {
  return env.CREEM_API_BASE || "https://api.creem.io"; // test mode: https://test-api.creem.io
}

export function productFor(env, plan, cycle) {
  const key = `CREEM_PRODUCT_${String(plan).toUpperCase()}_${String(cycle).toUpperCase()}`;
  return env[key] || null;
}

export async function createCheckout(env, { productId, successUrl, requestId, email, metadata }) {
  const res = await fetch(`${apiBase(env)}/v1/checkouts`, {
    method: "POST",
    headers: { "x-api-key": env.CREEM_API_KEY || "", "Content-Type": "application/json" },
    body: JSON.stringify({
      product_id: productId,
      request_id: requestId || undefined,
      success_url: successUrl || undefined,
      customer: email ? { email } : undefined,
      metadata: metadata || undefined,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.checkout_url) {
    const message = (data && (data.message || data.error)) || `Creem checkout failed (${res.status})`;
    throw new Error(message);
  }
  return data; // { id, checkout_url, product_id, status }
}

export async function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader || !secret) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = bufToHex(mac);
  // constant-time compare
  if (expected.length !== signatureHeader.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signatureHeader.charCodeAt(i);
  return diff === 0;
}

/* Map a webhook object to our plan, preferring the metadata we set
   at checkout time, falling back to product-id mapping. */
export function resolvePlan(env, obj) {
  const meta = (obj && obj.metadata) || {};
  if (meta.plan === "starter" || meta.plan === "pro") return meta.plan;
  const productId = (obj && obj.product && obj.product.id) || obj.product_id || "";
  for (const plan of ["starter", "pro"]) {
    for (const cycle of ["MONTHLY", "ANNUAL"]) {
      if (productId && env[`CREEM_PRODUCT_${plan.toUpperCase()}_${cycle}`] === productId) return plan;
    }
  }
  return null;
}

export function resolveCycle(obj) {
  const meta = (obj && obj.metadata) || {};
  if (meta.cycle === "annual" || meta.cycle === "monthly") return meta.cycle;
  return null;
}

export function extractMetaUserId(obj) {
  const meta = (obj && obj.metadata) || {};
  return meta.userId || null;
}
