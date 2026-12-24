# Edge-case matrix
"Read" means the code was seen, not tested. Nothing here was run in a browser.

| Case | Where | Status |
|---|---|---|
| Offline AI fallback | views-inbox.js, "Draft (offline template)" | Read |
| 15/min rate limit | views-inbox.js generateDraft | Read |
| Google disconnected | views-inbox.js disables composer, shows banner | Read; check blocked demo simulation |
| Trial expired / 402 | views-inbox.js, app.js | Read; server enforcement not checked |
| Push approve guard | app.js approveFromPush; audit via store.js | Read |
| Demo/live parity | app.js demo menu | Not verified |
| Pricing and founding copy | views-public.js, views-settings.js, billing.ts | Read; see drift below |
| Reduced motion | css/theme.css | Added |
| Mobile nav | theme.js Menu button | Added |
| QR and audio accessibility | settings, request page, tones.js | Not verified, including OS-push sound caveat and PNG export |
| Dialog focus | ui.js Escape and restore; theme.js Tab trap | Read and added |

# Originality and legacy drift
- No Cal.com code, assets or copy were used in the new work. No automated comparison was run.
- $29/$49 founding vs $49/$99/$199 launch: intentional per src/billing.ts.
- README.md still says public $59/$89: stale.
- index.html theme-color and manifest.webmanifest still use the old navy/grey.
- "January 31" has no year. Confirm it means 2027.
- Auth endpoints in js/auth.js are unchanged.
