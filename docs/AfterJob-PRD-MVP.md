# AfterJob — Product Requirements Document (PRD)
**Review Inbox for HVAC & Plumbing Companies (US)**

**Version:** 1.1 – MVP  
**Last updated:** December 16, 2026  
**Audience:** AI coding agent + human founder  
**Primary market:** Single-location HVAC and plumbing businesses in the United States  

This document is the single source of truth. Implement exactly what is specified. Do not invent features, pages, or flows outside this PRD. When something is ambiguous, prefer the simpler, more conservative interpretation and surface the question in a `DECISIONS.md` file.

---

## 1. Product Vision & Success Definition

### Vision
A focused review inbox that pulls Google (and optionally Facebook) reviews into one place, drafts professional replies with AI, and never posts anything without human approval. Built for one-truck / one-shop HVAC and plumbing owners who currently ignore or half-answer reviews.

### Core Promise
> New Google reviews in one place. AI drafts the reply. You approve in one tap — from the app or from a push notification.

### MVP Success Criteria
- A new user can go from landing page → signed up → Google connected → seeing live reviews → approving an AI draft → having the reply posted (or ready to post) in under 8 minutes.
- Owner receives email (and SMS + push on Pro) within 2 minutes of a new ≤3-star review.
- From a Pro push notification, owner can approve & post a reply with a single thumbs-up action without opening the full app.
- Paid conversion possible via Stripe with no manual intervention after trial.
- Zero auto-posting of public replies. Human approval is mandatory in every path.

### Explicit Non-Goals (do not build in MVP)
- Multi-location support
- Native deep integrations with Jobber / Housecall Pro / ServiceTitan (Zapier/Make later)
- Full SMS marketing campaigns or two-way texting beyond alerts
- Yelp, Angi, BBB, or other platforms
- Team seats / roles beyond the owner
- White-label or agency features
- Native iOS/Android apps (responsive web + PWA only)
- Advanced analytics dashboards beyond basic counts
- Auto-posting of replies under any circumstance

---

## 2. Target User

**Primary persona:** Owner-operator of a single-location HVAC or plumbing company in the United States.
- 1–15 employees or solo
- Receives 5–40 Google reviews per month
- Currently checks Google Business Profile irregularly or not at all
- Often on job sites, phone in hand
- Willing to pay $59–$89/month if it saves time and protects reputation

**Language & tone of the product:** Direct, professional, slightly blue-collar respectful. No startup slang, no “crushing it,” minimal emojis in system UI copy.

---

## 3. Recommended Tech Stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Frontend | Next.js 15 (App Router) + TypeScript | Server components where sensible |
| Styling | Tailwind CSS + shadcn/ui | Clean, dense, professional |
| Auth | Clerk or Supabase Auth | Email + Google OAuth |
| Database | Postgres (Supabase or Neon) | |
| ORM | Drizzle (preferred) or Prisma | |
| Billing | Stripe Checkout + Customer Portal + webhooks | |
| Email | Resend | Transactional |
| SMS | Twilio | Pro plan only |
| Push | Web Push API + service worker (PWA) | Pro plan; VAPID keys |
| AI | Anthropic Claude (preferred) or OpenAI | Structured JSON output for drafts |
| Google | Google Business Profile APIs | Reviews + reply posting |
| Facebook | Meta Graph API | Optional / Phase 2 |
| Hosting | Vercel | |
| PWA | next-pwa or equivalent | Required for reliable push |

All environment variables must be documented in `.env.example`.

---

## 4. Information Architecture & Pages

### Public / Unauthenticated
- `/` — Landing page
- `/pricing` — Can be a section on landing or dedicated page
- `/login`
- `/signup`
- `/privacy`, `/terms` — Minimal but present

### Authenticated App
Protected by auth middleware. Layout: left sidebar (desktop) + top bar; collapsible drawer or bottom nav on mobile.

| Route | Purpose |
|-------|---------|
| `/app` or `/app/inbox` | Main inbox (default landing after login) |
| `/app/inbox/[reviewId]` | Review detail + reply composer |
| `/app/request` | Review request link + QR generator |
| `/app/settings` | Account, AI voice, notifications, etc. |
| `/app/settings/integrations` | Google (and Facebook) connection |
| `/app/settings/billing` | Plan, invoices, Stripe portal |
| `/app/onboarding` | Forced multi-step first-time setup |

No other routes in MVP.

---

## 5. Complete User Flows

