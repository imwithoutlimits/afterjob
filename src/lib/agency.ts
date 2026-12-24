import type { Env } from "../auth";

/**
 * Google Agency Group ID — the 10-digit ID owners paste into Google
 * Business Profile Manager to add AfterJob as their agency/group.
 * Single source: admin-set value in D1 app_config wins, else the
 * GOOGLE_AGENCY_GROUP_ID Worker var. Unset/invalid -> null, and the UI
 * shows "ID coming soon" instead of a broken copy button.
 */
export const AGENCY_CONFIG_KEY = "google_agency_group_id";

export function validAgencyGroupId(v: unknown): string | null {
  const s = String(v ?? "").replace(/[\s-]/g, "");
  return /^\d{10}$/.test(s) ? s : null;
}

export async function resolveAgencyGroupId(env: Env): Promise<string | null> {
  try {
    const row = await env.DB.prepare("SELECT value FROM app_config WHERE key = ?")
      .bind(AGENCY_CONFIG_KEY)
      .first<{ value: string }>();
    const fromDb = validAgencyGroupId(row?.value);
    if (fromDb) return fromDb;
  } catch {
    /* app_config not migrated yet — fall through to env */
  }
  return validAgencyGroupId(env.GOOGLE_AGENCY_GROUP_ID);
}

export async function setAgencyGroupId(env: Env, raw: unknown): Promise<string | null> {
  const id = validAgencyGroupId(raw);
  if (!id) return null;
  await env.DB.prepare(
    `INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).bind(AGENCY_CONFIG_KEY, id, Date.now()).run();
  return id;
}
