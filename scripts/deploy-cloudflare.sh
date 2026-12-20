#!/usr/bin/env bash
# AfterJob — one-shot Cloudflare deployment helper.
# Prereqs: node ≥18, npm, a Cloudflare account. Run from the repo root:
#   bash scripts/deploy-cloudflare.sh
# Idempotent: safe to re-run; it skips steps that are already configured.

set -euo pipefail
cd "$(dirname "$0")/.."

bold() { printf '\n\033[1m== %s ==\033[0m\n' "$1"; }
die()  { printf '\n✗ %s\n' "$1" >&2; exit 1; }

command -v npx >/dev/null || die "npx not found — install Node.js ≥18."

bold "1/6 · Cloudflare login"
npx wrangler whoami >/dev/null 2>&1 || npx wrangler login

bold "2/6 · Create the D1 database (skips if configured)"
DB_ID=$(npx wrangler d1 list 2>/dev/null | awk '/afterjob-db/{print $2; exit}' || true)
if [ -z "${DB_ID:-}" ]; then
  OUT=$(npx wrangler d1 create afterjob-db)
  DB_ID=$(printf '%s' "$OUT" | grep -oE 'database_id = [a-f0-9-]+' | head -1 | awk '{print $3}')
  if [ -z "${DB_ID:-}" ]; then
    printf '%s\n' "$OUT"
    die "Could not parse the D1 database_id — paste it into wrangler.toml manually, then re-run."
  fi
fi
if grep -q "REPLACE_WITH_YOUR_D1_DATABASE_ID" wrangler.toml; then
  sed -i.bak "s/REPLACE_WITH_YOUR_D1_DATABASE_ID/${DB_ID}/" wrangler.toml && rm -f wrangler.toml.bak
  echo "wrangler.toml updated with database_id ${DB_ID}"
fi

bold "3/6 · Apply the D1 schema (remote + local)"
npx wrangler d1 execute afterjob-db --remote --file=db/schema.sql
npx wrangler d1 execute afterjob-db --local  --file=db/schema.sql

bold "4/6 · Secrets check"
for S in CREEM_API_KEY CREEM_WEBHOOK_SECRET; do
  if ! npx wrangler pages secret list 2>/dev/null | grep -q "^$S\b"; then
    echo "Missing secret: $S — run: npx wrangler pages secret put $S"
    echo "  (Creem dashboard → developers → API keys / webhooks)"
  fi
done
for P in CREEM_PRODUCT_STARTER_MONTHLY CREEM_PRODUCT_STARTER_ANNUAL CREEM_PRODUCT_PRO_MONTHLY CREEM_PRODUCT_PRO_ANNUAL; do
  if ! grep -q "$P" wrangler.toml && ! npx wrangler pages secret list 2>/dev/null | grep -q "^$P\b"; then
    echo "Missing product id: $P — create the products in Creem, then: npx wrangler pages secret put $P"
  fi
done

bold "5/6 · Deploy to Cloudflare Pages"
npx wrangler pages deploy . --project-name afterjob --commit-dirty=true

bold "6/6 · Next steps"
cat <<'EOF'
✓ Deployed. Now finish wiring:
  1. Creem: create 4 products (Starter/Pro × monthly/annual at $59/$89 per month, annual = 10× monthly).
  2. Set the CREEM_PRODUCT_* secrets (see above) and re-run this script to deploy again.
  3. Creem → webhooks → add: https://afterjob.pages.dev/api/billing/webhook  (your real domain)
     Copy the webhook secret → npx wrangler pages secret put CREEM_WEBHOOK_SECRET
  4. Visit https://afterjob.pages.dev — sign up, onboard, pick an industry.
  5. Billing sanity check: Settings → Billing → upgrade opens Creem checkout.
  Demo mode for prospects: https://afterjob.pages.dev/#/demo (no account needed).
EOF
