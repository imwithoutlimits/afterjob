/* ============================================================
   AfterJob — Google Agency Group ID card (all users, persistent).
   Placed on Inbox, Settings → Integrations, and onboarding
   Connect Google via <div data-agency-card></div> placeholders.
   ID comes from GET /api/agency-id (admin-set or Worker var);
   unset -> graceful "ID coming soon", no dead copy button.
   ============================================================ */

const AJAgency = (() => {
  "use strict";
  const { esc, icon } = AJUI;
  let cached; // undefined = not fetched, null = unset, string = ID

  async function fetchId() {
    if (cached !== undefined) return cached;
    try {
      const res = await fetch("/api/agency-id", { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      cached = data.agencyGroupId || null;
    } catch {
      cached = null;
    }
    return cached;
  }

  function cardHtml(id) {
    const idBlock = id
      ? `<div class="agency-id-row">
           <code class="agency-id" aria-label="AfterJob Agency Group ID">${esc(id)}</code>
           <button type="button" class="btn btn-primary btn-sm" data-agency-copy="${esc(id)}">${icon("copy", 14)} Copy ID</button>
         </div>`
      : `<div class="agency-id-row"><span class="pill pill-amber">ID coming soon</span>
           <span class="muted small">We're finalising our Google agency registration — this card will show the ID to copy as soon as it's ready.</span></div>`;
    return `
      <div class="card agency-card">
        <h2>${icon("google", 16)} Add AfterJob to your Google profile</h2>
        <p class="muted small">Give AfterJob manager access the safe way — with our <strong>Agency Group ID</strong>, never your password.</p>
        ${idBlock}
        <ol class="agency-steps">
          <li><strong>Copy the ID</strong> above.</li>
          <li>Open <strong>Google Business Profile Manager</strong> (business.google.com), pick your business, then <strong>Users / Managers → Add</strong> and choose the agency/group option.</li>
          <li><strong>Paste the ID</strong> and confirm. That lets us manage your reviews and Google posts for you.</li>
        </ol>
        <p class="field-hint">${icon("lock", 12)} You stay the owner. We never need your Google password, and you can remove AfterJob's access at any time from the same screen.</p>
      </div>`;
  }

  async function hydrate(el) {
    if (el.dataset.ready) return;
    el.dataset.ready = "1";
    el.innerHTML = cardHtml(null).replace("ID coming soon", "Loading ID…");
    const id = await fetchId();
    el.innerHTML = cardHtml(id);
    const btn = el.querySelector("[data-agency-copy]");
    if (btn) {
      btn.addEventListener("click", () => {
        AJUI.copyText(btn.dataset.agencyCopy);
        AJUI.toast({ kind: "success", title: "Agency Group ID copied", body: "Paste it in Google Business Profile Manager → Users / Managers → Add." });
      });
    }
  }

  new MutationObserver(() => {
    document.querySelectorAll("[data-agency-card]").forEach(hydrate);
  }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });

  return { placeholder: () => `<div data-agency-card></div>`, fetchId };
})();
