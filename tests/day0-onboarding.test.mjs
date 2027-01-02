/* Day-0 onboarding tests: pure gate/notify decision logic +
   contract assertions (video slot, Agency ID, PR #37 push
   endpoints, SW handlers). No deps: node tests/day0-onboarding.test.mjs */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");

// Load the classic script in a DOM-less sandbox: it must export
// only its pure logic and never touch document/window.
const sandbox = { console, module: { exports: {} }, atob, Uint8Array };
vm.createContext(sandbox);
vm.runInContext(read("js/day0-onboarding.js"), sandbox);
const AJDay0 = sandbox.module.exports;
assert.ok(AJDay0 && AJDay0.gateDecision, "pure logic exported");

const DAY = 24 * 60 * 60 * 1000;
const now = 1_800_000_000_000;
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log("ok -", name); };

/* ---- gate decisions ---- */
const gate = (over) => AJDay0.gateDecision({
  agencyStatus: "not_added", isAdmin: false, skippedThisSession: false,
  doneThisSession: false, skipCount: 0, lastSkippedAt: null, now, ...over,
});
check("gate shows first landing when not added", () => assert.equal(gate({}).show, true));
check("gate hidden when verified", () => assert.equal(gate({ agencyStatus: "verified" }).show, false));
check("gate hidden when pending (claimed)", () => assert.equal(gate({ agencyStatus: "pending_verification" }).show, false));
check("gate shows rejected variant", () => assert.equal(gate({ agencyStatus: "rejected" }).reason, "rejected"));
check("gate hidden for admin account", () => assert.equal(gate({ isAdmin: true }).show, false));
check("skip suppresses only this session", () => {
  assert.equal(gate({ skippedThisSession: true, skipCount: 1, lastSkippedAt: now }).show, false);
  // next session, first two skips: ask again immediately
  assert.equal(gate({ skipCount: 1, lastSkippedAt: now - 60_000 }).show, true);
  assert.equal(gate({ skipCount: 2, lastSkippedAt: now - 60_000 }).show, true);
});
check("persistent skips get relief cooldowns", () => {
  assert.equal(gate({ skipCount: 3, lastSkippedAt: now - 60_000 }).show, false);
  assert.equal(gate({ skipCount: 3, lastSkippedAt: now - DAY - 1 }).show, true);
  assert.equal(gate({ skipCount: 7, lastSkippedAt: now - 2 * DAY }).show, false);
  assert.equal(gate({ skipCount: 7, lastSkippedAt: now - 7 * DAY - 1 }).show, true);
});

/* ---- notification sheet decisions ---- */
const notify = (over) => AJDay0.notifyDecision({
  supported: true, isIOS: false, standalone: false, permission: "default",
  subscribed: false, dismissedCount: 0, lastDismissedAt: null, deniedAt: null,
  lastDeniedHelpAt: null, iosDismissedAt: null, planGatedPlan: null,
  plan: "trial", now, ...over,
});
check("sheet asks when due", () => assert.deepEqual(
  [notify({}).show, notify({}).variant], [true, "ask"]));
check("no sheet when subscribed or granted", () => {
  assert.equal(notify({ subscribed: true }).show, false);
  assert.equal(notify({ permission: "granted" }).reason, "granted-unsubscribed");
});
check("dismissal cooldowns 3d/7d/30d, never every load", () => {
  assert.equal(notify({ dismissedCount: 1, lastDismissedAt: now - DAY }).show, false);
  assert.equal(notify({ dismissedCount: 1, lastDismissedAt: now - 3 * DAY - 1 }).show, true);
  assert.equal(notify({ dismissedCount: 2, lastDismissedAt: now - 3 * DAY }).show, false);
  assert.equal(notify({ dismissedCount: 2, lastDismissedAt: now - 7 * DAY - 1 }).show, true);
  assert.equal(notify({ dismissedCount: 5, lastDismissedAt: now - 7 * DAY }).show, false);
  assert.equal(notify({ dismissedCount: 5, lastDismissedAt: now - 30 * DAY - 1 }).show, true);
});
check("denied is respected; unblock help only after 30d", () => {
  assert.equal(notify({ permission: "denied" }).reason, "denied-unrecorded");
  assert.equal(notify({ permission: "denied", deniedAt: now - DAY }).show, false);
  const help = notify({ permission: "denied", deniedAt: now - 31 * DAY });
  assert.deepEqual([help.show, help.variant], [true, "denied-help"]);
  assert.equal(notify({
    permission: "denied", deniedAt: now - 31 * DAY, lastDeniedHelpAt: now - DAY,
  }).show, false);
});
check("iOS Safari tab gets install instructions, installed PWA gets ask", () => {
  const ios = notify({ isIOS: true, standalone: false, supported: false, permission: "unsupported" });
  assert.deepEqual([ios.show, ios.variant], [true, "ios-install"]);
  assert.equal(notify({ isIOS: true, standalone: false, iosDismissedAt: now - 60_000 }).show, false);
  assert.equal(notify({ isIOS: true, standalone: true }).variant, "ask");
});
check("unsupported browser never asked; plan-gated not re-asked on same plan", () => {
  assert.equal(notify({ supported: false }).show, false);
  assert.equal(notify({ planGatedPlan: "starter", plan: "starter" }).show, false);
  assert.equal(notify({ planGatedPlan: "starter", plan: "pro" }).show, true);
});
check("VAPID key decoding", () => {
  const bytes = AJDay0.urlBase64ToUint8Array(Buffer.from([1, 2, 3, 250]).toString("base64url"));
  assert.deepEqual([...bytes], [1, 2, 3, 250]);
});

