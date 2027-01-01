/* ============================================================
   AfterJob — Admin dashboard (#/app/admin), owner only.
   Nav entry renders only for the admin email; the real gate is
   server-side (/api/admin/* returns 403 for anyone else).
   ============================================================ */

const AJViewsAdmin = (() => {
  "use strict";
  const { esc, icon, fmtDate, relTime, toast } = AJUI;
  const ADMIN_EMAIL = "buildingsaasapps@gmail.com";
  const isAdmin = () =>
    AJStore.getMode() === "live" &&
    String((AJStore.state.user || {}).email || "").trim().toLowerCase() === ADMIN_EMAIL;

  const PLAN_LABEL = {
    "founding-499": "Founding $499/yr1 → $59/mo",
    "founding-starter": "Founding Starter $29 (legacy)", "founding-pro": "Founding Pro $49 (legacy)",
    "lifetime-pro": "Lifetime $999", starter: "Starter $49", pro: "Pro $99",
    growth: "Growth $199", "starter-annual": "Starter annual", "pro-annual": "Pro annual",
    "growth-annual": "Growth annual",
  };
  const statusPill = (s) => {
    const v = String(s || "trial").toLowerCase();
    const cls = v === "active" || v === "lifetime" ? "pill-green"
      : v === "trialing" || v === "trial" ? "pill-amber"
      : v.includes("cancel") || v === "past_due" ? "pill-red" : "";
    return `<span class="pill ${cls}">${esc(v.replace(/_/g, " "))}</span>`;
  };
  const planText = (m) => {
    const b = m.business;
    if (!b) return "No business yet";
    if (b.foundingLifetime) return "Lifetime $999";
    return PLAN_LABEL[b.planKey] || (b.plan === "trial" ? "Trial" : esc(b.plan || "—"));
  };

  const agencyPill = (a) => {
    const status = (a && a.status) || "not_added";
    if (status === "verified") return `<span class="pill pill-green">Verified</span><span class="muted small block">${esc(fmtDate(a.verifiedAt))}</span>`;
    if (status === "pending_verification") return `<span class="pill pill-amber">Pending</span><span class="muted small block">Claimed ${esc(fmtDate(a.claimedAt))}</span>`;
    if (status === "rejected") return `<span class="pill pill-red">Rejected</span><span class="muted small block">${esc(fmtDate(a.rejectedAt))}</span>`;
    return '<span class="pill">Not added</span>';
  };

  function admin() {
    if (!isAdmin()) {
      return { html: AJShell("admin", `<div class="page-head"><div><h1>Admin</h1></div></div>
        <div class="card empty-state"><h3>Not available</h3><p>This area is for the AfterJob owner account only.</p></div>`) };
    }
    const html = AJShell("admin", `
      <div class="page-head"><div><h1>Admin</h1>
        <p class="page-sub">Members, plans and founding spots across AfterJob. Owner account only.</p></div></div>
      <div class="admin-totals" id="admin-totals"><div class="card empty-state"><span class="spinner"></span></div></div>
      <div class="card admin-tools" style="grid-template-columns:1fr auto;align-items:end">
        <div class="field"><label for="admin-agency-id">Google Agency Group ID (shown to every owner)</label>
          <input id="admin-agency-id" type="text" inputmode="numeric" maxlength="12" placeholder="10-digit ID — leave unset to show 'ID coming soon'" autocomplete="off"></div>
        <button type="button" class="btn btn-primary" id="admin-agency-save">Save ID</button>
      </div>
      <div class="card admin-tools">
        <div class="field"><label for="admin-q">Search members</label>
          <input id="admin-q" type="search" placeholder="Email, name, business, city…" autocomplete="off"></div>
        <div class="field"><label for="admin-status">Filter</label>
          <select id="admin-status" aria-label="Filter members">
            <option value="all">All members</option><option value="active">Active</option>
            <option value="trialing">Trialing</option><option value="cancelled">Cancelled</option>
            <option value="founding">Founding</option><option value="lifetime">Lifetime</option>
            <option value="agency-pending">Agency pending verification</option>
            <option value="agency-added">Agency verified</option>
            <option value="agency-rejected">Agency rejected</option>
            <option value="agency-not-added">Agency not added</option>
          </select></div>
      </div>
      <div id="admin-list"><div class="card empty-state"><span class="spinner"></span></div></div>`);

    return { html, mount(root) {
      let members = [];
      const listEl = root.querySelector("#admin-list");
      const totalsEl = root.querySelector("#admin-totals");

      const renderTotals = (t) => {
        const cell = (n, label) => `<div class="card admin-stat"><strong>${esc(n)}</strong><span>${esc(label)}</span></div>`;
        totalsEl.innerHTML =
          cell(t.users, "Users") + cell(t.businesses, "Businesses") +
          cell(t.active, "Active") + cell(t.trialing, "Trialing") +
          cell(t.cancelled, "Cancelled") +
          cell(`${t.founding}/${t.foundingSpotsTotal}`, "Founding spots") +
          cell(`${t.lifetime}/${t.lifetimeSpotsTotal}`, "Lifetime spots") +
          cell(t.agencyPending ?? 0, "Agency pending") +
          cell(t.agencyAdded ?? 0, "Agency verified") +
          cell(t.agencyRejected ?? 0, "Agency rejected") +
          cell(t.agencyNotAdded ?? 0, "Agency not added");
      };

      const renderList = () => {
        if (!members.length) {
          listEl.innerHTML = `<div class="card empty-state"><h3>No members match</h3><p>Try a different search or filter.</p></div>`;
          return;
        }
        listEl.innerHTML = `<div class="card admin-table-card"><table class="admin-table">
          <thead><tr><th>Member</th><th>Business</th><th>Plan</th><th>Status</th><th>Agency</th><th>Joined</th><th>Last session</th></tr></thead>
          <tbody>${members.map((m, i) => `<tr data-member="${i}" tabindex="0" role="button" aria-label="View ${esc(m.email)}">
            <td><strong>${esc(m.name || "—")}</strong><span class="muted small block">${esc(m.email)}</span></td>
            <td>${m.business ? `<strong>${esc(m.business.company || "—")}</strong><span class="muted small block">${esc(m.business.industryLabel || m.business.industry || "")}${m.business.city ? " · " + esc(m.business.city) : ""}</span>` : '<span class="muted">No business yet</span>'}</td>
            <td>${esc(planText(m))}</td>
            <td>${m.business ? statusPill(m.business.billingStatus) : "—"}</td>
            <td>${m.business ? agencyPill(m.business.agency) : "—"}</td>
            <td class="muted small">${esc(fmtDate(m.createdAt))}</td>
            <td class="muted small">${m.lastSessionAt ? esc(relTime(m.lastSessionAt)) : "Never"}</td>
          </tr>`).join("")}</tbody></table></div>`;
      };

      const load = async () => {
        const q = root.querySelector("#admin-q").value.trim();
        const status = root.querySelector("#admin-status").value;
        try {
          const res = await fetch(`/api/admin/members?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`,
            { credentials: "include" });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
          members = data.members || [];
          const idInput = root.querySelector("#admin-agency-id");
          if (idInput && document.activeElement !== idInput) idInput.value = data.agencyGroupId || "";
          renderTotals(data.totals);
          renderList();
        } catch (e) {
          listEl.innerHTML = `<div class="banner banner-warn">${esc(e.message)}</div>`;
        }
      };

      root.querySelector("#admin-agency-save").addEventListener("click", async (ev) => {
        const btn = ev.currentTarget; btn.disabled = true;
        try {
          const res = await fetch("/api/admin/config", {
            method: "POST", credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ agencyGroupId: root.querySelector("#admin-agency-id").value }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
          toast({ kind: "success", title: "Agency Group ID saved", body: "Owners now see " + data.agencyGroupId + " on their Agency card." });
        } catch (e) { toast({ kind: "error", title: "Could not save ID", body: e.message }); }
        finally { btn.disabled = false; }
      });

      let debounce = null;
      root.querySelector("#admin-q").addEventListener("input", () => {
        clearTimeout(debounce); debounce = setTimeout(load, 300);
      });
      root.querySelector("#admin-status").addEventListener("change", load);

      const openDetail = (m) => {
        const b = m.business || {};
        const row = (k, v) => `<div class="admin-detail-row"><span class="muted small">${esc(k)}</span><strong>${esc(v == null || v === "" ? "—" : v)}</strong></div>`;
        const dlg = AJUI.modal(`
          <h3 class="modal-title">${esc(m.name || m.email)}</h3>
          <div class="admin-detail">
            ${row("Email", m.email)}${row("Email verified", m.emailVerified ? "Yes" : "No")}
            ${row("Joined", fmtDate(m.createdAt))}
            ${row("Last session", m.lastSessionAt ? fmtDate(m.lastSessionAt) : "Never")}
            ${row("Business", b.company)}${row("Industry", b.industryLabel || b.industry)}
            ${row("City", b.city)}${row("Plan", planText(m))}
            ${row("Billing status", b.billingStatus)}
            ${row("Price", b.priceCents != null ? "$" + (b.priceCents / 100).toFixed(2) : null)}
            ${row("Trial ends", b.trialEndsAt ? fmtDate(b.trialEndsAt) : null)}
            ${row("Period ends", b.currentPeriodEndAt ? fmtDate(b.currentPeriodEndAt) : null)}
            ${row("Onboarding", b.onboardingComplete ? "Complete" : "Not finished")}
            ${row("Google", b.googleStatus)}
            ${row("Agency status", (b.agency && b.agency.status || "not_added").replace(/_/g, " "))}
            ${row("Agency claimed", b.agency && b.agency.claimedAt ? fmtDate(b.agency.claimedAt) : null)}
            ${row("Agency verified", b.agency && b.agency.verifiedAt ? fmtDate(b.agency.verifiedAt) : null)}
            ${row("Agency rejected", b.agency && b.agency.rejectedAt ? fmtDate(b.agency.rejectedAt) : null)}
            ${row("Rejection note", b.agency && b.agency.rejectionNote)}
            ${row("GBP profile name", (b.agency && b.agency.profileName) || b.googleLocationName)}
            ${row("Reviewed by", b.agency && b.agency.reviewedBy)}
            ${row("Reviewed at", b.agency && b.agency.reviewedAt ? fmtDate(b.agency.reviewedAt) : null)}
          </div>
          ${b.agency && b.agency.status === "pending_verification" ? `
            <div class="admin-agency-review">
              <h4>Agency verification queue</h4>
              <p class="muted small">Check this business in the Google agency account, then verify only if AfterJob is genuinely there.</p>
              ${(b.agency.profileLink || b.googleReviewLink) ? `<p><a href="${esc(b.agency.profileLink || b.googleReviewLink)}" target="_blank" rel="noopener noreferrer">Open Google profile / review link</a></p>` : ""}
              <div class="field"><label for="admin-agency-note">Rejection note (shown to owner if rejected)</label>
                <textarea id="admin-agency-note" rows="3" maxlength="500" placeholder="It looks like AfterJob has not been added yet, or it was not added correctly…"></textarea></div>
              <div class="agency-actions">
                <button type="button" class="btn btn-primary" id="admin-agency-verify">${icon("check", 15)} Verify agency access</button>
                <button type="button" class="btn btn-secondary" id="admin-agency-reject">Reject</button>
              </div>
            </div>` : ""}
          <div class="modal-actions"><button type="button" class="btn btn-primary" id="admin-detail-close">Close</button></div>`);
        dlg.el.querySelector("#admin-detail-close").addEventListener("click", dlg.close);
        const review = async (action) => {
          const verifyBtn = dlg.el.querySelector("#admin-agency-verify");
          const rejectBtn = dlg.el.querySelector("#admin-agency-reject");
          if (verifyBtn) verifyBtn.disabled = true;
          if (rejectBtn) rejectBtn.disabled = true;
          try {
            const res = await fetch("/api/admin/agency/review", {
              method: "POST", credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                businessId: b.id, action,
                note: (dlg.el.querySelector("#admin-agency-note") || {}).value || "",
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
            toast({ kind: "success", title: action === "verify" ? "Agency access verified" : "Agency claim rejected",
              body: action === "verify" ? "The owner's prompt will now disappear." : "The prompt returns to the owner with your note." });
            dlg.close();
            await load();
          } catch (e) {
            toast({ kind: "error", title: "Review failed", body: e.message });
            if (verifyBtn) verifyBtn.disabled = false;
            if (rejectBtn) rejectBtn.disabled = false;
          }
        };
        const verifyBtn = dlg.el.querySelector("#admin-agency-verify");
        const rejectBtn = dlg.el.querySelector("#admin-agency-reject");
        if (verifyBtn) verifyBtn.addEventListener("click", () => review("verify"));
        if (rejectBtn) rejectBtn.addEventListener("click", () => review("reject"));
      };
      listEl.addEventListener("click", (ev) => {
        const tr = ev.target.closest("[data-member]");
        if (tr) openDetail(members[Number(tr.dataset.member)]);
      });
      listEl.addEventListener("keydown", (ev) => {
        const tr = ev.target.closest("[data-member]");
        if (tr && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); openDetail(members[Number(tr.dataset.member)]); }
      });

      load().catch(() => toast({ kind: "error", title: "Admin failed to load" }));
    } };
  }

  AJRouter.register("app/admin", admin);
  return { admin, isAdmin };
})();
