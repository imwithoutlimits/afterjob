# AfterJob Visual Transformation — Deliverable Spec

## 1. Architecture & Token Spec

| Category | Tokens / Values |
|----------|-----------------|
| **Display font** | `Plus Jakarta Sans`, fallback `Space Grotesk`, system-ui |
| **Body font** | `Inter`, system-ui stack |
| **Mono** | `JetBrains Mono`, ui-monospace — timestamps, chips, KPIs (`tabular-nums`) |
| **Light canvas** | `--bg-canvas: #FAFAFA`, `--bg-surface: #FFFFFF`, `--bg-elevated: #FFFFFF` |
| **Dark canvas** | `--bg-canvas: #09090B`, `--bg-surface: #111114`, `--bg-elevated: #18181B` |
| **Borders** | Hairline `color-mix` alpha 8–16%; focus `#2563EB` / `#3B82F6` |
| **Accent** | Light `#2563EB` · Dark `#3B82F6` |
| **Semantic** | Success / warning / danger + rating 5→1; chips: Live, Demo, Disconnected, Trial, Draft, Pending, Approved, Fallback |
| **Radii** | xs 4 · sm 6 · md 10 · lg 14 · xl 18 · 2xl 24 · full |
| **Motion** | `--ease-out-expo`, `--ease-spring-snappy`; micro 120ms · fast 180 · base 260 · slow 420 |
| **Z-index** | base 1 · sticky 40 · dropdown 50 · drawer 60 · modal 70 · toast 80 · overlay 90 |
| **Theme** | `data-theme="light\|dark"` + inline head bootstrap (zero FOUC); persists `afterjob-theme` |
| **Reduced motion** | All durations → 0; skeleton static; no travel animations |

---

## 2. File-by-File Drop-In Code

| File | Role |
|------|------|
| `index.html` | Entry, FOUC-safe theme script, font preconnect, CSS/JS module order |
| `css/styles.css` | Full design system + public + app shell + inbox + settings + modal/toast |
| `css/leadsaver.css` | Lead conversation bubbles, KPI, integration status, lead cards |
| `js/ui.js` | Theme, toasts, focus-trap modal, segmented indicator, icons, stars, escapeHtml |
| `js/router.js` | Hash router with `:param`, before-hook, `routechange` event |
| `js/views-public.js` | Landing + interactive demo (3 scenarios × industries), pricing, FAQ, onboarding, legal, sign-in |
| `js/views-inbox.js` | Split-pane inbox, filters, AI draft badge, Approve / Copy / Regenerate / Mark-replied, flags |
| `js/views-leadsaver.js` | KPI strip, lead list + conversation inspector, Twilio/n8n status, status transitions |
| `js/views-settings.js` | Business, Voice, AJNotify (6 tones + Web Audio test), QR, Integrations + Demo tools, Billing/Creem |
| `js/app.js` | Mode detect (`/api/health` / forcedemo), app shell, route table, flag bus |
| `manifest.webmanifest` | Basic PWA manifest |

**No placeholders.** All handlers wired. Demo tools gated to Demo mode. API routes assumed at `/api/*` but UI degrades honestly when unreachable.

---

## 3. Edge-Case & Contract Verification Matrix

| # | Edge case | How handled |
|---|-----------|-------------|
| 1 | **Offline AI fallback** | `offlineAi` flag → chip `Draft (offline template)`; Regenerate uses template path |
| 2 | **Rate limit 15/min** | `rateLimited` flag surfaces `15/min` chip on composer |
| 3 | **Google disconnected** | Banner; reviews read-only; composer disabled; demo-review simulation blocked; reconnect CTA in Settings |
| 4 | **Trial expired (402)** | Banner; Approve / Regenerate / Mark-replied disabled; upgrade CTA → Billing; push-approve would route to Billing (UI toast + navigate) |
| 5 | **Push-approve guard** | Approve never posts empty; toast + audit-style message `human-approved`; trial path routes to billing |
| 6 | **Demo / Live parity** | Mode chip; Demo tools only when `mode === "demo"`; health probe or `afterjob.forcedemo` / `#/demo` |
| 7 | **Pricing / founding copy** | Starter $49 · Pro $99 · Growth $199; annual 2 mo free; founding banner exact mandated copy; no fake strikethrough |
| 8 | **Reduced motion** | CSS media query zeros durations; skeleton stops; no transform travel |
| 9 | **Mobile nav** | Sidebar ≥1000px; bottom nav &lt;1000px; public mobile drawer; card stacking via grid |
| 10 | **QR / audio a11y** | QR card + export affordance; Test 5★/3★ buttons with `aria` via toast; mute + volume; OS-push caveat in copy; modal focus trap + Escape |

**Human-in-the-loop:** Every primary action is Approve / explicit user gesture. Copy never implies auto-post.

---

## 4. Originality & Legacy-Drift Audit

**Originality**
- Zero Cal.com brand, logo, scheduling copy, or component names.
- Design discipline only: Swiss/linear surfaces, hairline borders, segmented sliding indicator, motion curves, typography pairing.
- Domain language is AfterJob-native: Lead Saver, AJNotify, Workers AI / offline template, GBP drafts, founding cohort.

**Legacy pricing / auth strings to reconcile (do not invent entitlement logic)**
- Old founding rates `$29` / `$49` (if present in any legacy assets) → current **Starter $49 · Pro $99 · Growth $199**.
- Trial: **card upfront**, 14 days free, cancel before day 14; **30-day money-back from first charge**.
- Auth: Better Auth + D1 assumed; UI uses session keys `afterjob-session` / `afterjob-onboarded` for demo routing only.
- Founding: *“Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life.”* — used verbatim; no invented future strikethrough prices.

**Contract fidelity**
- Routes preserved conceptually: `/api/auth/*`, `/api/me`, `/api/reviews`, `/api/ai/draft`, `/api/billing/*`, `/api/health`.
- Nothing auto-posts.
- Dual-mode honest.
- No-build static assets structure ready for Cloudflare Worker static assets + `.assetsignore`.
