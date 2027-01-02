/* ============================================================
   AfterJob — Day-0 onboarding sequence (preview)
   ------------------------------------------------------------
   After signup/onboarding completion, the FIRST thing in the
   dashboard — before inbox/wins — is the Google access step:

     1. GBP / agency-access gate (walkthrough video slot, copy
        Agency Group ID 5895086268, "I've added AfterJob" ->
        pending_verification via the existing AJAgency state/API,
        or "Skip for now" -> no-access wins variant; the ask
        repeats next sessions until added/verified, with relief
        cooldowns so it never hard-locks or nags forever).
     2. Notification permission bottom sheet (native-style
        pre-prompt: Allow / Not now) shown only after step 1
        completes or is skipped — never buried in Settings.
        Allow -> Notification.requestPermission() -> subscribe
        via the PR #37 contract (GET /api/push/config,
        pushManager.subscribe, POST /api/push/subscribe) ->
        POST /api/push/test, with graceful local-notification /
        "push not configured yet" fallbacks when PR #37's
        endpoints or VAPID secrets are absent. If PR #37's
        js/push.js (window.AJPush) is present it is used
        directly; the inline client below only speaks the same
        contract so this preview works before that merge.

   Persistence: agency status is the server truth (D1 via
   /api/me/agency, migration 0007). Gate skips are intentionally
   session-scoped + a local record (the ask must repeat next
   session); notification cooldowns are device-scoped because
   permission itself is per device/browser. No new migration —
   see docs/DAY0-ONBOARDING.md for the reasoning.

   Walkthrough video v2 (real screen recording, R2-hosted via
     Worker route): assets/onboarding/gbp-access-walkthrough.mp4
     assets/onboarding/gbp-access-walkthrough-poster.svg
   Absent video -> branded placeholder, steps still complete
   the job.
   ============================================================ */

