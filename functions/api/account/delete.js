/* POST /api/account/delete — permanently remove the account:
   sessions, app state, AI logs, subscriptions and the user row. */

import { json, requireUser, destroySession, clearedCookie } from "../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const { user, res } = await requireUser(env, request);
  if (!user) return res;

  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM app_states WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM ai_log WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM subscriptions WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
  ]);

  return new Response(JSON.stringify({ ok: true, deleted: user.id }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": clearedCookie(),
    },
  });
}
