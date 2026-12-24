// AfterJob Lead Saver tests. Run: npm run test:leadsaver
// Pure helpers + internal-API auth gates. No network, no Twilio, no secrets.
import assert from "node:assert/strict";

const sms = await import("./.build/ls/lib/sms.mjs");
const rr = await import("./.build/ls/review-requests.mjs");
const internal = await import("./.build/ls/internal.mjs");

let n = 0;
const t = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log("ok -", name); });

await t("phone normalization", () => {
  assert.equal(sms.normalizeUsPhone("(704) 555-0199"), "+17045550199");
  assert.equal(sms.normalizeUsPhone("1-704-555-0199"), "+17045550199");
  assert.equal(sms.normalizeUsPhone("555-0199"), null);
  assert.equal(sms.normalizeUsPhone("1234567890"), null);
  assert.equal(sms.normalizeUsPhone(null), null);
});

await t("opt-out / opt-in / help keywords", () => {
  for (const w of ["STOP", " stop. ", "Unsubscribe", "QUIT", "opt-out"]) assert.equal(sms.isOptOut(w), true, w);
  assert.equal(sms.isOptOut("please stop calling"), false);
  assert.equal(sms.isOptIn("START"), true);
  assert.equal(sms.isHelp("help"), true);
  assert.equal(sms.isHelp("help me"), false);
});

await t("quiet hours wrap midnight, business timezone", () => {
  const at = (iso) => Date.parse(iso);
  // 21:00-08:00 America/New_York (EST, UTC-5 in January)
  assert.equal(sms.isQuietHours(at("2026-01-15T03:00:00Z"), "America/New_York", "21:00", "08:00"), true);  // 22:00 local
  assert.equal(sms.isQuietHours(at("2026-01-15T17:00:00Z"), "America/New_York", "21:00", "08:00"), false); // 12:00 local
  assert.equal(sms.isQuietHours(at("2026-01-15T12:00:00Z"), "America/New_York", "21:00", "08:00"), true);  // 07:00 local
  assert.equal(sms.isQuietHours(at("2026-01-15T03:00:00Z"), "Not/AZone", "21:00", "08:00"), true); // falls back, no throw
});

await t("emergency / danger detection", () => {
  assert.equal(sms.detectDanger("I smell gas in the kitchen"), true);
  assert.equal(sms.detectEmergency("burst pipe, water everywhere"), true);
  assert.equal(sms.detectEmergency("no heat since last night"), true);
  assert.equal(sms.detectDanger("no heat since last night"), false);
  assert.equal(sms.detectEmergency("need a quote for a new unit"), false);
});

await t("templates disclose automation and opt-out", () => {
  const first = sms.buildFirstMessage("Acme HVAC");
  assert.match(first, /automated assistant for Acme HVAC/);
  assert.match(first, /STOP/);
  const req = sms.buildReviewRequestMessage({ company: "Acme HVAC", name: "Sam Lee", link: "https://g.page/r/x" });
  assert.match(req, /Hi Sam/);
  assert.match(req, /STOP/);
});

await t("agent output parsing strips thinking and junk fields", () => {
  const out = sms.parseAgentOutput('<think>plan</think>{"reply":"Got it. What is the address?","name":"Sam","job_type":"no heat","address":"","urgency":"EMERGENCY","preferred_time":"","evil":"x"}');
  assert.equal(out.reply, "Got it. What is the address?");
  assert.equal(out.fields.urgency, "emergency");
  assert.equal("evil" in out.fields, false);
  assert.equal(sms.parseAgentOutput("no json here"), null);
  assert.equal(sms.parseAgentOutput('{"reply":"x","urgency":"whenever"}').fields.urgency, "");
});

await t("mergeFields never downgrades emergency", () => {
  const cur = { ...sms.emptyFields(), urgency: "emergency", name: "Sam" };
  const merged = sms.mergeFields(cur, { urgency: "routine", address: "1 Main St", name: "" });
  assert.equal(merged.urgency, "emergency");
  assert.equal(merged.address, "1 Main St");
  assert.equal(merged.name, "Sam");
});

await t("sanitizeReply blocks prices, promises, offers, links", () => {
  assert.equal(sms.sanitizeReply("That will be $250 total."), null);
  assert.equal(sms.sanitizeReply("We'll be there within an hour."), null);
  assert.equal(sms.sanitizeReply("We can offer a free discount."), null);
  assert.equal(sms.sanitizeReply("Book at https://example.com"), null);
  assert.equal(sms.sanitizeReply(""), null);
  assert.equal(sms.sanitizeReply("Thanks! What is the service address?"), "Thanks! What is the service address?");
});

await t("readiness + next question order", () => {
  const f = sms.emptyFields();
  assert.equal(sms.isReady(f), false);
  assert.match(sms.nextQuestion(f), /help with/);
  f.job_type = "no heat";
  assert.match(sms.nextQuestion(f), /address/);
  f.address = "1 Main St";
  assert.match(sms.nextQuestion(f), /name/);
  f.name = "Sam";
  assert.equal(sms.isReady(f), true);
});

await t("Twilio signature verify round-trip and tamper rejection", async () => {
  const params = { From: "+17045550199", To: "+17045550100", Body: "hi" };
  const url = "https://example.com/webhook";
  const sig = await sms.twilioSignature("test-token", url, params);
  assert.equal(await sms.verifyTwilioSignature("test-token", url, params, sig), true);
  assert.equal(await sms.verifyTwilioSignature("test-token", url, { ...params, Body: "bye" }, sig), false);
  assert.equal(await sms.verifyTwilioSignature("", url, params, sig), false);
});

await t("post text validation rejects claims, links, prices", () => {
  const good = "Spring is a good time to check your filters and clear debris from around the outdoor unit. Small habits keep the system breathing easy all season long.";
  assert.equal(sms.validatePostText(good), good);
  assert.equal(sms.validatePostText(good + " Call 704-555-0199 today for a free visit and more."), null);
  assert.equal(sms.validatePostText("Too short."), null);
  assert.equal(sms.validatePostText(good + " We are the best in town, guaranteed!"), null);
});

await t("verbatim quote check for testimonial posts", () => {
  const review = "They fixed our furnace the same day and the price was fair.";
  assert.equal(sms.quotesAreVerbatim('A customer said: "fixed our furnace the same day" — thank you!', review), true);
  assert.equal(sms.quotesAreVerbatim('A customer said: "best company in the whole state" — thank you!', review), false);
  assert.equal(sms.quotesAreVerbatim("No quotes at all in this post body.", review), false);
});

await t("review link must be real, not demo", () => {
  assert.equal(rr.isRealReviewLink("https://search.google.com/local/writereview?placeid=ChIJreal"), true);
  assert.equal(rr.isRealReviewLink("https://search.google.com/local/writereview?placeid=ChIJ-demo-acme"), false);
  assert.equal(rr.isRealReviewLink("http://example.com"), false);
  assert.equal(rr.DEDUPE_WINDOW_MS, 60 * 24 * 60 * 60 * 1000);
});

await t("internal API fails closed without/with wrong bearer", async () => {
  const req = (headers) => new Request("https://example.com/api/internal/missed-call", { method: "POST", headers, body: "{}" });
  assert.equal((await internal.handleInternal(req({}), {})).status, 503);
  assert.equal((await internal.handleInternal(req({ Authorization: "Bearer wrong" }), { N8N_SHARED_SECRET: "right" })).status, 401);
});

console.log(`\n${n} leadsaver tests passed`);
