/* ============================================================
   AfterJob — App core: authenticated shell (sidebar + topbar +
   mobile bottom nav), the new-review notification engine (tone →
   browser push → in-app push-style toast), demo simulation tools,
   manual review entry, route guards, and boot with live/demo
   mode detection (Cloudflare backend or offline demo).
   (PRD §5.3, §5.4, §6.7; multi-industry + live edition)
   ============================================================ */

/* ---------- global shell used by all authenticated views ---------- */

function AJShell(active, contentHtml) {
  const { esc, icon } = AJUI;
  const st = AJStore.state;
  const u = st.user || {};
  const unread = AJStore.unreadCount();
  const planLabel = u.plan === "pro" ? "Pro plan" : u.plan === "starter" ? "Starter plan" : `Trial · ${AJStore.trialDaysLeft()}d left`;
  const company = AJStore.companyName();
  const ind = AJStore.industry();
  const location = u.city ? `${esc(u.city)} · one location` : "one location";
  const live = AJStore.getMode() === "live";

  const navItem = (id, href, ic, label) => `
    <a class="nav-item ${active === id ? "active" : ""}" href="#/${href}">
      ${icon(ic, 17)} <span>${label}</span>
      ${id === "inbox" ? `<span class="nav-badge" id="nav-badge" ${unread ? "" : "hidden"}>${unread || ""}</span>` : ""}
    </a>`;

  const demoItems = `
    <button type="button" data-demo="random">Simulate new review (random)</button>
    <button type="button" data-demo="5">Simulate 5★ review</button>
    <button type="button" data-demo="3">Simulate 3★ review</button>
    <button type="button" data-demo="1">Simulate 1★ review</button>
    <button type="button" data-demo="add">${icon("plus", 13)} Add a review manually</button>
    ${u.plan === "trial" && !AJStore.isTrialExpired() ? '<button type="button" data-demo="expire">Expire trial now (test paywall)</button>' : ""}
    <button type="button" data-demo="reset" class="demo-danger">Reset demo data</button>`;

  const titles = { inbox: "Inbox", request: "Review request", leads: "Leads", posts: "Google posts", settings: "Settings", admin: "Admin" };
  const isAdmin = live && String(u.email || "").trim().toLowerCase() === "buildingsaasapps@gmail.com";

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#/">${AJViewsPublic.logo(24)}<span class="brand-name">AfterJob</span></a>
        <div class="sidebar-company">
          <span class="sidebar-company-name">${esc(company)}</span>
          <span class="muted small">${icon(ind.icon, 12)} ${esc(ind.label)} · ${location}</span>
        </div>
        <nav class="sidebar-nav" aria-label="App">
          ${navItem("inbox", "app/inbox", "inbox", "Inbox")}
          ${navItem("request", "app/request", "link", "Request link")}
          ${navItem("settings", "app/settings", "settings", "Settings")}
          ${isAdmin ? navItem("admin", "app/admin", "lock", "Admin") : ""}
        </nav>
        <div class="sidebar-foot">
          <div class="plan-chip">${planLabel}</div>
          ${live ? '<div class="mode-chip mode-live">Live · Cloudflare</div>' : '<div class="mode-chip mode-demo">Demo mode</div>'}
          <button type="button" class="btn btn-ghost btn-sm btn-block" data-signout>${icon("logout", 14)} Sign out</button>
        </div>
      </aside>
      <div class="app-main">
        <header class="topbar">
          <span class="topbar-title">${titles[active] || ""}</span>
          <span class="topbar-actions"><button type="button" class="theme-toggle-btn" data-theme-toggle aria-label="Toggle light and dark theme">${icon("moon",16)}</button><button type="button" class="btn btn-secondary btn-sm signout-btn" data-signout aria-label="Sign out">${icon("logout",15)}<span>Sign out</span></button></span>
          ${live ? "" : `
          <details class="demo-menu" id="demo-menu">
            <summary class="btn btn-ghost btn-sm" aria-label="Demo tools">${icon("wrench", 14)} Demo tools</summary>
            <div class="demo-menu-list" role="menu">
              <div class="demo-menu-title">Prototype only — removed in production</div>
              ${demoItems}
            </div>
          </details>`}
        </header>
        <main class="app-content">
          ${contentHtml}
        </main>
        <footer class="app-footer">
          <span>© ${new Date().getFullYear()} AfterJob · FreshBread Publishing</span>
          <span><a href="#/privacy">Privacy</a><a href="#/terms">Terms</a><a href="#/signup">Pricing</a><a href="mailto:support@useafterjob.app">Contact</a></span>
        </footer>
      </div>
      <nav class="bottom-nav" aria-label="App sections">
        ${navItem("inbox", "app/inbox", "inbox", "Inbox")}
        ${navItem("request", "app/request", "link", "Request")}
        ${navItem("settings", "app/settings", "settings", "Settings")}
        ${isAdmin ? navItem("admin", "app/admin", "lock", "Admin") : ""}
      </nav>
    </div>`;
}

/* ---------- badges + document.title ---------- */

function updateBadges() {
  const authed = !!AJStore.state.user;
  const unread = authed ? AJStore.unreadCount() : 0;
  document.title = authed && unread > 0
    ? `(${unread}) AfterJob — Inbox`
    : "AfterJob — Review inbox for local businesses";
  const badge = document.getElementById("nav-badge");
  if (badge) {
    badge.textContent = unread > 0 ? String(unread) : "";
    badge.hidden = unread === 0;
  }
}

/* ============================================================
   Notification engine (PRD §5.3, §6.7, plus the tone feature)
   On every new review: 1) play the user's chosen tone
   (distinct tone for ≤3★ if enabled) 2) browser push if allowed
   3) in-app push-style toast with Approve / Open on Pro
   ============================================================ */

const AJNotify = (() => {
  "use strict";

  function toneFor(review) {
    const s = AJStore.state.settings;
    if (!s.soundEnabled) return null;
    if (review.rating <= 3 && s.toneNegativeEnabled) return s.toneNegative;
    return s.tonePositive;
  }

  function playTone(review) {
    const toneId = toneFor(review);
    if (!toneId) return;
    AJTones.play(toneId, { volume: AJStore.state.settings.volume });
    AJStore.track("sound-played", { tone: toneId, rating: review.rating });
  }

  function browserPush(review) {
    const s = AJStore.state.settings;
    if (!AJStore.hasProFeatures() || !s.notifyPush) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const n = new Notification(`${review.rating}★ new review`, {
        body: AJDrafts.previewForToast(review),
        icon: "assets/icon-192.png",
        tag: "afterjob-" + review.id,
        data: { reviewId: review.id, actionNeeded: true },
      });
      n.addEventListener("click", () => {
        try { window.focus(); } catch (e) {}
        n.close();
        AJRouter.go("app/inbox/" + review.id);
      });
    } catch (e) { /* notifications must never break the app */ }
  }

  /* PRD §5.4 — instant approve from a push-style alert (Pro).
     Uses the latest stored draft; never posts empty (PRD §10). */
  function approveFromPush(reviewId) {
    const r = AJStore.getReview(reviewId);
    if (!r || r.status === "replied") return;
    if (AJStore.isTrialExpired()) {
      AJUI.toast({ kind: "error", title: "Trial ended", body: "Renew your plan to post replies.", actions: [{ label: "Choose plan", primary: true, onClick: () => AJRouter.go("app/settings/billing") }] });
      return;
    }
    if (AJStore.state.google.status !== "connected") {
      AJUI.toast({ kind: "error", title: "Google disconnected", body: "Reconnect before posting replies." });
      return;
    }
    let draft = (r.aiDraft || "").trim();
    if (!draft) {
      draft = AJDrafts.generate(r, 0);
      AJStore.logAiCall();
      AJStore.saveDraft(reviewId, draft);
    }
    if (!draft) {
      AJUI.toast({ kind: "error", title: "No draft to post", body: "Never posting empty replies (PRD §10)." });
      return;
    }
    AJStore.markReplied(reviewId, draft, "push");
    AJUI.toast({
      kind: "success",
      title: "Reply approved from notification",
      body: AJStore.getMode() === "live"
        ? "Marked as replied — use Copy reply to paste it on Google while auto-posting is in review."
        : "Push-approved action — logged with the review for audit.",
    });
    updateBadges();
    const p = AJRouter.currentPath();
    if (p.startsWith("app/inbox")) AJRouter.render();
  }

  function inAppAlert(review) {
    const preview = AJUI.esc(AJDrafts.previewForToast(review));
    if (AJStore.hasProFeatures()) {
      AJUI.toast({
        kind: "alert",
        title: `${review.rating}★ new review — ${AJUI.esc(review.author)}`,
        body: preview,
        actions: [
          { label: "Approve", primary: true, onClick: () => approveFromPush(review.id) },
          { label: "Open", onClick: () => AJRouter.go("app/inbox/" + review.id) },
        ],
      });
    } else {
      AJUI.toast({
        kind: "info",
        title: `${review.rating}★ new review`,
        body: preview,
        actions: [{ label: "Open inbox", primary: true, onClick: () => AJRouter.go("app/inbox") }],
      });
    }
  }

  /* full pipeline for a real (simulated) incoming review.
     Dedupe by review id, persisted: an event surfaces exactly once
     per device, ever — no replay on boot/login/refresh. */
  function newReview(review) {
    if (AJStore.hasNotified(review.id)) { updateBadges(); return; }
    AJStore.markNotified(review.id);
    playTone(review);
    browserPush(review);
    inAppAlert(review);
    updateBadges();
    const p = AJRouter.currentPath();
    if (p === "app/inbox" || p === "app/inbox/" + review.id) AJRouter.render();
  }

  /* settings → "Test alert" — exercises the exact pipeline without
     creating a review. */
  function demoAlert(rating) {
    const fake = { id: "test", rating, author: "Sample customer", text: "This is a test alert from Settings." };
    playTone(fake);
    inAppAlert(fake);
  }

  return { newReview, demoAlert, approveFromPush, baseline: () => AJStore.baselineNotifications() };
})();

/* ============================================================
   Demo simulation controls (topbar "Demo tools", demo mode only)
   The review pool comes from the visitor's own industry, so a
   dental demo simulates dental reviews, a roofer simulates
   roofing reviews, and so on.
   ============================================================ */

const AJDemo = (() => {
  "use strict";

  function pool() {
    return AJIndustries.demoPool(AJStore.currentIndustryId());
  }

  function simulate(rating) {
    if (AJStore.state.google.status !== "connected") {
      AJUI.toast({ kind: "error", title: "Google is disconnected", body: "Reconnect in Settings → Integrations to receive new reviews." });
      return;
    }
    const r = rating === "random" ? Number([5, 4, 5, 3, 2, 5, 1][Math.floor(Math.random() * 7)]) : Number(rating);
    const p = pool();
    const pickList = p[r] || p[5];
    const pick = pickList[Math.floor(Math.random() * pickList.length)];
    const review = AJStore.addReview({ rating: r, text: pick.text, author: pick.author });
    AJStore.track("demo-review-simulated", { rating: r });
    AJNotify.newReview(review);
  }

  /* manual entry — the live-mode way to feed real reviews into the
     inbox until the Google sync ships */
  function addManual() {
    const m = AJUI.modal(`
      <h3 class="modal-title">Add a review manually</h3>
      <p class="modal-body">Paste a real Google review you received (or test one). It lands in the inbox like a synced review.</p>
      <form id="manual-review-form" novalidate>
        <div class="field">
          <label for="mr-author">Author</label>
          <input id="mr-author" type="text" placeholder="e.g. Dana R." required>
        </div>
        <div class="field">
          <label for="mr-rating">Rating</label>
          <select id="mr-rating">
            ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${n === 1 ? "selected" : ""}>${n}★</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="mr-text">Review text</label>
          <textarea id="mr-text" rows="4" placeholder="Paste or type the review…" required></textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="mr-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Add to inbox</button>
        </div>
      </form>`);
    m.el.querySelector("#mr-cancel").addEventListener("click", m.close);
    m.el.querySelector("#manual-review-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const author = m.el.querySelector("#mr-author").value.trim();
      const text = m.el.querySelector("#mr-text").value.trim();
      if (!author || !text) {
        AJUI.toast({ kind: "error", title: "Author and text are required" });
        return;
      }
      m.close();
      const review = AJStore.addReview({
        rating: Number(m.el.querySelector("#mr-rating").value),
        text, author,
      });
      AJStore.track("review-added-manually", { rating: review.rating });
      AJNotify.newReview(review);
    });
  }

  function handleAction(action) {
    if (action === "expire") {
      AJStore.expireTrialNow();
      AJUI.toast({ kind: "info", title: "Trial expired (demo)", body: "The soft paywall is active — reading works, posting is locked." });
      AJRouter.render();
    } else if (action === "reset") {
      AJStore.resetDemo(true);
      AJUI.toast({ kind: "success", title: "Demo data reset" });
      AJRouter.render();
    } else if (action === "add") {
      addManual();
    } else {
      simulate(action);
    }
  }

  return { simulate, addManual, handleAction };
})();

/* ============================================================
   Boot: mode detection, guards, routes, service worker, audio
   ============================================================ */

/* Live session bootstrap — shared with the auth views (signup/login). */
async function bootLiveSession() {
  AJStore.setMode("live");
  const me = await AJApi.fetchMe();
  const remote = await AJApi.loadState().catch(() => ({ empty: true }));
  if (remote && remote.data && remote.data.v === 1) {
    AJStore.adoptRemote(remote.data, me);
  } else {
    // first login on a fresh account — start from the seeded local
    // state; onboarding will tailor it and the PUT will persist it.
    AJStore.adoptRemote(null, me);
  }
  AJNotify.baseline(); // existing reviews never toast on login/boot
  AJStore.setPersistHook((state, opts) =>
    AJApi.syncState(state, opts).catch((e) => {
      try { console.warn("[AfterJob] state sync failed — will retry on next change"); } catch (err) {}
      throw e;
    }));
  return me;
}

(function boot() {
  "use strict";

  AJStore.init();

  /* ---- live / demo mode detection (async, before first render) ---- */
  const finishBoot = () => {
    AJNotify.baseline();
    // admin.useafterjob.app lands straight on the admin dashboard.
    if (location.hostname === "admin.useafterjob.app" && !location.hash) {
      location.hash = "#/app/admin";
    }
    // dashboard.useafterjob.app is the onboarded user's home: straight
    // to login (guard forwards signed-in users to their inbox).
    if (location.hostname === "dashboard.useafterjob.app" && !location.hash) {
      location.hash = "#/login";
    }
    AJRouter.render();
    updateBadges();
  };

  AJApi.probe().then(({ mode, health }) => {
    AJStore.setMode(mode);
    if (mode === "live") {
      // restore an existing session, if the cookie is still valid
      bootLiveSession()
        .then(() => {
          if (AJStore.state.user && !AJStore.state.user.onboardingComplete) {
            location.hash = "#/onboarding";
          }
        })
        .catch(() => {
          // not logged in (401) or network hiccup — public area works anyway
          try { console.info("[AfterJob] live mode, no active session"); } catch (e) {}
        })
        .finally(finishBoot);
    } else {
      finishBoot();
    }
    if (health) {
      try { console.info("[AfterJob] live backend detected — AI:", AJApi.aiModel(), "billing:", AJApi.billingEnabled()); } catch (e) {}
    }
  }).catch(() => {
    AJStore.setMode("demo");
    finishBoot();
  });

  /* ---- guards (auth + forced onboarding, PRD §5.1) ---- */
  AJRouter.onGuard((path) => {
    const u = AJStore.state.user;
    const authed = !!u;
    const onboarded = authed && u.onboardingComplete;
    if (path.startsWith("app")) {
      if (!authed) return "login";
      if (!onboarded) return "onboarding";
      return null;
    }
    if (path === "onboarding") return onboarded ? "app/inbox" : null;
    // Signed-up users never land on marketing again: apex home forwards
    // onboarded users to their dashboard. ?home=1 is the escape hatch
    // (e.g. checking the public site while signed in); prospects with
    // no session always see the landing page.
    if (path === "" && onboarded && !/[?&]home=1\b/.test(location.search)) return "app/inbox";
    if (path === "login" || path === "signup") {
      if (onboarded) return "app/inbox";
      if (authed) return "onboarding";
    }
    return null;
  });

  /* ---- routes ---- */
  AJRouter.register("", AJViewsPublic.landing);
  AJRouter.register("login", AJViewsPublic.login);
  AJRouter.register("signup", AJViewsPublic.signup);
  AJRouter.register("forgot-password", AJViewsPublic.forgotPassword);
  AJRouter.register("reset-password", AJViewsPublic.resetPassword);
  AJRouter.register("demo", AJViewsPublic.demoEntry);
  AJRouter.register("onboarding", AJViewsPublic.onboarding);
  AJRouter.register("privacy", AJViewsPublic.privacy);
  AJRouter.register("terms", AJViewsPublic.terms);
  AJRouter.register("app/inbox", AJViewsInbox.inbox);
  AJRouter.register("app/inbox/:id", AJViewsInbox.detail);
  AJRouter.register("app/request", AJViewsInbox.requestPage);
  AJRouter.register("app/settings", () => AJViewsSettings.settings({ tab: "profile" }));
  AJRouter.register("app/settings/:tab", (p) => AJViewsSettings.settings(p));

  AJRouter.onNotFound(() => ({
    html: `<main class="auth-main"><div class="container"><div class="empty-state"><h3>Page not found</h3><p>That page does not exist.</p><p><a class="btn btn-primary" href="#/">Back home</a> <a class="btn btn-secondary" href="#/login">Log in</a></p></div></div></main>`,
  }));

  /* ---- shell wiring after each render ---- */
  document.addEventListener("click", (e) => {
    if (!e.target || !e.target.closest) return;
    // close the demo menu when clicking outside
    document.querySelectorAll("details.demo-menu[open]").forEach((d) => {
      if (!d.contains(e.target)) d.removeAttribute("open");
    });
    // demo menu actions (delegated — no duplicate listeners on re-render)
    const demoBtn = e.target.closest("[data-demo]");
    if (demoBtn) {
      const menu = document.getElementById("demo-menu");
      if (menu) menu.removeAttribute("open");
      AJDemo.handleAction(demoBtn.dataset.demo);
      return;
    }
    // manual review button (live mode, inbox page head)
    if (e.target.closest("#add-review-btn")) {
      AJDemo.addManual();
      return;
    }
    // theme toggle (public nav + app topbar; landing has its own)
    if (e.target.closest("[data-theme-toggle]")) {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("afterjob.theme", next); } catch (err) {}
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.content = next === "dark" ? "#09090B" : "#FAFAFA";
      return;
    }
    // sign out
    if (e.target.closest("[data-signout]")) {
      const done = () => {
        AJStore.wipeAll();
        AJUI.toast({ kind: "info", title: "Signed out" });
        AJRouter.go("");
      };
      if (AJStore.getMode() === "live") {
        AJApi.logout().catch(() => {}).finally(done);
      } else {
        done();
      }
    }
  });

  /* ---- audio unlock on first gesture (autoplay policy) ---- */
  document.addEventListener("pointerdown", AJTones.unlock, { once: true, capture: true });

  /* ---- PWA service worker (https / localhost only) ---- */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("assets/sw.js").catch(() => {
        /* offline support is a nice-to-have in the prototype */
      });
    });
  }
})();
