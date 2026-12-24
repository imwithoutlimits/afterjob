import { hashPassword } from "better-auth/crypto";
import type { Env } from "./auth";

/**
 * TEMPORARY one-time admin password reset (2026-12-25).
 *
 * Why this exists: the owner account below was locked out (password
 * mismatch) and the app has no forgot-password flow yet (no email sender).
 * This endpoint lets the account owner set a new password exactly once.
 *
 * Safety properties:
 * - Hardcoded to ONE account; no email parameter is accepted.
 * - Requires a 256-bit random token. Only its SHA-256 hash is stored,
 *   in the existing Better Auth `verification` table
 *   (identifier = IDENTIFIER, value = sha256 hex, expires_at = +30 min).
 *   The plaintext token exists only in the reset URL handed to the owner.
 * - GET renders the form but never consumes the token (prefetch-safe).
 * - POST claims the token with a conditional DELETE before touching the
 *   password, so the link cannot be replayed or raced.
 * - On success: credential password hash replaced (Better Auth
 *   hashPassword, same as signup), all sessions for the user deleted.
 * - Token and password are never logged.
 *
 * REMOVE this file and its route in worker.ts immediately after use
 * (follow-up PR). Do not generalise it into a permanent reset flow —
 * that belongs in Better Auth sendResetPassword once email is wired.
 */

const RESET_EMAIL = "buildingsaasapps@gmail.com";
const IDENTIFIER = `admin-reset:${RESET_EMAIL}`;
const MIN_PASSWORD_LENGTH = 8; // matches emailAndPassword.minPasswordLength

const HEADERS: Record<string, string> = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex, nofollow",
  "content-security-policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'",
};

function page(title: string, body: string, status = 200): Response {
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title} — AfterJob</title>
<style>
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background: #fafafa; color: #18181b; margin: 0; padding: 24px 16px; }
  main { max-width: 400px; margin: 8vh auto 0; background: #fff; border: 1px solid #e4e4e7; border-radius: 16px; padding: 28px 24px; box-shadow: 0 8px 30px rgba(0,0,0,.06); }
  h1 { font-size: 20px; margin: 0 0 8px; letter-spacing: -0.02em; }
  p { font-size: 14px; line-height: 1.55; color: #52525b; margin: 0 0 16px; }
  label { display: block; font-size: 13px; font-weight: 600; margin: 0 0 6px; }
  input { width: 100%; box-sizing: border-box; font-size: 16px; padding: 11px 12px; border: 1px solid #d4d4d8; border-radius: 10px; margin: 0 0 16px; }
  input[readonly] { background: #f4f4f5; color: #52525b; }
  button { width: 100%; font-size: 15px; font-weight: 600; padding: 12px; border: 0; border-radius: 10px; background: #2563eb; color: #fff; cursor: pointer; }
  a { color: #2563eb; font-weight: 600; }
</style>
</head>
<body><main>${body}</main></body>
</html>`,
    { status, headers: HEADERS },
  );
}

const invalidPage = () =>
  page(
    "Link expired",
    `<h1>This reset link is no longer valid</h1>
     <p>It may have expired or already been used. Ask for a fresh one-time link, then try again.</p>`,
    410,
  );

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Constant-time compare of two equal-length hex strings. */
function hashesEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

interface TokenRow {
  id: string;
  value: string;
  expires_at: number;
}

async function lookupValidToken(
  env: Env,
  token: string,
): Promise<TokenRow | null> {
  if (!token || token.length < 32 || token.length > 128) return null;
  const row = await env.DB.prepare(
    "SELECT id, value, expires_at FROM verification WHERE identifier = ? ORDER BY created_at DESC LIMIT 1",
  )
    .bind(IDENTIFIER)
    .first<TokenRow>();
  if (!row) return null;
  if (row.expires_at <= Date.now()) return null;
  const presented = await sha256Hex(token);
  return hashesEqual(presented, row.value) ? row : null;
}

export async function handleAdminReset(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);

  if (request.method === "GET") {
    const token = url.searchParams.get("token") ?? "";
    const row = await lookupValidToken(env, token);
    if (!row) return invalidPage();
    // Token moves into a hidden field; the POST itself carries no query
    // string, so it stays out of any further URLs.
    return page(
      "Set a new password",
      `<h1>Set a new password</h1>
       <p>One-time reset for your AfterJob account. This link expires soon
          and works only once. All existing sessions will be signed out.</p>
       <form method="post" action="/api/admin-reset">
         <input type="hidden" name="token" value="${token.replace(/"/g, "")}">
         <label for="email">Email</label>
         <input id="email" name="email" type="email" autocomplete="username"
                value="${RESET_EMAIL}" readonly>
         <label for="password">New password</label>
         <input id="password" name="password" type="password"
                autocomplete="new-password" required
                minlength="${MIN_PASSWORD_LENGTH}"
                placeholder="At least ${MIN_PASSWORD_LENGTH} characters">
         <button type="submit">Set password</button>
       </form>`,
    );
  }

  if (request.method === "POST") {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return invalidPage();
    }
    const token = String(form.get("token") ?? "");
    const password = String(form.get("password") ?? "");

    const row = await lookupValidToken(env, token);
    if (!row) return invalidPage();

    if (password.length < MIN_PASSWORD_LENGTH) {
      return page(
        "Password too short",
        `<h1>Password too short</h1>
         <p>Use at least ${MIN_PASSWORD_LENGTH} characters. Your one-time
            link has <strong>not</strong> been used yet — go back and try again.</p>`,
        400,
      );
    }

    // Claim the token first: conditional delete makes replay/race lose.
    const claim = await env.DB.prepare(
      "DELETE FROM verification WHERE id = ? AND value = ?",
    )
      .bind(row.id, row.value)
      .run();
    if ((claim.meta?.changes ?? 0) !== 1) return invalidPage();

    const user = await env.DB.prepare(
      "SELECT id FROM user WHERE email = ? LIMIT 1",
    )
      .bind(RESET_EMAIL)
      .first<{ id: string }>();
    if (!user) return invalidPage();

    const hashed = await hashPassword(password);
    const updated = await env.DB.prepare(
      "UPDATE account SET password = ?, updated_at = ? WHERE user_id = ? AND provider_id = 'credential'",
    )
      .bind(hashed, Date.now(), user.id)
      .run();
    if ((updated.meta?.changes ?? 0) !== 1) {
      // Token is already consumed; surface failure without detail so a
      // fresh link can be issued after investigation.
      return page(
        "Reset failed",
        `<h1>Something went wrong</h1>
         <p>The password was not changed and this link is now used up.
            Ask for a fresh one-time link.</p>`,
        500,
      );
    }

    await env.DB.prepare("DELETE FROM session WHERE user_id = ?")
      .bind(user.id)
      .run();

    return page(
      "Password updated",
      `<h1>Password updated</h1>
       <p>Your new password is set and all other sessions have been signed
          out. This reset link no longer works.</p>
       <p><a href="/#/login">Log in to AfterJob</a></p>`,
    );
  }

  return page("Not found", `<h1>Not found</h1>`, 404);
}
