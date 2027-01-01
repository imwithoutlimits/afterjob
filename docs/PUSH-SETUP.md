# Web Push setup (Pro) — one-time, no vendor, no cost

Real Web Push ships in code (`src/push.ts`, `assets/sw.js`, `js/push.js`,
migration `0010_push_subscriptions.sql`) but stays **off until the three
VAPID secrets below are set** on the Worker. Unset = clean no-op everywhere
(Settings shows "not configured yet", sends skip, nothing errors).

## 1. Generate a VAPID keypair (once, keep the private key secret)

Any of these; output is a base64url public key (65-byte point) and private
key (32-byte scalar):

```sh
npx web-push generate-vapid-keys
```

## 2. Set the three Worker secrets (Cloudflare dashboard or wrangler)

Worker `afterjob` → Settings → Variables and Secrets → add as **Secret**:

| Name | Value |
|---|---|
| `VAPID_PUBLIC_KEY` | generated public key |
| `VAPID_PRIVATE_KEY` | generated private key — never commit, never share |
| `VAPID_SUBJECT` | `mailto:support@useafterjob.app` |

Or CLI (values pasted interactively, never in git):

```sh
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT
```

## 3. Apply the D1 migration (before/with the merge deploy)

```sh
npm run db:migrate:remote   # applies 0010_push_subscriptions.sql
```

## 4. Device test

1. Log in as a Pro/Growth/trial account → Settings → Notifications →
   **Enable browser notifications** (grant permission).
2. **Send test push** → notification arrives; tap opens `/#/app/inbox`.
3. Close the app/tab, create a ≤3★ review (demo simulate or
   `POST /api/reviews`) → push arrives closed-app.
4. iPhone: Add to Home Screen first (iOS 16.4+), open from the icon, then
   enable. Android Chrome works in-browser or installed.

Rotating keys later invalidates existing subscriptions (browsers re-subscribe
on next Enable); dead endpoints (404/410) are pruned automatically.
