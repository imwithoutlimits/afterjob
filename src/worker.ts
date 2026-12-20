import { createAuth, type Env } from "./auth";
import { handleApi } from "./api";
import { handleBilling } from "./billing";
import { handleAiDraft } from "./ai";

/**
 * AfterJob Worker.
 *
 * - /api/auth/*  -> Better Auth (sign up, sign in, sessions) on D1
 * - /api/me, /api/reviews, /api/events -> app data in D1 (see api.ts)
 * - /api/health  -> tiny liveness check (also proves the D1 binding works)
 * - everything else -> the existing static demo, served from Static Assets
 *
 * /api/billing/* -> Creem checkout + webhooks (see billing.ts)
 * /api/ai/draft  -> Workers AI reply draft (see ai.ts; draft only,
 *                   human approval mandatory, never auto-posts)
 * Later phases add Google sync on a Cron Trigger.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/auth/")) {
      return createAuth(env).handler(request);
    }

    if (url.pathname === "/api/health") {
      let database = "unknown";
      try {
        await env.DB.prepare("SELECT 1").first();
        database = "ok";
      } catch {
        database = "unreachable";
      }
      return Response.json({
        ok: true,
        service: "afterjob",
        database,
        auth: "/api/auth/*",
        // Booleans only — no model names, keys or config detail.
        ai: !!env.AI,
        billing: !!(env.CREEM_API_KEY && env.CREEM_PRODUCT_FOUNDING_STARTER),
      });
    }

    if (url.pathname === "/api/ai/draft") {
      return handleAiDraft(request, env);
    }

    if (url.pathname.startsWith("/api/billing/")) {
      return handleBilling(request, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
