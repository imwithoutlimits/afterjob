# Lead Saver + review requests + Google posts — setup

Status: built and tested locally; **not provisioned or deployed**. Do these
in order. Nothing below runs until migration 0005 is applied.

```
caller ─(unanswered, forwarded)─> Twilio number ─> n8n ─> /api/internal/missed-call (Worker)
                                                    └── sends the SMS the Worker returns
customer text ───────────────────> Twilio ─> n8n ─> /api/internal/inbound-sms
n8n (every 2 min) ──────────────> /api/internal/review-requests/claim ─> sends due requests
Twilio delivery status ─────────> n8n ─> /api/internal/status-callback
```

## 1. Worker
1. `npx wrangler d1 migrations apply afterjob-db --remote` (applies 0003, 0004, 0005 — **needs your OK**).
2. Uncomment the `ai` binding in `wrangler.jsonc` (the SMS agent and post drafts need it).
3. Secrets: `npx wrangler secret put N8N_SHARED_SECRET` (random, e.g. `openssl rand -base64 32`) and `npx wrangler secret put TWILIO_AUTH_TOKEN`.
4. Optional var `SMS_AI_MODEL` (default `@cf/qwen/qwen3-30b-a3b-fp8`). The cron (Mondays 14:00 UTC) generates weekly post drafts for businesses that opted in.

## 2. Twilio (per client)
1. Buy a local US number (this is the client's "AfterJob line").
2. **Register for A2P 10DLC** (brand + campaign) before sending to US numbers; unregistered traffic gets filtered. Approval can take days — start first. Campaign use case: customer care / account notifications; sample messages = the templates in `src/lib/sms.ts`.
3. Number config: Voice webhook → `POST https://YOUR-N8N-HOST/webhook/afterjob-voice`; Messaging webhook → `POST https://YOUR-N8N-HOST/webhook/afterjob-sms`.
4. Leave Twilio's default STOP/START/HELP handling on. The Worker also records opt-outs itself.

## 3. n8n
1. Credentials: (a) **Header Auth** named like the placeholder in the workflows — header `Authorization`, value `Bearer <N8N_SHARED_SECRET>`; (b) **Twilio API**.
2. Import `n8n/1…4*.json`. In each: replace `YOUR-AFTERJOB-HOST`, `YOUR-N8N-HOST` (in the *Build request* node `PUBLIC_URL` and the status callback), `YOUR_TWILIO_ACCOUNT_SID`; re-select both credentials. **`PUBLIC_URL` must equal exactly what Twilio calls**, or the Worker answers 403 (signature check).
3. Activate all four. (Imported untested against a live n8n — expect to fix small node-version differences.)

## 4. Onboard a client
```bash
curl -X POST https://YOUR-AFTERJOB-HOST/api/internal/businesses/assign-number \
  -H "Authorization: Bearer $N8N_SHARED_SECRET" -H "Content-Type: application/json" \
  -d '{"email":"owner@client.com","twilioNumber":"+17045550100","ownerMobile":"+17045550199"}'
```
Then the client: signs in → **Leads** → switches on *Text back missed calls*, confirms their alert number and time zone → sets their phone's call forwarding for **when unanswered / busy / unreachable** to the AfterJob line (carrier menu; the exact code varies by carrier). They keep their normal number.

## 5. Test before any real customer
- Call the forwarded number, let it ring out → text arrives in seconds; reply with job, address, name → owner alert arrives, lead shows in **Leads**.
- Confirm the caller's real number shows on the text (some carriers forward with a different caller ID; if so, use Twilio Lookup / ask the carrier).
- Reply STOP → no further texts; START restores. Try "I smell gas" → one "call 911" line + URGENT alert.
- 403 from the Worker = `PUBLIC_URL` mismatch or wrong `TWILIO_AUTH_TOKEN`. The signature code is checked in tests against an independent HMAC, **not** against Twilio's published vector — a real webhook is the real test.

## 6. Review requests
Owner turns on *Send review requests by text* (needs a **real** Google review link on the Request page — demo links are refused), then either adds `Name, phone` lines on the Request page, marks a lead **Job done**, or your job software calls (via n8n):
```bash
curl -X POST https://YOUR-AFTERJOB-HOST/api/internal/review-requests \
  -H "Authorization: Bearer $N8N_SHARED_SECRET" -H "Content-Type: application/json" \
  -d '{"to":"+17045550100","phone":"704-555-0123","name":"Dana Reyes","jobRef":"INV-1042","consent":true}'
```
`consent:true` means you have confirmed the customer gave the business their number for service updates.

## 7. Google Business Profile posts
Works today: draft → edit → approve → copy into Google. To publish from the app:
1. Apply for Google Business Profile API access (one application also unblocks review sync) and create an OAuth client.
2. `wrangler secret put GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`; set var `GBP_POSTING_ENABLED=true`.
3. Still to build: a "Connect Google" button that links the account (Better Auth is configured for it when the client id exists) and stores `accounts/{id}/locations/{id}` in `google_location_id`. The v4 `localPosts` call in `src/gbp.ts` is **unverified against a live project** — re-check when access is granted.

## Compliance notes (not legal advice)
Texts identify the sender as automated, include STOP language, and are sent only to people who called or whose number the business collected for service. Review requests avoid quiet hours, never offer incentives, and ask every customer. Have counsel review the consent wording before scaling beyond pilots.