const AJDay0 = (() => {
  "use strict";

  const VIDEO_SRC = "assets/onboarding/gbp-access-walkthrough.mp4";
  const POSTER_SRC = "assets/onboarding/gbp-access-walkthrough-poster.svg";
  const FALLBACK_AGENCY_GROUP_ID = "5895086268";
  const ADMIN_EMAIL = "buildingsaasapps@gmail.com";
  const LOCAL_KEY = "afterjob.day0.v1";
  const SESSION_KEY = "afterjob.day0.session.v1";
  const DAY_MS = 24 * 60 * 60 * 1000;

  /* ---------- pure decision logic (unit-tested, no DOM) ---------- */

  // After this many skips, how long before the gate may show again
  // (on top of "not again this session"). Early skips repeat next
  // session; persistent skips get relief. The inbox agency card
  // remains visible throughout either way.
  function gateCooldownMs(skipCount) {
    if (skipCount >= 7) return 7 * DAY_MS;
    if (skipCount >= 3) return DAY_MS;
    return 0;
  }

  function gateDecision({ agencyStatus, isAdmin, skippedThisSession, doneThisSession, skipCount, lastSkippedAt, now }) {
    if (isAdmin) return { show: false, reason: "admin" };
    if (agencyStatus === "verified") return { show: false, reason: "verified" };
    if (agencyStatus === "pending_verification") return { show: false, reason: "pending" };
    if (doneThisSession) return { show: false, reason: "done-this-session" };
    if (skippedThisSession) return { show: false, reason: "skipped-this-session" };
    const cooldown = gateCooldownMs(skipCount || 0);
    if (cooldown && lastSkippedAt && now - lastSkippedAt < cooldown) {
      return { show: false, reason: "skip-cooldown" };
    }
    return { show: true, reason: agencyStatus === "rejected" ? "rejected" : "not-added" };
  }

  // "Not now" relief: 3d, then 7d, then 30d. Never every load.
  function notifyDismissCooldownMs(dismissedCount) {
    if (dismissedCount >= 3) return 30 * DAY_MS;
    if (dismissedCount === 2) return 7 * DAY_MS;
    if (dismissedCount === 1) return 3 * DAY_MS;
    return 0;
  }

  function notifyDecision(input) {
    const {
      supported, isIOS, standalone, permission, subscribed,
      dismissedCount, lastDismissedAt, deniedAt, lastDeniedHelpAt,
      iosDismissedAt, planGatedPlan, plan, now,
    } = input;
    if (subscribed) return { show: false, variant: "none", reason: "subscribed" };
    if (permission === "granted") {
      // No sheet: caller silently (re)subscribes once per session.
      return { show: false, variant: "none", reason: "granted-unsubscribed" };
    }
    if (isIOS && !standalone) {
      // iOS Safari tab: Web Push needs the installed PWA (16.4+).
      if (iosDismissedAt && now - iosDismissedAt < DAY_MS) {
        return { show: false, variant: "none", reason: "ios-cooldown" };
      }
      return { show: true, variant: "ios-install", reason: "ios-not-installed" };
    }
    if (!supported) return { show: false, variant: "none", reason: "unsupported" };
    if (permission === "denied") {
      // Respect denial. Only after 30d offer unblock instructions,
      // at most once per 30d. Unrecorded denial (e.g. denied in
      // Settings earlier) is recorded by the caller, not nagged.
      if (!deniedAt) return { show: false, variant: "none", reason: "denied-unrecorded" };
      if (now - deniedAt < 30 * DAY_MS) return { show: false, variant: "none", reason: "denied-cooldown" };
      if (lastDeniedHelpAt && now - lastDeniedHelpAt < 30 * DAY_MS) {
        return { show: false, variant: "none", reason: "denied-help-cooldown" };
      }
      return { show: true, variant: "denied-help", reason: "denied-30d" };
    }
    if (planGatedPlan && plan && planGatedPlan === plan) {
      return { show: false, variant: "none", reason: "plan-gated" };
    }
    const cooldown = notifyDismissCooldownMs(dismissedCount || 0);
    if (cooldown && lastDismissedAt && now - lastDismissedAt < cooldown) {
      return { show: false, variant: "none", reason: "dismiss-cooldown" };
    }
    return { show: true, variant: "ask", reason: "due" };
  }

  function urlBase64ToUint8Array(base64) {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  const pure = {
    VIDEO_SRC, POSTER_SRC, FALLBACK_AGENCY_GROUP_ID,
    gateCooldownMs, gateDecision, notifyDismissCooldownMs,
    notifyDecision, urlBase64ToUint8Array,
  };

  if (typeof document === "undefined" || typeof window === "undefined") {
    return pure; // Node test harness: pure logic only.
  }

  const { esc, icon } = AJUI;

  /* ---------- persisted state (local + session) ---------- */

  function blankState(email) {
    return {
      v: 1, ownerEmail: email || "",
      gate: { skipCount: 0, lastSkippedAt: null, lastShownAt: null, completedAt: null },
      notify: {
        dismissedCount: 0, lastDismissedAt: null, deniedAt: null,
        lastDeniedHelpAt: null, iosDismissedAt: null, grantedAt: null,
        subscribedAt: null, planGatedPlan: null, lastAskedAt: null,
      },
    };
  }
  function loadState() {
    const email = String((AJStore.state.user && AJStore.state.user.email) || "").toLowerCase();
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
      if (parsed && parsed.v === 1 && parsed.gate && parsed.notify) {
        if (email && parsed.ownerEmail && parsed.ownerEmail !== email) return blankState(email);
        if (email) parsed.ownerEmail = email;
        return parsed;
      }
    } catch { /* fresh state below */ }
    return blankState(email);
  }
  function saveState(state) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch { /* in-memory only */ }
  }
  function loadSession() {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (parsed && typeof parsed === "object") return parsed;
    } catch { /* fresh */ }
    return {};
  }
  function saveSession(session) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* ignore */ }
  }

  function track(event, meta) {
    try { AJStore.track(event, meta || {}); } catch { /* analytics never break onboarding */ }
  }

  /* ---------- environment probes ---------- */

  const isIOS = () =>
    /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () =>
    window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  const pushSupported = () =>
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const permissionNow = () => ("Notification" in window ? Notification.permission : "unsupported");

  async function currentSubscription() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
    try {
      const reg = await navigator.serviceWorker.getRegistration("assets/");
      return reg ? await reg.pushManager.getSubscription() : null;
    } catch { return null; }
  }

  /* ---------- push subscribe / test (PR #37 contract) ---------- */

  async function pushApi(path, body) {
    let res;
    try {
      res = await fetch(path, {
        method: body ? "POST" : "GET",
        credentials: "include",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      return { ok: false, status: 0, data: {}, reason: "network" };
    }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  // NOTE: never `await navigator.serviceWorker.ready` here — the SW
  // scope is /assets/ (existing registration), which does not match
  // the page URL, so `ready` can stay pending forever. Wait on the
  // registration we actually got, with a timeout.
  function waitForActive(reg, timeoutMs = 6000) {
    if (!reg || reg.active) return Promise.resolve(reg);
    return new Promise((resolve) => {
      const worker = reg.installing || reg.waiting;
      if (!worker) { resolve(reg); return; }
      const timer = setTimeout(() => resolve(reg), timeoutMs);
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated" || worker.state === "redundant") {
          clearTimeout(timer);
          resolve(reg);
        }
      });
    });
  }

  async function registration() {
    const reg = await navigator.serviceWorker.register("assets/sw.js");
    return waitForActive(reg);
  }

  // Returns { ok } or { ok:false, reason } where reason is one of
  // not-configured | plan-gated | unsupported | denied | network | error.
  async function subscribePush() {
    if (!pushSupported()) return { ok: false, reason: "unsupported" };
    // PR #37 merged: use its client, don't duplicate it.
    if (window.AJPush && typeof window.AJPush.enable === "function") {
      try {
        const result = await window.AJPush.enable();
        if (result && result.ok) return { ok: true, via: "pr37" };
        return { ok: false, reason: (result && result.reason) || "error" };
      } catch (e) {
        if (/pro feature/i.test(String(e && e.message))) return { ok: false, reason: "plan-gated" };
        return { ok: false, reason: "error", error: e };
      }
    }
    // Pre-PR37 preview: speak the same contract directly. Absent
    // endpoints (404) or unset VAPID (configured:false) degrade to
    // the "push not configured yet" state, never an error wall.
    const config = await pushApi("/api/push/config");
    if (!config.ok || !config.data.configured || !config.data.publicKey) {
      return { ok: false, reason: "not-configured", status: config.status };
    }
    try {
      const reg = await registration();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(config.data.publicKey),
        });
      }
      const saved = await pushApi("/api/push/subscribe", { subscription: sub.toJSON() });
      if (saved.ok) return { ok: true, via: "contract" };
      if (saved.status === 402) return { ok: false, reason: "plan-gated", status: 402 };
      if (saved.status === 404 || saved.status === 501) return { ok: false, reason: "not-configured", status: saved.status };
      return { ok: false, reason: "error", status: saved.status, error: new Error(saved.data.error || "Subscribe failed") };
    } catch (e) {
      return { ok: false, reason: "error", error: e };
    }
  }

  async function localTestNotification() {
    const title = "AfterJob test notification";
    const options = {
      body: "Notifications work — a 1–3★ review will land here. Tap to open your inbox.",
      icon: "assets/icon-192.png",
      tag: "afterjob-day0-test",
      data: { url: "/#/app/inbox" },
    };
    try {
      const reg = await registration();
      if (reg && reg.active) { await reg.showNotification(title, options); return true; }
    } catch { /* fall through */ }
    try { new Notification(title, options); return true; } catch { return false; }
  }

  // Server test push first (proves the whole PR #37 path); local
  // notification as fallback so the owner still sees proof.
  async function testPush() {
    if (window.AJPush && typeof window.AJPush.test === "function") {
      try { await window.AJPush.test(); return { ok: true, via: "server" }; }
      catch { /* local fallback below */ }
    } else {
      const res = await pushApi("/api/push/test", {});
      if (res.ok) return { ok: true, via: "server" };
    }
    return { ok: await localTestNotification(), via: "local" };
  }

  /* ---------- overlay plumbing ---------- */

  let overlayOpen = false;
  let closeOverlay = null;
  let evaluating = false;

  function openOverlay(html, { labelledBy, onDismiss }) {
    overlayOpen = true;
    const prevFocus = document.activeElement;
    const host = document.createElement("div");
    host.className = "day0-overlay";
    host.innerHTML = html;
    document.body.appendChild(host);
    document.body.classList.add("day0-lock");
    const panel = host.querySelector("[role='dialog']");
    if (labelledBy) panel.setAttribute("aria-labelledby", labelledBy);

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      overlayOpen = false;
      document.removeEventListener("keydown", onKey, true);
      host.classList.add("day0-out");
      setTimeout(() => host.remove(), 180);
      document.body.classList.remove("day0-lock");
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onDismiss(close); return; }
      if (e.key !== "Tab") return;
      const focusables = [...host.querySelectorAll("button, a[href], input, summary, video[controls]")]
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    host.addEventListener("mousedown", (e) => { if (e.target === host) onDismiss(close); });
    requestAnimationFrame(() => {
      host.classList.add("day0-in");
      const target = panel.querySelector("[data-day0-autofocus]") || panel.querySelector("button");
      if (target) target.focus({ preventScroll: true });
    });
    closeOverlay = close;
    return { host, panel, close };
  }

  /* ---------- step 1: GBP / agency-access gate ---------- */

  function videoHtml() {
    return `
      <div class="day0-video">
        <video controls playsinline preload="metadata" poster="${POSTER_SRC}"
          aria-label="Walkthrough: add AfterJob to your Google Business Profile">
          <source src="${VIDEO_SRC}" type="video/mp4">
        </video>
        <div class="day0-video-fallback" hidden>
          <img src="${POSTER_SRC}" alt="">
          <div class="day0-video-fallback-copy">
            <strong>Walkthrough video coming soon</strong>
            <span>Follow the steps ${"<span class='day0-video-dir'>on the right</span>"} — it takes about 2 minutes.</span>
          </div>
        </div>
      </div>`;
  }

  function wireVideo(panel) {
    const video = panel.querySelector("video");
    const fallback = panel.querySelector(".day0-video-fallback");
    if (!video || !fallback) return;
    const showFallback = () => { video.hidden = true; fallback.hidden = false; };
    const source = video.querySelector("source");
    if (source) source.addEventListener("error", showFallback);
    video.addEventListener("error", showFallback);
    // Some browsers only report NETWORK_NO_SOURCE without an error
    // event reaching us before the owner looks at the slot.
    setTimeout(() => {
      if (video.networkState === 3 || (video.readyState === 0 && video.error)) showFallback();
    }, 1200);
  }

  function gateHtml(agency) {
    const id = agency.agencyGroupId || FALLBACK_AGENCY_GROUP_ID;
    const rejected = agency.status === "rejected";
    const company = AJStore.companyName();
    return `
    <div class="day0-gate" role="dialog" aria-modal="true">
      <div class="day0-gate-brand">
        <span class="day0-eyebrow">Day 0 · Step 1 of 2</span>
        <h2 id="day0-gate-title">First, give AfterJob access to your Google profile</h2>
        <p>This is the one step that lets us pull ${esc(company)}'s reviews into your inbox and post the replies you approve. No password — just our Agency Group ID.</p>
        ${videoHtml()}
        <p class="day0-trust">${icon("lock", 13)} You stay the owner. We never need your Google password, and you can remove AfterJob's access at any time.</p>
      </div>
      <div class="day0-gate-main">
        ${rejected ? `<div class="day0-alert" role="alert"><strong>Not verified yet.</strong> ${esc(agency.rejectionNote || "We couldn't find AfterJob in the agency account yet — it may not be done, or not done correctly. Please try again with the ID below.")}</div>` : ""}
        <ol class="day0-steps">
          <li><strong>Copy the Agency Group ID</strong>
            <span class="day0-id-row">
              <code class="day0-id" aria-label="AfterJob Agency Group ID">${esc(id)}</code>
              <button type="button" class="btn btn-primary btn-sm" data-day0-copy="${esc(id)}">${icon("copy", 14)} Copy ID</button>
            </span>
          </li>
          <li>Open <strong>Google Business Profile Manager</strong> (business.google.com) and pick your business.</li>
          <li>Go to <strong>Users / Managers → Add</strong>, choose the agency/group option, and <strong>paste the ID</strong>.</li>
          <li>Come back here and tap <strong>I've added AfterJob</strong>. We'll check our agency account and confirm.</li>
        </ol>
        <details class="day0-verify">
          <summary>Help us verify faster <span class="muted">(optional)</span></summary>
          <div class="day0-verify-grid">
            <div class="field">
              <label for="day0-profile-name">Google profile name</label>
              <input id="day0-profile-name" type="text" maxlength="160" autocomplete="organization"
                placeholder="Exact name on Google" value="${esc(agency.profileName || "")}">
            </div>
            <div class="field">
              <label for="day0-profile-link">Google profile link</label>
              <input id="day0-profile-link" type="url" maxlength="500" inputmode="url"
                placeholder="https://…" value="${esc(agency.profileLink || "")}">
            </div>
          </div>
        </details>
        <p class="day0-gate-error" role="alert" hidden></p>
        <div class="day0-actions">
          <button type="button" class="btn btn-primary btn-lg" data-day0-claim data-day0-autofocus>${icon("check", 16)} I've added AfterJob</button>
          <button type="button" class="btn btn-ghost" data-day0-skip>Skip for now</button>
        </div>
        <p class="day0-fineprint">Skipping is fine — you can look around first. We'll ask again next time you open AfterJob, until access is verified.</p>
      </div>
    </div>`;
  }

  function gateResultHtml(kind) {
    if (kind === "pending") {
      return `
      <div class="day0-gate day0-gate-result" role="dialog" aria-modal="true">
        <span class="day0-result-icon day0-result-pending" aria-hidden="true">${icon("clock", 26)}</span>
        <h2 id="day0-gate-title">Checking your access</h2>
        <p><span class="pill pill-amber">Pending verification</span></p>
        <p class="muted">You told us you've added AfterJob. We're checking our Google agency account to confirm it's really there — this stays <strong>pending, not verified</strong>, until we confirm. The card in your inbox shows the status and disappears once verified.</p>
        <div class="day0-actions"><button type="button" class="btn btn-primary btn-lg" data-day0-continue data-day0-autofocus>Continue</button></div>
      </div>`;
    }
    return `
    <div class="day0-gate day0-gate-result" role="dialog" aria-modal="true">
      <span class="day0-result-icon" aria-hidden="true">${icon("check", 26)}</span>
      <h2 id="day0-gate-title">No problem — here's what still works</h2>
      <ul class="day0-wins">
        <li>${icon("check", 15)} <span><strong>Draft replies</strong> in your voice, then copy them into Google yourself.</span></li>
        <li>${icon("check", 15)} <span>Your <strong>review request link + QR code</strong> to ask every customer.</span></li>
        <li>${icon("check", 15)} <span><strong>Email alerts</strong> and your inbox, ready the moment access lands.</span></li>
      </ul>
      <p class="muted">Without access we can't pull new reviews in automatically or post with one tap yet. We'll ask again next time you open AfterJob — the card also stays at the top of your inbox.</p>
      <div class="day0-actions"><button type="button" class="btn btn-primary btn-lg" data-day0-continue data-day0-autofocus>Continue</button></div>
    </div>`;
  }

  function openGate(agency, state, session) {
    state.gate.lastShownAt = Date.now();
    saveState(state);
    track("day0-gate-shown", { agencyStatus: agency.status, skipCount: state.gate.skipCount });

    let settled = false;
    const finish = (close) => {
      close();
      // Step 2 follows step 1 in the same landing. No timer: a
      // backgrounded tab throttles setTimeout and would strand
      // the sequence between steps.
      maybeNotify(state, session);
    };
    const showResult = (kind) => {
      const { panel, close } = overlay;
      panel.outerHTML = gateResultHtml(kind);
      const next = overlay.host.querySelector("[data-day0-continue]");
      if (next) {
        next.focus({ preventScroll: true });
        next.addEventListener("click", () => finish(close));
      }
    };

    const overlay = openOverlay(gateHtml(agency), {
      labelledBy: "day0-gate-title",
      onDismiss: (close) => { if (!settled) skip(close); },
    });
    const { panel } = overlay;
    wireVideo(panel);

    const copyBtn = panel.querySelector("[data-day0-copy]");
    if (copyBtn) copyBtn.addEventListener("click", async () => {
      const ok = await AJUI.copyText(copyBtn.dataset.day0Copy);
      AJUI.toast(ok
        ? { kind: "success", title: "Agency Group ID copied", body: "Paste it in Google Business Profile Manager → Users / Managers → Add." }
        : { kind: "error", title: "Copy failed", body: `Type it in instead: ${copyBtn.dataset.day0Copy}` });
    });

    function skip(close) {
      settled = true;
      state.gate.skipCount += 1;
      state.gate.lastSkippedAt = Date.now();
      saveState(state);
      session.gateSkipped = true;
      saveSession(session);
      track("day0-gate-skipped", { skipCount: state.gate.skipCount });
      showResult("skipped");
      void close;
    }
    const skipBtn = panel.querySelector("[data-day0-skip]");
    if (skipBtn) skipBtn.addEventListener("click", () => { if (!settled) skip(overlay.close); });

    const claimBtn = panel.querySelector("[data-day0-claim]");
    if (claimBtn) claimBtn.addEventListener("click", async () => {
      if (settled) return;
      const original = claimBtn.innerHTML;
      const errorEl = panel.querySelector(".day0-gate-error");
      claimBtn.disabled = true;
      claimBtn.innerHTML = '<span class="spinner spinner-sm"></span> Sending for verification…';
      if (errorEl) errorEl.hidden = true;
      try {
        const nameInput = panel.querySelector("#day0-profile-name");
        const linkInput = panel.querySelector("#day0-profile-link");
        await AJAgency.postState({
          action: "claim",
          profileName: nameInput ? nameInput.value.trim() : "",
          profileLink: linkInput ? linkInput.value.trim() : "",
        });
        settled = true;
        state.gate.completedAt = Date.now();
        saveState(state);
        session.gateDone = true;
        saveSession(session);
        track("day0-gate-claimed", {});
        showResult("pending");
      } catch (e) {
        claimBtn.disabled = false;
        claimBtn.innerHTML = original;
        if (errorEl) {
          errorEl.textContent = `Could not send for verification: ${e.message}. Check the profile link, or skip for now and try again from your inbox.`;
          errorEl.hidden = false;
        }
      }
    });
  }

  /* ---------- step 2: notification bottom sheet ---------- */

  function sheetShell(inner) {
    return `
    <div class="day0-sheet" role="dialog" aria-modal="true">
      <span class="day0-sheet-grabber" aria-hidden="true"></span>
      ${inner}
    </div>`;
  }

  function mockNotificationHtml() {
    return `
      <div class="day0-mock" aria-hidden="true">
        <span class="day0-mock-icon">${icon("star", 16)}</span>
        <span class="day0-mock-body">
          <span class="day0-mock-top"><strong>AfterJob</strong><span>now</span></span>
          <span class="day0-mock-title">2★ new review</span>
          <span class="day0-mock-text">"Waited 40 minutes and nobody called back…" — draft reply ready to approve.</span>
        </span>
      </div>`;
  }

  function askHtml() {
    return sheetShell(`
      <span class="day0-sheet-icon" aria-hidden="true">${icon("bell", 26)}</span>
      <h2 id="day0-sheet-title">Never miss a 1–3★ review</h2>
      <p class="muted">Get a lock-screen alert the moment a low review lands, with the draft reply ready. You still approve every reply — nothing posts without you.</p>
      ${mockNotificationHtml()}
      <div class="day0-sheet-actions">
        <button type="button" class="btn btn-primary btn-lg" data-day0-allow data-day0-autofocus>Allow notifications</button>
        <button type="button" class="btn btn-ghost" data-day0-not-now>Not now</button>
      </div>
      <p class="day0-fineprint">Only review alerts. Turn them off any time in Settings → Notifications.</p>`);
  }

  function iosHtml() {
    return sheetShell(`
      <span class="day0-sheet-icon" aria-hidden="true">${icon("bell", 26)}</span>
      <h2 id="day0-sheet-title">One extra step on iPhone</h2>
      <p class="muted">Apple only allows lock-screen alerts from the installed app. Add AfterJob to your Home Screen, then open it from the icon and we'll ask again:</p>
      <ol class="day0-ios-steps">
        <li>Tap <strong>Share</strong> in Safari's toolbar.</li>
        <li>Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
        <li>Open <strong>AfterJob</strong> from the new icon.</li>
      </ol>
      <div class="day0-sheet-actions">
        <button type="button" class="btn btn-primary btn-lg" data-day0-ios-done data-day0-autofocus>Got it</button>
      </div>`);
  }

  function deniedHelpHtml() {
    return sheetShell(`
      <span class="day0-sheet-icon" aria-hidden="true">${icon("bell", 26)}</span>
      <h2 id="day0-sheet-title">Review alerts are blocked</h2>
      <p class="muted">Notifications for AfterJob are turned off in your browser, so a 1–3★ review can't reach your lock screen. To turn them back on, open your browser's site settings for this site, set <strong>Notifications</strong> to <strong>Allow</strong>, then come back — we'll finish the setup automatically.</p>
      <div class="day0-sheet-actions">
        <button type="button" class="btn btn-primary btn-lg" data-day0-denied-done data-day0-autofocus>Got it</button>
        <button type="button" class="btn btn-ghost" data-day0-not-now>Not now</button>
      </div>`);
  }

  function resultHtml({ title, body, pill }) {
    return sheetShell(`
      <span class="day0-sheet-icon day0-sheet-icon-ok" aria-hidden="true">${icon("check", 26)}</span>
      <h2 id="day0-sheet-title">${esc(title)}</h2>
      ${pill ? `<p><span class="pill pill-amber">${esc(pill)}</span></p>` : ""}
      <p class="muted">${body}</p>
      <div class="day0-sheet-actions">
        <button type="button" class="btn btn-primary btn-lg" data-day0-done data-day0-autofocus>Done</button>
      </div>`);
  }

  function openSheet(variant, state, session) {
    session.notifyShown = true;
    saveSession(session);
    state.notify.lastAskedAt = Date.now();
    saveState(state);
    track("day0-notify-shown", { variant });

    const html = variant === "ios-install" ? iosHtml()
      : variant === "denied-help" ? deniedHelpHtml()
      : askHtml();

    let settled = false;
    const overlay = openOverlay(html, {
      labelledBy: "day0-sheet-title",
      onDismiss: (close) => { if (!settled) dismiss(close); },
    });
    const { panel, close } = overlay;

    const replaceWithResult = (result) => {
      panel.outerHTML = resultHtml(result);
      const done = overlay.host.querySelector("[data-day0-done]");
      if (done) {
        done.focus({ preventScroll: true });
        done.addEventListener("click", () => { close(); schedule(); });
      }
    };

    function dismiss(closeFn) {
      settled = true;
      if (variant === "ios-install") {
        state.notify.iosDismissedAt = Date.now();
      } else if (variant === "denied-help") {
        state.notify.lastDeniedHelpAt = Date.now();
      } else {
        state.notify.dismissedCount += 1;
        state.notify.lastDismissedAt = Date.now();
      }
      saveState(state);
      track("day0-notify-dismissed", { variant, dismissedCount: state.notify.dismissedCount });
      closeFn();
      schedule(); // lets the inbox no-access wins strip land
    }

    const notNow = panel.querySelector("[data-day0-not-now]");
    if (notNow) notNow.addEventListener("click", () => { if (!settled) dismiss(close); });
    const iosDone = panel.querySelector("[data-day0-ios-done]");
    if (iosDone) iosDone.addEventListener("click", () => { if (!settled) dismiss(close); });
    const deniedDone = panel.querySelector("[data-day0-denied-done]");
    if (deniedDone) deniedDone.addEventListener("click", () => { if (!settled) dismiss(close); });

    const allowBtn = panel.querySelector("[data-day0-allow]");
    if (allowBtn) allowBtn.addEventListener("click", async () => {
      if (settled) return;
      settled = true;
      allowBtn.disabled = true;
      allowBtn.innerHTML = '<span class="spinner spinner-sm"></span> Asking your browser…';
      let permission = permissionNow();
      if (permission === "default") {
        try { permission = await Notification.requestPermission(); }
        catch { permission = permissionNow(); }
      }
      if (permission !== "granted") {
        state.notify.deniedAt = Date.now();
        saveState(state);
        track("day0-notify-denied", { permission });
        replaceWithResult({
          title: "No alerts for now",
          body: "That's fine — email alerts still cover you, and you can enable notifications later in <strong>Settings → Notifications</strong>. We won't keep asking.",
        });
        return;
      }
      state.notify.grantedAt = Date.now();
      saveState(state);
      try {
        AJStore.updateSettings({ pushPermission: "granted", notifyPush: true });
      } catch { /* settings sync is best-effort here */ }
      allowBtn.innerHTML = '<span class="spinner spinner-sm"></span> Setting up alerts…';

      const sub = await subscribePush();
      if (sub.ok) {
        state.notify.subscribedAt = Date.now();
        state.notify.planGatedPlan = null;
        saveState(state);
        track("day0-notify-subscribed", { via: sub.via || "" });
        const test = await testPush();
        replaceWithResult({
          title: "You're covered",
          body: test.ok
            ? "We just sent a test notification — check your lock screen. From now on, a 1–3★ review lands there with its draft reply ready to approve."
            : "Alerts are on. A 1–3★ review will land on your lock screen with its draft reply ready to approve.",
        });
        return;
      }
      if (sub.reason === "plan-gated") {
        const plan = (AJStore.state.user && AJStore.state.user.plan) || "";
        state.notify.planGatedPlan = plan;
        saveState(state);
        track("day0-notify-plan-gated", { plan });
        await localTestNotification();
        replaceWithResult({
          title: "Notifications allowed",
          pill: "Push is a Pro feature",
          body: "Your browser said yes, and alerts will show while AfterJob is open. Lock-screen push comes with <strong>Pro</strong> (and your trial) — when you upgrade, setup finishes automatically, no need to allow again.",
        });
        return;
      }
      // not-configured / unsupported / error: permission is banked,
      // subscribe retries silently on later sessions.
      track("day0-notify-not-configured", { reason: sub.reason || "" });
      const local = await localTestNotification();
      replaceWithResult({
        title: "Notifications allowed",
        pill: "Push not configured yet",
        body: `${local ? "We sent a test notification to prove it works. " : ""}Server push isn't switched on yet, so for now alerts show while AfterJob is open. Once it's live, your setup completes automatically — you won't be asked again.`,
      });
    });
  }

  let notifyEvaluating = false;
  async function maybeNotify(state, session) {
    if (overlayOpen || session.notifyShown || notifyEvaluating) return;
    notifyEvaluating = true;
    try { await maybeNotifyInner(state, session); }
    finally { notifyEvaluating = false; }
  }
  async function maybeNotifyInner(state, session) {
    const sub = await currentSubscription();
    const permission = permissionNow();
    const decision = notifyDecision({
      supported: pushSupported(),
      isIOS: isIOS(),
      standalone: isStandalone(),
      permission,
      subscribed: !!sub,
      dismissedCount: state.notify.dismissedCount,
      lastDismissedAt: state.notify.lastDismissedAt,
      deniedAt: state.notify.deniedAt,
      lastDeniedHelpAt: state.notify.lastDeniedHelpAt,
      iosDismissedAt: state.notify.iosDismissedAt,
      planGatedPlan: state.notify.planGatedPlan,
      plan: (AJStore.state.user && AJStore.state.user.plan) || "",
      now: Date.now(),
    });
    if (decision.reason === "denied-unrecorded") {
      state.notify.deniedAt = Date.now();
      saveState(state);
      return;
    }
    if (decision.reason === "granted-unsubscribed" && !session.subscribeRetried) {
      // Permission already banked (e.g. push was not configured on
      // Day 0): finish subscribing quietly, once per session.
      session.subscribeRetried = true;
      saveSession(session);
      const result = await subscribePush();
      if (result.ok) {
        state.notify.subscribedAt = Date.now();
        state.notify.planGatedPlan = null;
        saveState(state);
        track("day0-notify-subscribed", { via: (result.via || "") + "-retry" });
      } else if (result.reason === "plan-gated") {
        state.notify.planGatedPlan = (AJStore.state.user && AJStore.state.user.plan) || "";
        saveState(state);
      }
      return;
    }
    if (decision.show) openSheet(decision.variant, state, session);
  }

  /* ---------- no-access wins strip in the inbox (after a skip) ---------- */

  function injectWinsStrip(agency, session) {
    if (!session.gateSkipped) return;
    if (agency.status === "verified" || agency.status === "pending_verification") return;
    if (document.getElementById("day0-wins-strip")) return;
    const card = document.querySelector("[data-agency-card]");
    if (!card || !card.parentNode) return;
    const strip = document.createElement("div");
    strip.id = "day0-wins-strip";
    strip.className = "day0-wins-strip";
    strip.innerHTML = `
      <span>${icon("check", 15)} <strong>You're in without Google access.</strong>
      Drafts, copy-into-Google, your request link and email alerts all work.
      Add AfterJob below to unlock automatic review pull-in and one-tap posting.</span>`;
    card.parentNode.insertBefore(strip, card);
  }

  /* ---------- sequence entry point ---------- */

  async function evaluate() {
    if (overlayOpen || evaluating) return;
    const user = AJStore.state.user;
    if (!user || !user.onboardingComplete) return;
    const path = AJRouter.currentPath();
    if (!path.startsWith("app/") || path.startsWith("app/admin")) return;
    evaluating = true;
    try {
      const state = loadState();
      const session = loadSession();
      const agency = await AJAgency.fetchState();
      // Route/user may have changed while fetching.
      if (overlayOpen || !AJStore.state.user || !AJRouter.currentPath().startsWith("app/")) return;
      const decision = gateDecision({
        agencyStatus: agency.status,
        isAdmin: String(user.email || "").trim().toLowerCase() === ADMIN_EMAIL,
        skippedThisSession: !!session.gateSkipped,
        doneThisSession: !!session.gateDone,
        skipCount: state.gate.skipCount,
        lastSkippedAt: state.gate.lastSkippedAt,
        now: Date.now(),
      });
      if (decision.show) {
        openGate(agency, state, session);
        return;
      }
      injectWinsStrip(agency, session);
      await maybeNotify(state, session);
    } catch { /* Day-0 must never break the dashboard */ }
    finally { evaluating = false; }
  }

  let debounce = null;
  const schedule = () => {
    clearTimeout(debounce);
    debounce = setTimeout(evaluate, 350);
  };
  window.addEventListener("hashchange", schedule);
  // Admin confirmed agency access: gate + walkthrough video have
  // served their purpose — disappear immediately, no reload needed.
  window.addEventListener("aj-agency-verified", () => {
    const strip = document.getElementById("day0-wins-strip");
    if (strip) strip.remove();
    if (overlayOpen && closeOverlay) closeOverlay();
    track("day0-gate-auto-hidden-verified", {});
  });
  const appHost = document.getElementById("app");
  if (appHost && "MutationObserver" in window) {
    new MutationObserver(schedule).observe(appHost, { childList: true });
  }
  schedule();

  return {
    ...pure,
    evaluate,
    // Preview/manual hooks (also used by screenshot QA).
    _openGate: async () => openGate(await AJAgency.fetchState(), loadState(), loadSession()),
    _openSheet: (variant = "ask") => openSheet(variant, loadState(), loadSession()),
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = AJDay0;
