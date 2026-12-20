/* /api/state — the app's full state blob (reviews, settings, user
   profile fields) synced from the client. Last-write-wins with a
   freshness check: a PUT that started from stale data gets a 409
   carrying the server copy. Profile fields (company/industry/city/
   phone) are mirrored into the users table so billing + AI stay
   in sync with what the visitor picked on onboarding. */

import { json, requireUser } from "./_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const { user, res } = await requireUser(env, request);
  if (!user) return res;
  const row = await env.DB.prepare("SELECT data, updated_at FROM app_states WHERE user_id = ?").bind(user.id).first();
  if (!row) return json({ empty: true });
  return json({ data: JSON.parse(row.data), updatedAt: row.updated_at });
}

export async function onRequestPut({ request, env }) {
  const { user, res } = await requireUser(env, request);
  if (!user) return res;

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid JSON body." }, 400); }
  if (!body || !body.data || body.data.v !== 1) return json({ error: "State payload must be { data: {v:1, …} }." }, 400);

  const existing = await env.DB.prepare("SELECT updated_at FROM app_states WHERE user_id = ?").bind(user.id).first();
  const clientUpdatedAt = Number(body.clientUpdatedAt) || 0;

  // freshness check: reject if the server copy changed after the client pulled it
  if (existing && clientUpdatedAt && existing.updated_at > clientUpdatedAt + 15000) {
    const server = await env.DB.prepare("SELECT data, updated_at FROM app_states WHERE user_id = ?").bind(user.id).first();
    return json({ error: "State is stale — server has a newer copy.", data: JSON.parse(server.data), updatedAt: server.updated_at }, 409);
  }

  const now = Date.now();
  const dataStr = JSON.stringify(body.data);

  // mirror profile fields into users for billing/AI consistency
  const u = body.data.user || {};
  if (u.company || u.industry || u.city || u.phone) {
    await env.DB.prepare(
      "UPDATE users SET company = COALESCE(?, company), industry = COALESCE(?, industry), city = COALESCE(?, city), phone = COALESCE(?, phone) WHERE id = ?"
    ).bind(u.company || null, u.industry || null, u.city || null, u.phone || null, user.id).run();
  }

  if (existing) {
    await env.DB.prepare("UPDATE app_states SET data = ?, updated_at = ? WHERE user_id = ?").bind(dataStr, now, user.id).run();
  } else {
    await env.DB.prepare("INSERT INTO app_states (user_id, data, updated_at) VALUES (?, ?, ?)").bind(user.id, dataStr, now).run();
  }
  return json({ ok: true, updatedAt: now });
}
