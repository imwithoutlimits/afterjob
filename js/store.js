/* ============================================================
   AfterJob — State store (demo + live)
   ------------------------------------------------------------
   DEMO MODE: all state lives in localStorage — the MVP prototype
   behavior, unchanged. Used by the public demo and by any install
   without the Cloudflare backend.

   LIVE MODE (Worker + Better Auth + D1): js/api.js translates this
   state shape to/from the normalized /api/me + /api/reviews API.
   The store stays dumb — app.js wires a persist hook to js/api.js.
   ============================================================ */

const AJStore = (() => {
  "use strict";

  const KEY = "afterjob.state.v1";
  const DEMO_KEY = "afterjob.forcedemo"; // set → always use demo mode, even on a live deploy
  const NOTIFY_KEY = "afterjob.notify.seen.v1"; // event ids already surfaced on this device

  let state = null;
  let mode = "demo"; // "demo" | "live"
  let persistHook = null; // fn(state) — set by app.js in live mode
  let persistTimer = null;

  /* ---------- seed data ---------- */

  const DAY = 24 * 60 * 60 * 1000;
  const now = () => Date.now();

  function currentIndustryId() {
    const u = state && state.user;
    if (u && u.industry) return u.industry;
    if (u && u.vertical === "Plumbing") return "plumbing";
    if (u && u.vertical === "HVAC") return "hvac";
    return AJIndustries.DEFAULT_ID;
  }

  function industry() {
    return AJIndustries.get(currentIndustryId());
  }

  function companyName() {
    const u = state && state.user;
    if (u && u.company) return u.company;
    return industry().sampleCompany;
  }

  function demoReviewLink(industryId) {
    const ind = AJIndustries.get(industryId || AJIndustries.DEFAULT_ID);
    const slug = (ind.sampleCompany + " " + ind.sampleCity)
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return `https://search.google.com/local/writereview?placeid=ChIJ-demo-${slug}`;
  }

  function seedState(industryId) {
    const ind = AJIndustries.get(industryId || AJIndustries.DEFAULT_ID);
    return {
      v: 1,
      user: null, // { name, email, company, industry, industryLabel, vertical, city, phone, plan, createdAt, trialEnds, onboardingStep, onboardingComplete }
      google: {
        status: "disconnected", // disconnected | connected
        locationName: "",
        locationId: "",
        reviewLink: demoReviewLink(ind.id),
        lastSyncAt: null,
      },
      settings: {
        notifyEmailEveryNew: false,
        notifyEmailNegative: true,
        notifySmsNegative: true,
        notifyPush: true,
        pushPermission: "default", // default | granted | denied
        // --- notification sound (tone picker) ---
        soundEnabled: true,
        tonePositive: "steel-chime",
        toneNegative: "urgent-pulse",
        toneNegativeEnabled: true,
        volume: 0.8,
        // --- AI voice ---
        aiVoiceNotes: "",
        aiVoiceExample: "",
        dismissedBanners: "", // JSON array of banner ids the owner dismissed
      },
      reviews: AJIndustries.seedReviews(ind.id, ind.sampleCompany),
      analytics: [], // minimal event log (PRD §12)
    };
  }

  /* ---------- persistence ---------- */

  function runPersist(opts) {
    if (mode !== "live" || !persistHook) return;
    try {
      const p = persistHook(state, opts || {});
      if (p && p.catch) p.catch(() => { /* sync errors never break the UI */ });
    } catch (e) { /* never break the UI on sync errors */ }
  }

  /* save(immediate): read-state and banner dismissals sync NOW, not on
     the 700ms debounce — closing the app inside that window used to
     lose them, so old unread badges greeted the owner every open. */
  function save(immediate) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { /* storage full/blocked — demo keeps working in memory */ }
    if (mode === "live" && persistHook) {
      clearTimeout(persistTimer);
      if (immediate) { runPersist(); return; }
      persistTimer = setTimeout(runPersist, 700);
    }
  }

  /* Flush any pending debounced sync before the page goes away. */
  function flushPersist() {
    if (!persistTimer) return;
    clearTimeout(persistTimer);
    persistTimer = null;
    runPersist({ keepalive: true });
  }
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("pagehide", flushPersist);
    if (typeof document !== "undefined" && document.addEventListener) {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") flushPersist();
      });
    }
  }

  function init() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.v === 1) {
          state = parsed;
          migrate(state);
          return;
        }
      }
    } catch (e) { /* fall through to seed */ }
    state = seedState();
    save();
  }

  /* older v1 states (HVAC-only prototype) gain the new fields */
  function migrate(s) {
    if (!s.user) return;
    if (!s.user.industry) s.user.industry = AJIndustries.DEFAULT_ID;
    if (s.user.city === undefined) s.user.city = "";
    if (s.user.industryLabel === undefined) s.user.industryLabel = "";
  }

  /* ---------- live-mode state loading ---------- */

  function setMode(m) { mode = m === "live" ? "live" : "demo"; }
  function getMode() { return mode; }
  function isDemoForced() {
    try { return localStorage.getItem(DEMO_KEY) === "1"; } catch (e) { return false; }
  }
  function forceDemo() {
    try { localStorage.setItem(DEMO_KEY, "1"); } catch (e) {}
  }
  function clearForceDemo() {
    try { localStorage.removeItem(DEMO_KEY); } catch (e) {}
  }

  function setPersistHook(fn) { persistHook = fn; }

  function dismissedBannerIds(settings) {
    try {
      const v = JSON.parse((settings && settings.dismissedBanners) || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch (e) { return []; }
  }

  function adoptRemote(remoteState, remoteUser) {
    // Local read flags win over stale server-unread: if a sync was lost
    // (app closed, network hiccup), the server must not resurrect the
    // unread badge for reviews the owner already saw on this device.
    const sameAccount = !state || !state.user || !state.user.email || !remoteUser ||
      String(state.user.email).toLowerCase() === String(remoteUser.email || "").toLowerCase();
    const localRead = new Set(sameAccount && state
      ? (state.reviews || []).filter((r) => r.isRead).map((r) => r.id) : []);
    const localDismissed = sameAccount && state ? dismissedBannerIds(state.settings) : [];
    if (remoteState && remoteState.v === 1) {
      state = remoteState;
      migrate(state);
      let merged = false;
      for (const r of state.reviews || []) {
        if (!r.isRead && localRead.has(r.id)) { r.isRead = true; merged = true; }
      }
      if (!state.settings) state.settings = {};
      const union = [...new Set([...dismissedBannerIds(state.settings), ...localDismissed])];
      if (union.length !== dismissedBannerIds(state.settings).length) merged = true;
      state.settings.dismissedBanners = JSON.stringify(union);
      if (merged) setTimeout(() => save(true), 0); // push merged state back up
    }
    if (remoteUser) {
      if (!state.user) state.user = {};
      Object.assign(state.user, {
        name: remoteUser.name || state.user.name,
        email: remoteUser.email || state.user.email,
        plan: remoteUser.plan || state.user.plan || "trial",
        trialEnds: remoteUser.trialEnds || state.user.trialEnds,
        billing: remoteUser.billing || state.user.billing || null,
        industry: remoteUser.industry || state.user.industry,
        company: remoteUser.company || state.user.company,
        city: remoteUser.city !== undefined ? remoteUser.city : state.user.city,
        phone: remoteUser.phone !== undefined ? remoteUser.phone : state.user.phone,
      });
      // Carry onboarding progress from the server; without this a returning
      // live user was sent back through onboarding on every reload.
      if (remoteUser.onboardingComplete !== undefined) state.user.onboardingComplete = !!remoteUser.onboardingComplete;
      if (remoteUser.onboardingStep !== undefined) state.user.onboardingStep = remoteUser.onboardingStep;
      migrate(state);
    }
    save();
  }

  /* Replace the sample inbox with one industry's reviews (used by
     onboarding step 1 and the Settings profile industry switch).
     Keeps the user + device settings; refreshes the sample review
     link unless the owner already set a real one. */
  function reseedIndustry(industryId, company) {
    const id = industryId || currentIndustryId();
    state.reviews = AJIndustries.seedReviews(id, company || companyName());
    if (!state.google.reviewLink || state.google.reviewLink.indexOf("ChIJ-demo-") === 0) {
      state.google.reviewLink = demoReviewLink(id);
    }
    save();
    return state.reviews;
  }

  function resetDemo(keepUser) {
    const user = keepUser ? state.user : null;
    const settings = state.settings;
    state = seedState(currentIndustryId());
    if (keepUser) {
      state.user = Object.assign({}, user, { onboardingStep: 5, onboardingComplete: true });
      state.google.status = "connected";
      state.google.locationName = companyName() + (state.user.city ? ` — ${state.user.city}` : " — primary location");
      state.google.locationId = "ChIJ-demo-loc-1";
      state.google.lastSyncAt = now();
      state.reviews = AJIndustries.seedReviews(currentIndustryId(), companyName());
    } else {
      state.settings = settings; // keep device-level preferences (tones, toggles)
    }
    save();
  }

  function wipeAll() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    state = seedState(currentIndustryId());
  }

  /* ---------- user / auth ---------- */

  function createUser({ name, email }) {
    state.user = {
      name: name || (email || "Demo Owner").split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      email: email || "owner@demo.example",
      company: "",
      industry: AJIndustries.DEFAULT_ID,
      industryLabel: "",
      vertical: "HVAC",
      city: "",
      phone: "",
      plan: "trial",
      createdAt: now(),
      trialEnds: now() + 14 * DAY,
      onboardingStep: 0,
      onboardingComplete: false,
    };
    save();
    track("signup-completed");
    return state.user;
  }

  function updateUser(patch) {
    if (!state.user) return;
    Object.assign(state.user, patch);
    if (patch.industry) state.user.vertical = AJIndustries.get(patch.industry).label;
    save();
  }

  function completeOnboarding() {
    if (!state.user) return;
    state.user.onboardingStep = 5;
    state.user.onboardingComplete = true;
    if (!state.user.company) state.user.company = industry().sampleCompany;
    save();
  }

  function setPlan(plan) {
    if (!state.user) return;
    state.user.plan = plan;
    save();
    track("plan-changed", { plan });
  }

  function signOut() {
    if (state.user) {
      state.user.onboardingStep = 0;
      state.user.onboardingComplete = false;
    }
    save();
  }

  /* ---------- Google integration ---------- */

  function connectGoogle() {
    const u = state.user;
    state.google = {
      status: "connected",
      locationName: companyName() + (u && u.city ? ` — ${u.city}` : " — primary location"),
      locationId: "ChIJ-demo-loc-1",
      reviewLink: state.google.reviewLink || demoReviewLink(currentIndustryId()),
      lastSyncAt: now(),
    };
    save();
    track("google-connected");
  }

  function disconnectGoogle() {
    state.google.status = "disconnected";
    save();
  }

  function markSynced() {
    state.google.lastSyncAt = now();
    save();
  }

  function setReviewLink(link) {
    state.google.reviewLink = link;
    save();
  }

  /* ---------- reviews ---------- */

  function addReview({ rating, text, author, platform }) {
    const review = {
      id: "rv-" + now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
      platform: platform || "google",
      rating: Math.max(1, Math.min(5, rating | 0)),
      text: text || "",
      author: author || "Google user",
      createdAt: now(),
      isRead: false,
      status: "needs-reply",
      replyText: "",
      repliedAt: null,
      aiDraft: "",
      aiDraftUpdatedAt: null,
      draftVariant: 0,
    };
    state.reviews.unshift(review);
    save();
    return review;
  }

  function getReview(id) {
    return state.reviews.find((r) => r.id === id) || null;
  }

  function updateReview(id, patch) {
    const r = getReview(id);
    if (!r) return null;
    Object.assign(r, patch);
    save();
    return r;
  }

  function markRead(id) {
    const r = getReview(id);
    if (r && !r.isRead) { r.isRead = true; save(true); }
  }

  /* Viewing the inbox counts as seeing the reviews: clear the unread
     badge/dots. needs-reply status/pills are untouched, so the work
     queue is never lost. Returns how many were cleared. */
  function markAllRead() {
    let n = 0;
    for (const r of state.reviews) if (!r.isRead) { r.isRead = true; n++; }
    if (n) save(true);
    return n;
  }

  function isBannerDismissed(id) {
    return dismissedBannerIds(state.settings).includes(id);
  }

  function dismissBanner(id) {
    const ids = dismissedBannerIds(state.settings);
    if (!ids.includes(id)) {
      ids.push(id);
      state.settings.dismissedBanners = JSON.stringify(ids);
      save(true);
    }
  }

  function markReplied(id, replyText, via) {
    const r = updateReview(id, {
      status: "replied",
      replyText: replyText || "",
      repliedAt: now(),
    });
    if (r) track("first-reply-approved", { via: via || "in-app", rating: r.rating });
    return r;
  }

  function saveDraft(id, text) {
    return updateReview(id, { aiDraft: text, aiDraftUpdatedAt: now() });
  }

  /* ---------- notification dedupe (never replay old events) ----------
     Every surfaced notification is recorded by event/review id in
     localStorage. Boot/login baselines all existing reviews as seen
     silently, so only genuinely new events after that moment can
     toast/push — nothing replays on open, refresh, or relogin. */
  function notifiedIds() {
    try {
      const v = JSON.parse(localStorage.getItem(NOTIFY_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function hasNotified(id) { return notifiedIds().includes(id); }
  function markNotified(id) {
    const ids = notifiedIds();
    if (!ids.includes(id)) {
      ids.push(id);
      try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(ids.slice(-500))); } catch (e) {}
    }
  }
  function baselineNotifications() {
    const ids = new Set(notifiedIds());
    for (const r of state.reviews || []) ids.add(r.id);
    try { localStorage.setItem(NOTIFY_KEY, JSON.stringify([...ids].slice(-500))); } catch (e) {}
  }

  function isDemoReview(r) {
    return !!(r && (r.isDemo || String(r.id || "").startsWith("rv-seed-")));
  }
  function demoReviewCount() { return state.reviews.filter(isDemoReview).length; }
  /* Remove demo/seed reviews locally (live mode also calls the server
     clear endpoint first). Real reviews are never touched. */
  function clearDemoReviews() {
    const before = state.reviews.length;
    state.reviews = state.reviews.filter((r) => !isDemoReview(r));
    const n = before - state.reviews.length;
    if (n) save(true);
    return n;
  }

  function unreadCount() {
    return state.reviews.filter((r) => !r.isRead).length;
  }

  function needReplyCount() {
    return state.reviews.filter((r) => r.status === "needs-reply").length;
  }

  /* ---------- plan helpers ---------- */

  function isPro() {
    const u = state.user;
    if (!u) return false;
    if (u.billing && u.billing.foundingLifetime) return true; // Lifetime = Growth
    if (u.billing && u.billing.planKey === "founding-499" && u.billing.status !== "canceled" && u.billing.status !== "paused") return true;
    if (u.billing && (u.billing.status === "canceled" || u.billing.status === "paused")) return false;
    return u.plan === "pro" || u.plan === "growth";
  }

  function hasProFeatures() {
    // Trial includes full feature access (PRD §6.10) — only while live;
    // expired trial / canceled plan unlock nothing.
    const u = state.user;
    if (!u) return false;
    if (isPro()) return true;
    if (u.billing && (u.billing.status === "canceled" || u.billing.status === "paused")) return false;
    const trialLive = u.trialEnds && now() <= u.trialEnds;
    if (u.plan === "trial") return !!trialLive;
    return !!(trialLive && u.billing && u.billing.status === "trialing"
      && ["starter", "pro", "growth", "starter-annual", "pro-annual", "growth-annual"].includes(u.billing.planKey));
  }

  function isTrialExpired() {
    return !!(state.user && state.user.plan === "trial" && now() > state.user.trialEnds);
  }

  function trialDaysLeft() {
    if (!state.user) return 0;
    return Math.max(0, Math.ceil((state.user.trialEnds - now()) / DAY));
  }

  function expireTrialNow() {
    if (state.user) {
      state.user.trialEnds = now() - DAY;
      save();
    }
  }

  /* ---------- AI call rate limit (PRD §9) ---------- */

  function aiCallsInLastMinute() {
    const cutoff = now() - 60000;
    return (state.analytics || []).filter((e) => e.event === "ai-draft" && e.at > cutoff).length;
  }

  function logAiCall() {
    state.analytics.push({ event: "ai-draft", at: now() });
    if (state.analytics.length > 200) state.analytics = state.analytics.slice(-100);
    save();
  }

  /* ---------- analytics (PRD §12, minimal) ---------- */

  function track(event, meta) {
    state.analytics.push({ event, at: now(), meta: meta || {} });
    if (state.analytics.length > 200) state.analytics = state.analytics.slice(-100);
    save();
    try { console.info("[AfterJob analytics]", event, meta || ""); } catch (e) {}
  }

  /* ---------- settings ---------- */

  function updateSettings(patch) {
    Object.assign(state.settings, patch);
    save();
  }

  return {
    init, save, resetDemo, wipeAll,
    get state() { return state; },
    createUser, updateUser, completeOnboarding, setPlan, signOut,
    connectGoogle, disconnectGoogle, markSynced, setReviewLink,
    addReview, getReview, updateReview, markRead, markAllRead, markReplied, saveDraft,
    isBannerDismissed, dismissBanner, flushPersist,
    hasNotified, markNotified, baselineNotifications,
    isDemoReview, demoReviewCount, clearDemoReviews,
    unreadCount, needReplyCount,
    isPro, hasProFeatures, isTrialExpired, trialDaysLeft, expireTrialNow,
    aiCallsInLastMinute, logAiCall,
    track, updateSettings,
    // multi-industry + live mode
    industry, companyName, currentIndustryId, setMode, getMode,
    isDemoForced, forceDemo, clearForceDemo, adoptRemote, setPersistHook,
    reseedIndustry,
    DAY,
  };
})();
