/* ============================================================
   AfterJob — Google Agency Group ID + verification workflow.
   "I've added AfterJob" is only a claim: status becomes
   pending_verification ("Checking your access") until the admin
   verifies it in Google's agency account. Verified hides the
   prompt on Inbox/onboarding; Settings keeps connected + undo.
   Rejected brings the prompt back with the admin's note.
   Live state persists in D1 via /api/me/agency; demo is local.
   ============================================================ */

const AJAgency = (() => {
  "use strict";
  const { esc, icon, fmtDate } = AJUI;
  const DEMO_KEY = "afterjob.agencyVerification.v1";
  // Published Agency Group ID (README + wrangler GOOGLE_AGENCY_GROUP_ID).
  // Demo/offline fallback only — live state always uses the server value,
  // including null ("ID coming soon") if the admin has unset it.
  const FALLBACK_AGENCY_GROUP_ID = "5895086268";
  let cachedState;
  let lastStatus = null;
  let statePromise = null;

  const demoState = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(DEMO_KEY) || "null");
      if (parsed && typeof parsed === "object") return parsed;
    } catch { /* ignore */ }
    return { status: "not_added", claimedAt: null, profileName: "", profileLink: "" };
  };
  const saveDemo = (state) => {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(state)); } catch { /* in-memory only */ }
  };

  async function fetchPublicId() {
    try {
      const res = await fetch("/api/agency-id", { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      return data.agencyGroupId || null;
    } catch { return null; }
  }

  async function fetchState(force = false) {
    if (!force && cachedState !== undefined) return cachedState;
    if (!force && statePromise) return statePromise;
    statePromise = (async () => {
      try {
        const res = await fetch("/api/me/agency", { credentials: "include" });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          cachedState = { ...data, live: true };
          lastStatus = cachedState.status;
          return cachedState;
        }
      } catch { /* demo fallback below */ }
      cachedState = { ...demoState(), agencyGroupId: (await fetchPublicId()) || FALLBACK_AGENCY_GROUP_ID, live: false };
      return cachedState;
    })();
    try { return await statePromise; } finally { statePromise = null; }
  }

  async function postState(payload) {
    const current = await fetchState();
    if (current.live) {
      const res = await fetch("/api/me/agency", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      cachedState = { ...data, live: true };
    } else if (payload.action === "claim") {
      cachedState = {
        ...current,
        status: "pending_verification",
        claimedAt: current.status === "pending_verification" ? current.claimedAt : Date.now(),
        profileName: payload.profileName || "",
        profileLink: payload.profileLink || "",
        rejectionNote: "",
      };
      saveDemo(cachedState);
    } else {
      cachedState = {
        ...current, status: "not_added", claimedAt: null, verifiedAt: null,
        rejectedAt: null, rejectionNote: "",
      };
      saveDemo(cachedState);
    }
    return cachedState;
  }

  const verificationFields = (state, prefix) => `
    <details class="agency-verify-details" ${state.status === "rejected" ? "open" : ""}>
      <summary>Help us verify faster <span class="muted">(optional)</span></summary>
      <div class="agency-verify-grid">
        <div class="field">
          <label for="${prefix}-profile-name">Google profile name</label>
          <input id="${prefix}-profile-name" type="text" maxlength="160" autocomplete="organization"
            placeholder="Exact name on Google" value="${esc(state.profileName || "")}">
        </div>
        <div class="field">
          <label for="${prefix}-profile-link">Google profile link</label>
          <input id="${prefix}-profile-link" type="url" maxlength="500" inputmode="url"
            placeholder="https://…" value="${esc(state.profileLink || "")}">
        </div>
      </div>
    </details>`;

  function promptHtml(state) {
    const id = state.agencyGroupId;
    const rejected = state.status === "rejected";
    const idBlock = id
      ? `<div class="agency-id-row">
           <code class="agency-id" aria-label="AfterJob Agency Group ID">${esc(id)}</code>
           <button type="button" class="btn btn-primary btn-sm" data-agency-copy="${esc(id)}">${icon("copy", 14)} Copy ID</button>
         </div>`
      : `<div class="agency-id-row"><span class="pill pill-amber">ID coming soon</span>
           <span class="muted small">We're finalising our Google agency registration — this card will show the ID to copy as soon as it's ready.</span></div>`;
    return `
      <div class="card agency-card ${rejected ? "agency-rejected" : ""}">
        <h2>${icon("google", 16)} Add AfterJob to your Google profile</h2>
        ${rejected ? `<div class="agency-note" role="alert"><strong>Not verified yet — it may not be done, or not done correctly.</strong>
          <span>${esc(state.rejectionNote || "We couldn't find AfterJob in the agency account yet. Please try again with the Agency Group ID.")}</span>
          <span>Need help getting it done correctly?</span>
          <a class="btn btn-primary btn-sm agency-help-cta" href="mailto:support@useafterjob.app?subject=${encodeURIComponent("Help adding AfterJob to my Google profile")}">${icon("mail", 14)} Contact AfterJob for help</a>
        </div>` : ""}
        <p class="muted small">Give AfterJob manager access the safe way — with our <strong>Agency Group ID</strong>, never your password.</p>
        ${idBlock}
        <ol class="agency-steps">
          <li><strong>Copy the ID</strong> above.</li>
          <li>Open <strong>Google Business Profile Manager</strong> (business.google.com), pick your business, then <strong>Users / Managers → Add</strong> and choose the agency/group option.</li>
          <li><strong>Paste the ID</strong> and confirm. That lets us manage your reviews and Google posts for you.</li>
          <li>Come back and tap <strong>I've added AfterJob</strong>. We'll check our agency account and confirm — this card stays until it's verified.</li>
        </ol>
        ${id ? verificationFields(state, "agency") : ""}
        <p class="field-hint">${icon("lock", 12)} You stay the owner. We never need your Google password, and you can remove AfterJob's access at any time from the same screen.</p>
        ${id ? `<div class="agency-actions">
          <button type="button" class="btn btn-secondary" data-agency-claim>${icon("check", 15)} I've added AfterJob</button>
        </div>` : ""}
      </div>`;
  }

  function pendingHtml(state) {
    const when = state.claimedAt ? `Submitted ${esc(fmtDate(state.claimedAt))}. ` : "";
    const profile = state.profileName || state.profileLink;
    return `
      <div class="card agency-card agency-pending" aria-live="polite">
        <div class="agency-connected-head">
          <span class="agency-connected-icon agency-pending-icon" aria-hidden="true">${icon("clock", 18)}</span>
          <div class="agency-connected-copy">
            <h2>Checking your access</h2>
            <p class="muted small">${when}You told us you've added AfterJob. We're now checking our Google agency account to confirm it's really there. <strong>Pending — not verified yet.</strong> This card stays here while we check and disappears only after we verify it.${profile ? ` Checking: <strong>${esc(state.profileName || state.profileLink)}</strong>.` : ""}</p>
          </div>
          <span class="pill pill-amber">Pending verification</span>
        </div>
        ${verificationFields(state, "agency-pending")}
        <div class="agency-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-agency-claim>${icon("check", 14)} Update verification details</button>
          <button type="button" class="btn btn-ghost btn-sm" data-agency-reset>Withdraw</button>
        </div>
      </div>`;
  }

  function connectedHtml(state) {
    const when = state.verifiedAt ? ` · verified ${esc(fmtDate(state.verifiedAt))}` : "";
    return `
      <div class="card agency-card agency-connected">
        <div class="agency-connected-head">
          <span class="agency-connected-icon" aria-hidden="true">${icon("check", 18)}</span>
          <div class="agency-connected-copy">
            <h2>AfterJob agency access verified</h2>
            <p class="muted small">Connected${when}. We confirmed AfterJob in our Google agency account. You stay the owner and can remove access in Google at any time.</p>
          </div>
          <span class="pill pill-green">Verified</span>
        </div>
        <div class="agency-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-agency-reset>Not added yet</button>
        </div>
      </div>`;
  }

  function render(el, state) {
    const context = el.dataset.agencyContext || "prompt";
    if (state.status === "verified" && context !== "settings") {
      el.innerHTML = "";
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.innerHTML = state.status === "verified" ? connectedHtml(state)
      : state.status === "pending_verification" ? pendingHtml(state)
      : promptHtml(state);

    const copyBtn = el.querySelector("[data-agency-copy]");
    if (copyBtn) copyBtn.addEventListener("click", () => {
      AJUI.copyText(copyBtn.dataset.agencyCopy);
      AJUI.toast({ kind: "success", title: "Agency Group ID copied", body: "Paste it in Google Business Profile Manager → Users / Managers → Add." });
    });

    const claimBtn = el.querySelector("[data-agency-claim]");
    if (claimBtn) claimBtn.addEventListener("click", async () => {
      const original = claimBtn.innerHTML;
      claimBtn.disabled = true;
      claimBtn.innerHTML = '<span class="spinner spinner-sm"></span> Sending for verification…';
      try {
        const nameInput = el.querySelector('[id$="-profile-name"]');
        const linkInput = el.querySelector('[id$="-profile-link"]');
        const next = await postState({
          action: "claim",
          profileName: nameInput ? nameInput.value.trim() : "",
          profileLink: linkInput ? linkInput.value.trim() : "",
        });
        document.querySelectorAll("[data-agency-card]").forEach((node) => render(node, next));
        AJUI.toast({ kind: "info", title: "Checking your access", body: "We'll verify AfterJob in our Google agency account. This card disappears once confirmed." });
      } catch (e) {
        claimBtn.disabled = false;
        claimBtn.innerHTML = original;
        AJUI.toast({ kind: "error", title: "Could not send for verification", body: e.message });
      }
    });

    const resetBtn = el.querySelector("[data-agency-reset]");
    if (resetBtn) resetBtn.addEventListener("click", async () => {
      const original = resetBtn.textContent;
      resetBtn.disabled = true;
      resetBtn.textContent = "Saving…";
      try {
        const next = await postState({ action: "reset" });
        document.querySelectorAll("[data-agency-card]").forEach((node) => render(node, next));
        AJUI.toast({ kind: "info", title: "Agency prompt restored", body: "Copy the Agency Group ID when you're ready to add AfterJob." });
      } catch (e) {
        resetBtn.disabled = false;
        resetBtn.textContent = original;
        AJUI.toast({ kind: "error", title: "Could not save", body: e.message });
      }
    });
  }

  // Live confirmation: agency state was cached forever, so an admin
  // verify never reached an open dashboard. Re-check (forced) while
  // unverified; on verified, prompt cards empty themselves in render()
  // and Day-0 closes its gate/video via this event. Pending/no-access
  // keep their card + status.
  const shouldPoll = (status) => status !== "verified";
  async function refresh() {
    const state = await fetchState(true);
    const cards = document.querySelectorAll("[data-agency-card]");
    cards.forEach((node) => { node.dataset.ready = "1"; render(node, state); });
    if (state.status === "verified" && lastStatus !== "verified") {
      window.dispatchEvent(new CustomEvent("aj-agency-verified", { detail: state }));
    }
    lastStatus = state.status;
    return state;
  }
  setInterval(() => {
    if (document.hidden || !shouldPoll(lastStatus)) return;
    refresh().catch(() => {});
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && shouldPoll(lastStatus)) refresh().catch(() => {});
  });
  window.addEventListener("focus", () => {
    if (shouldPoll(lastStatus)) refresh().catch(() => {});
  });

  async function hydrate(el) {
    if (el.dataset.ready) return;
    el.dataset.ready = "1";
    const state = await fetchState();
    if (el.isConnected) render(el, state);
  }

  new MutationObserver(() => {
    document.querySelectorAll("[data-agency-card]").forEach(hydrate);
  }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });

  return {
    placeholder: (context = "prompt") => `<div data-agency-card data-agency-context="${esc(context)}"></div>`,
    fetchState,
    refresh,
    shouldPoll,
    // Day-0 gate (js/day0-onboarding.js) reuses the exact claim/reset
    // state machine + API instead of duplicating it.
    postState,
    FALLBACK_AGENCY_GROUP_ID,
  };
})();
