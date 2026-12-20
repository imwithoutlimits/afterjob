/* POST /api/auth/login — email + password → session cookie. */

import { json, normalizeEmail, verifyPassword, createSession, sessionCookie } from "../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid JSON body." }, 400); }

  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (!email || !password) return json({ error: "Email and password are required." }, 400);

  const row = await env.DB.prepare("SELECT id, email, name, password_hash, salt, plan, trial_ends FROM users WHERE email = ?").bind(email).first();
  const ok = row && (await verifyPassword(password, row.salt, row.password_hash));
  if (!ok) return json({ error: "Invalid email or password." }, 401);

  const token = await createSession(env, row.id);
  return new Response(JSON.stringify({
    user: { id: row.id, email: row.email, name: row.name, plan: row.plan, trialEnds: row.trial_ends },
  }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": sessionCookie(token),
    },
  });
}
