# AfterJob — Review Inbox for Local Businesses

> New Google reviews in one place. AI drafts the reply — in your trade's voice. You approve in one tap.

**AfterJob** is a review inbox for **single-location local businesses** of any trade:
HVAC and plumbing were only the beginning. The multi-industry release covers
**17 verticals plus a generic fallback** — dental practices, med spas, solar
installers, roofers, salons, auto shops, veterinary clinics, gyms, restaurants
and more. Onboarding asks *what kind of business you run*, and the whole app
tailors itself: sample inbox, reply templates, vocabulary (customer vs patient
vs client; job vs visit vs appointment), request messages, AI voice.

This repository is a **working live product**, not just a demo:

- **Demo mode** (kept for prospects): the original zero-backend experience —
  `#/demo` or "Try the live demo", all data in the browser, any industry.
- **Live mode** (Cloudflare): real accounts, cloud-synced data, real AI drafts,
  real payments through Creem.io. See [docs/SETUP-CLOUDFLARE.md](docs/SETUP-CLOUDFLARE.md).

---

## What works right now

| Area | What you can do |
|---|---|
| **Landing** | Multi-industry positioning, industry strip, how-it-works, pricing (Trial / Starter $59 / Pro $89) |
| **Onboarding (tailored)** | Welcome → **Your business (name + industry picker + single location + phone + AI voice)** → Connect Google → Confirm location → Plan. The industry choice drives everything inside the app |
| **Industry catalog** | 18 entries in `js/industries.js`: vocabulary, sample company/city, 8–10 seeded reviews each, per-trade issue keywords, closing lines, request messages |
| **Inbox** | Newest-first list, filters, unread dots, status pills, empty state, loading skeletons, **Add review (manual entry)** |
| **Review detail** | AI draft (Workers AI in live mode, rule engine fallback), editable composer, Approve & Post, Regenerate, Save, Copy, Mark-replied |
| **Negative-review alerts** | 1–3★ triggers the alert path: sound → browser push → push-style toast with Approve / Open (Pro) |
| **Notification tones** | Six Web Audio tones, distinct negative tone, volume, test alerts (Settings → Notifications) |
| **Request page** | Permanent review link, copy, live QR + PNG download, per-industry suggested customer messages |
| **Settings** | Profile (industry switchable, re-seeds samples), AI voice, Notifications, Integrations, Billing, Danger zone |
| **Live backend** | Cloudflare Pages Functions: session auth (PBKDF2 + D1 cookies), `/api/state` sync, `/api/ai/draft` (rate-limited, plan-gated), Creem checkout + verified webhooks, account deletion |
| **Payments** | Creem.io merchant-of-record checkout (Starter/Pro × monthly/annual) + signature-verified webhooks with idempotency |
| **PWA** | Installable, offline app shell via service worker |

### AI drafts — demo vs live

- **The demo version never used an AI model.** `js/drafts.js` is a deterministic
  rule-based engine (keyword → phrase templates) that simulates AI with zero
  backend. It still ships as the offline fallback everywhere.
- **The live app uses Cloudflare Workers AI** — default model
  `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (configurable via `AI_MODEL`).
  The system prompt enforces the same rules as the template engine (PRD §6.4):
  no invented refunds/discounts, ≤120 words, ownership for ≤3★, industry
  vocabulary, the owner's saved voice notes/example.

---

## Run it

### Demo (no setup)

```bash
python3 -m http.server 8000      # from the repo root
# open http://localhost:8000  →  “Try the live demo”
```

Any static host works. Demo data lives in `localStorage` (`afterjob.state.v1`).

### Live (Cloudflare, ~20 minutes)

```bash
bash scripts/deploy-cloudflare.sh     # or follow docs/SETUP-CLOUDFLARE.md
```

That wires up: Cloudflare Pages (hosting) + Functions (API) + D1 (database) +
Workers AI (drafts) + Creem.io (checkout & webhooks). Secrets are set with
`wrangler pages secret put …`; the product IDs come from your Creem dashboard.

**Demo mode stays available** on the live site at `#/demo` — the "Try the live
demo" button never disappears, so prospects can play before signing up.

