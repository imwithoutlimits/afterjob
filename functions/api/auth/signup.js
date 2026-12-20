/* POST /api/auth/signup — create an account + session (14-day trial).
   The client immediately syncs its seeded industry state via PUT /api/state. */

import { json, validEmail, normalizeEmail, randomHex, hashPassword, createSession, sessionCookie } from "../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid JSON body." }, 400); }

  const name = String(body.name || "").trim().slice(0, 80);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");

  if (!validEmail(email)) return json({ error: "Enter a valid email address." }, 400);
  if (password.length < 8) return json({ error: "Password needs at least 8 characters." }, 400);

  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (existing) return json({ error: "An account with this email already exists. Log in instead." }, 409);

  const id = crypto.randomUUID();
  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  const now = Date.now();
  const trialEnds = now + 14 * 24 * 3600 * 1000;

  await env.DB.prepare(
    `INSERT INTO users (id, email, password_hash, salt, name, plan, trial_ends, industry, company, city, phone, created_at)
     VALUES (?, ?, ?, ?, ?, 'trial', ?, NULL, '', '', '', ?)`
  ).bind(id, email, hash, salt, name || email.split("@")[0], trialEnds, now).run();

  const token = await createSession(env, id);
  return new Response(JSON.stringify({
    user: { id, email, name: name || email.split("@")[0], plan: "trial", trialEnds },
  }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": sessionCookie(token),
    },
  });
}
