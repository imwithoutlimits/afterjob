# DECISIONS.md

Implementation decisions and open questions for the AfterJob MVP prototype.
The PRD (`docs/AfterJob-PRD-MVP.md`) says: *prefer the simpler, more conservative
interpretation and surface the question in a `DECISIONS.md` file.* This file does that.

---

## D1 — Scope: a static, no-build front-end prototype of the full PRD surface

**Decision.** The MVP is delivered as a static single-page app (vanilla JS, classic
scripts, hash routing) instead of the PRD's recommended Next.js 15 stack.

**Why.** The prototype must run with zero infrastructure: no servers, no API keys,
no database, no build step. It can be opened from a static host (GitHub Pages,
`python3 -m http.server`, even `file://` except for the service worker). Every
screen, route, flow, state and copy string from the PRD is implemented against a
simulated backend so the product can be validated end-to-end before committing to
the production stack.

**Production mapping.** PRD §3 is unchanged: Next.js 15 (App Router) + TypeScript,
Tailwind + shadcn/ui, Clerk or Supabase Auth, Postgres + Drizzle, Stripe, Resend,
Twilio, Web Push with VAPID keys, Claude for drafts, Google Business Profile APIs.

## D2 — Simulated backend pieces (and their production replacement)

| Prototype behavior | Production replacement |
|---|---|
| `js/store.js` — all state in `localStorage`, seeded with 10 realistic HVAC/plumbing reviews | Postgres + Drizzle; data model per PRD §8 (same fields: `externalId`, `rating`, `text`, `authorName`, `replyText`, `status`, `isRead`, `aiDraft`, …) |
| Signup/login accepts any email; "Continue with Google (demo)" | Clerk/Supabase Auth with email verification, password reset, OAuth |
| Onboarding step 2 simulated OAuth consent modal | Real Google OAuth 2.0 with review + reply scopes; refresh token encrypted at rest |
| "Initial pull of last 50 reviews" simulated with a 1.1s skeleton | Google Business Profile API pull; ongoing sync every 15–30 min |
| `js/drafts.js` rule-based drafts honoring PRD §6.4 (tone, ownership for ≤3★, no invented refunds/discounts, <120 words, sign-off; respects "how we sound" + example reply) | Claude call with the PRD §6.4 system prompt, structured `{ draft }` JSON, per-user rate limiting |
| Approve & Post marks replied locally with a "demo" note | Google reply endpoint; on failure → error toast + Copy reply fallback; idempotent |
| Settings → Billing simulated checkout modal + fake webhook toast (`checkout.session.completed → plan=…`) | Stripe Checkout + Customer Portal + the five webhooks in PRD §6.10; 3-day grace on payment failure |
| In-app push-style toast with Approve/Open actions on Pro | Real Web Push (VAPID + `web-push`), notification action buttons, signed action endpoints, 410 Gone cleanup — per PRD §6.7 |
| Email/SMS toggles stored locally | Resend (all plans) + Twilio (Pro), NotificationLog table |

The Demo tools menu (simulate reviews, expire trial, reset) is prototype-only and
would be removed or feature-flagged in production.

## D3 — Notification sound / tone picker (the new feature)

**Decision.** Settings → Notifications gains a "Notification sound" section:
six tones synthesized with the Web Audio API, a mute switch, a volume slider, an
optional **distinct tone for 1–3★ reviews** (default: Urgent Pulse), and Test 5★/3★
alert buttons that replay the exact alert pipeline (tone + push-style toast).

**Why.** The founder asked for a recognizable cue the moment a review arrives.
A distinct negative tone turns "a review came in" into "bad news came in" without
looking at the screen. Synthesized tones avoid shipping audio assets and work offline.

**Engineering notes.**
- Playback goes through one engine (`AJNotify`): every new review plays the
  positive tone, or the negative tone when rating ≤ 3 and the distinct toggle is on.
- Browser autoplay policy: the AudioContext is unlocked on the user's first
  pointerdown; all demo/real in-app alerts happen after user interaction, so the
  context is running. If it is ever suspended, `play()` resumes it best-effort.
- **Honest limitation for production:** a custom sound for *OS-level* Web Push
  notifications is not reliably controllable from a web app. Chrome/Android decide
  the sound via the system notification channel; iOS does not support custom sounds
  for web push at all. The tone is therefore guaranteed for in-app alerts (app open
  or backgrounded-in-tab) and for installed-PWA in-app alerts; for system push the
  PRD's star-rating title already carries the signal. Options to revisit post-MVP:
  an Android notification channel with a custom sound, or a native wrapper.

## D4 — Hash routing instead of clean URLs

**Decision.** `#/app/inbox` style routes on a single `index.html`.

