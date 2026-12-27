import type { Env } from "./auth";
import { planAllowsPro } from "./entitlement";

/**
 * Real Web Push (RFC 8030 + RFC 8291 aes128gcm + RFC 8292 VAPID), no vendor.
 *
 * Secrets (Cloudflare Worker secrets, never in git — see docs/PUSH-SETUP.md):
 *   VAPID_PUBLIC_KEY   base64url uncompressed P-256 point (65 bytes)
 *   VAPID_PRIVATE_KEY  base64url raw private scalar (32 bytes)
 *   VAPID_SUBJECT      mailto:support@useafterjob.app (or https URL)
 * Unset/malformed => configured=false and every send is a clean no-op,
 * so previews and production degrade gracefully until Abayomi sets them.
 * Push is a Pro feature (Growth/trial/Lifetime=Growth included via planTier).
 */

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export function vapidConfigured(env: Env): boolean {
  return !!(
    env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT &&
    b64urlDecode(env.VAPID_PUBLIC_KEY)?.length === 65 &&
    b64urlDecode(env.VAPID_PRIVATE_KEY)?.length === 32
  );
}

export function b64urlEncode(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(s: string): Uint8Array | null {
  try {
    const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
    const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Validate a browser PushSubscription JSON. Returns null when unusable. */
export function parseSubscription(body: unknown): PushSubscriptionInput | null {
  const b = body as Record<string, any> | null;
  const sub = (b?.subscription ?? b) as Record<string, any> | null;
  if (!sub || typeof sub.endpoint !== "string") return null;
  let url: URL;
  try { url = new URL(sub.endpoint); } catch { return null; }
  if (url.protocol !== "https:" || sub.endpoint.length > 2048) return null;
  const p256dh = sub.keys?.p256dh, auth = sub.keys?.auth;
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (b64urlDecode(p256dh)?.length !== 65) return null;
  const authBytes = b64urlDecode(auth);
  if (!authBytes || authBytes.length < 16) return null;
  return { endpoint: sub.endpoint, keys: { p256dh, auth } };
}

async function vapidJwt(env: Env, endpoint: string, now = Date.now()): Promise<string> {
  const pub = b64urlDecode(env.VAPID_PUBLIC_KEY!)!;
  const jwk: JsonWebKey = {
    kty: "EC", crv: "P-256",
    x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33, 65)),
    d: env.VAPID_PRIVATE_KEY,
  };
  const key = await crypto.subtle.importKey(
    "jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  const enc = (o: unknown) => b64urlEncode(new TextEncoder().encode(JSON.stringify(o)));
  const aud = new URL(endpoint).origin;
  const unsigned = `${enc({ typ: "JWT", alg: "ES256" })}.${enc({
    aud, exp: Math.floor(now / 1000) + 12 * 60 * 60, sub: env.VAPID_SUBJECT,
  })}`;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${b64urlEncode(new Uint8Array(sig))}`;
}

async function hkdf(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, len: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", ikm as BufferSource, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, key, len * 8,
  );
  return new Uint8Array(bits);
}

const te = (s: string) => new TextEncoder().encode(s);
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** RFC 8291 aes128gcm payload encryption for one subscription. */
export async function encryptPayload(
  sub: PushSubscriptionInput, payload: string,
): Promise<Uint8Array> {
  const uaPublic = b64urlDecode(sub.keys.p256dh)!;
  const authSecret = b64urlDecode(sub.keys.auth)!;
  const eph = (await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"],
  )) as CryptoKeyPair;
  const asPublic = new Uint8Array((await crypto.subtle.exportKey("raw", eph.publicKey)) as unknown as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey(
    "raw", uaPublic as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, [],
  );
  const secret = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: uaKey } as SubtleCryptoDeriveKeyAlgorithm, eph.privateKey, 256,
  ));
  const keyInfo = concat(te("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(secret, authSecret, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, te("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(ikm, salt, te("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", cek as BufferSource, "AES-GCM", false, ["encrypt"]);
  // Single record: plaintext + 0x02 last-record delimiter (RFC 8188).
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce as BufferSource }, aesKey,
    concat(te(payload), new Uint8Array([2])) as BufferSource,
  ));
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

export interface PushPayload { title: string; body: string; url: string; tag?: string }

export async function sendPush(
  env: Env, sub: PushSubscriptionInput, payload: PushPayload,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number; gone: boolean }> {
  if (!vapidConfigured(env)) return { ok: false, status: 0, gone: false };
  const jwt = await vapidJwt(env, sub.endpoint);
  const body = await encryptPayload(sub, JSON.stringify(payload));
  const res = await fetchFn(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "high",
    },
    body: body as BodyInit,
  });
  return { ok: res.status >= 200 && res.status < 300, status: res.status, gone: res.status === 404 || res.status === 410 };
}

type Row = Record<string, unknown>;

/** Send to every stored subscription of a business; prune dead endpoints. */
export async function sendToBusiness(
  env: Env, businessId: string, payload: PushPayload,
  fetchFn: typeof fetch = fetch,
): Promise<{ sent: number; failed: number; pruned: number; skipped?: string }> {
  if (!vapidConfigured(env)) return { sent: 0, failed: 0, pruned: 0, skipped: "vapid-unset" };
  let rows: Row[];
  try {
    rows = (await env.DB.prepare(
      "SELECT endpoint, p256dh, auth FROM push_subscription WHERE business_id = ?",
    ).bind(businessId).all<Row>()).results;
  } catch {
    // Migration 0008 not applied yet (e.g. preview without D1): degrade.
    return { sent: 0, failed: 0, pruned: 0, skipped: "no-table" };
  }
  let sent = 0, failed = 0, pruned = 0;
  for (const r of rows) {
    try {
      const out = await sendPush(env, {
        endpoint: String(r.endpoint),
        keys: { p256dh: String(r.p256dh), auth: String(r.auth) },
      }, payload, fetchFn);
      if (out.ok) sent++;
      else {
        failed++;
        if (out.gone) {
          await env.DB.prepare("DELETE FROM push_subscription WHERE endpoint = ?")
            .bind(String(r.endpoint)).run();
          pruned++;
        }
      }
    } catch { failed++; }
  }
  return { sent, failed, pruned };
}

/** New ≤3★ review alert. Pro-only, respects the owner's notify_push switch. */
export async function notifyLowReview(
  env: Env, business: Row,
  review: { id: string; rating: number; author: string; text: string },
  fetchFn: typeof fetch = fetch,
): Promise<{ sent: number; failed: number; pruned: number; skipped?: string }> {
  if (review.rating > 3) return { sent: 0, failed: 0, pruned: 0, skipped: "rating" };
  if (!planAllowsPro(business, Date.now())) {
    return { sent: 0, failed: 0, pruned: 0, skipped: "plan" };
  }
  try {
    const s = await env.DB.prepare(
      "SELECT notify_push FROM settings WHERE business_id = ?",
    ).bind(String(business.id)).first<Row>();
    if (s && !s.notify_push) return { sent: 0, failed: 0, pruned: 0, skipped: "muted" };
  } catch { /* settings unreadable: still try, subscriptions gate delivery */ }
  const stars = "★".repeat(review.rating);
  return sendToBusiness(env, String(business.id), {
    title: `${stars} new review — ${review.author || "Google user"}`,
    body: (review.text || "Tap to open your inbox and approve a reply.").slice(0, 180),
    url: "/#/app/inbox",
    tag: `review-${review.id}`,
  }, fetchFn);
}