### 5.1 First-time visitor → paid customer
1. Lands on `/`
2. Sees headline, short product demo, pricing, CTA “Start free 14-day trial”
3. Clicks CTA → `/signup`
4. Creates account (email + password or Google OAuth)
5. Redirected immediately to `/app/onboarding`
6. Onboarding steps (progress indicator, cannot fully skip Google):
   - Welcome + 20-second explanation
   - Connect Google Business Profile (OAuth)
   - Select primary business location if multiple returned
   - Set company display name + optional “how we sound” notes
   - Choose plan / start trial (Stripe)
7. Success → `/app/inbox`
8. If trial expires without payment → soft paywall (can view, cannot post or regenerate)

### 5.2 Daily returning user flow
1. Login → `/app/inbox`
2. Reviews sorted newest first; unreplied visually distinct
3. Click review → detail + AI draft
4. Edit if needed → “Approve & Post”
5. System posts via Google API (or offers copy fallback)
6. Review marked replied

### 5.3 Negative review alert flow (critical path)
1. Sync detects new review with rating ≤ 3
2. System creates notification record
3. **All plans:** Email sent immediately
4. **Pro plans:**
   - SMS sent (if phone number on file)
   - Web Push notification sent (if permission granted and subscription active)
5. Push payload contains: star rating, short excerpt (≤2 lines), review ID
6. User actions from push (see Section 6.9)

### 5.4 Instant approve from push (Pro)
1. User receives push: “★☆☆☆☆ New review – [2-line AI draft preview]”
2. Actions available on the notification:
   - **Thumbs Up / Approve** → immediately posts the current AI draft via Google API and marks review as replied. Shows confirmation toast/feedback.
   - **Thumbs Down / Open** → deep-links into `/app/inbox/[reviewId]` with composer focused so owner can write their own reply.
3. If the draft was already edited in-app before the push action, use the latest stored draft.
4. All push-initiated posts are still logged as human-approved actions.

### 5.5 Review request flow
1. User opens `/app/request`
2. Sees permanent Google review link + downloadable QR code
3. Copy link or download QR
4. Optional suggested message templates for after a job
5. No automated outbound SMS from the product in MVP

### 5.6 Disconnect / reconnect Google
1. Settings → Integrations
2. Shows status, last sync, location name
3. Disconnect requires confirmation
4. After disconnect: historical data remains read-only + persistent banner “Reconnect Google to continue receiving new reviews”

---

## 6. Feature Specifications

### 6.1 Authentication & Accounts
- Email/password + Google OAuth
- Email verification required
- Password reset
- One account = one business location in MVP
- Secure session handling

### 6.2 Google Business Profile Integration
- OAuth 2.0 with scopes required for reading reviews and posting replies
- On connect: fetch locations → user selects primary
- Store refresh token encrypted at rest
- Sync strategy:
  - Initial pull of recent reviews (last 50–100)
  - Ongoing: poll every 15–30 minutes (or push if available)
- Persist: external review ID, rating, text, author, timestamps, reply status, reply text, AI draft
- Posting: call Google reply endpoint; on success mark replied; on failure show error + “Copy reply” fallback
- Handle token expiry with silent refresh; surface “Reconnect required” when it fails permanently

### 6.3 Inbox
**List view**
- Default sort: newest first
- Filters: All | Needs reply | Replied | 1–3 stars
- Row content: star rating, author, truncated text (2 lines), relative time, status pill, unread dot
- Empty state: “No reviews yet. After your next job, send customers your request link.”
- Loading skeletons
- Mobile: full-width cards, large tap targets

**Detail view**
- Full review, rating, date, platform badge
- Editable AI draft textarea
- Actions: Regenerate draft | Approve & Post | Save draft | Mark as replied without posting
- Success/error toasts
- After post: state updates to Replied

### 6.4 AI Draft Generation
- Triggered on first open of unreplied review or on Regenerate
- System prompt must enforce:
  - Company name
  - Vertical (HVAC or Plumbing)
  - Tone: professional, concise, respectful, no slang, no emojis
  - Positive reviews → thank + invite return
  - ≤3 stars → acknowledge concern, take ownership of the experience, invite offline contact (phone), never invent refunds, discounts, or legal admissions
  - Keep under ~120 words
  - Sign with company name or “The team at {Company}”
- Return structured JSON `{ draft: string }`
- Store latest draft on the review record
- Never post without explicit user action (in-app button or Pro push thumbs-up)

### 6.5 Email Notifications (All plans)
- New review (configurable)
- Always on for ≤3★ by default
- Contains rating, short excerpt, deep link to the review

### 6.6 SMS Notifications (Pro only)
- ≤3★ reviews only
- Requires verified phone number in settings
- Short message + link
- Failures logged; email still sent

