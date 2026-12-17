# AfterJob — Cloudflare go-live plan

Branch: `experiment/cloudflare-better-auth`

## What this repo is today (verified 2026-12-17)

- A static, no-build vanilla-JS prototype: `index.html` at the repo root, plus
  `css/`, `js/`, `assets/`, `vendor/`. There is no `package.json`.
- There is **no Netlify, Clerk, or Supabase code in the repo**. Those names only
  appear in `README.md` / `DECISIONS.md` / the PRD as the *planned* production
  stack. So there is nothing to rip out — we get to choose Cloudflare first.
- Everything is simulated in the browser: any email + 6+ character password
  signs up, all data lives in `localStorage`, Google OAuth/sync, AI drafts,
  Stripe checkout, email/SMS/push are all demos. Nothing leaves the browser.

That means there are two different meanings of "go live":

1. **Demo live** — anyone with the link can open and click through the
   prototype. This works today on GitHub Pages or Cloudflare Pages.
2. **Product live** — real accounts, real Google reviews, real replies posted,
   real payments. This needs a backend. That is the Cloudflare + Better Auth
   work on this branch.

## Target architecture (everything in-house on Cloudflare)

| Job | Old plan (PRD) | New plan |
|---|---|---|
| Hosting / frontend | Vercel or Netlify | Cloudflare Workers (Static Assets) or Pages |
| Backend / API | Next.js server | Cloudflare Worker (`/api/*`) |
| Auth | Clerk or Supabase Auth | **Better Auth** running in the Worker |
| Database | Postgres (Supabase/Neon) | Cloudflare **D1** (SQLite) via Drizzle |
| Sessions / cache / rate limits | — | Cloudflare **KV** (optional, Better Auth secondary storage) |
| Review sync polling (15–30 min) | cron job somewhere | Cloudflare **Cron Triggers** |
| Notification sending | queues somewhere | Cloudflare **Queues** |
| Files (QR PNGs etc.) | — | Cloudflare **R2** (only if needed) |
| Secrets | env vars | Worker secrets (`wrangler secret put`) — never in git |

Still external, because Cloudflare cannot replace them:

- **Google Business Profile API** — the reviews themselves, and posting replies.
- **Creem (creem.io)** — payments, not Stripe (checkout + signed webhooks into the Worker; Creem is merchant of record).
- **Email** — Resend (or Cloudflare Email Routing is inbound-only; sending
  still needs a provider).
- **SMS** — Twilio (Pro plan).
- **AI drafts** — try Cloudflare Workers AI first (`env.AI.run(...)`); fall back to Claude/OpenAI only if quality is not good enough.
- **Web Push** — VAPID keys + a push library in the Worker.

## Phase 1 — Demo live on Cloudflare (click by click)

1. Go to dash.cloudflare.com and sign in (or create the free account).
2. In the left sidebar, click **Workers & Pages**.
3. Click **Create application**.
4. At the bottom, click **Get started** / **Continue to Pages**.
5. Click **Import an existing Git repository**.
6. Click **Connect GitHub**, sign in to GitHub if asked, and when GitHub asks
   which repositories Cloudflare may see, choose **Only select repositories**,
   tick **afterjob**, then click **Install & Authorize**.
7. Back in Cloudflare, select **afterjob** and click **Begin setup**.
8. Fill in exactly:
   - Project name: `afterjob`
   - Production branch: `main`
   - Framework preset: **None**
   - Build command: `exit 0`
   - Build output directory: `/`
9. Click **Save and Deploy**. Wait for the green success ticks.
10. Click the `*.pages.dev` link Cloudflare shows you. That is the live demo.
11. From now on: push to `main` = production updates automatically.
    Push to `experiment/cloudflare-better-auth` (or open a pull request) =
    Cloudflare gives you a separate preview link for that branch.

GitHub Pages equivalent (already hooked up): repo → **Settings** → **Pages** →
Source **Deploy from a branch** → Branch `main`, folder `/ (root)` → **Save** →
wait a minute → the URL appears at the top of that settings page:
`https://imwithoutlimits.github.io/afterjob/`.

## Phase 2 — Real backend on this branch

Order of work, each step testable on the preview link before merging:

1. Add `package.json` + Wrangler; serve the existing static files as Workers
   Static Assets so the demo keeps working unchanged.
2. Create the D1 database (`wrangler d1 create afterjob-db`) and bind it as
   `DB` in `wrangler.jsonc`.
3. Install Better Auth + Drizzle; generate the auth schema (user, session,
   account, verification tables); apply migrations to D1.
4. Mount Better Auth at `/api/auth/*` in the Worker; set `BETTER_AUTH_SECRET`
   and `BETTER_AUTH_URL` as Worker secrets. Email/password first, then
   Google OAuth sign-in.
5. Replace the fake signup/login in `js/views-public.js` with calls to
   `/api/auth/*`; replace `js/store.js` localStorage reads/writes with
   `/api/*` calls backed by D1 tables (business, location, review, draft,
   notification log — fields per PRD §8).
6. Google Business Profile OAuth + review sync on a Cron Trigger;
   encrypted refresh tokens in D1; Approve & Post calls the Google reply API.
7. AI drafts endpoint (Workers AI), Creem checkout + webhooks,
   Resend email, Twilio SMS, Web Push — in that order.
8. Remove Demo tools, add privacy/terms final copy, custom domain in
   Cloudflare (**Workers & Pages → afterjob → Custom domains → Set up a
   custom domain**), then merge this branch to `main`.

## Rules that do not change

- Nothing ever auto-posts a reply. Human approval in every path (PRD hard rule).
- No secrets in git. `.dev.vars` locally (gitignored), Worker secrets in prod.
- `main` stays the working demo until this branch is proven on its preview URL.
