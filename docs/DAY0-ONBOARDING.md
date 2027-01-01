# Day-0 onboarding — GBP access gate + notification sheet

Preview branch work (base: PR #40 `preview/dashboard-hub-login`). **Nothing here
is merged, pushed, or deployed** — preview-before-merge applies. Screenshots:
`docs/screenshots/day0-*.png` (desktop + mobile, light + dark, gate / skip-wins /
pending / sheet / iOS variant / inbox-after-skip).

## What the owner sees

The first landing in the dashboard after signup/onboarding completion is no
longer the inbox. It is a two-step Day-0 sequence, in this order, before
inbox/wins:

1. **GBP / agency-access gate** (`js/day0-onboarding.js`, `css/day0-onboarding.css`)
   - Headline: "First, give AfterJob access to your Google profile" — navy
     `#0F1B2D` brand panel, amber `#F59E0B` accents, blue `#2563EB` primary,
     Inter; light + dark; full-screen stacked on mobile.
   - Embedded walkthrough video slot (see drop-in below) with a graceful
     branded placeholder while the MP4 does not exist.
   - Copy button for Agency Group ID **`5895086268`**, 4 numbered steps,
     optional profile name/link to speed verification, trust line
     ("You stay the owner… never your Google password").
   - **"I've added AfterJob"** → existing `AJAgency.postState({action:"claim"})`
     → `POST /api/me/agency` → `pending_verification` ("Checking your access",
     explicitly *pending, not verified*) → Continue. Admin verify/reject flow
     is unchanged; a rejected claim re-opens the gate with the admin's note.
   - **"Skip for now"** → no-access **wins variant** panel (drafts +
     copy-into-Google, review request link/QR, email alerts still work;
     automatic pull-in and one-tap posting wait for access) → Continue.
     In the inbox a green wins strip sits above the existing agency card for
     that session. The gate **repeats next sessions** until the claim is
     pending/verified — it never hard-locks (Skip/Escape/scrim always exit),
     and persistent skippers get relief: skips 1–2 repeat next session,
     skips 3–6 at most once per 24h, skips 7+ at most once per 7 days.
     The inbox agency card remains visible throughout regardless.
   - Already pending/verified (e.g. claimed during onboarding step 2) → no
     gate. The owner/admin account (`buildingsaasapps@gmail.com`) is exempt.

2. **Notification permission bottom sheet** — only after step 1 completes or
   is skipped (or immediately on first landing if the gate was already done).
   Native-style pre-prompt, not a Settings hunt: grabber, bell, mock
   lock-screen notification, **Allow notifications / Not now**.
   - Allow → `Notification.requestPermission()` → subscribe via the **PR #37
     contract** → test notification. Result states are shown in-sheet:
     subscribed (+ test sent), *push not configured yet*, *push is a Pro
     feature* (402), denied, unsupported.
   - **Not now** → cooldown 3d → 7d → 30d. Never every load.
   - **Denied** → recorded, no nagging; after 30 days a one-off
     "alerts are blocked" sheet explains browser site-settings unblocking,
     at most once per 30d. A pre-existing denial (e.g. from Settings) is
     recorded on first sight, not nagged.
   - **iOS Safari tab** → install instructions instead of a dead Allow button
     (Share → Add to Home Screen → open from icon; iOS 16.4+). 1-day
     cooldown so installing and returning re-asks promptly. Installed PWA
     gets the normal ask.
   - Permission granted but not subscribed (push was unconfigured on Day 0,
     or plan changed) → subscribe **retries silently once per session**;
     the owner is never re-asked for permission they already gave.

## Sequence

```mermaid
flowchart TD
  A[Signup / onboarding complete] --> B[Land in dashboard #/app/*]
  B --> C{Agency status?}
  C -- verified / pending --> F{Notification due?}
  C -- not_added / rejected --> D[Step 1: GBP access gate]
  D -- I've added --> E[Pending verification panel]
  D -- Skip for now --> E2[No-access wins panel]
  E --> F
  E2 --> F
  F -- due --> G[Step 2: Allow / Not now sheet]
  F -- granted, unsubscribed --> H[Silent subscribe retry]
  F -- subscribed / cooldown / denied --> I[Inbox]
  G -- Allow --> J[requestPermission -> subscribe -> test]
  G -- Not now --> I
  J --> I
  I --> K[Next session: gate repeats until pending/verified]
```

## Walkthrough video drop-in (produced separately)

- **Video:** `assets/onboarding/gbp-access-walkthrough.mp4` — v2 real screen recording in R2 bucket `afterjob-media` (key `onboarding/gbp-access-walkthrough-v2.mp4`), streamed by the Worker route in `src/worker.ts`
  with exactly this name; no code change. Until then the placeholder shows.
- **Poster:** `assets/onboarding/gbp-access-walkthrough-poster.svg` (present).
- Recommended: H.264 MP4, 1280×720, `+faststart`, burned-in captions,
  ≤ ~8 MB. Content: copy `5895086268` → business.google.com → pick business
  → Users / Managers → Add (agency/group) → paste → back → "I've added
  AfterJob". The SW deliberately never caches the MP4 in Cache Storage.

## Persistence — no new migration (deliberate)

| State | Where | Why |
|---|---|---|
| Agency claim/pending/verified/rejected | **Server** (D1, migration 0007, `/api/me/agency`) | Already the truth; gate reads it, claim writes it. |
| Gate skip count / last skip | `localStorage afterjob.day0.v1` + `sessionStorage` session flag | Skip is *meant* to repeat next session; a server field would suppress the ask cross-device against spec. |
| Notification dismiss/denied/cooldowns | `localStorage afterjob.day0.v1` | Permission is per device/browser; cooldowns must be too. |
| Push subscription | PR #37 `push_subscription` table | Unchanged, not duplicated. |

So **no `0010` migration is added**. If cross-device skip analytics are wanted
later, the reserved shape is `business.day0_gate_skipped_at / _skip_count`
(+ whitelist in `src/api.ts` BUSINESS_FIELDS + `js/api.js` sync) — but note
the numbering collision below before using `0010`.

State is keyed to the signed-in email; a different account on the same
browser starts fresh. Analytics events: `day0-gate-shown/skipped/claimed`,
`day0-notify-shown/dismissed/denied/subscribed/not-configured/plan-gated`
(via existing `AJStore.track`).

## Merge order and PR #37 / PR #40 dependencies

**Recommended: PR #40 (base) → PR #37 (push server) → this Day-0 work.**
Day-0 also works if merged before PR #37 (see fallbacks), but the full
"Allow → subscribed → server test push" path needs PR #37 + VAPID secrets.

Known overlaps to resolve at merge (all small, all mechanical):

| File | PR #37 | Day-0 | Resolution |
|---|---|---|---|
| `assets/sw.js` | v5, precache + `push.js`, push/click handlers | **v6**, absolute precache paths, + day0 css/js/poster, same push/click handlers, `/api/` never cached, MP4 not cached | Take Day-0 file, uncomment the `"/js/push.js"` precache line, keep **v6** (highest). |
| `index.html` | adds `js/push.js` script | adds day0 css + `js/day0-onboarding.js` after `app.js` | Keep both script tags; order between push.js and day0 does not matter (day0 checks `window.AJPush` at click time). |
| `package.json` | adds `test:push`, `test:entitlement` to chain | adds `test:day0` to chain | Union the chain. |
| `migrations/` | `0008_push_subscriptions.sql` | none | **Renumber PR #37's to `0010_push_subscriptions.sql`** — `0008_dismissed_banners` and `0009_demo_cleared` already exist on the PR #40 base, so `0008` would be a duplicate prefix with ambiguous apply order. |
| `js/views-settings.js`, `js/store.js`, `src/api.ts`, `src/push.ts` | modified/added by PR #37 | **untouched** | No conflict. Settings push button is left to PR #37. |
| `js/agency-card.js` | untouched | exports `postState`; demo fallback ID `5895086268` | No conflict. Live ID still server-authoritative (incl. null). |

### VAPID secrets needed (PR #37, names only — see its `docs/PUSH-SETUP.md`)

`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
(`mailto:support@useafterjob.app`) as Worker secrets, plus the push
migration applied. Unset = clean "push not configured yet" Day-0 state,
permission still banked, silent subscribe retry later. Nothing errors.

### Fallback matrix (before PR #37 / without VAPID)

| Situation | Owner sees |
|---|---|
| `/api/push/config` 404 or `configured:false` | "Notifications allowed — Push not configured yet" + local test notification; alerts while app open; auto-completes later. |
| Subscribe 402 (Starter) | "Push is a Pro feature" + local test; not re-asked on same plan; upgrade finishes setup silently. Trial/Pro/Growth unaffected. |
| Server test push fails | Local SW `showNotification` test instead. |
| Video MP4 absent | Poster placeholder + written steps. |
| Agency API unreachable (demo/offline) | Demo agency state, published ID `5895086268`, claim goes pending locally. |

## Bugs found while building (flagged, fixed here where in scope)

1. **SW precache could never install.** Paths were relative (`./index.html`)
   from `assets/sw.js`, resolving under `/assets/` → 404 → `cache.addAll`
   rejected → install failed → **no push subscription could ever be
   created**, PR #37 included. Fixed: absolute paths + per-entry
   `allSettled`. PR #37's `assets/sw.js` still carries the relative paths —
   take the Day-0 file at merge (table above).
2. **PR #37 `js/push.js` `enable()` awaits `navigator.serviceWorker.ready`.**
   The SW scope is `/assets/`, which does not match the page URL, so `ready`
   can stay pending forever and hang Enable. Day-0's inline client waits on
   the registration it got (with timeout) instead; PR #37 should do the
   same. When `window.AJPush` is present Day-0 delegates to it, so fix
   PR #37 before relying on the merged path.
3. SW scope stays `/assets/` (inherited). Push + notificationclick work from
   there; offline-shell control of `/` does not. Moving to `/sw.js` changes
   scope and orphans existing subscriptions — separate decision, not done.

## Files changed

- `js/day0-onboarding.js` (new) — sequence, gate, sheet, push contract client,
  pure decision logic (`gateDecision`/`notifyDecision`, exported for tests).
- `css/day0-onboarding.css` (new) — Grok navy/amber/blue, light+dark, mobile
  bottom sheet, reduced-motion.
- `assets/onboarding/gbp-access-walkthrough-poster.svg` (new) — poster/placeholder.
- `assets/sw.js` — v6, absolute precache, PR #37-compatible push/click
  handlers, `/api/` bypass, no media caching.
- `js/agency-card.js` — export `postState`; demo ID fallback. Nothing else.
- `index.html` — day0 css + script tags.
- `tests/day0-onboarding.test.mjs` (new) + `package.json` `test:day0`.
- `docs/DAY0-ONBOARDING.md`, `docs/screenshots/day0-*.png` (this doc + QA).

## Tests / QA

- `npm run test:day0` — 20 checks: gate/notify decisions (skip relief,
  dismiss/denied/iOS/plan-gated cooldowns), VAPID decoding, contract
  assertions (video paths, ID, PR #37 endpoints, SW handlers, wiring).
- Existing suite (`npm test`) **cannot run in this sparse local copy**
  (`node_modules`, `src/lib/`, `vendor/`, other `tests/*` absent — fails at
  `esbuild: not found` before any Day-0 code). Run it in the full repo at
  merge. All `js/*.js` + `assets/sw.js` pass `node --check`.
- Headless-Chromium QA against the real app (demo mode, onboarded user):
  gate desktop/mobile × light/dark with ID + placeholder; Skip → wins →
  sheet → Not now → inbox with wins strip + agency card, gate not repeated
  in-session; claim → `pending_verification` → sheet; Allow with headless
  auto-deny → denied result state; iOS variant. No page errors.
  Real-device checks still owed at preview: Android Chrome Allow →
  subscribed → server test push (needs PR #37 + VAPID), iPhone installed-PWA
  ask, walkthrough video once produced.

## Assumptions / decisions for review

- Gate overlays the dashboard on any `#/app/*` landing (not only inbox), so a
  deep link can't bypass Day 0; admin route/account exempt.
- Existing onboarded owners who never added access also get the gate next
  session (same repeat-until-verified rule), with skip relief above.
- Sheet shows to Starter too (permission banked, Pro note shown) rather than
  silently skipping — flip to plan-gating the sheet itself if preferred.
- Demo mode shows the full sequence (local agency state) — it is part of the
  product demo and the preview path.
