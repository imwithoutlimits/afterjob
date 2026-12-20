# AfterJob on Cloudflare — complete setup guide

This takes the app from repo to a **live, paid product** on your Cloudflare account:
Pages hosts the site, Functions run the API, D1 is the database, Workers AI drafts
replies, Creem.io handles payments. Everything runs in one deploy. Budget ~20 minutes.

> Prefer zero typing? `bash scripts/deploy-cloudflare.sh` does steps 1–5 (and tells
> you what's left). The manual steps below explain the same thing.

---

## 0. What you need

- A [Cloudflare](https://dash.cloudflare.com) account (free tier is enough to start —
  Workers Paid $5/mo removes the daily Workers AI neuron cap)
- A [Creem.io](https://creem.io) account (test mode first, then activate)
- Node.js ≥ 18 locally

## 1. Cloudflare login + project

```bash
npx wrangler login
```

## 2. D1 database (the database)

```bash
npx wrangler d1 create afterjob-db
```

Copy the printed `database_id` into `wrangler.toml` (replace
`REPLACE_WITH_YOUR_D1_DATABASE_ID`), then apply the schema:

```bash
npx wrangler d1 execute afterjob-db --remote --file=db/schema.sql
npx wrangler d1 execute afterjob-db --local  --file=db/schema.sql   # for local dev
```

Tables: `users`, `sessions`, `app_states`, `subscriptions`, `ai_log`, `webhook_events`.

## 3. Local development (optional)

```bash
cp .dev.vars.example .dev.vars   # paste test-mode Creem values (never commit it)
npx wrangler dev                 # serves site + functions on :8787 with a local D1
```

Without a Workers AI binding key, `/api/ai/draft` returns 502 and the app
transparently falls back to the offline template engine — everything else works.

## 4. Workers AI (draft generation)

Nothing to configure — `wrangler.toml` already binds `AI` and sets the model:

```
AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
```

Good alternatives (just change the var): `@cf/openai/gpt-oss-120b` (stronger),
`@cf/meta/llama-3.1-8b-instruct-fp8` (cheapest). If the AI call fails for any
reason, the client silently uses the offline rule engine, so the product never
breaks because of the model.

## 5. Deploy the site + API

```bash
npx wrangler pages deploy . --project-name afterjob
```

You get `https://afterjob.pages.dev` (site + `/api/*` functions + bindings).
Later: connect a custom domain in the Pages dashboard (Site settings → Domains).

## 6. Creem.io products + checkout (payments)

In the Creem dashboard create **four products** (they're monthly/annual variants):

| Product name       | Price                | Suggested slug |
|--------------------|----------------------|----------------|
| AfterJob Starter   | $59 / month          | starter-monthly |
| AfterJob Starter   | $590 / year          | starter-annual  |
| AfterJob Pro       | $89 / month          | pro-monthly     |
| AfterJob Pro       | $890 / year          | pro-annual      |

Copy each product ID (`prod_…`) and set them as secrets (recommended) or in
`wrangler.toml` `[vars]`:

```bash
npx wrangler pages secret put CREEM_PRODUCT_STARTER_MONTHLY
npx wrangler pages secret put CREEM_PRODUCT_STARTER_ANNUAL
npx wrangler pages secret put CREEM_PRODUCT_PRO_MONTHLY
npx wrangler pages secret put CREEM_PRODUCT_PRO_ANNUAL
```

Also set the API key (dashboard → Developers):

```bash
npx wrangler pages secret put CREEM_API_KEY
```

> Test mode: use the `test-api.creem.io` host and test API key — set the secret
> `CREEM_API_BASE=https://test-api.creem.io` until you activate your account.

When deployed, **Settings → Billing → Switch to Starter/Pro** opens a real Creem
checkout, passes the user id/plan/cycle in `metadata`, and redirects back to the
app on success.

## 7. Creem webhooks (authoritative plan changes)

In the Creem dashboard → Webhooks, add the endpoint:

```
https://afterjob.pages.dev/api/billing/webhook
```

Subscribe at least to: `checkout.completed`, `subscription.active`,
`subscription.paid`, `subscription.canceled`, `subscription.scheduled_cancel`,
`subscription.past_due`, `subscription.unpaid`, `subscription.expired`.
Copy the **webhook signing secret** and set it:

```bash
npx wrangler pages secret put CREEM_WEBHOOK_SECRET
```

The endpoint verifies the `creem-signature` HMAC-SHA256 header, de-duplicates by
event id, and updates `users.plan` + `subscriptions`. Cancellations keep access
until the period end; `subscription.expired` flips the account back to trial.
After setting secrets, redeploy (`npx wrangler pages deploy .`) if you added
product IDs to `wrangler.toml` instead of secrets.

## 8. The demo mode (for prospects — keep it!)

The demo is preserved exactly as it was, now for **any industry**:

- URL: `https://afterjob.pages.dev/#/demo` (or "Try the live demo" on the landing)
- No account, no server writes — everything stays in the visitor's browser
- The visitor picks their trade during onboarding and gets a tailored inbox
- Topbar "Demo tools" simulates reviews so you can show alerts + approval live

Live users never see the demo tools; the app shows a "Live · Cloudflare" chip instead.

## 9. Verify everything

1. Open the site → sign up (email + 8+ chars password) → onboarding picks industry
   + city → inbox shows that industry's sample reviews.
2. Open a review → draft appears (meta line says *AI draft* when Workers AI made it,
   *offline template* on fallback).
3. Settings → Billing → upgrade opens Creem (test mode); pay with the test card;
   the webhook flips the plan; the plan chip updates on next load.
4. `npx wrangler pages deployment tail` to watch function logs.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| App says "Demo mode" on the deployed site | `/api/health` not reachable — check the deploy included `functions/` and that `wrangler.toml` has valid bindings |
| Checkout button says "not configured" | Set `CREEM_API_KEY` + the four `CREEM_PRODUCT_*` secrets, redeploy |
| Webhook 401 | Wrong `CREEM_WEBHOOK_SECRET` (must be the signing secret, not the API key) |
| Drafts always say "offline template" | Workers AI binding missing or model name invalid — check `wrangler.toml` and `AI_MODEL` |
| 500 on /api/* | `npx wrangler pages deployment tail` for the stack trace; usually an unapplied schema — re-run step 2 |
