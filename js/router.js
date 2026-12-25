/* ============================================================
   AfterJob — Hash router (static hosting friendly, no rewrites)
   ============================================================ */

const AJRouter = (() => {
  "use strict";

  const routes = []; // { parts: ['app','inbox',':id'], handler }
  let guardFn = null;
  let notFoundFn = () => ({ html: '<div class="container"><h1>Page not found</h1><p><a class="btn btn-primary" href="#/">Back home</a></p></div>', mount() {} });

  function normalize(path) {
    return (path || "").replace(/^\/+|\/+$/g, "");
  }

  function currentPath() {
    // Hash routes may carry a query (e.g. #/reset-password?token=... from
    // the emailed reset link). Match on the path only; views read the
    // query from location.hash themselves, so the token is preserved.
    return normalize(location.hash.replace(/^#\/?/, "").split("?")[0]);
  }

  function register(pattern, handler) {
    const p = normalize(pattern);
    routes.push({ parts: p === "" ? [] : p.split("/"), handler });
  }

  function onGuard(fn) { guardFn = fn; }
  function onNotFound(fn) { notFoundFn = fn; }

  function match(path) {
    const segs = path === "" ? [] : path.split("/");
    for (const r of routes) {
      if (r.parts.length !== segs.length) continue;
      const params = {};
      let ok = true;
      for (let i = 0; i < r.parts.length; i++) {
        const p = r.parts[i];
        if (p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(segs[i]);
        else if (p !== segs[i]) { ok = false; break; }
      }
      if (ok) return { handler: r.handler, params };
    }
    return null;
  }

  function go(path) {
    const target = "#/" + normalize(path);
    if (location.hash === target) render();
    else location.hash = target;
  }

  function render() {
    const path = currentPath();

    // Guards (auth / onboarding) live in app.js and may redirect.
    if (guardFn) {
      const redirect = guardFn(path);
      if (redirect !== null && redirect !== undefined) {
        go(redirect);
        return;
      }
    }

    const m = match(path);
    const viewHost = document.getElementById("app");

    if (!m) {
      const nf = notFoundFn();
      viewHost.innerHTML = nf.html;
      if (nf.mount) nf.mount(viewHost);
      return;
    }

    let out;
    try {
      out = m.handler(m.params) || { html: "", mount() {} };
    } catch (err) {
      viewHost.innerHTML = `<div class="container"><div class="banner banner-warn">Something went wrong rendering this page. <code>${AJUI.esc(err && err.message ? err.message : err)}</code></div></div>`;
      try { console.error(err); } catch (e) {}
      return;
    }

    viewHost.innerHTML = out.html;
    window.scrollTo(0, 0);
    if (typeof out.mount === "function") {
      try { out.mount(viewHost); } catch (err) {
        try { console.error(err); } catch (e) {}
      }
    }
  }

  window.addEventListener("hashchange", render);

  return { register, onGuard, onNotFound, go, render, currentPath };
})();
