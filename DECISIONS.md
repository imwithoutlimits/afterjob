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
