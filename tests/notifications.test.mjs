import assert from "node:assert";
import fs from "node:fs";
import vm from "node:vm";

/* Read-state persistence: old unread badges must not greet the owner
   on every open. Simulates reload by re-evaluating js/store.js in a
   fresh context sharing one localStorage. */

const src = fs.readFileSync(new URL("../js/store.js", import.meta.url), "utf8");

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

function loadStore(storage) {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    localStorage: storage,
    window: { addEventListener() {} },
    document: { addEventListener() {}, visibilityState: "visible" },
    AJIndustries: {
      DEFAULT_ID: "hvac",
      get: (id) => ({ id: id || "hvac", label: "HVAC", sampleCompany: "Test Co", sampleCity: "Austin" }),
      seedReviews: () => [
        { id: "seed-02", rating: 1, author: "Carlos M.", text: "bad", createdAt: 1, isRead: false, status: "needs-reply", replyText: "", repliedAt: null, aiDraft: "" },
        { id: "seed-03", rating: 2, author: "Priya S.", text: "meh", createdAt: 2, isRead: false, status: "needs-reply", replyText: "", repliedAt: null, aiDraft: "" },
        { id: "seed-01", rating: 5, author: "Dana R.", text: "great", createdAt: 3, isRead: true, status: "replied", replyText: "thanks", repliedAt: 4, aiDraft: "" },
      ],
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(src.replace("const AJStore", "globalThis.AJStore"), sandbox);
  return sandbox.AJStore;
}

const storage = makeStorage();
let store = loadStore(storage);
store.init();
assert.equal(store.unreadCount(), 2, "seeds start unread");
assert.equal(store.needReplyCount(), 2);

// Viewing the inbox clears unread, keeps the needs-reply queue.
assert.equal(store.markAllRead(), 2);
assert.equal(store.unreadCount(), 0);
assert.equal(store.needReplyCount(), 2, "needs-reply pills/status intact");
assert.equal(store.markAllRead(), 0, "idempotent");

// Banner dismissal persists.
assert.equal(store.isBannerDismissed("google-disconnected"), false);
store.dismissBanner("google-disconnected");
assert.equal(store.isBannerDismissed("google-disconnected"), true);

// Reload: fresh store, same localStorage — badge stays cleared.
store = loadStore(storage);
store.init();
assert.equal(store.unreadCount(), 0, "unread stays cleared after reload");
assert.equal(store.isBannerDismissed("google-disconnected"), true, "banner stays dismissed after reload");

// Live adoptRemote: stale server-unread must not resurrect local-read.
store.createUser({ name: "Owner", email: "owner@example.com" });
store.adoptRemote({
  v: 1,
  user: null,
  google: { status: "disconnected", locationName: "", locationId: "", reviewLink: "", lastSyncAt: null },
  settings: { dismissedBanners: "[]" },
  reviews: [
    { id: "seed-02", rating: 1, author: "Carlos M.", text: "bad", createdAt: 1, isRead: false, status: "needs-reply" },
    { id: "seed-03", rating: 2, author: "Priya S.", text: "meh", createdAt: 2, isRead: false, status: "needs-reply" },
    { id: "new-1", rating: 5, author: "New", text: "fresh", createdAt: 9, isRead: false, status: "needs-reply" },
  ],
  analytics: [],
}, { name: "Owner", email: "owner@example.com", plan: "trial" });
assert.equal(store.getReview("seed-02").isRead, true, "local-read wins over stale server-unread");
assert.equal(store.getReview("new-1").isRead, false, "genuinely new review still unread");
assert.equal(store.unreadCount(), 1);
assert.equal(store.isBannerDismissed("google-disconnected"), true, "dismissal union survives adoptRemote");

// markRead syncs immediately in live mode (no 700ms debounce loss).
let syncs = 0;
store.setMode("live");
store.setPersistHook(() => { syncs++; return Promise.resolve(); });
store.markRead("new-1");
assert.equal(syncs, 1, "markRead persists immediately");
assert.equal(store.unreadCount(), 0);


// Notification dedupe: an event surfaces once per device, ever.
store.baselineNotifications();
assert.equal(store.hasNotified("seed-02"), true, "existing reviews baselined silently on boot/login");
assert.equal(store.hasNotified("brand-new"), false, "genuinely new event may surface");
store.markNotified("brand-new");
assert.equal(store.hasNotified("brand-new"), true, "surfaced once, never replayed");

// Clear demo reviews: seeds go, real reviews stay.
store.state.reviews.push({ id: "real-1", rating: 5, author: "Real", text: "real", createdAt: 10, isRead: false, status: "needs-reply", isDemo: false });
store.state.reviews.push({ id: "rv-seed-99", rating: 1, author: "Demo", text: "demo", createdAt: 11, isRead: false, status: "needs-reply" });
assert.equal(store.demoReviewCount(), 1);
assert.equal(store.clearDemoReviews(), 1);
assert.ok(store.getReview("real-1"), "real review kept");
assert.equal(store.getReview("rv-seed-99"), null, "demo review removed");
assert.equal(store.demoReviewCount(), 0);

console.log("notifications tests passed");
