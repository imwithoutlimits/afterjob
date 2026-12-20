/* ============================================================
   AfterJob — Live API client (Cloudflare Pages Functions + D1)
   ------------------------------------------------------------
   At boot, app.js calls probe(): if a /api/health endpoint
   answers, the app runs in "live" mode (real accounts, D1-synced
   state, Workers AI drafts, Creem.io billing). Otherwise — or
   when the visitor forces the demo — it stays in the offline
   demo mode where everything lives in localStorage.

   The demo version this started from had NO AI model at all:
   drafts.js is a rule-based template engine. In live mode the
   same rules ship as the offline fallback, while real drafts
   come from Workers AI through /api/ai/draft.
   ============================================================ */

const AJApi = (() => {
  "use strict";

  let mode = "demo";        // "demo" | "live" — resolved by probe()
  let health = null;        // cached /api/health payload
  let loadedAt = 0;         // when the client last pulled state from the server

  function timeout(ms) {
    const c = new AbortController();
    setTimeout(() => c.abort(), ms);
    return c.signal;
  }

  async function req(method, path, body, { ms = 12000 } = {}) {
    const res = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
      signal: timeout(ms),
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON error page */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------- mode detection ---------- */

  async function probe() {
    if (AJStore.isDemoForced()) { mode = "demo"; return { mode, health: null }; }
    try {
      health = await req("GET", "/api/health", null, { ms: 3500 });
      mode = health && health.ok ? "live" : "demo";
    } catch (e) {
      mode = "demo";
    }
    return { mode, health };
  }

  function getMode() { return mode; }
  function getHealth() { return health; }
  function aiModel() { return (health && health.model) || "@cf/meta/llama-3.3-70b-instruct-fp8-fast"; }
  function billingEnabled() { return !!(health && health.billing); }

  /* ---------- auth ---------- */

  function signup({ name, email, password }) {
    return req("POST", "/api/auth/signup", { name, email, password });
  }
  function login({ email, password }) {
    return req("POST", "/api/auth/login", { email, password });
  }
  function logout() {
    return req("POST", "/api/auth/logout", {});
  }
  async function fetchMe() {
    const data = await req("GET", "/api/auth/me");
    return data && data.user;
  }

  /* ---------- state sync ---------- */

  async function loadState() {
    const data = await req("GET", "/api/state");
    loadedAt = Date.now();
    return data; // { data, updatedAt } | { empty: true }
  }

  async function syncState(state) {
    // last-write-wins with a server-side freshness check
    await req("PUT", "/api/state", { data: state, clientUpdatedAt: loadedAt || 0 });
    loadedAt = Date.now();
  }

  /* ---------- AI drafts ---------- */

  async function draft(payload) {
    const data = await req("POST", "/api/ai/draft", payload, { ms: 25000 });
    return data; // { draft, model }
  }

  /* ---------- billing (Creem.io) ---------- */

  async function createCheckout(plan, cycle) {
    return req("POST", "/api/billing/checkout", { plan, cycle }); // { url } | { error }
  }

  /* ---------- account ---------- */

  function deleteAccount() {
    return req("POST", "/api/account/delete", {});
  }

  return {
    probe, getMode, getHealth, aiModel, billingEnabled,
    signup, login, logout, fetchMe,
    loadState, syncState, draft, createCheckout, deleteAccount,
  };
})();
