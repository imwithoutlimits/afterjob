/* POST /api/auth/logout — destroy the session + clear the cookie. */

import { json, destroySession, clearedCookie } from "../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  try { await destroySession(env, request); } catch (e) { /* session may already be gone */ }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": clearedCookie(),
    },
  });
}