**Why.** Static hosts need no rewrite rules; the PRD's route map (`/app/inbox`,
`/app/inbox/[reviewId]`, `/app/request`, `/app/settings{,/integrations,/billing}`,
`/onboarding`, `/login`, `/signup`, `/privacy`, `/terms`) is preserved 1:1 as hash
paths. Production Next.js serves the real paths.

## D5 — Google disconnect behavior

**Decision.** Disconnect stops simulated syncs, keeps reviews read-only (composer
disabled), and shows the persistent "Reconnect Google to continue receiving new
reviews" banner in the inbox and detail view — exactly PRD §5.6. Reconnect replays
the consent modal. The demo "Simulate review" tool refuses to run while disconnected
(fidelity to the real sync).

## D6 — Trial expiry / soft paywall

**Decision.** Trial = 14 days from signup. When expired: reviews stay readable,
Approve & Post / Regenerate / Mark-replied are disabled, banners explain why, and
push-style Approve from an alert redirects to Billing. Demo tools can expire the
trial instantly to test the paywall.

## D7 — Push-style Approve uses the latest stored draft, never posts empty

**Decision.** The Approve action on the alert toast (PRD §5.4) posts the latest
stored draft; if none exists it generates one first; if the result is empty the
action is refused with an error toast. All push-initiated approvals are tracked
(`first-reply-approved · via=push`) — the audit hook for PRD §11.

## D8 — QR code generation is client-side and vendored

**Decision.** `vendor/qrcode-generator.js` (MIT, © Kazuhiko Arase, npm
`qrcode-generator` 2.0.4 classic build) renders the QR on a canvas; the PNG download
uses `canvas.toDataURL`. The review link is editable in `/app/request` and the QR
regenerates. The generated matrix was verified by decoding the exported PNG
(pyzbar) back to the exact input URL.

## D9 — Rate limiting (PRD §9) is demonstrated, not just promised

**Decision.** Draft generation logs every AI call; more than 15 calls in a rolling
minute return an error toast. Regenerate goes through the same limiter.

## D10 — AI voice settings

**Decision.** If the owner saves an *example reply* they like, drafts follow it
verbatim (their voice wins). Free-text "how we sound" notes are stored and carried
into the production prompt mapping (the rule-based simulator uses the example reply
and the phone number; arbitrary style notes need the real LLM).

## D11 — Analytics (PRD §12)

**Decision.** Minimal event tracking (`signup-completed`, `google-connected`,
`first-reply-approved`, `plan-changed`, `push-permission-granted`,
`demo-review-simulated`, `sound-played`) logged to local state + console. Wire to a
real product-analytics tool in production.

## D12 — Accessibility & responsive behavior

**Decision.** Tone cards are keyboard-operable radios with Enter/Space; preview
buttons have ARIA labels; toasts use `role="status"`/`aria-live`; modals close on
Escape and restore focus. The sidebar collapses to a bottom nav under 1000px and
cards stack under 640px, per PRD §7.

## D13 — Privacy / Terms pages

**Decision.** Minimal but present (PRD §4), with a visible note that the copy is a
plain-language prototype version to be replaced by reviewed legal text.

---

## Open questions (carried from PRD §16, unchanged)

- Current 2026 status of Google Business Profile reply API scopes and quotas
- Depth of Facebook Page reviews support for the first public release
- Final AI provider and cost controls / caching strategy
- Whether multiple Google locations under one account will be supported post-MVP

## New question raised by D3

- Do we accept "in-app tone guaranteed; OS-push sound per platform defaults" for
  launch, or invest in an Android channel-based sound (and possibly a native
  wrapper) before the Pro push launch?

---

# Multi-industry + live release (branch `multi-industry-live`)

## D14 — Scope expansion: one catalog serves every local-business vertical

**Decision.** AfterJob is no longer HVAC/plumbing-specific. `js/industries.js`
holds a catalog of **17 verticals + "Other local business"**: home services
(HVAC, plumbing, electrical, roofing, solar, landscaping, pest, cleaning,
painting), health & beauty (dental, med spa, chiro/physio, salon), auto & pets
(auto repair, veterinary), fitness & food (gym, restaurant) and a generic
fallback. Every entry carries vocabulary (`noun`, `jobNoun`), a sample company
and city, 8–10 seeded reviews, per-trade issue keywords, closing lines for
positive replies, request-message templates and a voice-note placeholder.

**Why.** The product idea (reviews in → AI draft → approve) is identical across
local businesses; only the language differs. One catalog object per vertical
means adding an industry = adding data, not code. The founder named dental,
med spas, solar and roofers explicitly and asked us *not* to limit the list —
the "Other" entry with generic seeds covers anything unlisted.

