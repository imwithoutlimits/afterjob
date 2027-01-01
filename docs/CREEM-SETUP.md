# Creem billing setup — AfterJob (owner clicks, click by click)

Status when this was written (2026-12-20): **code built and tested, nothing
live.** The Worker is not deployed yet (Workers Builds connection +
`BETTER_AUTH_SECRET` are still owner clicks), the Creem merchant account
exists under **FreshBread Publishing**, and billing runs in **Creem test
mode only** until the live-payment gate at the bottom of this doc is opened
by Abayomi personally. Creem only — never Stripe.

## UPDATE 2027-01-01 — founding offer changed (read first)

Founding is now ONLY **$499 for year one, then $59/mo locked**
(Growth scope incl. Lead Saver, confirmed 2027-01-01) plus
**$999 Lifetime** (also Growth). The
founding $29 Starter / $49 Pro monthly products are **removed from
sale**; do not create/share them. Earlier $29/$49 promises are
honoured as grandfathered legacy subscriptions: keep their product
IDs in `CREEM_PRODUCT_FOUNDING_STARTER` / `_FOUNDING_PRO` vars so
webhooks still map, but checkout rejects those plan keys.

**To activate the $499 checkout (owner clicks):**
1. In Creem (live store), create the founding product so it bills
   **$499 for the first year, then $59/month** after, **no trial**.
   ⚠️ Verify Creem can do that price change inside one subscription
   product. If it cannot, do NOT improvise a $499/yr-forever or
   $59-from-day-one product — the month-12 switch will need a second
   product / manual migration, to be decided before selling it.
2. Copy its product ID and set Worker var
   `CREEM_PRODUCT_FOUNDING_499` = that ID (Cloudflare dashboard →
   Worker → Settings → Variables). Until this var is set, the site
   shows a graceful "opening shortly" state and checkout returns 503
   for this plan only; every other checkout keeps working.
3. Test one founding checkout end-to-end before sharing the link.

The setup steps further down predate this change and still mention
the old $29/$49 products — treat those mentions as legacy-only.

## The exact terms encoded in code (`src/billing.ts`)

| Offer | Price | Type | Notes |
|---|---|---|---|
| Starter / Pro / Growth (launch) | **$49 / $99 / $199/mo** | recurring | Annual $490/$990/$1,990 (2 months free). Tier names final 2026-12-24. |
| Founding Member | **$499 first year, then $59/mo locked** | recurring | Growth scope incl. Lead Saver. Launch price $199/mo. No trial. |
| ~~Founding Starter / Pro~~ | ~~$29 / $49/mo~~ | legacy | Removed from sale 2027-01-01; grandfathered webhook mapping only. |
| Trial | **14 days, card upfront** | all subscription products | Card required at checkout, no charge for 14 days, cancel anytime before day 14 (Abayomi, 2026-12-24). Not 60 days. |
| Money-back guarantee | **30 days** | from first charge | Refund of first charge on request; stacks after the trial. |
| Price-rise trigger | — | — | "Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life." No crossed-out invented future prices. |
| Lifetime (Growth) | **$999 one-time** | one-time | **Max 10 spots**, Growth in full incl. Lead Saver, one location, fair-use. Internal key/env keep historical `lifetime-pro` / `CREEM_PRODUCT_LIFETIME_PRO` names. |

The 10-spot cap is enforced in the database (`founding_lifetime_spot`
ledger, migration `0003_creem_billing.sql`): exactly 10 spot rows exist, a
spot is reserved before checkout and claimed by one atomic update when the
signed webhook arrives. An 11th buyer cannot be charged through checkout
(they are waitlisted); if a payment somehow lands after the cap, the
business is flagged `lifetime_waitlisted_refund_due` for a manual refund
and gets **no** lifetime entitlement.

---

## Part 1 — Create the three products in Creem (TEST mode first)

Do this whole part in test mode first. Test and live catalogs are separate,
so you will repeat it in live mode at go-live (Part 5).