### 6.7 Web Push Notifications (Pro only) — NEW
**Why this exists:** Email and SMS are reliable but slower. A tradesperson on a job site can clear a negative review in under 5 seconds from the lock screen / notification shade.

**Requirements**
- Product must be installable as a PWA (manifest + service worker)
- Request notification permission during onboarding or in Settings → Notifications (Pro)
- Store push subscription (endpoint + keys) per user
- On new ≤3★ review (and optionally every new review if user opts in):
  - Send Web Push with payload:
    - Title: `{rating}★ new review`
    - Body: first ~120–160 characters of the AI draft (two lines max)
    - Data: `{ reviewId, actionNeeded: true }`
- Notification actions (where supported):
  - **Approve** (thumbs up icon) → server endpoint that posts the current AI draft and marks replied
  - **Open** (thumbs down or “Edit”) → opens `/app/inbox/[reviewId]`
- Fallback when action buttons are limited (some browsers/OS): tapping the notification opens the detail view
- Security: action endpoint must verify the user session / signed token; never allow unauthenticated posting
- User can disable push in Settings without losing email/SMS

**Implementation notes for agent**
- Use VAPID keys
- Prefer the Web Push protocol with a library such as `web-push`
- Handle expired subscriptions gracefully (remove from DB)
- Log every push-initiated approve for auditability

### 6.8 Review Request Page
- Permanent Google review link (from Place ID or user-supplied)
- Large copyable URL
- Downloadable QR code (PNG)
- 2–3 suggested short messages the owner can copy after a job
- No automated sending in MVP

### 6.9 Settings
- **Profile:** name, company name, vertical (HVAC | Plumbing), phone
- **AI Voice:** free-text guidance + optional example good reply
- **Integrations:** Google status, last sync, disconnect/reconnect
- **Notifications:**
  - Email on every new review (toggle)
  - Email on ≤3★ (default on)
  - SMS on ≤3★ (Pro)
  - Push notifications (Pro) + permission status
- **Billing:** current plan, manage via Stripe Customer Portal, upgrade/downgrade
- **Danger zone:** delete account

### 6.10 Billing & Plans

| Plan | Price | Key Features |
|------|-------|--------------|
| Trial | 14 days | Full feature access |
| Starter | $59/mo | Google inbox, AI drafts, approve/post, email alerts, request link |
| Pro | $89/mo | Everything in Starter + SMS on ≤3★ + Web Push with one-tap approve + Facebook when ready |

- Stripe Checkout + Customer Portal
- Required webhooks: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
- Payment failure → 3-day grace, then soft lock on posting
- Annual option recommended (show “2 months free”)

---

## 7. Design System & UI Details

### Visual direction
- Clean, dense, professional (Linear / Stripe density)
- Primary: deep blue or slate
- Semantic colors: green (success), amber (warning), red (danger/low stars)
- 8px spacing grid
- Corner radius: 6–8px cards, 4–6px inputs
- Typography: Inter or system-ui
- Light mode first; dark mode nice-to-have

### Key components
- Review row / card
- Composer with primary “Approve & Post”
- Empty states with single clear CTA
- Toasts (success / error)
- Skeletons that match final layout
- Mobile: min 44px tap targets

### Accessibility
- Keyboard navigable
- Visible focus rings
- Sufficient contrast
- ARIA labels on icon-only buttons

### Responsive
- Mobile-first
- Sidebar → drawer below 768px
- Inbox becomes stacked cards on small screens

---

## 8. Data Model (core)

```
User
- id, email, name, companyName, vertical, phone, createdAt

BusinessLocation
- id, userId, googleLocationId, googleAccountId, name, placeId,
  reviewLink, connectedAt, lastSyncAt, status

Review
- id, locationId, platform, externalId, rating, text, authorName,
  createdAt, repliedAt, replyText, status, isRead,
  aiDraft, aiDraftUpdatedAt

PushSubscription
- id, userId, endpoint, p256dh, auth, createdAt, lastUsedAt

NotificationLog
- id, userId, reviewId, channel (email|sms|push), status, sentAt, meta

Subscription
- userId, stripeCustomerId, stripeSubscriptionId, plan, status, currentPeriodEnd
```

Appropriate indexes on Review(locationId, createdAt), Review(status), etc.

---

## 9. Background Jobs & Reliability

- Review sync job every 15–30 min per connected location
- On new ≤3★ → enqueue email + (Pro) SMS + (Pro) push
- Token refresh before expiry
- Idempotent reply posting
- Push subscription cleanup on 410 Gone
- Rate-limit AI calls per user
- Structured logging for all external API failures

