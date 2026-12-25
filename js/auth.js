/* ============================================================
   AfterJob — Real auth client (Better Auth on Cloudflare)
   Talks to /api/auth/* on the same origin (the Worker).
   When no backend answers (e.g. the static GitHub Pages demo),
   calls throw { unavailable: true } and the UI falls back to
   the old pretend demo login, clearly labelled as demo mode.
   ============================================================ */

const AJAuth = (() => {
  "use strict";

  let availabilityPromise = null;

  async function request(path, options) {
    let res;
    try {
      res = await fetch(path, Object.assign({ credentials: "include" }, options || {}));
    } catch (e) {
      const err = new Error("Auth backend unreachable");
      err.unavailable = true;
      throw err;
    }
    if (res.status === 404 || res.status === 405 || res.status === 501) {
      const err = new Error("No auth backend on this host");
      err.unavailable = true;
      throw err;
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty body is fine */ }
    if (!res.ok) {
      const msg = (data && (data.message || data.error)) || ("Request failed (" + res.status + ")");
      throw new Error(msg);
    }
    return data;
  }

  function post(path, body) {
    return request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
  }

  /* Is the Cloudflare Worker (with Better Auth + D1) serving this page? */
  function available() {
    if (!availabilityPromise) {
      availabilityPromise = request("/api/health")
        .then((d) => !!(d && d.ok && d.service === "afterjob"))
        .catch(() => false);
    }
    return availabilityPromise;
  }

  async function signUp({ name, email, password }) {
    const data = await post("/api/auth/sign-up/email", { name, email, password });
    return data && data.user;
  }

  async function signIn({ email, password }) {
    const data = await post("/api/auth/sign-in/email", { email, password });
    return data && data.user;
  }

  async function requestPasswordReset(email) {
    return post("/api/auth/request-password-reset", {
      email,
      redirectTo: window.location.origin + "/reset-password",
    });
  }

  async function resetPassword(token, newPassword) {
    return post("/api/auth/reset-password", { token, newPassword });
  }

  async function signOut() {
    return post("/api/auth/sign-out", {});
  }

  /* Returns the signed-in user, or null when there is no session.
     Throws { unavailable } when there is no backend at all. */
  async function getSessionUser() {
    const data = await request("/api/auth/get-session");
    return data && data.user ? data.user : null;
  }

  return { available, signUp, signIn, requestPasswordReset, resetPassword, signOut, getSessionUser };
})();
