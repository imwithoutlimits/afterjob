import { createAuth, type Env } from "./auth";
import { handleApi } from "./api";
import { handleBilling } from "./billing";
import { handleAiDraft } from "./ai";
import { handleInternal } from "./internal";
import { handleAutomationApi } from "./automation-api";
import { handleAdminApi } from "./admin";
import { resolveAgencyGroupId } from "./lib/agency";
import { runWeeklyPostDrafts } from "./posts";
import { ogImagePng } from "./og-image";
import { calendarWorkbookXlsx } from "./calendar-workbook";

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
 * /api/internal/* -> n8n <-> Twilio bridge, bearer-secret only (internal.ts)
 * /api/leads, /api/review-requests, /api/posts, /api/me/automation
 *                -> Lead Saver, review requests, Business Profile post
 *                   drafts (automation-api.ts)
 * Cron (Mondays): weekly Business Profile post drafts (posts.ts).
 * Later phases add Google sync on a Cron Trigger.
 */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Dashboard hub: dashboard.useafterjob.app serves the same shell;
    // js/app.js boot sends bare / to #/login (signed-in users are
    // guard-forwarded to #/app/inbox). No server redirect — fragments
    // never reach the server, so redirecting / would loop (see admin).
    // Admin dashboard home: admin.useafterjob.app serves the shell at /
    // (falls through to ASSETS below); js/app.js boot sets #/app/admin
    // client-side. Do NOT server-redirect / → /#/app/admin: fragments are
    // never sent to the server, so every request looks like plain / and
    // the redirect loops ("Too many redirects").

    // www is not canonical: permanent redirect to apex, path+query kept.
    if (url.hostname === "www.useafterjob.app") {
      url.hostname = "useafterjob.app";
      return Response.redirect(url.toString(), 301);
    }

    // GBP access walkthrough video (Day-0 onboarding): real screen
    // recording hosted in R2 (afterjob-media), streamed with Range
    // support so seeking works. Object key is versioned; bump it when
    // the walkthrough is re-recorded.
    if (url.pathname === "/assets/onboarding/gbp-access-walkthrough.mp4") {
      if (!env.MEDIA) return new Response("Not found", { status: 404 });
      const range = request.headers.get("range");
      const object = await env.MEDIA.get(
        "onboarding/gbp-access-walkthrough-v2.mp4",
        range ? { range: request.headers } : undefined,
      );
      if (!object) return new Response("Not found", { status: 404 });
      const headers = new Headers({
        "content-type": "video/mp4",
        "cache-control": "public, max-age=86400",
        "accept-ranges": "bytes",
      });
      if (object.range && "offset" in object.range) {
        const start = object.range.offset;
        const end = start + object.range.length - 1;
        headers.set("content-range", `bytes ${start}-${end}/${object.size}`);
        headers.set("content-length", String(object.range.length));
        return new Response(object.body, { status: 206, headers });
      }
      headers.set("content-length", String(object.size));
      return new Response(object.body, { headers });
    }

    // OG/unfurl preview image (see src/og-image.ts).
    if (url.pathname === "/assets/og-afterjob.png") {
      return new Response(ogImagePng(), {
        headers: {
          "content-type": "image/png",
          "cache-control": "public, max-age=86400",
        },
      });
    }

    // CALENDAR lead magnet: permanent home for the 365 Posts Done
    // workbook (src/calendar-workbook.ts). /calendar is the short link
    // shared in DMs; it redirects to the real file name so the download
    // lands with a clear name.
    if (url.pathname === "/calendar" || url.pathname === "/calendar/") {
      return Response.redirect(
        new URL("/calendar/365-posts-done-calendar.xlsx", url.origin).toString(),
        302,
      );
    }
    if (url.pathname === "/calendar/365-posts-done-calendar.xlsx") {
      return new Response(calendarWorkbookXlsx(), {
        headers: {
          "content-type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition":
            'attachment; filename="365-posts-done-calendar.xlsx"',
          "cache-control": "public, max-age=86400",
        },
      });
    }

    // Better Auth reset links land here with ?token=...; hand the token
    // to the hash-routed reset screen without exposing it in page HTML.
    if (url.pathname === "/reset-password") {
      const target = new URL("/", url.origin);
      target.hash = `/reset-password${url.search}`;
      return Response.redirect(target.toString(), 302);
    }

    if (url.pathname.startsWith("/api/auth/")) {
      return createAuth(env, ctx).handler(request);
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
        billing: !!(env.CREEM_API_KEY && env.CREEM_PRODUCT_STARTER),
        // Boolean only: lets the founding card show a graceful
        // "opening shortly" state until the $499 Creem product is set.
        founding499: !!env.CREEM_PRODUCT_FOUNDING_499 && !!env.CREEM_FOUNDING_499_DISCOUNT_CODE,
        passwordResetEmail: !!env.RESEND_API_KEY,
      });
    }

    if (url.pathname === "/api/ai/draft") {
      return handleAiDraft(request, env);
    }

    if (url.pathname.startsWith("/api/billing/")) {
      return handleBilling(request, env);
    }

    if (url.pathname === "/api/agency-id" && request.method === "GET") {
      // Public by design: every owner needs this ID to add AfterJob in
      // Google Business Profile Manager. Null until the admin sets it.
      return Response.json(
        { agencyGroupId: await resolveAgencyGroupId(env) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    if (url.pathname.startsWith("/api/admin/")) {
      return handleAdminApi(request, env);
    }

    if (url.pathname.startsWith("/api/internal/")) {
      return handleInternal(request, env);
    }

    if (
      url.pathname === "/api/me/automation" ||
      url.pathname === "/api/leads" || url.pathname.startsWith("/api/leads/") ||
      url.pathname === "/api/review-requests" ||
      url.pathname === "/api/posts" || url.pathname.startsWith("/api/posts/")
    ) {
      return handleAutomationApi(request, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env);
    }

    return env.ASSETS.fetch(request);
  },

  // Cron Trigger (wrangler.jsonc "triggers"): weekly Business Profile drafts.
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runWeeklyPostDrafts(env).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
