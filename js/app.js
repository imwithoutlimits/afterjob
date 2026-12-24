/**
 * AfterJob app bootstrap — mode detection, shell, route wiring
 */
(function () {
  "use strict";

  const state = {
    mode: "demo", // demo | live
    googleConnected: true,
    trialExpired: false,
    offlineAi: false,
  };

  function detectMode() {
    if (location.hash.includes("demo") || localStorage.getItem("afterjob.forcedemo") === "1") {
      state.mode = "demo";
      return;
    }
    // Probe /api/health — if unreachable, Demo
    fetch("/api/health", { method: "GET", cache: "no-store" })
      .then((r) => {
        state.mode = r.ok ? "live" : "demo";
        updateModeChip();
      })
      .catch(() => {
        state.mode = "demo";
        updateModeChip();
      });
  }

  function updateModeChip() {
    document.querySelectorAll("[data-mode-chip]").forEach((el) => {
      el.className = `chip chip-dot ${state.mode === "live" ? "chip-live" : "chip-demo"}`;
      el.textContent = state.mode === "live" ? "Live · Cloudflare" : "Demo mode";
    });
  }

  function isAuthed() {
    return !!localStorage.getItem("afterjob-session") || !!localStorage.getItem("afterjob-onboarded");
  }

  function renderAppShell(active) {
    const main = document.getElementById("app");
    main.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar" aria-label="App navigation">
          <div class="sidebar-brand">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="var(--accent)"/><path d="M10 16.5l4 4 8-9" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            AfterJob
          </div>
          <nav class="sidebar-nav">
            <button type="button" class="nav-item ${active === "inbox" ? "active" : ""}" data-nav="inbox" aria-current="${active === "inbox" ? "page" : "false"}">
              ${AJUI.icons.inbox} Inbox
            </button>
            <button type="button" class="nav-item ${active === "leads" ? "active" : ""}" data-nav="leads" aria-current="${active === "leads" ? "page" : "false"}">
              ${AJUI.icons.leads} Lead Saver
            </button>
            <button type="button" class="nav-item ${active === "settings" ? "active" : ""}" data-nav="settings" aria-current="${active === "settings" ? "page" : "false"}">
              ${AJUI.icons.settings} Settings
            </button>
          </nav>
          <div class="sidebar-footer">
            <span class="chip chip-dot ${state.mode === "live" ? "chip-live" : "chip-demo"}" data-mode-chip>${state.mode === "live" ? "Live · Cloudflare" : "Demo mode"}</span>
            <button type="button" class="theme-toggle" id="app-theme" aria-label="Toggle theme">${document.documentElement.getAttribute("data-theme") === "dark" ? AJUI.icons.sun : AJUI.icons.moon}</button>
          </div>
        </aside>
        <div class="main-content">
          <header class="topbar">
            <div class="flex items-center gap-3">
              <span class="font-semibold" style="font-family:var(--font-display)">${active === "inbox" ? "Inbox" : active === "leads" ? "Lead Saver" : "Settings"}</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="chip chip-dot ${state.mode === "live" ? "chip-live" : "chip-demo"}" data-mode-chip>${state.mode === "live" ? "Live · Cloudflare" : "Demo mode"}</span>
              <button type="button" class="theme-toggle" id="app-theme-top" aria-label="Toggle theme">${document.documentElement.getAttribute("data-theme") === "dark" ? AJUI.icons.sun : AJUI.icons.moon}</button>
            </div>
          </header>
          <div class="page-content" id="page-content"></div>
        </div>
        <nav class="bottom-nav" aria-label="Mobile navigation">
          <button type="button" class="bottom-nav-item ${active === "inbox" ? "active" : ""}" data-nav="inbox">${AJUI.icons.inbox}<span>Inbox</span></button>
          <button type="button" class="bottom-nav-item ${active === "leads" ? "active" : ""}" data-nav="leads">${AJUI.icons.leads}<span>Leads</span></button>
          <button type="button" class="bottom-nav-item ${active === "settings" ? "active" : ""}" data-nav="settings">${AJUI.icons.settings}<span>Settings</span></button>
        </nav>
      </div>
    `;

    main.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const map = { inbox: "/app/inbox", leads: "/app/leads", settings: "/app/settings" };
        AJRouter.navigate(map[btn.dataset.nav] || "/app/inbox");
      });
    });

    const toggle = () => {
      const next = AJUI.toggleTheme();
      main.querySelectorAll(".theme-toggle").forEach((b) => {
        b.innerHTML = next === "dark" ? AJUI.icons.sun : AJUI.icons.moon;
      });
    };
    main.querySelector("#app-theme")?.addEventListener("click", toggle);
    main.querySelector("#app-theme-top")?.addEventListener("click", toggle);

    return main.querySelector("#page-content");
  }

  function mountPublic(fn) {
    const app = document.getElementById("app");
    app.innerHTML = "";
    const wrap = document.createElement("div");
    app.appendChild(wrap);
    fn(wrap);
  }

  // Routes
  AJRouter.register("/", () => mountPublic(AJPublic.renderLanding));
  AJRouter.register("/product", () => {
    mountPublic(AJPublic.renderLanding);
    setTimeout(() => document.getElementById("product")?.scrollIntoView({ behavior: "smooth" }), 50);
  });
  AJRouter.register("/pricing", () => {
    mountPublic(AJPublic.renderLanding);
    setTimeout(() => document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" }), 50);
  });
  AJRouter.register("/demo", () => {
    mountPublic(AJPublic.renderLanding);
    setTimeout(() => document.getElementById("demo-workspace")?.scrollIntoView({ behavior: "smooth" }), 50);
  });
  AJRouter.register("/founding", () => {
    mountPublic(AJPublic.renderLanding);
    setTimeout(() => document.getElementById("founding")?.scrollIntoView({ behavior: "smooth" }), 50);
  });
  AJRouter.register("/workflows", () => {
    mountPublic(AJPublic.renderLanding);
    setTimeout(() => document.getElementById("product")?.scrollIntoView({ behavior: "smooth" }), 50);
  });
  AJRouter.register("/privacy", () => mountPublic(AJPublic.renderPrivacy));
  AJRouter.register("/terms", () => mountPublic(AJPublic.renderTerms));
  AJRouter.register("/onboarding", () => mountPublic(AJPublic.renderOnboarding));
  AJRouter.register("/signin", () => mountPublic(AJPublic.renderSignIn));

  AJRouter.register("/app/inbox", () => {
    if (!isAuthed()) return AJRouter.navigate("/signin");
    const page = renderAppShell("inbox");
    AJInbox.setFlags(state);
    AJInbox.render(page, state);
  });
  AJRouter.register("/app/leads", () => {
    if (!isAuthed()) return AJRouter.navigate("/signin");
    const page = renderAppShell("leads");
    AJLeadSaver.render(page, state);
  });
  AJRouter.register("/app/settings", () => {
    if (!isAuthed()) return AJRouter.navigate("/signin");
    const page = renderAppShell("settings");
    AJSettings.render(page, state);
  });
  AJRouter.register("/app/settings/billing", () => {
    if (!isAuthed()) return AJRouter.navigate("/signin");
    const page = renderAppShell("settings");
    // force billing section via small hack: dispatch after render
    AJSettings.render(page, state);
    setTimeout(() => {
      const btn = page.querySelector('[data-section="billing"]');
      if (btn) btn.click();
    }, 0);
  });

  AJRouter.register("/404", () => {
    mountPublic((root) => {
      root.innerHTML = `<div class="empty-state" style="min-height:60vh"><h3>Not found</h3><p><a href="#/">Go home</a></p></div>`;
    });
  });

  document.addEventListener("afterjob:flags", (e) => {
    Object.assign(state, e.detail || {});
    updateModeChip();
    // re-resolve current route to refresh views
    AJRouter.resolve();
  });

  // Boot
  AJUI.initTheme();
  detectMode();
  AJRouter.start();
})();
