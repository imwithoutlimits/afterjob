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
  CREEM_WEBHOOK_SECRET_ALT?: string; // second endpoint secret during domain migration
  CREEM_PRODUCT_STARTER?: string;
  CREEM_PRODUCT_PRO?: string;
  CREEM_PRODUCT_GROWTH?: string;
  CREEM_PRODUCT_STARTER_ANNUAL?: string;
  CREEM_PRODUCT_PRO_ANNUAL?: string;
  CREEM_PRODUCT_GROWTH_ANNUAL?: string;
  CREEM_PRODUCT_FOUNDING_STARTER?: string;
  CREEM_PRODUCT_FOUNDING_PRO?: string;
  CREEM_PRODUCT_LIFETIME_PRO?: string;
  CREEM_LIVE_PAYMENTS_APPROVED?: string;
  // Lead Saver / review requests / posts (docs/LEAD-SAVER-SETUP.md).
  // N8N_SHARED_SECRET and TWILIO_AUTH_TOKEN are Cloudflare secrets.
  N8N_SHARED_SECRET?: string;     // bearer token n8n presents to /api/internal/*
  TWILIO_AUTH_TOKEN?: string;     // only used to verify X-Twilio-Signature
  SMS_AI_MODEL?: string;          // open-weight model for the SMS agent
  GBP_POSTING_ENABLED?: string;   // "true" only after Google access is approved
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_AGENCY_GROUP_ID?: string; // 10-digit agency/group ID owners add in GBP Manager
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
    // Apex is canonical; www + workers.dev trusted during transition so
    // existing sessions/bookmarks keep working.
    trustedOrigins: [
      "https://useafterjob.app",
      "https://www.useafterjob.app",
      "https://afterjob.buildingsaasapps.workers.dev",
    ],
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
    // Google Business Profile connection (account linking, offline access
    // so posts can be published after approval). Only configured when the
    // OAuth client is present; otherwise posts fall back to copy-to-clipboard.
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              accessType: "offline" as const,
              prompt: "consent" as const,
              scope: ["https://www.googleapis.com/auth/business.manage"],
            },
          },
          account: { accountLinking: { enabled: true } },
        }
      : {}),
    // Payments are Creem (creem.io), not Stripe.
  });
}
