import assert from "node:assert";
import {
  b64urlEncode, b64urlDecode, parseSubscription, vapidConfigured,
  encryptPayload, sendPush, notifyLowReview,
} from "./.build/push.mjs";

// --- graceful when VAPID unset/malformed ---
assert.equal(vapidConfigured({}), false);
assert.equal(vapidConfigured({ VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "y", VAPID_SUBJECT: "mailto:a@b.c" }), false);

// --- subscription validation ---
assert.equal(parseSubscription(null), null);
assert.equal(parseSubscription({ endpoint: "http://x.example/p", keys: { p256dh: "AA", auth: "AA" } }), null);
assert.equal(parseSubscription({ endpoint: "https://x.example/p", keys: { p256dh: "AA", auth: "AA" } }), null);

// Generate a UA keypair (the "browser") + auth secret, and a VAPID pair.
const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const uaPub = new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey));
const authSecret = crypto.getRandomValues(new Uint8Array(16));
const sub = {
  endpoint: "https://push.example.com/send/abc",
  keys: { p256dh: b64urlEncode(uaPub), auth: b64urlEncode(authSecret) },
};
assert.deepEqual(parseSubscription({ subscription: sub }), sub);

const vapid = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const vapidPub = new Uint8Array(await crypto.subtle.exportKey("raw", vapid.publicKey));
const vapidJwk = await crypto.subtle.exportKey("jwk", vapid.privateKey);
const env = {
  VAPID_PUBLIC_KEY: b64urlEncode(vapidPub),
  VAPID_PRIVATE_KEY: vapidJwk.d,
  VAPID_SUBJECT: "mailto:support@useafterjob.app",
};
assert.equal(vapidConfigured(env), true);

// --- RFC 8291 roundtrip: decrypt what encryptPayload produced ---
const payload = JSON.stringify({ title: "1★ new review", body: "Cold food", url: "/#/app/inbox" });
const body = await encryptPayload(sub, payload);
const salt = body.slice(0, 16);
const idlen = body[20];
const asPub = body.slice(21, 21 + idlen);
const cipher = body.slice(21 + idlen);
const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
const te = (s) => new TextEncoder().encode(s);
const concat = (...ps) => { const o = new Uint8Array(ps.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of ps) { o.set(p, i); i += p.length; } return o; };
async function hkdf(ikm, salt2, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt2, info }, k, len * 8));
}
const ikm = await hkdf(secret, authSecret, concat(te("WebPush: info\0"), uaPub, asPub), 32);
const cek = await hkdf(ikm, salt, te("Content-Encoding: aes128gcm\0"), 16);
const nonce = await hkdf(ikm, salt, te("Content-Encoding: nonce\0"), 12);
const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, aes, cipher));
assert.equal(plain[plain.length - 1], 2); // last-record delimiter
assert.equal(new TextDecoder().decode(plain.slice(0, -1)), payload);

// --- sendPush: VAPID header shape + JWT verifies with the public key ---
let seen = null;
const okFetch = async (url, init) => { seen = { url, init }; return new Response(null, { status: 201 }); };
const out = await sendPush(env, sub, { title: "t", body: "b", url: "/#/app/inbox" }, okFetch);
assert.deepEqual(out, { ok: true, status: 201, gone: false });
assert.equal(seen.init.headers["Content-Encoding"], "aes128gcm");
const m = seen.init.headers.Authorization.match(/^vapid t=([\w-]+\.[\w-]+\.[\w-]+), k=([\w-]+)$/);
assert.ok(m, "vapid auth header");
assert.equal(m[2], env.VAPID_PUBLIC_KEY);
const [h, p, s] = m[1].split(".");
assert.equal(JSON.parse(new TextDecoder().decode(b64urlDecode(p))).aud, "https://push.example.com");
assert.ok(await crypto.subtle.verify(
  { name: "ECDSA", hash: "SHA-256" }, vapid.publicKey, b64urlDecode(s), te(`${h}.${p}`),
));
// Unset keys => clean no-op, fetch never called.
let called = false;
const noop = await sendPush({}, sub, { title: "t", body: "b", url: "/" }, async () => { called = true; });
assert.deepEqual(noop, { ok: false, status: 0, gone: false });
assert.equal(called, false);

// --- notifyLowReview gating: rating, plan, mute, then real send + prune ---
function fakeDb({ notifyPush = 1, subs = [sub] } = {}) {
  const deleted = [];
  return {
    deleted,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() { return sql.includes("settings") ? { notify_push: notifyPush } : null; },
            async all() { return { results: subs.map((x) => ({ endpoint: x.endpoint, p256dh: x.keys.p256dh, auth: x.keys.auth })) }; },
            async run() { if (sql.startsWith("DELETE")) deleted.push(args[0]); return {}; },
          };
        },
      };
    },
  };
}
const pro = { id: "biz1", plan: "pro" };
const starter = { id: "biz1", plan: "starter" };
const low = { id: "rv1", rating: 2, author: "Dana", text: "Late again" };
assert.equal((await notifyLowReview({ ...env, DB: fakeDb() }, pro, { ...low, rating: 5 }, okFetch)).skipped, "rating");
assert.equal((await notifyLowReview({ ...env, DB: fakeDb() }, starter, low, okFetch)).skipped, "plan");
assert.equal((await notifyLowReview({ ...env, DB: fakeDb({ notifyPush: 0 }) }, pro, low, okFetch)).skipped, "muted");
assert.equal((await notifyLowReview({ DB: fakeDb() }, pro, low, okFetch)).skipped, "vapid-unset");
const sent = await notifyLowReview({ ...env, DB: fakeDb() }, pro, low, okFetch);
assert.equal(sent.sent, 1);
const db410 = fakeDb();
const gone = await notifyLowReview({ ...env, DB: db410 }, pro, low,
  async () => new Response(null, { status: 410 }));
assert.equal(gone.pruned, 1);
assert.deepEqual(db410.deleted, [sub.endpoint]);

console.log("push tests passed");
