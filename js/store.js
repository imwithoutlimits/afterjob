/* ============================================================
   AfterJob — Local demo store
   ------------------------------------------------------------
   The MVP prototype is a static front-end, so all state lives in
   localStorage. In production this module is replaced by the
   Postgres-backed API layer described in the PRD (see DECISIONS.md).
   ============================================================ */

const AJStore = (() => {
  "use strict";

  const KEY = "afterjob.state.v1";
  const DEMO_COMPANY = "Ridgeline Heating & Cooling";
  const DEMO_REVIEW_LINK =
    "https://search.google.com/local/writereview?placeid=ChIJ-demo-ridgeline-hvac-boise";

  let state = null;

  /* ---------- seed data ---------- */

  const DAY = 24 * 60 * 60 * 1000;
  const now = () => Date.now();

  function seedReviews() {
    const M = 60 * 1000, H = 60 * M;
    return [
      {
        id: "rv-seed-01", platform: "google", rating: 5,
        author: "Dana R.",
        text: "Mike showed up right when the text said he would. Replaced the blower motor and had the AC running again before my kids got home from school. Fair price, clean work.",
        createdAt: now() - 20 * M, isRead: true, status: "replied",
        replyText: "Thank you for the kind words, Dana! Mike will be glad to hear the AC was back up before the school run. We appreciate you trusting us with your home — call us anytime. — The team at " + DEMO_COMPANY,
        repliedAt: now() - 6 * M, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-02", platform: "google", rating: 1,
        author: "Carlos M.",
        text: "Three-hour arrival window blew past five hours. Tech seemed distracted and left the old thermostat in my garage. Bill didn't match the estimate either.",
        createdAt: now() - 2 * H, isRead: false, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-03", platform: "google", rating: 2,
        author: "Priya S.",
        text: "AC was 'fixed' on Tuesday and quit again Friday. Took two more days to get someone back out. Disappointed for what we paid.",
        createdAt: now() - 5 * H, isRead: false, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-04", platform: "google", rating: 5,
        author: "Jon & Kate W.",
        text: "Burst pipe at 7am and they had someone here by 8:30. Kept us updated the whole time. Lifesavers.",
        createdAt: now() - 1 * DAY, isRead: true, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-05", platform: "google", rating: 4,
        author: "Tom B.",
        text: "Good work on the furnace tune-up. Only complaint is I had to call twice to get an appointment slot that worked for me.",
        createdAt: now() - 2 * DAY, isRead: true, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-06", platform: "google", rating: 3,
        author: "Elaine F.",
        text: "Water heater installed fine, but they tracked mud through the hallway without shoe covers. Little things matter.",
        createdAt: now() - 3 * DAY, isRead: true, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-07", platform: "google", rating: 5,
        author: "Marcus D.",
        text: "Honest people. Told me my capacitor was fine when another company said I needed a whole new unit. Customer for life.",
        createdAt: now() - 6 * DAY, isRead: true, status: "replied",
        replyText: "Marcus, thank you — honest diagnostics are the standard we hold ourselves to. We're grateful for the trust and we'll be here next season. — The team at " + DEMO_COMPANY,
        repliedAt: now() - 6 * DAY + 3 * H, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-08", platform: "google", rating: 1,
        author: "R. Villanueva",
        text: "Charged $189 diagnostic, then quoted $2,400 to repair a 6-year-old furnace. Second opinion: $180 part. Do your homework before calling these folks.",
        createdAt: now() - 9 * DAY, isRead: true, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-09", platform: "google", rating: 4,
        author: "Hannah K.",
        text: "Solid experience overall. Explained the options without upselling me once. Cleanup could have been a bit better.",
        createdAt: now() - 14 * DAY, isRead: true, status: "needs-reply",
        replyText: "", repliedAt: null, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
      {
        id: "rv-seed-10", platform: "google", rating: 5,
        author: "Ben O.",
        text: "Fast, polite, and the invoice matched the estimate to the dollar. Thank you for squeezing us in during the heat wave.",
        createdAt: now() - 21 * DAY, isRead: true, status: "replied",
        replyText: "Ben, we're glad the invoice matched to the dollar — that's how it should work every time. Thanks for the trust during a busy week. — The team at " + DEMO_COMPANY,
        repliedAt: now() - 20 * DAY, aiDraft: "", aiDraftUpdatedAt: null, draftVariant: 0,
      },
    ];
  }

  function seedState() {
    return {
      v: 1,
      user: null, // { name, email, company, vertical, phone, plan, createdAt, trialEnds, onboardingStep, onboardingComplete }
      google: {
        status: "disconnected", // disconnected | connected
        locationName: "",
        locationId: "",
        reviewLink: DEMO_REVIEW_LINK,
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
      },
      reviews: seedReviews(),
      analytics: [], // minimal event log (PRD §12), demo only
    };
  }

  /* ---------- persistence ---------- */

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { /* storage full/blocked — demo keeps working in memory */ }
  }

  function init() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.v === 1) { state = parsed; return; }
      }
    } catch (e) { /* fall through to seed */ }
    state = seedState();
    save();
  }

  function resetDemo(keepUser) {
    const user = keepUser ? state.user : null;
    const settings = state.settings;
    state = seedState();
    if (keepUser) {
      state.user = Object.assign({}, user, { onboardingStep: 5, onboardingComplete: true });
      state.google.status = "connected";
      state.google.locationName = (user && user.company ? user.company : DEMO_COMPANY) + " — primary location";
      state.google.locationId = "ChIJ-demo-loc-1";
      state.google.lastSyncAt = now();
    } else {
      state.settings = settings; // keep device-level preferences (tones, toggles)
    }
    save();
  }

  function wipeAll() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    state = seedState();
  }

  /* ---------- user / auth ---------- */

  function createUser({ name, email, id }) {
    state.user = {
      id: id || null,
      name: name || (email || "Demo Owner").split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      email: email || "owner@demo.example",
      company: "",
      vertical: "HVAC",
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
    save();
  }

  function completeOnboarding() {
    if (!state.user) return;
    state.user.onboardingStep = 5;
    state.user.onboardingComplete = true;
    if (!state.user.company) state.user.company = DEMO_COMPANY;
    save();
  }

  function setPlan(plan) {
    if (!state.user) return;
    state.user.plan = plan;
    save();
    track("plan-changed", { plan });
  }

  /* Adopt a real Better Auth user into the local profile. The local
     profile still holds demo/onboarding data until step 5 moves it to
     D1, so a returning user with the same email keeps their company,
     plan and onboarding state instead of starting over. */
  function adoptAuthUser(authUser) {
    if (!authUser) return null;
    if (state.user && state.user.email === authUser.email) {
      state.user.id = authUser.id || state.user.id || null;
      if (authUser.name) state.user.name = authUser.name;
      save();
      return state.user;
    }
    return createUser({ name: authUser.name, email: authUser.email, id: authUser.id });
  }

  function clearUser() {
    state.user = null;
    save();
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
      locationName: (u && u.company ? u.company : DEMO_COMPANY) + " — primary location",
      locationId: "ChIJ-demo-loc-1",
      reviewLink: state.google.reviewLink || DEMO_REVIEW_LINK,
      lastSyncAt: now(),
    };
    save();
    track("google-connected");
  }

  function disconnectGoogle() {
    state.google.status = "disconnected";
    state.google.lastSyncAt = state.google.lastSyncAt; // history stays read-only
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
    if (r && !r.isRead) { r.isRead = true; save(); }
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

  function unreadCount() {
    return state.reviews.filter((r) => !r.isRead).length;
  }

  function needReplyCount() {
    return state.reviews.filter((r) => r.status === "needs-reply").length;
  }

  /* ---------- plan helpers ---------- */

  function isPro() {
    return !!(state.user && state.user.plan === "pro");
  }

  function hasProFeatures() {
    // Trial includes full feature access (PRD §6.10)
    return !!(state.user && (state.user.plan === "pro" || state.user.plan === "trial"));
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
    return state.reviews.length >= 0 ? (state.analytics || []).filter((e) => e.event === "ai-draft" && e.at > cutoff).length : 0;
  }

  function logAiCall() {
    state.analytics.push({ event: "ai-draft", at: now() });
    if (state.analytics.length > 200) state.analytics = state.analytics.slice(-100);
    save();
  }

  /* ---------- analytics (PRD §12, minimal + demo only) ---------- */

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
    createUser, adoptAuthUser, clearUser, updateUser, completeOnboarding, setPlan, signOut,
    connectGoogle, disconnectGoogle, markSynced, setReviewLink,
    addReview, getReview, updateReview, markRead, markReplied, saveDraft,
    unreadCount, needReplyCount,
    isPro, hasProFeatures, isTrialExpired, trialDaysLeft, expireTrialNow,
    aiCallsInLastMinute, logAiCall,
    track, updateSettings,
    DEMO_COMPANY,
  };
})();
