# Dashboard hub — dashboard.useafterjob.app

Decision (Abayomi, 2027-01-01): signed-up/onboarded users no longer land
on the marketing home page. Their home is the dashboard hub login.
Note on naming: he said "dashboard.afterjob.com", but afterjob.com is
taken/not ours — the hub is **dashboard.useafterjob.app**.

## Behaviour
- `dashboard.useafterjob.app/` → shell → `#/login` (split brand/login on
  desktop, compact brand + login-first on mobile, no landing page).
- Already signed in on dashboard host → route guard forwards to
  `#/app/inbox`. Session cookie is already cross-subdomain
  (`.useafterjob.app`), so apex/admin/dashboard share one login.
- `useafterjob.app/` with a live onboarded session → forwards to
  `#/app/inbox` instead of marketing. Escape hatch: `/?home=1` shows
  the public site while signed in.
- Prospects (no session) always see the landing page unchanged.
- `admin.useafterjob.app` unchanged (owner-gated admin).

## Go-live steps (only after preview approval + merge)
1. Merge PR → Workers Builds deploys; the new `dashboard.useafterjob.app`
   custom-domain route in `wrangler.jsonc` makes Cloudflare create the
   DNS record + certificate automatically (same mechanism as admin).
   No manual DNS edit needed; if the deploy reports a conflict, check
   Cloudflare DNS for a stale `dashboard` record and remove it, redeploy.
2. Verify: dashboard host login (desktop + mobile, light + dark),
   signed-in apex redirect, `/?home=1`, prospect landing, admin host.
3. Update support/onboarding emails + help copy to link
   dashboard.useafterjob.app for returning users.