---

## 10. Error States & Edge Cases

| Situation | Required behavior |
|-----------|-------------------|
| Google token expired | Persistent banner + Reconnect CTA |
| Reply API fails | Error toast + Copy reply remains available |
| No reviews yet | Friendly empty state + link to Request page |
| Multiple Google locations | Force single selection in onboarding |
| Trial ended | Soft paywall: view OK, post/regenerate blocked |
| SMS/Push fails | Log; email still delivered |
| Very long review | Truncate in list, full text in detail |
| Review deleted on Google | Mark unavailable or soft-delete |
| Push action with stale draft | Use latest stored draft; never post empty |
| Browser without action buttons | Tap opens detail view |

---

## 11. Security & Compliance

- Encrypt OAuth tokens and push keys at rest
- Signed, short-lived tokens for push action endpoints
- CSRF protection on mutations
- Stripe webhook signature verification
- Privacy policy states that reviews are processed to provide the service
- Account deletion removes personal data and severs integrations
- Never auto-post

---

## 12. Analytics (minimal)

Track:
- Signup completed
- Google connected
- First reply approved (in-app vs push)
- Trial → paid
- Push permission granted
- Churn

---

## 13. Implementation Phases

**Phase 1 – Foundation**  
Next.js app, auth, layout, DB schema, Stripe skeleton, landing + signup

**Phase 2 – Google + Inbox**  
OAuth, sync, storage, list + detail, manual mark-as-replied

**Phase 3 – AI + Posting**  
Draft generation, Approve & Post, copy fallback

**Phase 4 – Notifications**  
Email, SMS (Pro), Web Push + one-tap approve (Pro), Request page

**Phase 5 – Onboarding + Billing polish**  
Forced onboarding, full trial→paid, settings complete

**Phase 6 – Hardening**  
All error/empty states, mobile polish, logging, basic tests, PWA installability

Ship a usable product after Phase 4 is stable.

---

## 14. Acceptance Criteria (Definition of Done)

- [ ] New user completes onboarding and connects Google in one session
- [ ] Reviews appear after first sync
- [ ] AI draft generates for unreplied reviews
- [ ] User can edit and successfully post a reply (or copy when API blocked)
- [ ] ≤3★ reviews trigger email within ~2 minutes
- [ ] Pro: SMS delivered on ≤3★ (real number test)
- [ ] Pro: Web Push delivered; thumbs-up posts the draft; thumbs-down/open lands in composer
- [ ] Stripe trial and paid conversion work end-to-end
- [ ] Mobile inbox + approve flow is usable
- [ ] No public reply is ever posted without an explicit user action (button or push approve)
- [ ] Disconnecting Google stops new syncs and shows clear state
- [ ] Critical paths have loading and error UI
- [ ] PWA installable and push permission flow works on Chrome/Android and Safari/iOS where supported

---

## 15. Key Copy (use consistently)

**Landing H1:** Review inbox for HVAC & plumbing companies  
**H2:** New Google reviews in one place. AI drafts the reply. You approve in one tap.  
**Primary CTA:** Start free 14-day trial  

**Inbox empty:** No reviews yet. After your next job, send customers your request link.  
**Approve button:** Approve & Post  
**Regenerate:** Regenerate draft  
**Push title example:** 2★ new review  
**Push body example:** “Sorry about the delay on your AC repair. We’d like to make this right—please call us at…”  
**Negative email subject:** New {rating}-star review for {Company}

---

## 16. Open Questions (flag, do not invent)

- Current 2026 status of Google Business Profile reply API scopes and quotas
- Depth of Facebook Page reviews support for first public release
- Final AI provider and cost controls / caching strategy
- Whether multiple Google locations under one account will be supported post-MVP

---

## 17. Founder Notes on Push Notifications (Design Rationale)

The Pro push flow (star rating + two-line draft + thumbs up/down) is intentionally optimized for owners who are on job sites and will not open email quickly. 

- Thumbs up = maximum speed (approve current AI draft and post)
- Thumbs down / Open = full control (land in composer)
- Email remains the reliable system of record for all plans
- SMS remains a strong interrupt for Pro
- Push is the fastest layer and a clear reason to upgrade to Pro

This combination (Email + SMS + Push with one-tap approve) is the recommended notification stack for the MVP Pro plan.

---

**End of PRD v1.1**

Implement faithfully. Prefer working software over speculative features. When a Google API limitation is encountered, implement the graceful fallback and document it in `DECISIONS.md`.
