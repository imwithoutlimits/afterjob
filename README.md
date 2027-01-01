# AfterJob — the review inbox for local businesses

**New Google reviews in one place. AI drafts the reply in your voice.
You approve in one tap. Nothing ever auto-posts.**

AfterJob is a review inbox and reputation system for local service
businesses — the owners whose next job is decided by what a stranger
reads on their Google profile at 9pm. It brings every review into one
inbox, drafts a reply that sounds like the owner (not a template),
and waits for the owner's tap before anything is posted. Around that
core it adds the pieces that turn reputation into revenue: automated
review requests, weekly Google post drafts, and Lead Saver
missed-call text-back.

- **Live app:** https://useafterjob.app (www redirects to apex; https://afterjob.buildingsaasapps.workers.dev kept as fallback)
- **Status date:** 25 December 2026 (see [Status](#status--what-is-live-dark-and-pending))
- **Operator:** FreshBread Publishing (sole proprietorship)
- **Payments:** [Creem](https://creem.io) (merchant of record) — never Stripe
- **Platform:** Cloudflare Workers + D1 + Workers AI, in-house end to end

> **The hard rule, on every plan, in every code path: no review reply
> ever auto-posts. A human approves every single one.** AI drafts;
> the owner decides. There is no setting that changes this.

---

## Who it is for

Any local business whose customers choose by reviews. AfterJob started
with HVAC and plumbing and now tailors itself to **17 industries +
Other** from one catalog (`js/industries.js` / `src/industries.ts`):

HVAC · plumbing · electrical · roofing · solar · landscaping · pest
control · cleaning · painting · dental · medspa · chiropractic ·
salon · auto repair · veterinary · fitness · restaurant · other

Each industry gets its own vocabulary (customer / patient / client;
job / visit / appointment), seed inbox, reply templates, review-request
wording, and AI prompt nouns — so a dental practice never gets a reply
that sounds like it came from a plumber. One account covers **one
business location**; pricing is per location.

The owner AfterJob is built for is busy, on the tools, and answering
reviews at 10pm after a callout — or not answering them at all.
Silence loses jobs; copy-paste replies lose jobs. AfterJob closes
that gap: a reply that sounds like *you*, ready in seconds, posted
only when you say so.

## How it works

1. **A review lands** on the business's Google profile.
2. **AfterJob drafts the reply** with Workers AI, in the owner's voice
   and trade vocabulary, following strict rules (below).
3. **The owner approves in one tap** — edit first if they want.
   Nothing posts without that tap.
4. **Around the inbox:** review requests go out after jobs (everyone
   is asked — no gating), weekly Google post drafts wait in the same
   approve inbox, and missed calls can become text conversations
   instead of voicemail black holes.

### Reply rules the AI must follow

- Professional and concise; sounds like the owner, never a template.
- For 3-star-and-below reviews: **acknowledge → own it → invite them
  offline**, in that order. No "sorry you feel that way", no excuses
  before ownership, no homework for an already-angry customer.
- Never invents refunds, discounts, facts, or legal admissions.
- Negative reviews are flagged instantly so the owner sees them first.

## Features

### Review inbox (core, every plan)

- All reviews in one inbox with filters, read/unread, and reply state.
- AI reply drafts (Workers AI, `@cf/meta/llama-3.3-70b-instruct-fp8-fast`)
  with an offline template-engine fallback if AI is unavailable —
  the owner is never left staring at a blank box.
- Tone and voice settings: the owner teaches AfterJob how they sound
  (voice notes + an example reply), and drafts follow it.
- Instant negative-review alerts; backlog cleanup view for unanswered
  reviews.
- Review-request link + QR code for invoices, vans, and counters.
- Basic analytics.

### Automated review requests (Pro and up)

- After a job, the customer gets a text asking for a review —
  **everyone is asked, with no review gating** (filtering who gets
  asked based on expected rating is against Google policy and against
  AfterJob's rules).
- Reminder included; 60-day dedupe so nobody is nagged; quiet hours;
  STOP honoured.

### Google post drafts (Pro and up)

- Weekly Google Business Profile post drafts (Cron, Mondays 14:00 UTC)
  saved to D1 and presented in the same approve inbox.
- Publishing stays behind a flag (`GBP_POSTING_ENABLED=false`) until
  Google grants Business Profile API access. Drafts only until then —
  same human-approval rule as replies.

### Lead Saver (Growth; founding add-on)

- A missed call triggers an instant text-back; a short AI SMS
  conversation collects the job, address, and urgency — it never
  quotes price or time — and the owner gets a clear lead card plus a
  summary text, instead of a voicemail nobody checks.
- All logic lives in the Worker (`src/lead-saver.ts`); Twilio + n8n
  carry the SMS.
- **Currently dark:** code and tests are in, feature flags are off,
  and no Twilio/n8n secrets are provisioned. It goes live per-account
  only after the Twilio/A2P pilot. Nothing is sent to any customer
  without the rules the owner approves in setup.

### Accounts, onboarding, admin

- Email/password accounts via **Better Auth** on D1; multi-industry
  onboarding (industry, vocabulary, voice) with clearly-labelled
  **demo seed reviews** so a new owner sees a working inbox before
  real reviews flow. Demo data is always labelled demo.
- **Admin dashboard** (`#/app/admin`, owner-only): founding seats
  filled (x/20), lifetime seats (x/10), members, and the Google
  agency verification queue (below).
- One design system across every page — landing to settings to
  dashboard — in light and dark, mobile-first. No deviations.

### Connecting a Google Business Profile

AfterJob sells and works **before** Google API access lands; the API
is an automation upgrade, not the product. Today, setup is
done-for-you:

1. The owner adds AfterJob's **Google Agency Group ID `5899905556`**
   in Google Business Profile Manager (the app shows it persistently
   with a copy button), or invites the AfterJob support email as a
   **Manager** — never Owner, never a shared password.
2. The owner taps **"I've added"** in AfterJob; the account enters
   *pending verification*.
3. Admin verifies or rejects from the dashboard. No screenshot proof
   is required from the owner; programmatic verification arrives with
   GBP API approval.
4. Until API sync is approved, reviews flow through the semi-manual
   done-for-you path; drafts and approvals work exactly as described.
   **AfterJob does not claim automatic Google sync is live.**

## Pricing

Launch pricing is for the founding cohort. **When the 20 founding
spots fill — or 31 January, whichever comes first — prices rise for
everyone after.** Founding members keep their rate for life while
subscribed. Prices are per location; annual billing is 2 months free.
Every plan, founding included, carries a **30-day money-back
guarantee** from the first charge.

### Founding band (first 20 members)

| Seat | Price | Terms |
|---|---|---|
| Founding Member | **$499 first year, then $59/mo locked** while subscribed | Everything in Pro (launch price $99/mo). **No free trial — $499 charged today** (the founding rate is the deal), 30-day money-back. |
| Lifetime Pro | **$999 one time, 10 spots only** | Starter + Pro review suite, one location, fair-use. Pay once, never pay for reviews again. Growth telephony (Lead Saver) is a founding add-on, not included — phone usage has real per-message costs. No free trial; 30-day money-back. |

> Changed 2027-01-01: the old founding $29 Starter / $49 Pro monthly
> rates are removed from sale. Earlier $29/$49 promises to prospects
> who accept are honoured as grandfathered legacy subscriptions
> (webhook-recognised in `src/billing.ts`, not checkout-able, not on site).

Founding seats include **done-for-you setup**, **backlog cleanup**
(reply drafts for up to 25 unanswered reviews, each owner-approved),
and a **private founding group**.

### Regular plans (everyone after the founding cohort)

14-day trial on every regular plan: **card required at signup, no
charge for 14 days**, cancel anytime before day 14 and pay nothing.
30-day money-back from the first charge stacks after the trial.

| Plan | Monthly | Annual (2 mo free) | Includes |
|---|---|---|---|
| **Starter** — never miss or mishandle a review | $49/mo | $490/yr | 1 location · review inbox + instant negative alerts · AI reply drafts, you approve every one · request link + QR · backlog cleanup view · basic analytics · 2 users |
| **Pro** — get more reviews, consistently | $99/mo | $990/yr | Everything in Starter, plus automated review requests by text (ask everyone, reminder included) · weekly Google post drafts in the approve inbox · monthly reputation report |
| **Growth** — never lose a lead | $199/mo | $1,990/yr | Everything in Pro, plus Lead Saver missed-call text-back + AI qualification · owner summary text + leads inbox · weekly "leads recovered" report |

No fake strikethrough pricing: prices shown are the prices; the only
discount is arithmetic (annual = 10 months billed for 12).

## Status — what is live, dark, and pending

*As of 25 December 2026.*

**Live in production** (Cloudflare Workers, `main` branch,
https://useafterjob.app):

- The full app: landing, signup/login, multi-industry onboarding,
  inbox, AI drafts with offline fallback, settings, review-request
  page/QR, admin dashboard, agency-ID connect flow.
- **Creem live payments**: catalog and webhooks live; a live
  self-purchase was proven end-to-end and cancelled. Lifetime $999
  and regular $49/$99/$199 checkouts are real; the founding $499
  first-year checkout activates once its Creem product ID is set
  (`CREEM_PRODUCT_FOUNDING_499`) — until then it is gracefully disabled.
- D1 migrations `0001`–`0007` applied; Workers AI binding enabled.

**Dark (built, deliberately off):**

- **Lead Saver + SMS review requests**: flags off, no Twilio/n8n
  secrets, pilot pending (Twilio numbers + A2P registration).
- **Google post publishing**: drafts saved; posting flag off until
  GBP API access.

**Pending / known gaps:**

- **Support email**: domain `useafterjob.app` bought and live
  25 Dec 2026 (`afterjob.com` / `afterjob.app` were taken). A support
  email on the domain (a real Google Workspace user, so it can accept
  Business Profile manager invites) still needs registering — until
  then no support@ address is live. The Creem webhook still points at
  the workers.dev endpoint (works fine; code accepts a second endpoint
  secret so it can move to the apex with zero downtime).
- **Google Business Profile API access**: not yet approved. It
  requires managing a profile verified and active 60+ days with a
  website listed, applied for from an owner/manager email. The agency
  account exists; a qualifying business is being lined up. Until
  then: done-for-you setup and the semi-manual flow above.
- **Forgot-password / email sender**: wired via **Resend**
  (`support@useafterjob.app`, `RESEND_API_KEY` Cloudflare secret).
  Reset links expire in 1 hour, are single-use, revoke sessions, and
  requests are rate-limited with no account enumeration. Health
  reports `passwordResetEmail` only when the key is present. Email
  verification remains unenforced; negative-review email alerts are
  not yet a server-side sender hook.
- Demo seed data is labelled demo and is replaced as real reviews
  flow; a clean demo-removal path is part of launch hardening.

## Architecture

One backend, in-house on Cloudflare. No Clerk, no Supabase, no
Netlify, no Stripe, no external AI provider.

| Layer | Choice | Why |
|---|---|---|
| Runtime | Cloudflare **Worker** (`src/worker.ts`) + Static Assets | Workers, not Pages: Google sync needs Cron Triggers and alerts need queue consumers. One deployment serves site + API + cron. |
| Auth | **Better Auth** on D1 (`/api/auth/*`) | In-house identity; email/password today, Google sign-in later. |
| Data | **D1, normalized** — `business` (incl. validated `industry`), `settings`, `review`, `analytics_event`, billing + founding ledgers | Per-review ownership and audit; no whole-app JSON blob. Migrations `0001`–`0007`, ordered and additive. |
| AI drafts | **Workers AI** (`src/ai.ts`, `/api/ai/draft`) | PRD reply rules + industry vocabulary, rate-limited, offline template fallback (`js/drafts.js`). Draft only; human approves. |
| Lead Saver | Worker logic (`src/lead-saver.ts`, `src/internal.ts`), Twilio + n8n carry SMS | Open-weight model via Workers AI; dark until pilot. |
| Review requests | `src/review-requests.ts` | No gating, 60-day dedupe, quiet hours, STOP honoured. |
| Google posts | `src/posts.ts`, `src/gbp.ts` | Weekly drafts; publishing flag-gated on GBP API access. |
| Payments | **Creem** (`src/billing.ts`), merchant of record under FreshBread Publishing | Signed webhooks (`creem-signature` HMAC-SHA256), idempotent event handling, race-safe founding lifetime ledger (atomic claims; the 11th buyer is never charged), live-payment gate in code. Entitlement comes only from verified webhooks — plan/trial are never client-writable. |
| Frontend | Vanilla JS, no build step | Demo mode on static hosts; live mode when the Worker answers `/api/health`. One design system, light + dark. |

### Security posture

- Secrets live only as Cloudflare **Secret**-type variables — never in
  git, chat, or `wrangler.jsonc`. `.dev.vars` is local and gitignored.
- `.assetsignore` keeps `src/`, `docs/`, `migrations/`, tests, and
  config off the public site; private paths return 404.
- APIs are session-required and ownership-scoped: one business can
  never read or modify another's reviews.
- Webhook signatures are verified timing-safe; duplicate deliveries
  (including Creem's manual-resend new-event-id quirk) are deduped;
  invalid signatures change no entitlement.
- The founding lifetime cap is enforced by an atomic ledger claim
  reserved *before* checkout, so an 11th buyer is waitlisted, never
  charged.
- Owners connect Google access as **Manager**, never by sharing a
  password, and can remove AfterJob at any time.

## Develop

```bash
npm install
cp .dev.vars.example .dev.vars   # local secrets, gitignored — names only in git
npm run db:migrate:local         # apply D1 migrations locally
npm run dev                      # wrangler dev
npm run typecheck                # tsc --noEmit
npm test                         # billing + Lead Saver + admin tests
```

Notes:

- The Workers AI binding runs remotely: `wrangler dev` needs a
  Cloudflare login / `--remote` for live AI drafts; without it,
  `/api/ai/draft` returns a clean 502 and the client uses its offline
  template fallback.
- **Deploy:** Workers Builds deploys the **`main`** branch
  (`npm install` → `npx wrangler deploy`). Dashboard-set variables
  survive deploys (`keep_vars`); do not hardcode product IDs or
  secrets in git.
- **Remote migrations** are applied deliberately, in order:
  `npm run db:migrate:remote`. Never edit an applied migration; add
  the next number.
- Preview builds use preview-safe values only and must never touch
  the production database.

### Environment variables (names only — values live in Cloudflare)

| Name | Kind | Purpose |
|---|---|---|
| `BETTER_AUTH_SECRET` | Secret | Session signing. Never in git/chat. |
| `BETTER_AUTH_URL` | Var | Public base URL: `https://useafterjob.app`. |
| `CREEM_API_KEY`, `CREEM_WEBHOOK_SECRET` | Secrets | Creem API + webhook verification. |
| `RESEND_API_KEY` | Secret | Transactional email via Resend (password reset). |
| `EMAIL_FROM` | Var (optional) | Sender override; defaults `AfterJob <support@useafterjob.app>`. |
| `CREEM_PRODUCT_STARTER` / `_PRO` / `_GROWTH` (+ `_ANNUAL` variants) | Vars | Regular-plan Creem product IDs. |
| `CREEM_PRODUCT_FOUNDING_499` / `_LIFETIME_PRO` | Vars | Founding-band Creem product IDs ($499 yr1 → $59/mo; $999 lifetime). Legacy `_FOUNDING_STARTER` / `_FOUNDING_PRO` ($29/$49) stay set only for grandfathered webhook mapping. |
| `CREEM_LIVE_PAYMENTS_APPROVED` | Var (gate) | Live keys are refused unless this is explicitly `true`. |
| `GOOGLE_AGENCY_GROUP_ID` | Var | Public agency group ID owners copy into GBP Manager. |
| `GBP_POSTING_ENABLED` | Var (flag) | `false` until GBP API access; drafts only. |
| `SMS_AI_MODEL` | Var | Workers AI model for Lead Saver SMS. |
| `N8N_SHARED_SECRET`, `TWILIO_AUTH_TOKEN` | Secrets | Lead Saver bridge (dark until pilot). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Secrets | Google OAuth, when GBP API phase lands. |

### Repository layout

```
index.html, css/, js/, assets/, vendor/   public site (only these are served)
src/            Worker: worker.ts, auth.ts, api.ts, billing.ts, ai.ts,
                industries.ts, lead-saver.ts, review-requests.ts,
                posts.ts, gbp.ts, admin.ts, internal.ts,
                automation-api.ts, entitlement.ts, lib/ (pure helpers)
migrations/     D1 migrations 0001–0007 (ordered, additive)
n8n/            importable n8n workflows (Twilio <-> Worker bridge)
docs/           PRD, CREEM-SETUP.md, LEAD-SAVER-SETUP.md,
                LEAD-SAVER-DECISIONS.md, CLOUDFLARE-*.md
tests/          billing, Lead Saver, and admin tests
.assetsignore   keeps src/docs/migrations/tests/config off the public site
DECISIONS.md    decision log (read before changing behaviour)
```

### Branch history (brief)

Built in the open, consolidated deliberately: the Cloudflare/Better
Auth experiment branch became the production base; the multi-industry
frontend was cherry-ported onto it (industries catalog and UI kept,
parallel Pages/custom-auth backend rejected); the service-expansion
overlay (Lead Saver, review requests, post drafts) was ported to its
intended paths and consolidated to `main` via reviewed PRs. `main` is
production; feature work lands by PR.

## Guardrails for contributors

1. **No reply ever auto-posts.** Any change that weakens human
   approval — including "auto-post 4–5 star replies" — is rejected.
2. **No review gating.** Review requests ask everyone.
3. **One design system.** Every page, toggle, and icon follows the
   same fonts/spacing/colours/interactions, verified light **and**
   dark, mobile included. Landing-only styling is not done.
4. **Honest status.** Never claim Google sync, Lead Saver, or any
   dark feature is live until it is verified live. Demo data is
   labelled demo.
5. **Secrets stay secret.** Names in git, values in Cloudflare
   Secret-type variables only.
6. **Creem, not Stripe. Workers, not Pages. Better Auth, not a
   third-party auth SaaS.** These are settled decisions (see
   `DECISIONS.md`); reopen them with evidence, not preference.
7. **Entitlement only from verified webhooks.** The client never
   grants itself a plan.

## Roadmap

- Support email (Google Workspace user on `useafterjob.app`) for
  Business Profile invites; move Creem webhook endpoint to the apex.
- Email: verification enforcement and negative-review email alerts
  on the Resend sender (forgot-password is live).
- Google Business Profile API approval → automatic review sync,
  approve-and-post from the inbox, programmatic agency verification,
  post publishing flag on.
- Lead Saver pilot: Twilio numbers, A2P registration, n8n bridge,
  per-account enablement on Growth / founding add-on.
- Alert maturity: email → SMS → Web Push, queue-backed.
- Multi-location support beyond the one-location MVP.

## The business in one paragraph

Local businesses live and die by reviews they mostly ignore, because
replying well takes time they don't have and templated replies read
as fake. AfterJob gives the owner their evenings back without giving
up their voice: every review in one inbox, a draft that sounds like
them in seconds, one tap to approve, and the surrounding system —
review requests, Google posts, missed-call recovery — that turns a
good reputation into booked jobs. The founding cohort gets it at
locked-for-life rates because they are building it with us; everyone
after pays launch-then-standard pricing for a product that has
already proven it earns its keep. Nothing posts without the owner's
tap — that trust is the product.

---

*AfterJob · FreshBread Publishing. Nothing auto-posts, ever.*