1. Go to **creem.io** and sign in (the FreshBread Publishing merchant account).
2. Look at the **bottom of the left sidebar** and turn **Test Mode ON**.
   Everything you create now is sandbox-only and cannot charge real cards.
3. Click **Products** in the left sidebar.
4. Click **+ New Product** (top right).
5. Create product 1:
   - Name: `AfterJob Founding Starter`
   - Description: `Review inbox for local business owners. Founding price locked for life.`
   - Billing type: **Recurring / Subscription**
   - Price: **29** — Currency: **USD**
   - Billing period: **Every month**
   - Turn **Trial period ON**, set **14 days**, choose **Free** trial.
   - Click **Create / Save**.
6. Create product 2 the same way:
   - Name: `AfterJob Founding Pro`, price **49 USD**, recurring monthly,
     **Trial period ON, 14 days, Free**.
7. Create product 3:
   - Name: `AfterJob Lifetime Pro (Founding, 10 spots)`
   - Billing type: **One-time**
   - Price: **999 USD**
   - No trial (one-time products cannot have one).
8. For each product: open it, click the **⋯ options menu → Copy ID**.
   Paste the three IDs somewhere safe for Part 3. They look like `prod_...`.
   Product IDs are **not secret**, but keep the list tidy:
   - Starter ID → `CREEM_PRODUCT_FOUNDING_STARTER`
   - Pro ID → `CREEM_PRODUCT_FOUNDING_PRO`
   - Lifetime ID → `CREEM_PRODUCT_LIFETIME_PRO`

## Part 2 — Get the test API key and create the webhook

9. In the Creem dashboard (still Test Mode), click **Developers** in the
   left sidebar, then **API Keys**.
10. Copy the **test** API key (it starts with `creem_test_`). This is a
    secret: it goes only into Cloudflare secrets (Part 3), never into
    chat, GitHub, or a screenshot.
11. Still under **Developers**, click **Webhooks**, then **New webhook /
    Add endpoint**.
12. URL: `https://useafterjob.app/api/billing/webhook`
    (the original live endpoint still points at the workers.dev
    address and works; when adding the apex endpoint, put its secret
    in `CREEM_WEBHOOK_SECRET_ALT` first, verify a test event, then
    retire the old endpoint — see src/billing.ts).
13. Select these events (or "all events" — the handler ignores what it
    does not use): `checkout.completed`, `subscription.trialing`,
    `subscription.active`, `subscription.paid`,
    `subscription.scheduled_cancel`, `subscription.canceled`,
    `subscription.past_due`, `subscription.unpaid`,
    `subscription.expired`, `subscription.paused`.
14. Save, then copy the **webhook secret** shown for the endpoint. Also a
    secret — Cloudflare only.

## Part 3 — Put secrets and product IDs into Cloudflare

Only after the Worker exists (Workers Builds connection done). Never put
secrets in `wrangler.jsonc`, `.dev.vars` committed to git, or chat.

15. Go to **dash.cloudflare.com → Workers & Pages → afterjob →
    Settings → Variables and Secrets**.
16. Click **Add** and add each of these as type **Secret**:
    - `CREEM_API_KEY` = the `creem_test_...` key from step 10
    - `CREEM_WEBHOOK_SECRET` = the secret from step 14
    - (`BETTER_AUTH_SECRET` should already be here from deployment setup.)
17. Add each of these as type **Variable** (plain text is fine):
    - `CREEM_PRODUCT_FOUNDING_STARTER` = Starter product ID
    - `CREEM_PRODUCT_FOUNDING_PRO` = Pro product ID
    - `CREEM_PRODUCT_LIFETIME_PRO` = Lifetime product ID
18. Click **Deploy** so the Worker picks up the new values.
19. Apply the billing migration to the real database (additive only — new
    columns/tables, nothing rewritten). From a machine with Wrangler
    logged in, in the repo folder:
    `npx wrangler d1 migrations apply afterjob-db --remote`
    Confirm `0003_creem_billing.sql` AND `0004_multi_industry.sql` show ✅ (both additive; apply in order, only after owner approval).