**Tailoring mechanics.** Onboarding writes `user.industry`; `AJStore.industry()`
resolves it; drafts/seeded inbox/demo pools/request messages all read from the
catalog. Switching industry in Settings re-tailors vocabulary immediately and
offers to replace the sample reviews.

## D15 — Onboarding order and the single-location field

**Decision.** Steps are now Welcome → **Your business** (business name, industry
dropdown grouped by category, city/region, phone, voice notes) → Connect Google →
Your location (confirms `{company} — {city}`) → Plan. Location is a free-text
city/region: the MVP is single-location by design and the Google sync is
simulated, so a full address picker would be theater.

**Why.** The founder asked for name → industry → location onboarding with the
dashboard tailored from those inputs. Collecting industry *before* the Google
step lets the simulated "pull reviews" deliver the industry's own sample inbox.

## D16 — Demo stays; live mode rides the same code

**Decision.** The app detects its environment at boot: `GET /api/health` (3.5s
timeout) answers → **live mode** (Cloudflare accounts + D1 sync + Workers AI +
Creem). No answer, or the visitor opened `#/demo` / "Try the live demo"
(`afterjob.forcedemo` in localStorage) → **demo mode**: the original
everything-local experience, now industry-aware. The shell shows a
"Live · Cloudflare" or "Demo mode" chip; Demo tools exist only in demo mode.

**Why.** Prospects must be able to try before signup (founder requirement), and
the offline engine doubles as the AI fallback in live mode — one codebase, two
modes, no build step, no framework.

## D17 — Live backend: Pages Functions + D1, zero npm dependencies

**Decision.** The backend is Cloudflare Pages Functions (`functions/`) with a D1
binding: PBKDF2-SHA256 password hashing (120k iterations, WebCrypto), sessions
as SHA-256-hashed opaque tokens in HttpOnly `SameSite=Lax` cookies (30-day
sliding expiry), the whole client state blob stored per user in `app_states`
(last-write-wins with a staleness check → 409 carrying the server copy),
profile fields mirrored into `users` for AI/billing consistency.

**Why.** The stack the founder chose is Cloudflare end-to-end. D1 + WebCrypto
covers auth and storage without introducing any npm dependency or build step —
the repo stays auditable vanilla JS. OAuth (Google) and email verification are
the known gaps for production hardening.

## D18 — AI in live mode: Cloudflare Workers AI with honest fallback

**Decision.** `/api/ai/draft` calls Workers AI — default model
`@cf/meta/llama-3.3-70b-instruct-fp8-fast`, overridable via the `AI_MODEL` var —
with the PRD §6.4 rules as the system prompt plus industry vocabulary and the
owner's voice notes/example. 15 calls/minute per user enforced in D1; an expired
trial gets 402. Any AI failure (binding missing, model down, local dev) returns
502 and the client silently regenerates with the offline template engine, marking
the composer "Draft (offline template)".

**Why.** The founder asked what AI the demo used and to use Cloudflare for AI.
Answer recorded here for posterity: **the demo used no AI model at all** —
`js/drafts.js` is a rule-based template engine. Workers AI keeps everything on
the founder's Cloudflare bill with no third-party key; the fallback guarantees
the product works even when the model isn't reachable.

## D19 — Payments via Creem.io (merchant of record)

**Decision.** Settings → Billing → upgrade calls `/api/billing/checkout`, which
creates a Creem checkout session (`POST {api}.creem.io/v1/checkouts`,
`x-api-key` header) for one of four products (Starter/Pro × monthly/annual,
IDs in `CREEM_PRODUCT_*` secrets), passing `{userId, plan, cycle}` in
`metadata` and the user's email. The browser redirects to `checkout_url` and
returns to `/#/app/settings/billing`. `/api/billing/webhook` verifies the
`creem-signature` header (HMAC-SHA256 of the raw body with the webhook secret),
de-duplicates by event id in `webhook_events`, and applies:
`checkout.completed`/`subscription.active`/`paid`/`update` → plan set;
`canceled`/`scheduled_cancel` → status only (access to period end);
`past_due`/`unpaid` → status only; `expired` → plan back to trial.

**Why.** Creem is the founder's chosen payment provider and acts as merchant of
record (cards, invoices, taxes). Webhooks are authoritative; the client-side
plan switch exists only in demo mode. The endpoint degrades with a clear
operator-facing error until products/secrets are configured.

## D20 — Honest live-mode boundaries (Google, posting, email/SMS)

**Decision.** In live mode: the Google connect step is still simulated and
labeled "being finalized"; real reviews enter via the **Add review** manual
entry; Approve & Post marks replied and offers **Copy reply** (no Google reply
API yet); SMS/email toggles persist but have no server delivery yet. Demo
boundaries are unchanged and labeled "(demo)".

