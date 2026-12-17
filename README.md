# AfterJob — Review Inbox for HVAC & Plumbing Companies

> New Google reviews in one place. AI drafts the reply. You approve in one tap.

**AfterJob** is a focused review inbox for single-location HVAC and plumbing businesses in the US. This repository is the **MVP prototype from the PRD** (`docs/AfterJob-PRD-MVP.md`): a fully working front-end you can run and demo today, with every screen, flow and state from the spec — and **no build step**.

---

## What works right now

| Area | What you can do |
|---|---|
| **Landing** | PRD §15 copy, how-it-works, pricing (Trial / Starter $59 / Pro $89) |
| **Auth + onboarding** | Signup → forced 5-step onboarding: welcome → connect Google (simulated OAuth) → pick location → business profile + AI voice → plan |
| **Inbox** | Newest-first list, filters (All / Needs reply / Replied / 1–3★), unread dots, status pills, empty state, loading skeletons |
| **Review detail** | AI draft auto-generated on first open, editable composer, **Approve & Post**, **Regenerate draft**, Save draft, Copy, **Mark as replied without posting** |
| **Negative-review alerts** | 1–3★ triggers the alert path: sound → browser push (if allowed) → in-app push-style toast with **Approve / Open** actions (Pro) |
| **Notification sound (new)** | Pick your notification tone in Settings → Notifications — hear a new review the moment it lands, before you even look at the screen |
| **Request page** | Permanent review link, editable, copy button, **live QR code + PNG download**, 3 suggested customer messages |
| **Settings** | Profile, AI voice (notes + example reply), Notifications (email / SMS / push / sound), Integrations (disconnect → read-only + banner → reconnect), Billing (trial countdown, monthly/annual, simulated Stripe checkout + webhook), Danger zone |
| **Trial paywall** | Expire the trial from Demo tools: reading stays, posting/regenerating locks, upgrade CTA |
| **PWA** | Installable, offline app shell via service worker |

### 🔔 The notification tone picker (Settings → Notifications)

The moment a new review comes in, AfterJob plays a sound — so an owner on a job site knows it's a new review before looking at the phone.

- **Six built-in tones**, synthesized live with the Web Audio API (`js/tones.js`) — zero audio files in the repo: Steel Chime, Copper Bell, Double Ping, Marimba Drop, Wrench Tap, Urgent Pulse
- **Distinct tone for negative reviews (1–3★)** — default `Urgent Pulse` — you hear the *kind* of news, not just that there is news
- Volume slider, mute switch, and **Test 5★ / Test 3★ alerts** that replay the exact alert pipeline
- Saved per device in `localStorage`, wired into the same engine as browser push and the in-app alert

---

## Run it

Any static file server works:

```bash
# from the repo root
python3 -m http.server 8000
# then open http://localhost:8000
```

or deploy as-is to GitHub Pages / Netlify / Vercel — no build, no config.

**Demo mode:** any email + a 6+ character password signs you up. All data lives in `localStorage` (nothing leaves the browser). Use the **Demo tools** menu in the top bar to simulate incoming reviews, expire the trial, or reset the data. Settings → Danger zone also has a reset.

The fastest way to see the headline flow: sign up → click through onboarding → from **Demo tools** run *Simulate 1★ review* → hear the tone, get the push-style toast → **Approve** from the toast.

## Repository layout

```
AfterJob/
├── index.html                  # single-page app entry (hash routing)
├── css/
│   └── styles.css              # design system: tokens + components (PRD §7)
├── js/
│   ├── tones.js                # notification tone engine (Web Audio, 6 tones)
│   ├── store.js                # localStorage store + seeded demo reviews
│   ├── drafts.js               # simulated AI drafts (PRD §6.4 rules)
│   ├── ui.js                   # toasts, modals, stars, icons, helpers
│   ├── router.js               # hash router + guards
│   ├── views-public.js         # landing, auth, onboarding, privacy/terms
│   ├── views-inbox.js          # inbox list, detail/composer, request + QR
│   ├── views-settings.js       # settings incl. the tone picker
│   └── app.js                  # shell, notification engine, demo tools, boot
├── vendor/
│   └── qrcode-generator.js     # MIT (c) Kazuhiko Arase — see vendor/README.md
├── assets/                     # icons, manifest, service worker
├── docs/
│   └── AfterJob-PRD-MVP.md     # the PRD (single source of truth)
├── .github/workflows/ci.yml    # node --check on every JS file
├── DECISIONS.md                # every spec decision + production mapping
└── README.md
```

## Prototype vs. production (honest boundaries)

This prototype simulates the backend. `DECISIONS.md` maps every simulated piece to the production stack from the PRD (Next.js + Postgres + Stripe + Resend + Twilio + Web Push + Claude). Short version:

| Simulated in the prototype | Production replacement (per PRD §3) |
|---|---|
| localStorage store | Postgres + Drizzle ORM |
| Signup/login forms | Clerk / Supabase Auth (email + Google OAuth) |
| Simulated Google OAuth + sync | Google Business Profile API (OAuth 2.0, poll every 15–30 min) |
| Rule-based AI drafts | Claude (structured JSON, PRD §6.4 system prompt) |
| In-app post + copy fallback | Google reply API, idempotent posting |
| Simulated Stripe checkout | Stripe Checkout + Customer Portal + webhooks |
| In-app push-style toast | Web Push (VAPID, `web-push` library) + email (Resend) + SMS (Twilio, Pro) |
| Web Audio tone in-tab | Tone on incoming in-app alert; OS-level push sounds have platform limits (see DECISIONS.md) |

**Nothing auto-posts in any path** — the PRD's hard rule is enforced in the prototype too: `Approve & Post`, push-thumb approval, or nothing.

## Development notes

- Vanilla JS (classic scripts, no framework, no build step). `node --check` validates all files in CI.
- Accessibility: keyboard-navigable tone cards/toggles, ARIA labels on icon-only buttons, visible focus rings, live-region toasts.
- Responsive: sidebar → bottom nav under 1000px, stacked cards under 640px, 44px+ tap targets.
- To reset the demo: Demo tools → *Reset demo data*, or clear the site's localStorage (`afterjob.state.v1`).

## License

MIT — see [LICENSE](LICENSE). The vendored QR library keeps its own MIT notice in [vendor/README.md](vendor/README.md).
