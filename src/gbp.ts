import type { Env } from "./auth";

/**
 * Google Business Profile publishing. Gated: nothing here runs unless
 * GBP_POSTING_ENABLED = "true" AND the owner has linked Google with the
 * business.manage scope. Until then the app uses copy-to-clipboard.
 *
 * UNVERIFIED against a live Google project: the Business Profile API
 * requires an approved access request, and the v4 localPosts endpoint
 * shape below should be re-checked when access is granted.
 */

type Row = Record<string, unknown>;

export const gbpPostingEnabled = (env: Env) => env.GBP_POSTING_ENABLED === "true";

export async function getGoogleAccessToken(env: Env, userId: string, now = Date.now()): Promise<string | null> {
  const acct = await env.DB.prepare(
    "SELECT id, access_token, refresh_token, access_token_expires_at FROM account WHERE user_id = ? AND provider_id = 'google' LIMIT 1",
  ).bind(userId).first<Row>();
  if (!acct) return null;
  const exp = Number(acct.access_token_expires_at || 0);
  if (acct.access_token && exp > now + 60_000) return String(acct.access_token);
  if (!acct.refresh_token || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: String(acct.refresh_token), grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;
  await env.DB.prepare("UPDATE account SET access_token = ?, access_token_expires_at = ?, updated_at = ? WHERE id = ?")
    .bind(data.access_token, now + (data.expires_in ?? 3600) * 1000, now, acct.id).run();
  return data.access_token;
}

export type PublishResult = { ok: true; externalId: string } | { ok: false; code: string; message: string };

export async function publishLocalPost(env: Env, business: Row, summary: string): Promise<PublishResult> {
  if (!gbpPostingEnabled(env)) return { ok: false, code: "posting-disabled", message: "Publishing from AfterJob is not enabled yet." };
  if (business.google_status !== "connected") return { ok: false, code: "google-not-connected", message: "Connect Google first." };
  const parent = String(business.google_location_id || "");
  if (!/^accounts\/\d+\/locations\/\d+$/.test(parent)) {
    return { ok: false, code: "location-id-format", message: "Google location is not set up for posting yet." };
  }
  const token = await getGoogleAccessToken(env, String(business.user_id));
  if (!token) return { ok: false, code: "no-google-token", message: "Google connection expired. Reconnect Google." };

  const res = await fetch(`https://mybusiness.googleapis.com/v4/${parent}/localPosts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      languageCode: "en-US", topicType: "STANDARD", summary,
      callToAction: { actionType: "CALL" },
    }),
  });
  if (!res.ok) return { ok: false, code: `google-${res.status}`, message: "Google rejected the post. Copy it and post it manually." };
  const data = (await res.json().catch(() => ({}))) as { name?: string };
  return { ok: true, externalId: String(data.name || "") };
}
