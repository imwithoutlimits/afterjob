/* ============================================================
   AfterJob — App core: authenticated shell (sidebar + topbar +
   mobile bottom nav), the new-review notification engine (tone →
   browser push → in-app push-style toast), demo simulation tools,
   route guards and boot. (PRD §5.3, §5.4, §6.7)
   ============================================================ */

/* ---------- global shell used by all authenticated views ---------- */

function AJShell(active, contentHtml) {
  const { esc, icon } = AJUI;
  const st = AJStore.state;
  const u = st.user || {};
  const unread = AJStore.unreadCount();
  const planLabel = u.plan === "pro" ? "Pro plan" : u.plan === "starter" ? "Starter plan" : `Trial · ${AJStore.trialDaysLeft()}d left`;
  const company = u.company || AJStore.DEMO_COMPANY;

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
    ${u.plan === "trial" && !AJStore.isTrialExpired() ? '<button type="button" data-demo="expire">Expire trial now (test paywall)</button>' : ""}
    <button type="button" data-demo="reset" class="demo-danger">Reset demo data</button>`;

  const titles = { inbox: "Inbox", request: "Review request", settings: "Settings" };

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#/">${AJViewsPublic.logo(24)}<span class="brand-name">AfterJob</span></a>
        <div class="sidebar-company">
          <span class="sidebar-company-name">${esc(company)}</span>
          <span class="muted small">${esc(u.vertical || "HVAC")} · one location</span>
        </div>
        <nav class="sidebar-nav" aria-label="App">
          ${navItem("inbox", "app/inbox", "inbox", "Inbox")}
          ${navItem("request", "app/request", "link", "Request link")}
          ${navItem("settings", "app/settings", "settings", "Settings")}
        </nav>
        <div class="sidebar-foot">
          <div class="plan-chip">${planLabel}</div>
          <button type="button" class="btn btn-ghost btn-sm btn-block" id="signout">${icon("logout", 14)} Sign out</button>
        </div>
      </aside>
      <div class="app-main">
        <header class="topbar">
          <span class="topbar-title">${titles[active] || ""}</span>
          <details class="demo-menu" id="demo-menu">
            <summary class="btn btn-ghost btn-sm" aria-label="Demo tools">${icon("wrench", 14)} Demo tools</summary>
            <div class="demo-menu-list" role="menu">
              <div class="demo-menu-title">Prototype only — removed in production</div>
              ${demoItems}
            </div>
          </details>
        </header>
        <main class="app-content">
          ${contentHtml}
        </main>
      </div>
      <nav class="bottom-nav" aria-label="App sections">
        ${navItem("inbox", "app/inbox", "inbox", "Inbox")}
        ${navItem("request", "app/request", "link", "Request")}
        ${navItem("settings", "app/settings", "settings", "Settings")}
      </nav>
    </div>`;
}

/* ---------- badges + document.title ---------- */

function updateBadges() {
  const authed = !!AJStore.state.user;
  const unread = authed ? AJStore.unreadCount() : 0;
  document.title = authed && unread > 0
    ? `(${unread}) AfterJob — Inbox`
    : "AfterJob — Review inbox for HVAC & plumbing companies";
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
    AJUI.toast({ kind: "success", title: "Reply posted from notification (demo)", body: "Push-approved action — logged with the review for audit." });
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

  /* full pipeline for a real (simulated) incoming review */
  function newReview(review) {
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

  return { newReview, demoAlert, approveFromPush };
})();

/* ============================================================
   Demo simulation controls (topbar "Demo tools")
   ============================================================ */

