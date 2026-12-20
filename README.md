# AfterJob — review inbox for local businesses

New Google reviews in one place. AI drafts the reply in your trade's
voice. **You approve in one tap — nothing ever auto-posts.**

Multi-industry: one catalog (`js/industries.js`) tailors vocabulary,
seed inbox, templates and AI prompts for 17 verticals + Other (HVAC,
plumbing, electrical, roofing, solar, landscaping, pest, cleaning,
painting, dental, medspa, chiro, salon, auto, vet, fitness,
restaurant). Single location per account in the MVP.

## Architecture (one backend, in-house on Cloudflare)

| Layer | Choice |
|---|---|
| Runtime | Cloudflare **Worker** (`src/worker.ts`) + Static Assets for the frontend. Workers (not Pages) because Google sync needs Cron Triggers and alerts need queue consumers. |
| Auth | **Better Auth** on D1 (`/api/auth/*`). No Clerk/Supabase/custom auth. |
| Data | **D1 normalized**: `business` (incl. validated `industry`), `settings`, `review`, `analytics_event`. No state blob. |
| AI drafts | **Workers AI** (`src/ai.ts`, `/api/ai/draft`), PRD rules + industry vocabulary, 15/min, offline template fallback (`js/drafts.js`). Draft only; human approves. |
| Payments | **Creem** (creem.io, merchant of record; never Stripe). Founding Starter $29/mo, Pro $49/mo locked for life (public $59/$89), 14-day trial, $999 lifetime Pro capped at 10 spots. See `docs/CREEM-SETUP.md`. |
| Frontend | Vanilla JS, no build step. Demo mode on static hosts; live mode when the Worker answers `/api/health`. |

## Status — what is NOT live yet

- Worker **not deployed**: Workers Builds Git connection +
  `BETTER_AUTH_SECRET` are owner clicks in the Cloudflare dashboard.
- Remote D1 has migrations 0001+0002 only. **0003 (Creem) + 0004
  (multi-industry) are additive and await owner approval** before
  `npx wrangler d1 migrations apply afterjob-db --remote`.
- Creem runs test-mode only until the live-payment gate in
  `docs/CREEM-SETUP.md` is opened by the owner.
- Google Business Profile sync/reply posting: not wired yet (API
  access pending). Demo seed reviews are labelled demo data.
- Workers AI binding is commented in `wrangler.jsonc` (local dev
  needs remote proxy with it on); without it drafts fall back to the
  offline template engine.

## Develop

```bash
npm install
cp .dev.vars.example .dev.vars   # local secrets, gitignored
npm run db:migrate:local
npm run dev                      # wrangler dev
npm run typecheck
npm run test:billing
```

Deploy is via Workers Builds (branch → `npx wrangler deploy`) once
connected; do not deploy from this branch until the owner approves
merge + remote migrations.

## Layout

```
index.html, css/, js/, assets/, vendor/   public site (only these are served)
src/            Worker: worker.ts, auth.ts, api.ts, billing.ts, ai.ts, industries.ts
migrations/     D1 migrations 0001–0004 (ordered, additive)
docs/           PRD, CREEM-SETUP.md
tests/          billing tests
.assetsignore   keeps src/docs/migrations/scripts/tests off the public site
```
