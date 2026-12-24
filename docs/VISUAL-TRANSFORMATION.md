# AfterJob visual transformation

## Architecture and token spec

| System | Specification |
|---|---|
| Display / UI / mono | Space Grotesk / Inter / JetBrains Mono or system fallbacks |
| Light canvas and surfaces | #FAFAFA / #FFFFFF / #F6F7F9 |
| Dark canvas and surfaces | #09090B / #111114 / #17181D |
| Borders | 1px neutral alpha hairlines |
| Accent / semantics | #315EFB; green success, amber attention, red urgent |
| Radii | 8 / 14 / 20 / 28px |
| Motion | 160ms micro, 320ms panels; expo-out and spring-snappy curves |
| Layers | nav 40, drawer 60, toast 90 |

## Drop-in implementation

- index.html: inline first-paint theme bootstrap and stylesheet/script wiring.
- css/visual-system.css: tokenized light/dark surfaces, typography, responsive marketing and simulator surfaces, existing app-view refinements, reduced-motion rules.
- js/visual-system.js: original landing, three-scenario interactive simulator, industry morphing, annual pricing toggle, theme persistence, keyboard-operable controls.
- Existing Inbox, Lead Saver, Settings, Onboarding, QR, audio and billing modules remain the behavioral source of truth; styling does not replace API clients or add endpoints.

## Contract verification matrix

| Edge case | Handling |
|---|---|
| Offline AI fallback | Existing API client retained. Simulator is local-only and labels its content as suggestion-only. Runtime fallback-source labeling needs a real source field from the Worker; no invented endpoint is introduced. |
| 15/min rate limit | Existing server limit and API flow are untouched. |
| Google disconnected | Existing read-only banner and disabled composer remain intact. |
| Trial expired | Existing soft-paywall guards remain intact. |
| Push approve | Expired push approvals route to Billing; the handler rejects empty drafts and records successful approvals through the existing first-reply-approved event. Live approval is a manual-copy workflow, not direct Google posting. |
| Demo/live parity | Existing health probe, forced-demo key and hash route remain; simulator never contacts a customer or Google. |
| Pricing/founding | $49/$99/$199 monthly; $490/$990/$1,990 annual; two months free; card-upfront 14-day trial; 30-day guarantee; founding 20 copy retained. |
| Reduced motion | prefers-reduced-motion removes travel and transitions. |
| Mobile nav | Public disclosure control; simulator rail collapses; existing app bottom navigation retained. |
| QR/audio accessibility | Existing QR label and sound controls retained; FAQ states OS push sound limitations. Perform screen-reader/device QA before launch. |

## Originality and legacy drift

No Cal.com source, assets, brand, copy, or scheduling semantics are reused. The design borrows only general principles of hierarchy, precision, restrained motion and accessible state transitions.

Legacy billing strings still present in the existing billing implementation include Founding Starter $29/month, Founding Pro $49/month, “Founding Pro $49 locked — launch price $99”, and a $999 lifetime review-suite offer. Current launch tiers are Starter $49, Pro $99 and Growth $199 per month. The new public presentation explicitly identifies these as separate legacy offers and does not infer entitlement eligibility. Existing live Google OAuth, sync and reply posting remain subject to API access; Copy reply/manual publishing remains the honest fallback.