const AJDemo = (() => {
  "use strict";

  const POOL = {
    1: [
      { author: "Greg H.", text: "Tech never showed in the window. Sat home all afternoon for nothing. No callback either." },
      { author: "Alicia P.", text: "Water is STILL backing up into the tub after the 'repair'. Two visits and the same problem." },
    ],
    2: [
      { author: "Devon C.", text: "Furnace stopped again two days after the repair. This is getting old." },
      { author: "M. Torres", text: "Quoted one price on the phone, charged another when they left. Not cool." },
    ],
    3: [
      { author: "Sasha L.", text: "Job got done but the quote doubled once they opened things up. Should've been clearer up front." },
      { author: "Pete K.", text: "Average experience. Fixed the drain, but tracked debris through the garage." },
    ],
    4: [
      { author: "Imani W.", text: "Quick response and fair pricing. Receptionist could be a bit friendlier on the phone." },
    ],
    5: [
      { author: "Rob N.", text: "Same-day fix on our leaking water heater. Tech was courteous and explained everything. Highly recommend." },
      { author: "The Garcias", text: "Cleared a main line blockage that two other companies couldn't. Worth every penny." },
      { author: "Felicia J.", text: "Diagnosed our dying compressor in ten minutes and had the part on the truck. Back cool by dinner." },
    ],
  };

  function simulate(rating) {
    if (AJStore.state.google.status !== "connected") {
      AJUI.toast({ kind: "error", title: "Google is disconnected", body: "Reconnect in Settings → Integrations to receive new reviews." });
      return;
    }
    const r = rating === "random" ? Number([5, 4, 5, 3, 2, 5, 1][Math.floor(Math.random() * 7)]) : Number(rating);
    const pool = POOL[r] || POOL[5];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const review = AJStore.addReview({ rating: r, text: pick.text, author: pick.author });
    AJStore.track("demo-review-simulated", { rating: r });
    AJNotify.newReview(review);
  }

  function handleAction(action) {
    if (action === "expire") {
      AJStore.expireTrialNow();
      AJUI.toast({ kind: "info", title: "Trial expired (demo)", body: "The soft paywall is active — reading works, posting is locked." });
      AJRouter.render();
    } else if (action === "reset") {
      AJStore.resetDemo(true);
      if (window.AJApi && AJApi.enabled()) {
        AJApi.resetDemo().then(() => { AJRouter.render(); updateBadges(); });
      }
      AJUI.toast({ kind: "success", title: "Demo data reset" });
      AJRouter.render();
    } else {
      simulate(action);
    }
  }

  return { simulate, handleAction };
})();

/* ============================================================
   Boot: guards, routes, service worker, audio unlock
   ============================================================ */

(function boot() {
  "use strict";

  AJStore.init();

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
  AJRouter.register("onboarding", AJViewsPublic.onboarding);
  AJRouter.register("privacy", AJViewsPublic.privacy);
  AJRouter.register("terms", AJViewsPublic.terms);
  AJRouter.register("app/inbox", AJViewsInbox.inbox);
  AJRouter.register("app/inbox/:id", AJViewsInbox.detail);
  AJRouter.register("app/request", AJViewsInbox.requestPage);
  AJRouter.register("app/settings", () => AJViewsSettings.settings({ tab: "profile" }));
  AJRouter.register("app/settings/:tab", (p) => AJViewsSettings.settings(p));

  AJRouter.onNotFound(() => ({
    html: `<div class="empty-state"><h3>Page not found</h3><p><a class="btn btn-primary" href="#/">Back home</a></p></div>`,
  }));

  AJRouter.render();
  updateBadges();

  /* ---- real session restore (Better Auth) ----
     If the Worker is serving this page, the server session is the truth:
     adopt its user, or clear the local profile when signed out. On the
     static demo host there is no backend, so local demo state stands. */
  AJAuth.getSessionUser()
    .then(async (authUser) => {
      if (authUser) {
        AJStore.adoptAuthUser(authUser);
        // App data lives in D1 now: pull the server copy over the cache.
        if (window.AJApi) await AJApi.syncFromServer();
      }
      else if (AJStore.state.user) AJStore.clearUser();
      else return;
      AJRouter.render();
      updateBadges();
    })
    .catch(() => { /* no backend — demo mode */ });
  window.addEventListener("hashchange", updateBadges);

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
    // sign out
    if (e.target.closest("#signout")) {
      (async () => {
        try {
          await AJAuth.signOut();
          AJStore.clearUser();
        } catch (err) {
          if (err && err.unavailable) AJStore.signOut(); // demo host
          else AJStore.clearUser();
        }
        AJUI.toast({ kind: "info", title: "Signed out" });
        AJRouter.go("");
      })();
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
