import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./db/schema";
import { sendPasswordResetEmail } from "./email";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  MEDIA?: R2Bucket; // afterjob-media: onboarding walkthrough video (src/worker.ts)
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
  CREEM_PRODUCT_FOUNDING_499?: string; // $499 yr1 -> $59/mo founding (2027-01-01); unset = checkout disabled
  CREEM_FOUNDING_499_DISCOUNT_CODE?: string; // unpublished $441-off forever code; unset = founding checkout disabled (guard)
  // Legacy $29/$49 founding product IDs: grandfathered webhook mapping
  // only, never checkout-able. Keep set while any legacy sub is live.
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
  // Web Push VAPID (src/push.ts, docs/PUSH-SETUP.md). Worker secrets;
  // unset = push cleanly disabled, never an error.
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string; // mailto:support@useafterjob.app
  GOOGLE_AGENCY_GROUP_ID?: string; // 10-digit agency/group ID owners add in GBP Manager
  RESEND_API_KEY?: string; // Cloudflare secret; password-reset email via Resend
  EMAIL_FROM?: string; // optional sender override; defaults support@useafterjob.app
}

/**
 * Better Auth, running inside the Cloudflare Worker, storing users and
 * sessions in Cloudflare D1 (via Drizzle). This replaces the planned
 * Clerk / Supabase Auth — auth stays in-house on Cloudflare.
 *
 * A fresh instance is created per request because the D1 binding and
 * secrets only exist on the request's `env`.
 */
export function createAuth(env: Env, ctx?: ExecutionContext) {
  const db = drizzle(env.DB, { schema });

  return betterAuth({
    appName: "AfterJob",
    baseURL: env.BETTER_AUTH_URL,
    // Apex is canonical; www + workers.dev trusted during transition so
    // existing sessions/bookmarks keep working.
    trustedOrigins: [
      "https://useafterjob.app",
      "https://www.useafterjob.app",
      "https://admin.useafterjob.app",
      "https://dashboard.useafterjob.app",
      "https://afterjob.buildingsaasapps.workers.dev",
    ],
    secret: env.BETTER_AUTH_SECRET,
    // Explicit, not NODE_ENV-dependent (Workers): reset-email abuse cap.
    // Memory storage is per-isolate; Cloudflare edge rules can harden later.
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/request-password-reset": { window: 3600, max: 5 },
        "/reset-password": { window: 3600, max: 10 },
        "/sign-in/email": { window: 60, max: 10 },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      // One login across apex + admin.useafterjob.app (same account,
      // shared session cookie on the parent domain).
      crossSubDomainCookies: { enabled: true, domain: ".useafterjob.app" },
      ...(ctx ? { backgroundTasks: { handler: (p: Promise<unknown>) => ctx.waitUntil(p) } } : {}),
    },
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      // Password reset is wired through Resend (support@useafterjob.app).
      // Verification remains unenforced until its own rollout decision.
      requireEmailVerification: false,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        // Awaited here; Better Auth runs this via
        // advanced.backgroundTasks.handler (ctx.waitUntil) when a ctx is
        // passed, so response timing does not reveal account existence
        // AND the Worker stays alive until Resend accepts the email.
        // A bare `void` fetch is cancelled when the response is sent.
        try {
          await sendPasswordResetEmail(env, { to: user.email, name: user.name, url });
        } catch (err) {
          console.error("password reset email failed", err instanceof Error ? err.message : "unknown");
        }
      },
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