/* ---- contract assertions ---- */
const day0 = read("js/day0-onboarding.js");
const sw = read("assets/sw.js");
const index = read("index.html");
check("video slot references exact drop-in paths with placeholder fallback", () => {
  assert.ok(day0.includes("assets/onboarding/gbp-access-walkthrough.mp4"));
  assert.ok(day0.includes("assets/onboarding/gbp-access-walkthrough-poster.svg"));
  assert.ok(day0.includes("Walkthrough video coming soon"));
  assert.ok(read("assets/onboarding/gbp-access-walkthrough-poster.svg").includes("5895086268"));
});
check("Agency ID 5895086268 + existing agency claim API reused", () => {
  assert.ok(day0.includes('"5895086268"'));
  assert.ok(day0.includes("AJAgency.postState"));
  assert.ok(read("js/agency-card.js").includes("FALLBACK_AGENCY_GROUP_ID = \"5895086268\""));
});
check("PR #37 push contract spoken, AJPush preferred when present", () => {
  for (const ep of ["/api/push/config", "/api/push/subscribe", "/api/push/test"]) {
    assert.ok(day0.includes(ep), ep);
  }
  assert.ok(day0.includes("window.AJPush"));
  assert.ok(day0.includes("Notification.requestPermission"));
  assert.ok(day0.includes("push not configured yet") || day0.includes("Push not configured yet"));
  // No server push duplicated here:
  assert.ok(!day0.includes("VAPID_PRIVATE"));
});
check("SW has PR37-compatible push/click handlers, absolute precache, v6", () => {
  assert.ok(sw.includes('addEventListener("push"'));
  assert.ok(sw.includes('addEventListener("notificationclick"'));
  assert.ok(sw.includes('"/#/app/inbox"'));
  assert.ok(sw.includes('const VERSION = "afterjob-v6"'));
  assert.ok(!/^\s*"\.\//m.test(sw), "relative precache bug stays fixed");
  assert.ok(sw.includes('"/js/day0-onboarding.js"'));
});
check("index wires css + js after app.js", () => {
  assert.ok(index.includes("css/day0-onboarding.css"));
  assert.ok(index.indexOf("js/app.js") < index.indexOf("js/day0-onboarding.js"));
});
check("sheet is Allow / Not now, gate is Skip for now + I've added", () => {
  assert.ok(day0.includes("Allow notifications"));
  assert.ok(day0.includes("Not now"));
  assert.ok(day0.includes("Skip for now"));
  assert.ok(day0.includes("I've added AfterJob"));
});

check("verified auto-hides gate/video live, pending keeps status", () => {
  const agency = read("js/agency-card.js");
  assert.ok(agency.includes('shouldPoll = (status) => status !== "verified"'));
  assert.ok(agency.includes("fetchState(true)"));
  assert.ok(agency.includes('"aj-agency-verified"'));
  assert.ok(agency.includes('state.status === "verified" && context !== "settings"'));
  assert.ok(agency.includes("pendingHtml(state)"));
  assert.ok(day0.includes('"aj-agency-verified"'));
  assert.ok(day0.includes("closeOverlay()"));
  assert.ok(day0.includes('agencyStatus === "verified"'));
});
console.log(`\n${passed} day0 checks passed`);
