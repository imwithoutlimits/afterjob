import { createAuth, type Env } from "./auth";
import { handleApi } from "./api";

/**
 * AfterJob Worker.
 *
 * - /api/auth/*  -> Better Auth (sign up, sign in, sessions) on D1
 * - /api/me, /api/reviews, /api/events -> app data in D1 (see api.ts)
 * - /api/health  -> tiny liveness check (also proves the D1 binding works)
 * - everything else -> the existing static demo, served from Static Assets
 *
 * Later phases add /api/reviews, /api/drafts (Workers AI), Google sync on a
 * Cron Trigger, and Creem checkout + webhooks under /api/billing/*.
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
      });
    }

    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
