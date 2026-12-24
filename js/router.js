/**
 * AfterJob hash router — lightweight, no-build compatible
 */
(function (global) {
  "use strict";

  const routes = new Map();
  let currentRoute = null;
  let beforeHook = null;

  function register(path, handler, meta = {}) {
    routes.set(path, { handler, meta });
  }

  function parseHash() {
    const raw = (location.hash || "#/").slice(1) || "/";
    const [path, query = ""] = raw.split("?");
    const params = Object.fromEntries(new URLSearchParams(query));
    return { path: path.startsWith("/") ? path : "/" + path, params };
  }

  function match(path) {
    if (routes.has(path)) return { route: routes.get(path), params: {} };
    // simple :param support
    for (const [pattern, route] of routes) {
      const keys = [];
      const re = new RegExp(
        "^" +
          pattern.replace(/:([^/]+)/g, (_, k) => {
            keys.push(k);
            return "([^/]+)";
          }) +
          "$"
      );
      const m = path.match(re);
      if (m) {
        const params = {};
        keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
        return { route, params };
      }
    }
    return null;
  }

  async function navigate(path, replace = false) {
    const hash = path.startsWith("#") ? path : "#" + (path.startsWith("/") ? path : "/" + path);
    if (replace) history.replaceState(null, "", hash);
    else location.hash = hash;
  }

  async function resolve() {
    const { path, params: queryParams } = parseHash();
    const matched = match(path) || match("/404");
    if (!matched) return;

    const { route, params } = matched;
    const allParams = { ...params, ...queryParams };

    if (beforeHook) {
      const allow = await beforeHook({ path, params: allParams, meta: route.meta });
      if (allow === false) return;
    }

    currentRoute = { path, params: allParams, meta: route.meta };
    try {
      await route.handler(allParams, currentRoute);
    } catch (err) {
      console.error("[router]", err);
      if (global.AJUI) AJUI.toast("Navigation error", { detail: String(err.message || err) });
    }

    document.dispatchEvent(new CustomEvent("routechange", { detail: currentRoute }));
  }

  function start() {
    window.addEventListener("hashchange", resolve);
    resolve();
  }

  function onBefore(fn) {
    beforeHook = fn;
  }

  function getCurrent() {
    return currentRoute;
  }

  global.AJRouter = {
    register,
    navigate,
    start,
    onBefore,
    getCurrent,
    resolve,
  };
})(typeof window !== "undefined" ? window : globalThis);
