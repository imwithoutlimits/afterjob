/* ============================================================
   AfterJob — App-data API client (step 5)
   ------------------------------------------------------------
   Talks to the Worker's /api/me, /api/reviews and /api/events
   endpoints, which store the business profile, settings and
   reviews in Cloudflare D1. On a static demo host (no Worker)
   every call fails as "unavailable" and the app keeps working
   from localStorage exactly as before.
   ============================================================ */

const AJApi = (() => {
  "use strict";

  async function request(path, options) {
    let res;
    try {
      res = await fetch(path, Object.assign(
        { credentials: "include", headers: { "content-type": "application/json" } },
        options || {},
      ));
    } catch (e) {
      const err = new Error("Network error");
      err.unavailable = true;
      throw err;
    }
    if (res.status === 404 || res.status === 405 || res.status === 501) {
      const err = new Error("No app-data backend on this host");
      err.unavailable = true;
      throw err;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || data.message || "Request failed");
      err.status = res.status;
      throw err;
    }
    return data;
  }

  /* Only sync when a real Better Auth user is signed in. Demo users
     (pretend login on a static host) have no server account. */
  function enabled() {
    return !!(window.AJStore && AJStore.state.user && AJStore.state.user.id);
  }

  function fire(promise) {
    if (promise && promise.catch) promise.catch(() => { /* local copy stays */ });
  }

  /* Pull the server copy of everything and adopt it. Returns true when
     server state was applied. */
  async function syncFromServer() {
    if (!enabled()) return false;
    try {
      const data = await request("/api/me");
      AJStore.adoptServerState(data);
      return true;
    } catch (e) {
      return false;
    }
  }

  return {
    enabled,
    syncFromServer,
    pushBusiness(patch) {
      if (!enabled()) return;
      fire(request("/api/me/business", { method: "PUT", body: JSON.stringify(patch) }));
    },
    pushSettings(patch) {
      if (!enabled()) return;
      fire(request("/api/me/settings", { method: "PUT", body: JSON.stringify(patch) }));
    },
    pushReview(id, patch) {
      if (!enabled() || !id) return;
      fire(request("/api/reviews/" + encodeURIComponent(id),
        { method: "PATCH", body: JSON.stringify(patch) }));
    },
    createReview(review) {
      if (!enabled()) return Promise.resolve(null);
      return request("/api/reviews", { method: "POST", body: JSON.stringify(review) })
        .then((d) => d.review)
        .catch(() => null);
    },
    resetDemo() {
      if (!enabled()) return Promise.resolve(false);
      return request("/api/me/reset-demo", { method: "POST", body: "{}" })
        .then((data) => { AJStore.adoptServerState(data); return true; })
        .catch(() => false);
    },
    track(event, meta) {
      if (!enabled()) return;
      fire(request("/api/events",
        { method: "POST", body: JSON.stringify({ event, meta: meta || {} }) }));
    },
  };
})();
