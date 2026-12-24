/* ============================================================
   AfterJob — Lead Saver / review-request / post-draft API client
   Same-origin calls to the Worker (see src/automation-api.ts).
   Everything here is live-mode only; demo mode shows an
   explanatory empty state instead.
   ============================================================ */

const AJLead = (() => {
  "use strict";

  async function req(method, path, body) {
    let res;
    try {
      res = await fetch(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        credentials: "include",
      });
    } catch (e) { const err = new Error("Network error"); err.unavailable = true; throw err; }
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) {
      const err = new Error((data && (data.error || data.message)) || `Request failed (${res.status})`);
      err.status = res.status; err.data = data; throw err;
    }
    return data;
  }

  // AJStore is a top-level const (not a window property), so test with typeof.
  const live = () => typeof AJStore !== "undefined" && AJStore.getMode() === "live";

  return {
    live,
    automation: () => req("GET", "/api/me/automation"),
    saveAutomation: (b) => req("PUT", "/api/me/automation", b),
    leads: () => req("GET", "/api/leads"),
    lead: (id) => req("GET", "/api/leads/" + encodeURIComponent(id)),
    setLeadStatus: (id, status) => req("PATCH", "/api/leads/" + encodeURIComponent(id), { status }),
    requests: () => req("GET", "/api/review-requests"),
    sendRequests: (entries, consent, delayMinutes) => req("POST", "/api/review-requests", { entries, consent, delayMinutes }),
    posts: () => req("GET", "/api/posts"),
    generatePost: (kind) => req("POST", "/api/posts/generate", kind ? { kind } : {}),
    savePost: (id, body) => req("PATCH", "/api/posts/" + encodeURIComponent(id), { body }),
    dismissPost: (id) => req("PATCH", "/api/posts/" + encodeURIComponent(id), { status: "dismissed" }),
    approvePost: (id, body) => req("POST", "/api/posts/" + encodeURIComponent(id) + "/approve", { body }),
    markPosted: (id) => req("POST", "/api/posts/" + encodeURIComponent(id) + "/mark-posted", {}),
  };
})();