## Part 4 — Test the whole flow with a test card (no real money)

20. Open the deployed app, sign up / sign in with a test account.
21. Start a Founding Pro checkout (Settings → Billing, or call
    `AJApi.createCheckout("founding-499")` in the browser console).
    You should land on Creem's hosted checkout showing **$49/mo with a
    14-day free trial**.
22. Pay with a Creem **test card** from the docs
    (docs.creem.io → API Reference → Introduction → Test Cards; any future
    expiry, any CVV). Successful-payment card first.
23. Back in the app, check `GET /api/billing/status` (or
    `AJApi.billingStatus()`): expect `plan: "pro"`,
    `billingStatus: "trialing"`, `priceCents: 4900`, `testMode: true`.
24. Repeat with `lifetime-pro`: expect `billingStatus: "lifetime"`,
    `foundingLifetime: true`, and `lifetimeSpotsRemaining` dropping by 1.
25. In Creem → Developers → Webhooks, open the endpoint and **resend** the
    `checkout.completed` event. Status must not change and spots must not
    drop again — duplicate deliveries are idempotent by design.
26. Try the declined test card on a fresh account: no entitlement change.

If anything differs, stop and report it before touching live mode.

## Part 5 — ⛔ LIVE-PAYMENT APPROVAL GATE

**No live charges without Abayomi's separate, explicit approval.** The code
enforces this: a live Creem key (anything not starting `creem_test_`) is
refused with HTTP 503 unless the Worker variable
`CREEM_LIVE_PAYMENTS_APPROVED` is exactly `true`.

When — and only when — Abayomi says "go live" in so many words:

27. In Creem, turn **Test Mode OFF** and repeat Part 1 (same three
    products, same prices, 14-day free trials) in the live catalog.
28. Repeat Part 2 in live mode: live API key + live webhook endpoint
    (same URL) + live webhook secret.
29. In Cloudflare, replace `CREEM_API_KEY` and `CREEM_WEBHOOK_SECRET`
    with the live values and the three product-ID variables with the live
    product IDs.
30. Add variable `CREEM_LIVE_PAYMENTS_APPROVED` = `true`. Deploy.
31. Make one real purchase yourself (cheapest path: regular Starter trial, or Founding $499 once its product is set
    trial), confirm entitlement, then cancel/refund it in Creem.
32. Only then share checkout links with founding owners.

To close the gate again at any time: delete
`CREEM_LIVE_PAYMENTS_APPROVED` (or set it to anything but `true`) and
deploy — new live checkouts stop immediately; existing subscriptions keep
billing in Creem until cancelled there.

## How entitlement works (for future debugging)

- Checkout is created server-side (`POST /api/billing/checkout`,
  signed-in users only) with metadata `business_id` + `plan_key`; the
  browser redirect alone grants nothing.
- The webhook (`POST /api/billing/webhook`) verifies the
  `creem-signature` HMAC-SHA256 over the raw body. Bad signature = 401
  and **zero** database writes.
- Every accepted event is recorded in `billing_event` with a dedupe key
  (event id, plus order/transaction id so manual resends also dedupe).
- `subscription.trialing` → trial entitlement (14 days);
  `subscription.paid`/`active` → active; `scheduled_cancel` keeps access
  to period end; `canceled`/`expired`/`paused` revokes;
  `past_due`/`unpaid` flags past-due. Lifetime holders are never revoked
  by subscription events.
- Plan/trial fields are **not client-writable** via `/api/me/business`
  anymore — only verified webhooks set entitlement.
- Tests: `npm run test:billing` (cap incl. concurrent last-spot race,
  duplicate-event idempotency, invalid-signature no-op, lifecycle,
  live-gate). Verified against docs.creem.io on 2026-12-20.

- Deploy note 2026-12-20: Workers Builds connected, production branch
  `experiment/cloudflare-better-auth`, `BETTER_AUTH_SECRET` set by owner.
  This commit triggers the first real build; live verification follows.
