/* ============================================================
   AfterJob — Live API client (Worker + Better Auth + D1)
   ------------------------------------------------------------
   Multi-industry port (Option A): the zip's UI expects this
   surface (probe/signup/login/loadState/syncState/draft/
   createCheckout), but underneath it is the single chosen
   backend — Better Auth (/api/auth/*) + normalized D1 API
   (/api/me, /api/reviews) + Creem (/api/billing/*) + Workers
   AI (/api/ai/draft). No Pages Functions, no custom auth, no
   state blob: syncState translates the client state shape
   into normalized business/settings/review writes.
   Demo mode (static host, no Worker) is unchanged.
   ============================================================ */

const AJApi = (() => {
  "use strict";

  let mode = "demo";
  let health = null;
  let lastIndustry = null;      // industry last known on the server
  let serverReviewIds = new Set();

  async function req(method, path, body, ms, opts) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), ms || 12000);
    let res;
    try {
      res = await fetch(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        credentials: "include",
        keepalive: !!(opts && opts.keepalive),
        signal: c.signal,
      });
    } catch (e) {
      const err = new Error("Network error"); err.unavailable = true; throw err;
    } finally { clearTimeout(t); }
    let data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON */ }
    if (!res.ok) {
      const err = new Error((data && (data.error || data.message)) || `Request failed (${res.status})`);
      err.status = res.status; err.data = data;
      throw err;
    }
    return data;
  }

  async function probe() {
    if (window.AJStore && AJStore.isDemoForced()) { mode = "demo"; return { mode, health: null }; }
    try {
      health = await req("GET", "/api/health", null, 3500);
      mode = health && health.ok && health.service === "afterjob" ? "live" : "demo";
    } catch (e) { mode = "demo"; }
    return { mode, health };
  }
  function getMode() { return mode; }
  function getHealth() { return health; }
  function aiModel() { return "Workers AI"; }
  function billingEnabled() { return !!(health && health.billing); }
  function founding499Enabled() { return !!(health && health.founding499); }

  /* ---------- auth (Better Auth) ---------- */
  async function signup({ name, email, password }) {
    const user = await AJAuth.signUp({ name, email, password });
    return { user };
  }
  async function login({ email, password }) {
    const user = await AJAuth.signIn({ email, password });
    return { user };
  }
  async function logout() { return AJAuth.signOut(); }
  async function fetchMe() {
    const user = await AJAuth.getSessionUser();
    if (!user) { const e = new Error("Unauthorized"); e.status = 401; throw e; }
    const data = await req("GET", "/api/me");
    const b = data.business || {};
    lastIndustry = b.industry || "hvac";
    serverReviewIds = new Set((data.reviews || []).map((r) => r.id));
    return {
      id: user.id, name: user.name, email: user.email,
      company: b.company || "", industry: b.industry || "hvac",
      industryLabel: b.industryLabel || "", city: b.city || "",
      phone: b.phone || "", plan: b.plan || "trial", trialEnds: b.trialEnds, billing: b.billing || null,
      onboardingStep: b.onboardingStep, onboardingComplete: b.onboardingComplete,
    };
  }

  /* ---------- normalized state load/sync ---------- */
  function toClientState(data) {
    const b = data.business || {};
    return {
      v: 1,
      user: null, // adoptRemote merges fetchMe() user fields
      google: b.google || { status: "disconnected", locationName: "", locationId: "", reviewLink: "", lastSyncAt: null },
      settings: Object.assign({ pushPermission: "default" }, data.settings || {}),
      reviews: data.reviews || [],
      analytics: [],
    };
  }
  async function loadState() {
    const data = await req("GET", "/api/me");
    lastIndustry = (data.business || {}).industry || "hvac";
    serverReviewIds = new Set((data.reviews || []).map((r) => r.id));
    return { data: toClientState(data) };
  }

  /* One retry on transient failure — a swallowed PATCH used to revert
     read state on the next login (old notifications every open). */
  async function reqRetry(method, path, body, opts) {
    try { return await req(method, path, body, undefined, opts); }
    catch (e) {
      if (e.status && e.status < 500) throw e; // real answer, not transient
      await new Promise((r) => setTimeout(r, 400));
      return req(method, path, body, undefined, opts);
    }
  }

  async function syncState(state, opts) {
    const u = state.user || {};
    // Industry switch: server swaps demo seeds atomically with the change.
    if (u.industry && lastIndustry && u.industry !== lastIndustry) {
      const data = await req("POST", "/api/me/reseed-industry", {
        industry: u.industry, industryLabel: u.industryLabel || "",
        seeds: state.reviews,
      });
      lastIndustry = u.industry;
      serverReviewIds = new Set((data.reviews || []).map((r) => r.id));
      // Adopt server review ids so later PATCHes line up.
      if (window.AJStore) AJStore.state.reviews = data.reviews || AJStore.state.reviews;
    }
    await reqRetry("PUT", "/api/me/business", {
      company: u.company || "", industry: u.industry || "hvac",
      industryLabel: u.industryLabel || "", vertical: u.vertical || "",
      city: u.city || "", phone: u.phone || "",
      onboardingStep: u.onboardingStep || 0,
      onboardingComplete: !!u.onboardingComplete,
      google: state.google || {},
    }, opts);
    const s = Object.assign({}, state.settings || {});
    delete s.pushPermission; // device-local only
    await reqRetry("PUT", "/api/me/settings", s, opts);
    // Review writes: PATCH known server rows. Errors are NOT swallowed:
    // retry once, then surface so the caller can warn/retry next change.
    let firstError = null;
    for (const r of state.reviews || []) {
      if (serverReviewIds.has(r.id)) {
        try {
          await reqRetry("PATCH", "/api/reviews/" + encodeURIComponent(r.id), {
            isRead: !!r.isRead, status: r.status, replyText: r.replyText || "",
            repliedAt: r.repliedAt || null, aiDraft: r.aiDraft || "",
            aiDraftUpdatedAt: r.aiDraftUpdatedAt || null, draftVariant: r.draftVariant || 0,
          }, opts);
        } catch (e) { if (!firstError) firstError = e; }
      }
    }
    if (firstError) throw firstError;
  }

  /* ---------- AI drafts (Workers AI; draft only, human approves) ---------- */
  async function draft(payload) {
    return req("POST", "/api/ai/draft", {
      rating: payload.rating, text: payload.text,
      author: payload.author, variant: payload.variant || 0,
    }, 25000);
  }

  /* ---------- billing (Creem founding terms) ---------- */
  async function createCheckout(plan) {
    const map = { "founding-499": "founding-499", lifetime: "lifetime-pro" }; // launch keys starter/pro/growth(+ -annual) pass through; legacy founding $29/$49 are not checkout-able
    const data = await req("POST", "/api/billing/checkout", { plan: map[plan] || plan });
    return { url: data.checkoutUrl };
  }
  function billingStatus() { return req("GET", "/api/billing/status"); }

  /* Delete demo/seed reviews server-side; real reviews stay, and the
     server flag stops seeds regenerating on relogin/industry switch. */
  function clearDemo() { return reqRetry("POST", "/api/me/clear-demo", {}); }

  async function deleteAccount() {
    // No server delete endpoint yet — honest failure, UI keeps local wipe.
    const e = new Error("Account deletion is not wired up yet — contact support.");
    e.status = 501; throw e;
  }

  return {
    probe, getMode, getHealth, aiModel, billingEnabled, founding499Enabled,
    signup, login, logout, fetchMe,
    loadState, syncState, draft, createCheckout, billingStatus, deleteAccount, clearDemo,
  };
})();