## Repository layout

```
AfterJob/
├── index.html                  # SPA entry (hash routing)
├── css/styles.css              # design system (PRD §7)
├── js/
│   ├── industries.js           # THE industry catalog — add a vertical here
│   ├── store.js                # state store (demo: localStorage; live: D1 sync)
│   ├── api.js                  # live-mode client (auth, state sync, AI, billing)
│   ├── drafts.js               # offline rule engine (demo "AI" + live fallback)
│   ├── tones.js                # notification tone engine (Web Audio, 6 tones)
│   ├── ui.js                   # toasts, modals, icons (incl. per-industry icons)
│   ├── router.js               # hash router + guards
│   ├── views-public.js         # landing, auth, tailored onboarding, legal
│   ├── views-inbox.js          # inbox, composer, request + QR
│   ├── views-settings.js       # settings incl. billing (Creem) + tone picker
│   └── app.js                  # shell, alerts, demo tools, boot/mode detection
├── functions/                  # Cloudflare Pages Functions (ESM, no deps)
│   ├── _routes.json            # route include/exclude
│   └── api/
│       ├── health.js           # live-mode probe (frontend detects live backend)
│       ├── auth/               # signup · login · logout · me
│       ├── state.js            # GET/PUT state blob (last-write-wins)
│       ├── ai/draft.js         # Workers AI drafts (rate limit + plan gate)
│       ├── billing/            # checkout (Creem) · webhook (HMAC-verified)
│       ├── account/delete.js   # hard delete
│       └── _lib/               # auth (PBKDF2/sessions) · ai prompt · creem
├── db/schema.sql               # D1 schema
├── wrangler.toml               # Pages + D1 + AI bindings + vars
├── .dev.vars.example           # local dev secrets template
├── scripts/
│   ├── deploy-cloudflare.sh    # one-shot deployment helper
│   └── check-functions.mjs     # CI syntax check for functions
├── vendor/qrcode-generator.js  # MIT (© Kazuhiko Arase)
├── assets/                     # icons, manifest, service worker
├── docs/
│   ├── AfterJob-PRD-MVP.md     # the original PRD
│   └── SETUP-CLOUDFLARE.md     # live deployment guide
├── .github/workflows/ci.yml    # syntax checks (frontend + functions)
├── DECISIONS.md                # every spec decision
└── README.md
```

## Adding an industry

1. Open `js/industries.js`, copy any entry, change: `id`, `label`, `group`,
   `icon` (add an SVG to `ui.js` if needed), `noun`/`jobNoun`, `sampleCompany`,
   `sampleCity`, `searchTerms`, `close` lines, `issueWords`, `requestMsgs`,
   `voicePlaceholder` and 8+ `seeds` (reviews with ratings; `reply` marks a
   pre-answered one).
2. Nothing else — onboarding picker, demo pools, seed inbox, templates and
   request messages all derive from the catalog.

## Prototype/live boundaries (honest notes)

- **Google sync is still simulated** (as in the MVP). Real reviews enter the live
  inbox through *Add review* (manual entry) until Google Business Profile API
  OAuth ships. The onboarding step says so plainly in live mode.
- **Approve & Post** marks the review replied and offers *Copy reply* for pasting
  into Google in live mode; Google reply-API posting is the next milestone.
- SMS/email delivery requires a provider (Resend/Twilio) — toggles are stored
  but not yet wired server-side.

**Nothing auto-posts in any path** — `Approve & Post` or nothing, demo or live.

## Development notes

- Vanilla JS (classic scripts, no build step) + ESM functions; `node --check`
  and `scripts/check-functions.mjs` validate everything in CI.
- Accessibility: keyboard-navigable tone cards/toggles, ARIA labels, focus rings,
  live-region toasts; responsive: bottom nav < 1000px, stacked cards < 640px.
- Reset the demo: Demo tools → *Reset demo data*, or clear `afterjob.state.v1`.

## License

MIT — see [LICENSE](LICENSE). The vendored QR library keeps its own MIT notice in
[vendor/README.md](vendor/README.md).