**Why.** Shipping a live app that pretends to sync Google would fail the first
real customer. Every simulated piece states what it is; the PRD's production
mapping (§3) is unchanged and tracked in the open questions below.

## Open questions added by this release

- Google Business Profile OAuth + sync cadence for live mode (scopes/quotas per
  PRD §16) — the next milestone
- Google reply API for true in-app posting; until then Copy-reply flow
- Email/SMS provider (Resend/Twilio) wiring behind the existing toggles
- Multiple locations per account (post-MVP, per PRD §16)

---

# Option A port (branch `feature/multi-industry`, 2026-12-20)

## D21 — Single backend: Worker + Better Auth + normalized D1 (supersedes D17, D19 details)

**Decision.** The multi-industry frontend/catalog (D14–D16, D18, D20 stand)
is ported onto the previously chosen backend. D17's Pages Functions +
custom PBKDF2 auth + `app_states` JSON blob are **removed**: identity is
Better Auth on D1 (`user/session/account/verification`), app data is
normalized (`business/settings/review/analytics_event`), and the industry
identity lands as validated columns (`business.industry`,
`industry_label`, `city`, migration 0004) — the multi-industry shape,
without losing per-review ownership/audit. `js/api.js` is an adapter from
the UI's expected surface to `/api/auth/*`, `/api/me`, `/api/reviews`,
`/api/billing/*`, `/api/ai/draft`.

**Billing.** D19's Creem choice stands; its product shape does not.
Encoded founding terms: Starter $29/mo, Pro $49/mo locked for life
(public $59/$89), 14-day trial, $999 lifetime Pro capped at 10 spots via
the `founding_lifetime_spot` ledger (migration 0003). Entitlement only
from verified webhooks; live payments gated behind explicit owner
approval (`CREEM_LIVE_PAYMENTS_APPROVED`). See docs/CREEM-SETUP.md.

**AI.** D18 stands, moved into `src/ai.ts`: Workers AI draft, PRD rules,
industry vocabulary from the server registry (`src/industries.ts`),
15/min atomic rate limit, 402 on expired trial, 502 → offline template
fallback. Draft only — a human approves every reply; nothing auto-posts.

**Hold points.** Nothing here is deployed or merged. Remote migrations
0003+0004, merge to experiment, Workers Builds deployment +
`BETTER_AUTH_SECRET`, and live payments each await Abayomi's approval.


---

# Pricing decisions (2026-12-24, Abayomi)

- Tier names **Starter / Pro / Growth** are final ($49/$99/$199 launch,
  annual 2 months free).
- **Card upfront for the 14-day trial** — business owners; card required
  at checkout, no charge for 14 days, cancel anytime before day 14.
- **30-day money-back guarantee** from first charge (owners judge on a
  monthly review cycle; trial + guarantee stack).
- **Price-rise trigger wording:** "Launch pricing is for the founding
  cohort. When the 20 founding spots fill — or January 31, whichever
  comes first — prices go up for everyone after. Founding members keep
  their rate for life." Real mechanism + deadline + reason why; never
  cross out invented future prices; founding scarcity honest
  (20 spots, lifetime 10).


---

# Founding pricing change (2027-01-01, Abayomi)

- Founding offer is ONLY **$999 Lifetime** (unchanged) + **$499 for
  year one, then $59/mo locked** while subscribed.
- Discounted per-month founding **$29 Starter / $49 Pro REMOVED** from
  site and checkout. Earlier $29/$49 promises to prospects who accept
  are honoured as grandfathered legacy plans (webhook-recognised in
  `src/billing.ts` `LEGACY_PLANS`, never checkout-able, not on site).
- **$499/$59 = Growth scope incl. Lead Saver** (confirmed
  2027-01-01) — both founding doors are Growth; copy must not sell
  one door against the other. Remaining assumptions:
  no trial (charged today), 30-day money-back, founding close
  January 31, 2027 or 20 spots.
- **$999 Lifetime = Growth in full, Lead Saver included** (confirmed
  2027-01-01), one location, fair-use. This supersedes the earlier
  Pro-review-suite / Lead-Saver-add-on scope in code and copy; blog
  posts already said Growth-in-full. Billing maps the internal
  `lifetime-pro` key (historical Creem/env name, kept) to plan
  `growth`; `src/entitlement.ts` planTier gives lifetime tier 3.
  PR #37 must keep this mapping when it rebases (it mapped lifetime
  to Pro with Lead Saver as add-on).
- $499 checkout is wired to `CREEM_PRODUCT_FOUNDING_499` and stays
  gracefully disabled until that Creem product exists and the var is
  set. Regular $49/$99/$199, 14-day trial, annual 2 months free and
  30-day money-back are unchanged.
