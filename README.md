# AfterJob — complete front-end implementation

Cal.com-caliber interaction design, 100% original copy, domain semantics, and architecture.
**Pure HTML/CSS/ES JavaScript. No build step, no framework, no external JS dependencies,
inline SVG only.** Drop these files into the repository as-is and commit.

## Run

Any static file server works:

```
cd afterjob/
python3 -m http.server 8080     # or npx serve, or any CDN/static host
open http://localhost:8080
```

Opening `index.html` directly from disk also works. Without the deployed backend
(Better Auth + Cloudflare D1 + the API routes below), the app detects the dead
`/api/health` and the live routes explain themselves; `#/demo` is the full product
with simulated data and latency.

## File map

| File | Role |
|---|---|
| `index.html` | Shell, zero-FOUC inline theme boot, overlay roots, script order |
| `css/styles.css` | Design system: tokens, light/dark, components, motion, breakpoints |
| `css/leadsaver.css` | Lead Saver specifics: call feed, SMS threads, QR panel |
| `js/ui.js` | Component kit: toasts, drawer/modals, segmented control, focus trap, icons, AJNotify Web Audio engine, header/bottom-nav chrome |
| `js/router.js` | Hash router with demo/live guards, per-route titles, view cleanup |
| `js/app.js` | State, pricing source of truth, demo store + simulated API, live API client, 15/min rate limiter, guardrail AI templates, 402 paywall, push approval guard, boot |
| `js/views-public.js` | Landing: hero, Workspace Simulator (3 scenarios × 5 industry morphs, live QR), pillars, 17 verticals, pricing, FAQ, footer, sign-in |
| `js/views-inbox.js` | Review inbox: KPI, filters, detail drawer, AI draft, one-tap approve |
| `js/views-leadsaver.js` | Missed-call feed, review requests, quiet hours, 60-day dedup, QR panel |
| `js/views-settings.js` | Profile, notifications, integrations, Creem billing, demo controls |
| `vendor/qrcode-generator.js` | Original QR encoder (byte mode, v1–5, ECC-M) with SVG + PNG export |

## Design system tokens

- Light `#FAFAFA/#FFFFFF`, dark `#09090B/#111114`; brand viridian `#0E7B5B` (light) / `#27B285` (dark); amber `#D97706` for warnings/stars; danger `#B42318`.
- 1px hairline borders via `color-mix()`/alpha tokens (`--border`, `--border-strong`).
- Type: Plus Jakarta Sans display, Inter body, JetBrains Mono for every count/KPI/price with `font-variant-numeric: tabular-nums`.
- Motion: 120–240ms micro-interactions, 260–420ms drawers/sheets, spring `cubic-bezier(.22,1.2,.36,1)` on the segmented control, expo easing elsewhere, `scale(.98)` press states, skeleton shimmer.
- First-frame theme via inline boot script in `<head>` — zero FOUC, honors `prefers-color-scheme` and the stored `afterjob.theme`.

## API surface (unchanged contract)

`GET /api/health` · `GET /api/me` · `GET /api/reviews` · `POST /api/reviews/:id/approve-reply`
`POST /api/reviews/:id/flag` · `GET /api/leads` · `POST /api/leads/:id/sms` · `POST /api/leads/:id/callback`
`POST /api/request-review` · `POST /api/ai/draft` · `POST /api/ai/gbp-draft` · `POST /api/settings`
`POST /api/billing/checkout` · `POST /api/auth/sign-in` · `POST /api/integrations/google/{connect,disconnect}`
Better Auth + D1 assumptions preserved; demo mode simulates every route with realistic latency.
A 402 from any endpoint raises the soft paywall without blocking the read path.

## Ten edge cases — where to verify each

1. **Offline AI template fallback** — Settings → Integrations → "force offline fallback", then Inbox → open a review → Draft reply: chip flips to *offline template fallback*, same ≤120-word guardrails.
2. **15/min rate limit** — Inbox drawer: regenerate drafts; the chip counts down `15/15 → 0/15`; at zero the button locks with a live countdown and a toast.
3. **Google disconnect = read-only** — Settings → Integrations → Disconnect → confirm: inbox shows the dashed read-only banner, `Approve & publish` is disabled with an explanatory tooltip; reconnect restores.
4. **Trial expiry 402 soft paywall** — Settings → Billing → "Simulate trial expiry (402)": ribbon appears, publishing gates, reading stays open; "Restore trial" clears it. The same ribbon is raised by any live 402.
5. **Push approval guard** — Settings → Notifications → "Test approval push": the notification/toast *routes attention* to the approval drawer on click; the drawer still requires your tap on Approve. No path from a push to a publish exists in the code.
6. **Demo/Live consistency** — `#/demo`, `afterjob.forcedemo` (Settings → Demo controls), and the account menu all enter the same renderers as live; only the data source differs; demo badges and "(Demo)" suffixes on action toasts keep it honest.
7. **Pricing copy** — Landing pricing + Settings billing both render from the single `AJ.pricing` object: $49/$99/$199 monthly; annual = 10 months billed for 12 shown as real math; 14-day trial card-required; 30-day refund; founder seats 20 or Jan 31, 2027. No strikethrough anywhere.
8. **Reduced motion** — every animation, simulator auto-play, shimmer, pulse, drawer and seg transition collapse under `prefers-reduced-motion` (CSS kill-switch + JS checks); simulator falls back to manual stepping.
9. **Mobile nav** — under 1000px app mode: bottom tab bar with safe-area padding; landing nav condenses; under 640px: cards stack, KPI grid 2-col, drawer becomes a bottom sheet.
10. **QR & audio accessibility** — QR renders as real SVG with `role="img"`, an aria-label that says what it does, a plain-text link fallback beside it, PNG export (480px, 4-module quiet zone); tones expose mute, labeled volume control, urgent-pulse toggle, and a visual pulse as the no-audio fallback.

## Human-approval invariant (in code)

The only code path that can publish a reply or post is the click handler on the
human "Approve & publish" button, and its first line is `if (!ev.isTrusted) return;` —
synthetic clicks (including anything AI-driven) are discarded. AI functions return
strings; they hold no reference to any publish endpoint.

## Originality & legacy audit

- Zero text, tokens, component names, or code copied from Cal.com; the benchmark is behavioral (density, motion discipline, segmented controls, hairline borders).
- All product copy, scenario scripts, verticals, fixtures, and the QR encoder are original to this build; the QR encoder passed an algebraic self-test (zero Reed–Solomon syndromes, full module placement, valid BCH format bits, deterministic output) in CI.
- Pricing honesty: legacy $29/$49 pre-2026 tiers are *grandfathered, intentionally not displayed*, and flagged in code (`AJ.pricing.legacy.audit`) for verification against Creem product records before any future display. No fake discounts or "compare-at" prices exist in the UI.

## Known scope limits

- QR encoder supports byte-mode, versions 1–5, ECC level M (≤84-byte payloads — review links are far shorter by design; longer input returns `null` and the UI offers the plain link).
- Live data paths expect the deployed API; without it, live views render honest offline states. Demo covers the full behavior surface.
