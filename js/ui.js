/* ============================================================
   AfterJob — UI kit: icons, stars, toasts, modals, helpers
   ============================================================ */

const AJUI = (() => {
  "use strict";

  /* ---------- tiny inline SVG icons (stroke style) ---------- */
  const STROKE = {
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    "volume-x": '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    dollar: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><line x1="12" y1="18" x2="12" y2="22"/>',
    // industry icons (multi-industry catalog, js/industries.js)
    thermometer: '<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>',
    droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    sun: '<circle cx="12" cy="12" r="4"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.78" y2="4.22"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    bug: '<rect x="8" y="6" width="8" height="14" rx="4"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="8" y1="10" x2="3" y2="8"/><line x1="16" y1="10" x2="21" y2="8"/><line x1="8" y1="14" x2="3" y2="14"/><line x1="16" y1="14" x2="21" y2="14"/><line x1="8" y1="18" x2="4" y2="20"/><line x1="16" y1="18" x2="20" y2="20"/>',
    sparkles: '<path d="M12 3l1.9 5.2a2 2 0 0 0 1.2 1.2L20 11.3l-4.9 1.9a2 2 0 0 0-1.2 1.2L12 19.6l-1.9-5.2a2 2 0 0 0-1.2-1.2L4 11.3l4.9-1.9a2 2 0 0 0 1.2-1.2z"/><path d="M19 17v4"/><path d="M17 19h4"/><path d="M5 2v4"/><path d="M3 4h4"/>',
    paint: '<rect x="3" y="3" width="14" height="7" rx="1.5"/><line x1="17" y1="6.5" x2="21" y2="6.5"/><line x1="21" y1="6.5" x2="21" y2="10"/><line x1="21" y1="10" x2="12" y2="10"/><line x1="12" y1="10" x2="12" y2="14"/><rect x="10" y="14" width="4" height="7" rx="1"/>',
    tooth: '<path d="M12 5.5c2-2 5.5-2.2 7 .5 1.2 2.2.5 4.5-.3 6.5-.7 1.8-1 4.2-1.4 6.3-.2 1.3-1 2.2-1.8 1.7-.9-.6-1.2-2.3-1.5-4-.3-1.6-.6-3-2-3s-1.7 1.4-2 3c-.3 1.7-.6 3.4-1.5 4-.8.5-1.6-.4-1.8-1.7-.4-2.1-.7-4.5-1.4-6.3C4.5 10.5 3.8 8.2 5 6c1.5-2.7 5-2.5 7-.5z"/>',
    flower: '<circle cx="12" cy="12" r="2.6"/><path d="M12 9.4c0-3 .5-5.4 2.4-6.6 1.6-1 3.6-.2 3.6 1.8 0 2.4-2.6 3.7-6 4.8zM14.6 12c3 0 5.4.5 6.6 2.4 1 1.6.2 3.6-1.8 3.6-2.4 0-3.7-2.6-4.8-6zM12 14.6c0 3-.5 5.4-2.4 6.6-1.6 1-3.6.2-3.6-1.8 0-2.4 2.6-3.7 6-4.8zM9.4 12c-3 0-5.4-.5-6.6-2.4-1-1.6-.2-3.6 1.8-3.6 2.4 0 3.7 2.6 4.8 6z"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
    car: '<path d="M5 17H3v-4l2-5h14l2 5v4h-2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5"/><path d="M5 13h14"/>',
    paw: '<circle cx="7" cy="8" r="1.8"/><circle cx="12" cy="6" r="1.8"/><circle cx="17" cy="8" r="1.8"/><path d="M12 12c2.5 0 5 2 5 4.6 0 2-1.6 3.4-3.4 3-1-.2-1.1-.8-1.6-.8s-.6.6-1.6.8c-1.8.4-3.4-1-3.4-3C7 14 9.5 12 12 12z"/>',
    dumbbell: '<path d="M6.5 6.5v11"/><path d="M3.5 9v6"/><path d="M17.5 6.5v11"/><path d="M20.5 9v6"/><line x1="6.5" y1="12" x2="17.5" y2="12"/>',
    utensils: '<path d="M4 2v7a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V2"/><line x1="6" y1="11" x2="6" y2="22"/><path d="M18 2c-1.7 0-3 2-3 5s1.3 5 3 5v10"/>',
    store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-3 3v0a3 3 0 0 1-3-3v0a3 3 0 0 1-3 3v0a3 3 0 0 1-3-3v0a3 3 0 0 1-3 3v0a3 3 0 0 1-3-3z"/><path d="M5 14v7h14v-7"/><path d="M9 21v-4h6v4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M9.9 4.24A9.5 9.5 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-2.16 3.19M6.61 6.61A13.5 13.5 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  };
  const FILLED = {
    star: '<path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    google: '<path fill="#4285F4" stroke="none" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" stroke="none" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" stroke="none" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" stroke="none" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>',
  };

  function icon(name, size = 16, cls = "") {
    const body = FILLED[name] || STROKE[name] || "";
    const filled = !!FILLED[name];
    return `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="${filled ? "none" : "currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function stars(rating, size = 15) {
    let out = `<span class="stars" role="img" aria-label="${rating} out of 5 stars">`;
    for (let i = 1; i <= 5; i++) {
      out += `<span class="star ${i <= rating ? "star-on" : "star-off"}">${icon("star", size)}</span>`;
    }
    return out + "</span>";
  }

  function relTime(ts) {
    if (!ts) return "";
    const d = Date.now() - ts;
    if (d < 60e3) return "just now";
    const m = Math.floor(d / 60e3);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const days = Math.floor(h / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function fmtDate(ts) {
    if (!ts) return "";
    return new Date(ts).toLocaleString(undefined, {
      month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    });
  }

  function initials(name) {
    const parts = (name || "?").split(/\s+/).filter(Boolean);
    return ((parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  const AVATAR_HUES = ["#2563EB", "#0E7490", "#7C3AED", "#B45309", "#15803D", "#BE123C"];
  function avatar(name, size = 38) {
    let h = 0;
    for (const ch of name || "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const bg = AVATAR_HUES[h % AVATAR_HUES.length];
    return `<span class="avatar" style="width:${size}px;height:${size}px;background:${bg}" aria-hidden="true">${esc(initials(name))}</span>`;
  }

  function statusPill(review) {
    return review.status === "replied"
      ? '<span class="pill pill-green">Replied</span>'
      : '<span class="pill pill-amber">Needs reply</span>';
  }

  function ratingBadge(rating) {
    const cls = rating >= 4 ? "b-green" : rating === 3 ? "b-amber" : "b-red";
    return `<span class="rating-badge ${cls}"><span class="rb-num">${rating}</span>${icon("star", 12)}</span>`;
  }

  function platformBadge() {
    return `<span class="platform-badge">${icon("google", 14)} Google</span>`;
  }

  function truncate2(text) {
    return `<span class="clamp2">${esc(text)}</span>`;
  }

  function skeletonRows(n = 5) {
    let out = '<div class="skeleton-list" aria-hidden="true">';
    for (let i = 0; i < n; i++) {
      out += `<div class="skeleton-row"><div class="sk sk-avatar"></div><div class="sk-lines"><div class="sk sk-line" style="width:${68 - i * 6}%"></div><div class="sk sk-line" style="width:${92 - i * 4}%"></div></div></div>`;
    }
    return out + "</div>";
  }

  /* ---------- clipboard ---------- */

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return ok;
      } catch (e2) { return false; }
    }
  }

  /* ---------- toasts ---------- */

  let toastWrap = null;
  function toastHost() {
    if (!toastWrap) {
      toastWrap = document.createElement("div");
      toastWrap.className = "toast-wrap";
      toastWrap.setAttribute("role", "status");
      toastWrap.setAttribute("aria-live", "polite");
      document.body.appendChild(toastWrap);
    }
    return toastWrap;
  }

  const TOAST_ICON = { success: "check", error: "alert", info: "bell", alert: "star" };

  /* toast({kind, title, body, actions:[{label, primary, onClick}], timeout})
     kind 'alert' renders the push-style toast (PRD §5.4) with actions. */
  function toast({ kind = "info", title, body = "", actions = [], timeout }) {
    const host = toastHost();
    const el = document.createElement("div");
    el.className = `toast toast-${kind}`;
    const t = typeof timeout === "number" ? timeout : (kind === "alert" && actions.length ? 12000 : 3500);
    // Dedupe: identical toast replaces the existing one (timer resets),
    // never stacks. Max 2 visible — oldest is dismissed first.
    const key = kind + "|" + (title || "") + "|" + (body || "");
    host.querySelectorAll(".toast").forEach((n) => { if (n.dataset.toastKey === key) n.remove(); });
    while (host.querySelectorAll(".toast").length >= 2) host.querySelector(".toast").remove();
    el.dataset.toastKey = key;

    const actionsHtml = actions.length
      ? `<div class="toast-actions">${actions.map((a, i) =>
          `<button type="button" class="btn btn-sm ${a.primary ? "btn-primary" : "btn-secondary"}" data-aj-act="${i}">${esc(a.label)}</button>`
        ).join("")}</div>`
      : "";

    el.innerHTML = `
      <span class="toast-icon">${icon(TOAST_ICON[kind] || "bell", kind === "alert" ? 18 : 16)}</span>
      <div class="toast-body">
        ${title ? `<div class="toast-title">${title}</div>` : ""}
        ${body ? `<div class="toast-msg">${body}</div>` : ""}
        ${actionsHtml}
      </div>
      <button type="button" class="toast-x" aria-label="Dismiss">${icon("x", 14)}</button>`;

    const close = () => {
      el.classList.add("toast-out");
      setTimeout(() => el.remove(), 180);
    };
    el.querySelector(".toast-x").addEventListener("click", close);
    el.querySelectorAll("[data-aj-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        close();
        const a = actions[Number(btn.dataset.ajAct)];
        if (a && typeof a.onClick === "function") a.onClick();
      });
    });

    host.appendChild(el);
    if (t > 0) setTimeout(close, t);
    return close;
  }

  /* ---------- modal ---------- */

  /* modal(html) → { close, el }. Escape / backdrop click closes. */
  function modal(html) {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const panel = overlay.querySelector(".modal");
    const prevFocus = document.activeElement;

    const close = () => {
      document.removeEventListener("keydown", onKey);
      overlay.classList.add("modal-out");
      setTimeout(() => overlay.remove(), 150);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) close(); });

    requestAnimationFrame(() => {
      panel.classList.add("modal-in");
      const f = panel.querySelector("input, textarea, button:not(.modal-x), select");
      if (f) f.focus();
    });

    return { close, el: panel };
  }

  /* confirm({...}) → Promise<boolean>. OK → true; cancel, Escape,
     backdrop click or removal of the dialog → false. */
  function confirm({ title, body = "", confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false }) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; resolve(v); } };
      const m = modal(`
        <h3 class="modal-title">${title}</h3>
        ${body ? `<p class="modal-body">${body}</p>` : ""}
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-aj-cancel>${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-aj-ok>${esc(confirmLabel)}</button>
        </div>`);
      m.el.querySelector("[data-aj-cancel]").addEventListener("click", () => { m.close(); done(false); });
      m.el.querySelector("[data-aj-ok]").addEventListener("click", () => { m.close(); done(true); });

      // any other dismissal path (Escape / backdrop, handled inside modal())
      // also counts as "cancel"
      const overlay = m.el.closest(".modal-overlay");
      const onEsc = (e) => { if (e.key === "Escape") { done(false); document.removeEventListener("keydown", onEsc); } };
      document.addEventListener("keydown", onEsc);
      if (overlay) {
        overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) done(false); });
        const obs = new MutationObserver(() => {
          if (!document.body.contains(overlay)) { done(false); obs.disconnect(); document.removeEventListener("keydown", onEsc); }
        });
        obs.observe(document.body, { childList: true, subtree: true });
      } else {
        done(false);
      }
    });
  }

  /* switch toggle markup */
  function switchHtml(id, checked, label, { disabled = false, hint = "" } = {}) {
    return `
      <label class="switch-row ${disabled ? "is-disabled" : ""}" for="${id}">
        <span class="switch-text">
          <span class="switch-label">${label}</span>
          ${hint ? `<span class="switch-hint">${hint}</span>` : ""}
        </span>
        <span class="switch">
          <input type="checkbox" id="${id}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
          <span class="slider" aria-hidden="true"></span>
        </span>
      </label>`;
  }

  return {
    icon, esc, stars, relTime, fmtDate, initials, avatar,
    statusPill, ratingBadge, platformBadge, truncate2, skeletonRows,
    copyText, toast, modal, confirm, switchHtml,
  };
})();
