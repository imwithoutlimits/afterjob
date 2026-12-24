/* ============================================================
   AfterJob — Leads, Posts, and "text a review request" views.
   Loaded after app.js. It (1) registers #/app/leads and
   #/app/posts, (2) adds those two items to the app nav, and
   (3) appends the "Text a review request" card to the existing
   Request page — all without editing app.js / views-inbox.js,
   so the diff against the inbox code stays tiny. Fold into
   AJShell directly when convenient.
   ============================================================ */

const AJViewsLeadSaver = (() => {
  "use strict";
  const { esc, icon, relTime, fmtDate, toast } = AJUI;

  const ZONES = [
    ["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"],
    ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"],
    ["Pacific/Honolulu", "Hawaii"],
  ];
  const LEAD_STATUS = {
    engaged: ["Texting", "pill-amber"], qualified: ["Details captured", "pill-green"], handoff: ["Needs a call", "pill-amber"],
    booked: ["Booked", "pill-green"], completed: ["Job done", "pill-green"], lost: ["Lost", ""], opted_out: ["Opted out", "pill-red"],
  };
  const REQ_STATUS = {
    scheduled: ["Scheduled", "pill-amber"], sending: ["Sending", "pill-amber"], sent: ["Sent", "pill-green"],
    failed: ["Failed", "pill-red"], skipped: ["Skipped", ""], opted_out: ["Opted out", "pill-red"],
  };
  const pill = (map, k) => { const [t, c] = map[k] || [k, ""]; return `<span class="pill ${c}">${esc(t)}</span>`; };
  const fmtPhone = (p) => { const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p || ""); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : esc(p || ""); };
  const fail = (e) => toast({ kind: "error", title: "Something went wrong", body: (e && e.message) || "Try again." });
  let timer = null;
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };
  window.addEventListener("hashchange", stopTimer);

  const demoState = (title, line) => `
    <div class="page-head"><div><h1>${title}</h1></div></div>
    <div class="card empty-state"><h3>Available on the live app</h3><p>${line}</p></div>`;

  /* ---------------- Leads ---------------- */
  function automationCard(a, stats) {
    const line = a.twilioNumber
      ? `<span class="ls-line">${icon("phone", 14)} ${fmtPhone(a.twilioNumber)}</span>`
      : `<span class="muted">Not assigned yet — contact support to get your AfterJob line.</span>`;
    const zone = (z) => `<option value="${z[0]}" ${a.timezone === z[0] ? "selected" : ""}>${z[1]}</option>`;
    return `
      <div class="card ls-card">
        <h2>${icon("zap", 15)} Lead Saver &amp; review texts</h2>
        <p class="muted small">Missed calls get an instant text back. After a job, customers get a Google review request. Both use your AfterJob line.</p>
        <div class="ls-stats">
          <div><strong>${stats.leads30}</strong><span>missed-call leads (30d)</span></div>
          <div><strong>${stats.qualified30}</strong><span>with details captured</span></div>
          <div><strong>${stats.requestsSent30}</strong><span>review requests sent</span></div>
        </div>
        <div class="field"><label class="field-label">Your AfterJob line</label>${line}
          <div class="field-hint">Set your phone's "no answer / busy" call forwarding to this number. Customers keep calling your normal number.</div></div>
        ${AJUI.switchHtml("ls-on", a.leadSaverEnabled, "Text back missed calls", { disabled: !a.twilioNumber, hint: "Replies instantly, asks what they need, then texts you the details." })}
        ${AJUI.switchHtml("rr-on", a.reviewRequestsEnabled, "Send review requests by text", { disabled: !a.twilioNumber, hint: "Only to customers you add or mark “Job done”. Everyone is asked; no review gating." })}
        ${AJUI.switchHtml("post-on", a.postsEnabled, "Weekly Google post drafts", { hint: "A fresh draft each week. You approve before anything is posted." })}
        <div class="field-row">
          <div class="field"><label for="ls-mobile">Text lead alerts to</label><input id="ls-mobile" type="tel" placeholder="(704) 555-0199" value="${esc(a.ownerMobile ? fmtPhone(a.ownerMobile) : "")}"></div>
          <div class="field"><label for="ls-delay">Send review request after</label>
            <select id="ls-delay">${[[30, "30 minutes"], [120, "2 hours"], [240, "4 hours"], [1440, "1 day"]].map(([m, l]) => `<option value="${m}" ${Number(a.reviewRequestDelayMin) === m ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="ls-tz">Time zone</label><select id="ls-tz">${ZONES.map(zone).join("")}</select></div>
          <div class="field"><label>Quiet hours (no review texts)</label>
            <div class="ls-quiet"><input id="ls-qs" type="text" value="${esc(a.quietStart)}" aria-label="Quiet hours start"> <span>to</span> <input id="ls-qe" type="text" value="${esc(a.quietEnd)}" aria-label="Quiet hours end"></div></div>
        </div>
        <button type="button" class="btn btn-primary" id="ls-save">Save</button>
      </div>`;
  }

  function leadRow(l) {
    const title = l.name ? `${esc(l.name)} · ${fmtPhone(l.phone)}` : fmtPhone(l.phone);
    const detail = [l.jobType, l.address].filter(Boolean).map(esc).join(" — ") || '<span class="muted">Waiting for their reply…</span>';
    return `
      <div class="card ls-lead" data-lead="${esc(l.id)}">
        <div class="ls-lead-head">
          <div><strong>${title}</strong>${l.urgency === "emergency" ? ' <span class="pill pill-red">Urgent</span>' : ""}
            <div class="ls-lead-detail">${detail}</div></div>
          <div class="ls-lead-meta">${pill(LEAD_STATUS, l.status)}<span class="muted small">${esc(relTime(l.createdAt))}</span></div>
        </div>
        <div class="ls-lead-actions">
          <a class="btn btn-secondary btn-sm" href="tel:${esc(l.phone)}">${icon("phone", 13)} Call</a>
          <button type="button" class="btn btn-ghost btn-sm" data-act="thread">Conversation</button>
          ${["booked", "completed", "lost", "opted_out"].includes(l.status) ? "" : '<button type="button" class="btn btn-ghost btn-sm" data-act="booked">Mark booked</button>'}
          ${["completed", "lost", "opted_out"].includes(l.status) ? "" : '<button type="button" class="btn btn-ghost btn-sm" data-act="completed">Job done → ask for review</button>'}
          ${["completed", "lost", "opted_out"].includes(l.status) ? "" : '<button type="button" class="btn btn-ghost btn-sm" data-act="lost">Lost</button>'}
        </div>
        <div class="ls-thread" hidden></div>
      </div>`;
  }

  function leads() {
    if (!AJLead.live()) return { html: AJShell("leads", demoState("Leads", "Missed-call text-back needs the live backend and a Twilio line. It isn't part of the offline demo.")) };
    const html = AJShell("leads", `
      <div class="page-head"><div><h1>Leads</h1><p class="page-sub">Callers we texted back, and what they told us.</p></div>
        <a class="btn btn-secondary btn-sm" href="#/app/posts">${icon("sparkles", 14)} Google posts</a></div>
      <div id="ls-auto"><div class="card ls-card"><span class="spinner"></span> Loading…</div></div>
      <h2 class="ls-h2">Recent leads</h2>
      <div id="ls-leads"><div class="card empty-state"><span class="spinner"></span></div></div>`);
    return { html, mount(root) {
      let a = null;
      const loadAuto = async () => {
        try {
          const d = await AJLead.automation();
          a = d.automation;
          root.querySelector("#ls-auto").innerHTML = automationCard(a, d.stats);
          wireAuto();
        } catch (e) { root.querySelector("#ls-auto").innerHTML = `<div class="banner banner-warn">Couldn't load settings. ${esc(e.message)}</div>`; }
      };
      const wireAuto = () => {
        const q = (s) => root.querySelector(s);
        q("#ls-save").addEventListener("click", async () => {
          const btn = q("#ls-save"); btn.disabled = true;
          try {
            await AJLead.saveAutomation({
              ownerMobile: q("#ls-mobile").value, timezone: q("#ls-tz").value,
              quietStart: q("#ls-qs").value.trim(), quietEnd: q("#ls-qe").value.trim(),
              reviewRequestDelayMin: Number(q("#ls-delay").value),
              leadSaverEnabled: q("#ls-on").checked, reviewRequestsEnabled: q("#rr-on").checked, postsEnabled: q("#post-on").checked,
            });
            toast({ kind: "success", title: "Saved" });
            await loadAuto();
          } catch (e) { fail(e); } finally { btn.disabled = false; }
        });
      };
      const loadLeads = async () => {
        try {
          const d = await AJLead.leads();
          const host = root.querySelector("#ls-leads");
          if (!host) return;
          const openIds = new Set([...host.querySelectorAll(".ls-thread:not([hidden])")].map((n) => n.closest("[data-lead]").dataset.lead));
          host.innerHTML = d.leads.length ? d.leads.map(leadRow).join("")
            : `<div class="card empty-state"><h3>No leads yet</h3><p>When a call goes unanswered it will show up here within seconds.</p></div>`;
          openIds.forEach((id) => { const el = host.querySelector(`[data-lead="${CSS.escape(id)}"] [data-act="thread"]`); if (el) el.click(); });
        } catch (e) { /* keep the previous list on a transient error */ }
      };
      root.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("[data-act]");
        const card = ev.target.closest("[data-lead]");
        if (!btn || !card) return;
        const id = card.dataset.lead, act = btn.dataset.act;
        if (act === "thread") {
          const box = card.querySelector(".ls-thread");
          if (!box.hidden) { box.hidden = true; return; }
          try {
            const d = await AJLead.lead(id);
            box.innerHTML = d.messages.length ? d.messages.map((m) => `<div class="ls-msg ls-${m.direction}">${esc(m.body)}</div>`).join("") : '<span class="muted small">No messages.</span>';
            box.hidden = false;
          } catch (e) { fail(e); }
          return;
        }
        try {
          const r = await AJLead.setLeadStatus(id, act);
          if (act === "completed") {
            toast(r.review && r.review.scheduled
              ? { kind: "success", title: "Review request scheduled", body: "It will go out after your delay, outside quiet hours." }
              : { kind: "info", title: "Marked as done", body: (r.review && r.review.reason) || "No review request was queued." });
          }
          loadLeads();
        } catch (e) { fail(e); }
      });
      loadAuto(); loadLeads();
      stopTimer(); timer = setInterval(loadLeads, 30000);
    } };
  }

  /* ---------------- Posts ---------------- */
  const KIND = { tip: "Seasonal tip", spotlight: "Service spotlight", testimonial: "Customer quote" };

  function postCard(p, gbp) {
    const editable = p.status === "draft" || p.status === "approved";
    const actions = p.status === "posted" ? '<span class="pill pill-green">Posted</span>'
      : p.status === "approved"
        ? `<button type="button" class="btn btn-primary btn-sm" data-act="copy">${icon("copy", 13)} Copy post</button>
           <button type="button" class="btn btn-secondary btn-sm" data-act="posted">I posted it</button>
           ${p.error ? `<span class="muted small">Couldn't auto-post (${esc(p.error)}).</span>` : ""}`
        : `<button type="button" class="btn btn-primary btn-sm" data-act="approve">${gbp.posting && gbp.connected ? "Approve &amp; post" : "Approve"}</button>`;
    return `
      <div class="card ls-post" data-post="${esc(p.id)}">
        <div class="ls-lead-head"><strong>${esc(KIND[p.kind] || "Post")}</strong>${pill({ draft: ["Draft", "pill-amber"], approved: ["Approved", "pill-green"], posted: ["Posted", "pill-green"] }, p.status)}</div>
        <textarea rows="7" ${editable ? "" : "readonly"} aria-label="Post text">${esc(p.body)}</textarea>
        <div class="muted small post-save-state" data-save-state>${icon("check", 12)} Saved to your account${p.updatedAt ? " · " + esc(fmtDate(p.updatedAt)) : ""} — still here after you log out and back in.</div>
        <div class="ls-lead-actions">${actions}
          ${editable ? '<button type="button" class="btn btn-ghost btn-sm" data-act="save">Save edits</button><button type="button" class="btn btn-ghost btn-sm" data-act="dismiss">Dismiss</button>' : ""}</div>
      </div>`;
  }

  function posts() {
    if (!AJLead.live()) return { html: AJShell("posts", demoState("Google posts", "Post drafts are generated by the live backend. They aren't part of the offline demo.")) };
    const html = AJShell("posts", `
      <div class="page-head"><div><h1>Google posts</h1><p class="page-sub">Drafts for your Business Profile. Nothing is ever posted without your approval.</p></div>
        <div class="ls-gen"><select id="gen-kind" aria-label="Post type"><option value="">Surprise me</option><option value="tip">Seasonal tip</option><option value="spotlight">Service spotlight</option><option value="testimonial">Customer quote</option></select>
        <button type="button" class="btn btn-primary btn-sm" id="gen">${icon("sparkles", 14)} Generate draft</button></div></div>
      <div id="post-note"></div>
      <div id="post-list"><div class="card empty-state"><span class="spinner"></span></div></div>`);
    return { html, mount(root) {
      let gbp = { posting: false, connected: false };
      const load = async () => {
        try {
          const [p, a] = await Promise.all([AJLead.posts(), AJLead.automation()]);
          gbp = a.gbp;
          root.querySelector("#post-note").innerHTML = gbp.posting && gbp.connected ? ""
            : `<div class="banner banner-warn">Publishing from AfterJob turns on once Google is connected. Until then, approve a draft, copy it, and paste it into your Business Profile.</div>`;
          root.querySelector("#post-list").innerHTML = p.posts.length ? p.posts.map((x) => postCard(x, gbp)).join("")
            : `<div class="card empty-state"><h3>No drafts yet</h3><p>Generate one now, or turn on weekly drafts in Leads settings.</p></div>`;
        } catch (e) { root.querySelector("#post-list").innerHTML = `<div class="banner banner-warn">${esc(e.message)}</div>`; }
      };
      root.querySelector("#gen").addEventListener("click", async (ev) => {
        const b = ev.currentTarget; b.disabled = true;
        try { await AJLead.generatePost(root.querySelector("#gen-kind").value); await load(); }
        catch (e) { fail(e); } finally { b.disabled = false; }
      });
      root.addEventListener("click", async (ev) => {
        const btn = ev.target.closest("[data-act]"); const card = ev.target.closest("[data-post]");
        if (!btn || !card || card.closest("#post-list") === null) return;
        const id = card.dataset.post, act = btn.dataset.act, text = card.querySelector("textarea").value;
        try {
          if (act === "save") {
            const r = await AJLead.savePost(id, text);
            const line = card.querySelector("[data-save-state]");
            if (line) line.innerHTML = `${icon("check", 12)} Saved to your account${r.post && r.post.updatedAt ? " · " + esc(fmtDate(r.post.updatedAt)) : ""} — still here after you log out and back in.`;
            toast({ kind: "success", title: "Saved to your account", body: "Stored on the server — it will still be here when you log back in." });
          }
          else if (act === "dismiss") { await AJLead.dismissPost(id); await load(); }
          else if (act === "approve") {
            const r = await AJLead.approvePost(id, text);
            toast(r.status === "posted" ? { kind: "success", title: "Posted to Google" }
              : { kind: "success", title: "Approved", body: "Copy it into your Business Profile." });
            await load();
          } else if (act === "copy") { AJUI.copyText(text); toast({ kind: "success", title: "Copied" }); }
          else if (act === "posted") { await AJLead.markPosted(id); await load(); }
        } catch (e) { fail(e); }
      });
      root.addEventListener("input", (ev) => {
        const card = ev.target.closest && ev.target.closest("[data-post]");
        if (!card || ev.target.tagName !== "TEXTAREA") return;
        const line = card.querySelector("[data-save-state]");
        if (line) line.textContent = "Unsaved changes — tap Save edits to store them on your account.";
      });
      load();
    } };
  }

  /* ---------------- "Text a review request" card on the Request page ---------------- */
  function requestCardHtml() {
    return `
      <div class="card request-card" id="ls-send-card" data-ls-send>
        <h2>${icon("message", 15)} Text a review request</h2>
        <p class="muted">One customer per line: <code>Name, phone</code>. We text each one your review link after your delay, outside quiet hours. Settings live under <a href="#/app/leads">Leads</a>.</p>
        <form id="ls-send-form">
          <div class="field"><textarea id="ls-entries" rows="4" placeholder="Dana Reyes, (704) 555-0123"></textarea></div>
          <label class="ls-consent"><input type="checkbox" id="ls-consent"> These customers gave us their mobile number for service updates, and I understand each text includes “Reply STOP to opt out”.</label>
          <div class="request-actions"><button type="submit" class="btn btn-primary">Schedule texts</button></div>
        </form>
        <div id="ls-send-result"></div>
        <h3 class="ls-h2">Recent requests</h3>
        <div id="ls-recent" class="muted small">Loading…</div>
      </div>`;
  }

  async function hydrateRequestCard(card) {
    if (card.dataset.ready) return;
    card.dataset.ready = "1";
    const recent = card.querySelector("#ls-recent");
    const load = async () => {
      try {
        const d = await AJLead.requests();
        recent.innerHTML = d.requests.length
          ? `<div class="ls-reqs">${d.requests.map((r) => `<div class="ls-req"><span>${esc(r.name || r.phone)}</span><span class="muted small">${esc(r.phone)}</span>${pill(REQ_STATUS, r.status)}</div>`).join("")}</div>`
          : "Nothing sent yet.";
      } catch (e) { recent.textContent = ""; }
    };
    card.querySelector("#ls-send-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const lines = card.querySelector("#ls-entries").value.split("\n").map((s) => s.trim()).filter(Boolean);
      const entries = lines.map((l) => { const i = l.lastIndexOf(","); return i < 0 ? { name: "", phone: l } : { name: l.slice(0, i).trim(), phone: l.slice(i + 1).trim() }; });
      const out = card.querySelector("#ls-send-result");
      try {
        const d = await AJLead.sendRequests(entries, card.querySelector("#ls-consent").checked);
        const ok = d.results.filter((r) => r.scheduled).length;
        const bad = d.results.filter((r) => !r.scheduled);
        out.innerHTML = `<div class="banner ${bad.length ? "banner-warn" : ""}">${ok} scheduled.${bad.length ? " " + bad.map((r) => `${esc(r.name)}: ${esc(r.reason)}`).join("; ") : ""}</div>`;
        if (ok) card.querySelector("#ls-entries").value = "";
        load();
      } catch (e) { out.innerHTML = `<div class="form-error">${esc(e.message)}</div>`; }
    });
    load();
  }

  /* Hydrate the card whenever the Request page renders. */
  new MutationObserver(() => {
    const c = document.querySelector("[data-ls-send]");
    if (c) hydrateRequestCard(c);
  }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });

  /* ---------------- shell extension ---------------- */
  const baseShell = window.AJShell;
  window.AJShell = function (active, contentHtml) {
    const live = AJLead.live();
    let content = contentHtml;
    if (live && active === "request") {
      content = content
        .replace("no automated texts go out from AfterJob in the MVP.", "or let AfterJob text it for you below.")
        .replace(/(<div class="card request-card">\s*<h2>Suggested messages)/, requestCardHtml() + "$1");
    }
    let html = baseShell(active, content);
    if (live) {
      const nav = (id, href, ic, label) => `<a class="nav-item ${active === id ? "active" : ""}" href="#/${href}">${icon(ic, 17)} <span>${label}</span></a>`;
      html = html.replace(/<a class="nav-item[^"]*" href="#\/app\/settings">/g,
        (m) => nav("leads", "app/leads", "phone", "Leads") + nav("posts", "app/posts", "sparkles", "Posts") + m);
    }
    return html;
  };

  AJRouter.register("app/leads", leads);
  AJRouter.register("app/posts", posts);

  return { leads, posts };
})();
