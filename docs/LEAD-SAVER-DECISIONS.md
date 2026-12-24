# Lead Saver, review requests, Google posts — decisions to confirm

Written 2026-12-21 on branch `feature/lead-saver-review-requests-posts`.
Nothing here is deployed. Each item is a decision I made so the feature
could be built end to end; reverse any of them before merge.

**D22 — Supersedes the PRD non-goal "no automated outbound SMS" in three
narrow cases only:** (1) a reply to someone who just called, (2) alerts to
the owner's own phone, (3) a Google review request to a customer the owner
added or marked "Job done". Review replies and Google posts remain
human-approved; nothing about them auto-posts.

**D23 — n8n is an I/O shell; the logic lives in the Worker.** n8n receives
Twilio webhooks, forwards them, and sends the SMS the Worker returns
("actions"). Filters, opt-outs, caps, safety rules and prompts are in
TypeScript with tests. Consequences: the Twilio auth token never lives in
n8n (the Worker re-verifies `X-Twilio-Signature`), and n8n can be dropped
later by having the Worker call Twilio's REST API directly.

**D24 — First text and closing text are fixed templates.** The model is
used only to extract {job, address, name, urgency} and to phrase the next
question. Its text is rejected (and a fixed question used instead) if it
contains prices, offers, arrival-time promises or links, and it never
decides when a lead is "done" — the Worker does, from the extracted fields.
Danger words (gas, smoke, sparks, CO) append a one-time "call 911" line.

**D25 — Default SMS model: `@cf/qwen/qwen3-30b-a3b-fp8`** (override with the
`SMS_AI_MODEL` var). Chosen for speed/cost on a short extraction task; it
is **not benchmarked against real conversations yet**. Before launch, replay
~20 sample texts against it and `@cf/zai-org/glm-4.7-flash` and keep the
better one. Workers AI deprecates older models periodically.

**D26 — Review requests.** Everyone who is added is asked (no review
gating — Google prohibits steering only happy customers). One request per
phone per 60 days. Sent only outside quiet hours (default 21:00–08:00 in
the business's time zone). The owner must switch the feature on and tick
a consent attestation. **No automatic reminder text**: we cannot yet tell
who already reviewed (Google sync isn't wired), and nagging reviewers is
worse than a missed reminder. Add it once sync exists.

**D27 — Quiet hours do not apply to replies to inbound calls/texts**
(a caller at 11 pm with no heat is the point of the product). They do
apply to review requests.

**D28 — Posts are drafts.** Types: seasonal tip, service spotlight,
customer quote. A customer quote is accepted only if every quoted span
appears verbatim in a real review (demo seed reviews are excluded) —
otherwise the draft is rejected. Posts may not contain phone numbers, links,
prices, offers, awards or licence/insurance claims. Publishing from the app
is gated by `GBP_POSTING_ENABLED` and a linked Google account; until then
the owner copies the approved text.

**D29 — UI is added by `js/views-leadsaver.js`, not by editing
`app.js`/`views-inbox.js`.** It wraps `AJShell` to add Leads/Posts to the
nav and inject the "Text a review request" card. This keeps the diff small;
fold it into `AJShell` when convenient.

## Open questions for you

1. Who provisions numbers: you (per client, via the assign-number call in
   `LEAD-SAVER-SETUP.md`) or self-serve inside the app? Built for you.
2. Pricing/plan gate: today everything is available during trial and on any
   paid plan. Do you want Lead Saver on Pro only?
3. Should the owner be able to reply to a lead from inside AfterJob? Today
   they call the customer from their own phone.
