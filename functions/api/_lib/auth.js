/* AfterJob — shared auth helpers for the Pages Functions backend.
   Zero-dependency: WebCrypto PBKDF2 password hashing + D1 sessions
   in HttpOnly cookies. */

export const COOKIE_NAME = "aj_session";
export const SESSION_TTL_S = 60 * 60 * 24 * 30; // 30 days

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/* ---------- hex/bytes helpers ---------- */

export function bufToHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBuf(hex) {
  const clean = (hex || "").replace(/[^0-9a-f]/gi, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

export function randomHex(bytes = 16) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return bufToHex(b);
}

/* ---------- passwords (PBKDF2-SHA256, 120k iterations) ---------- */

export async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBuf(saltHex), iterations: 120000 },
    keyMaterial,
    256
  );
  return bufToHex(bits);
}

export async function verifyPassword(password, saltHex, expectedHash) {
  const hash = await hashPassword(password, saltHex);
  // constant-time-ish compare
  if (hash.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  return diff === 0;
}

/* ---------- tokens + cookies ---------- */

export function newSessionToken() {
  return randomHex(32);
}

export async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return bufToHex(digest);
}

export function sessionCookie(token, maxAgeS = SESSION_TTL_S) {
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAgeS}`;
}

export function clearedCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

/* ---------- session lookup ---------- */

export async function createSession(env, userId) {
  const token = newSessionToken();
  const expiresAt = Date.now() + SESSION_TTL_S * 1000;
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).bind(await tokenHash(token), userId, expiresAt, Date.now()).run();
  return token;
}

export async function destroySession(env, request) {
  const token = readCookie(request, COOKIE_NAME);
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await tokenHash(token)).run();
  }
}

/* Returns the user row (without secrets) for the request's session,
   or null. Sliding expiry: sessions with <20d left get extended. */
export async function getSessionUser(env, request) {
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return null;
  const hash = await tokenHash(token);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.plan, u.trial_ends, u.industry, u.company, u.city, u.phone, u.created_at,
            s.expires_at, s.token_hash
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(hash, Date.now()).first();
  if (!row) return null;

  const expiresAt = row.expires_at;
  if (expiresAt - Date.now() < (SESSION_TTL_S - 20 * 24 * 3600) * 1000) {
    const newExpires = Date.now() + SESSION_TTL_S * 1000;
    await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").bind(newExpires, hash).run();
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    plan: row.plan,
    trialEnds: row.trial_ends,
    industry: row.industry,
    company: row.company,
    city: row.city,
    phone: row.phone,
    createdAt: row.created_at,
    sessionExpiresAt: expiresAt,
  };
}

/* Guard for endpoints: returns { user } or a 401 Response. */
export async function requireUser(env, request) {
  const user = await getSessionUser(env, request);
  if (!user) return { user: null, res: json({ error: "Not signed in." }, 401) };
  return { user, res: null };
}

/* Effective plan check for gated actions (AI drafts). */
export function planAllowsAI(user) {
  const plan = user.plan || "trial";
  if (plan === "starter" || plan === "pro") return true;
  if (plan === "trial") return Date.now() <= (user.trialEnds || 0);
  return false;
}

/* ---------- misc ---------- */

export function validEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}
