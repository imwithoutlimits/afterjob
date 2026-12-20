/* GET /api/auth/me — the signed-in user's billing-relevant profile. */

import { json, getSessionUser } from "../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const user = await getSessionUser(env, request);
  if (!user) return json({ user: null }, 401);
  return json({ user });
}
