/* Theme toggle + landing simulator. Presentation only: no API calls, no writes to app data. */
(() => {
  "use strict";
  const HEALTH = ["dental", "medspa", "chiro"];
  const TABS = ["Missed call", "2★ review", "Job done"];
  const state = { tab: 0, ind: "hvac", variant: 0, done: false, editing: false, text: null };
  const esc = (s) => AJUI.esc(String(s));

  function toggle() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-ghost btn-sm aj-theme";
    const paint = () => (b.textContent = document.documentElement.dataset.theme === "dark" ? "Light" : "Dark");
    b.setAttribute("aria-label", "Switch color theme");
    b.onclick = () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("afterjob.theme", next); } catch (e) {}
      document.querySelectorAll(".aj-theme").forEach((x) => (x.textContent = next === "dark" ? "Light" : "Dark"));
    };
    paint();
    return b;
  }

  function scene() {
    const i = AJIndustries.get(state.ind);
    const co = i.sampleCompany, job = i.jobNoun;
    const low = i.seeds.find((s) => s.rating <= 2) || i.seeds.find((s) => s.rating === 3) || i.seeds[0];
    const health = HEALTH.includes(state.ind);
    if (state.tab === 0) return {
      context: "Missed call. Sample text-back:",
      draft: [`Hi, this is ${co}. Sorry we missed your call. What can we help with, and when is a good time to reach you?`,
              `${co} here. We couldn't pick up just now. Reply with what you need and we'll call you back.`],
      note: "Lead card: new caller, waiting for details."
    };
    if (state.tab === 1) return {
      context: `${low.author}, ${low.rating}★: “${low.text}”`,
      draft: health
        ? [`Thank you for the feedback. Privacy rules limit what we can discuss here, but we take concerns seriously. Please call our office so we can talk directly. ${co}`,
           `We appreciate you raising this. We can't discuss details publicly. Please contact our office directly. ${co}`]
        : [`We're sorry to hear this. That isn't the experience we want anyone to have. Please call us so we can go over what happened with your ${job}. ${co}`,
           `Thank you for telling us. We'd like to understand what went wrong with your ${job}. Please call us directly. ${co}`],
      note: "Draft only. You review it before it goes anywhere."
    };
    return {
      context: "Job complete. Sample review request:",
      draft: i.requestMsgs(co, "[your review link]"),
      note: "Repeat requests within 60 days are skipped."
    };
  }

  function draw(el, focus) {
    const s = scene();
    const draft = state.text ?? s.draft[state.variant % s.draft.length];
    el.innerHTML = `
      <div class="aj-tabs" role="group" aria-label="Scenario"><span class="aj-pill" style="transform:translateX(${el.dataset.from * 100}%)"></span>
        ${TABS.map((t, n) => `<button type="button" data-tab="${n}" aria-pressed="${n === state.tab}">${t}</button>`).join("")}</div>
      <select aria-label="Industry">${AJIndustries.all().map((i) => `<option value="${i.id}" ${i.id === state.ind ? "selected" : ""}>${esc(i.label)}</option>`).join("")}</select>
      <p class="aj-bubble">${esc(s.context)}</p>
      ${state.editing ? `<textarea aria-label="Edit draft" rows="5">${esc(draft)}</textarea>` : `<p class="aj-bubble out">${esc(draft)}</p>`}
      <p class="small muted" role="status">${state.done ? "Approved in this preview. Nothing was sent." : esc(s.note)}</p>
      <div class="aj-actions">
        <button type="button" class="btn btn-primary btn-sm" data-act="ok" ${state.done ? "disabled" : ""}>Approve</button>
        <button type="button" class="btn btn-secondary btn-sm" data-act="edit">${state.editing ? "Save edit" : "Edit"}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="regen">Another draft</button>
      </div><p class="small muted">Interactive preview with sample data.</p>`;
    const pill = el.querySelector(".aj-pill");
    pill.getBoundingClientRect();
    pill.style.transform = `translateX(${state.tab * 100}%)`;
    el.dataset.from = state.tab;
    el.querySelector("select").onchange = (e) => { Object.assign(state, { ind: e.target.value, done: false, editing: false, text: null }); draw(el, "select"); };
    el.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { Object.assign(state, { tab: +b.dataset.tab, done: false, editing: false, text: null, variant: 0 }); draw(el, `[data-tab="${state.tab}"]`); }));
    el.querySelectorAll("[data-act]").forEach((b) => (b.onclick = () => {
      const a = b.dataset.act, box = el.querySelector("textarea");
      if (box) state.text = box.value;
      if (a === "ok") { state.done = true; state.editing = false; }
      if (a === "edit") { state.editing = !state.editing; state.done = false; }
      if (a === "regen") Object.assign(state, { variant: state.variant + 1, text: null, done: false, editing: false });
      draw(el, a === "ok" ? '[data-act="edit"]' : `[data-act="${a}"]`);
    }));
    if (focus) el.querySelector(focus).focus({ preventScroll: true });
  }

  function enhance() {
    const mock = document.querySelector(".hero-mock:not([data-aj])");
    if (mock) {
      mock.dataset.aj = "1";
      mock.removeAttribute("aria-hidden");
      mock.innerHTML = '<div class="aj-sim"></div>';
      const el = mock.firstChild;
      el.dataset.from = state.tab;
      draw(el);
    }
    document.querySelectorAll(".pub-links, .sidebar-foot, .topbar").forEach((h) => { if (!h.querySelector(".aj-theme")) h.appendChild(toggle()); });
  }
  function menu() {
    const nav = document.querySelector(".pub-nav");
    const links = nav && nav.querySelector(".pub-links");
    if (!links || links.querySelector(".aj-menu")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-secondary btn-sm aj-menu";
    b.textContent = "Menu";
    b.setAttribute("aria-expanded", "false");
    const set = (open) => { nav.classList.toggle("aj-open", open); b.setAttribute("aria-expanded", open); b.textContent = open ? "Close" : "Menu"; };
    b.onclick = () => set(!nav.classList.contains("aj-open"));
    nav.addEventListener("keydown", (e) => { if (e.key === "Escape") { set(false); b.focus(); } });
    links.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    links.appendChild(b);
  }
  new MutationObserver(() => menu()).observe(document.getElementById("app"), { childList: true, subtree: true });
  menu();
  new MutationObserver(enhance).observe(document.getElementById("app"), { childList: true, subtree: true });
  enhance();
})();
