import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./db/schema";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  AI?: Ai;
  AI_MODEL?: string; // optional Workers AI model override (var, not secret)
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  // Creem billing (src/billing.ts). API key + webhook secret are Cloudflare
  // secrets, never vars/repo. Product IDs are not secret but live in vars
  // so test/live catalogs can differ. CREEM_LIVE_PAYMENTS_APPROVED must
  // stay unset until Abayomi's explicit go-live approval (live-payment gate).
  CREEM_API_KEY?: string;
  CREEM_WEBHOOK_SECRET?: string;
  CREEM_PRODUCT_FOUNDING_STARTER?: string;
  CREEM_PRODUCT_FOUNDING_PRO?: string;
  CREEM_PRODUCT_LIFETIME_PRO?: string;
  CREEM_LIVE_PAYMENTS_APPROVED?: string;
}

/**
 * Better Auth, running inside the Cloudflare Worker, storing users and
 * sessions in Cloudflare D1 (via Drizzle). This replaces the planned
 * Clerk / Supabase Auth — auth stays in-house on Cloudflare.
 *
 * A fresh instance is created per request because the D1 binding and
 * secrets only exist on the request's `env`.
 */
export function createAuth(env: Env) {
  const db = drizzle(env.DB, { schema });

  return betterAuth({
    appName: "AfterJob",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      // PRD §6.1 requires email verification and password reset. Those need
      // an email sender (next phase), so verification is not enforced yet —
      // do not launch publicly until sendVerificationEmail /
      // sendResetPassword are wired up and this is set to true.
      requireEmailVerification: false,
      minPasswordLength: 8,
    },
    // Google sign-in (socialProviders.google) and the Google Business
    // Profile connection are separate OAuth flows; both land in a later
    // phase. Payments will be Creem (creem.io), not Stripe.
  });
}
