/**
 * AfterJob UI primitives — toasts, modals, theme, segmented controls, a11y helpers
 */
(function (global) {
  "use strict";

  const THEME_KEY = "afterjob-theme";

  function getPreferredTheme() {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#09090B" : "#FAFAFA";
  }

  function toggleTheme() {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    return next;
  }

  function initTheme() {
    applyTheme(getPreferredTheme());
  }

  /* Toasts */
  let toastContainer = null;
  function ensureToastContainer() {
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.className = "toast-container";
      toastContainer.setAttribute("role", "status");
      toastContainer.setAttribute("aria-live", "polite");
      document.body.appendChild(toastContainer);
    }
    return toastContainer;
  }

  function toast(message, opts = {}) {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `
      <div style="flex:1">
        <div class="font-medium text-sm">${escapeHtml(message)}</div>
        ${opts.detail ? `<div class="text-xs text-tertiary mt-1">${escapeHtml(opts.detail)}</div>` : ""}
      </div>
      <button class="btn btn-ghost btn-sm btn-icon" aria-label="Dismiss" type="button">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    `;
    const dismiss = () => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(() => el.remove(), 180);
    };
    el.querySelector("button").addEventListener("click", dismiss);
    ensureToastContainer().appendChild(el);
    const ms = opts.duration ?? 4200;
    if (ms > 0) setTimeout(dismiss, ms);
    return el;
  }

  /* Modal with focus trap */
  let activeModal = null;
  let previousFocus = null;

  function openModal({ title, body, footer, onClose }) {
    closeModal();
    previousFocus = document.activeElement;
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", title || "Dialog");
    backdrop.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h2 style="font-size:1.125rem">${escapeHtml(title || "")}</h2>
          <button class="btn btn-ghost btn-sm btn-icon modal-close" aria-label="Close" type="button">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">${typeof body === "string" ? body : ""}</div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ""}
      </div>
    `;
    if (typeof body !== "string" && body) {
      backdrop.querySelector(".modal-body").appendChild(body);
    }
    document.body.appendChild(backdrop);
    activeModal = { backdrop, onClose };

    const focusables = backdrop.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusables.length) focusables[0].focus();

    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === "Tab" && focusables.length) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    backdrop.addEventListener("keydown", onKey);
    backdrop.querySelector(".modal-close").addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    activeModal.onKey = onKey;
    return backdrop;
  }

  function closeModal() {
    if (!activeModal) return;
    activeModal.backdrop.remove();
    if (activeModal.onClose) activeModal.onClose();
    if (previousFocus && previousFocus.focus) previousFocus.focus();
    activeModal = null;
    previousFocus = null;
  }

  /* Segmented control indicator */
  function initSegmented(root) {
    const container = typeof root === "string" ? document.querySelector(root) : root;
    if (!container) return;
    const indicator = container.querySelector(".segmented-indicator");
    const buttons = [...container.querySelectorAll(".segmented-btn")];
    if (!indicator || !buttons.length) return;

    function moveTo(btn) {
      const rect = btn.getBoundingClientRect();
      const parent = container.getBoundingClientRect();
      indicator.style.width = rect.width + "px";
      indicator.style.transform = `translateX(${rect.left - parent.left - 3}px)`;
      buttons.forEach((b) => {
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
        b.classList.toggle("active", b === btn);
      });
    }

    const active = buttons.find((b) => b.getAttribute("aria-selected") === "true" || b.classList.contains("active")) || buttons[0];
    requestAnimationFrame(() => moveTo(active));

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        moveTo(btn);
        container.dispatchEvent(new CustomEvent("segment-change", { detail: { value: btn.dataset.value, button: btn } }));
      });
    });

    return { moveTo, buttons };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function starsHtml(rating) {
    const r = Math.max(1, Math.min(5, Math.round(rating)));
    let html = '<span class="stars" aria-label="' + r + ' out of 5 stars">';
    for (let i = 1; i <= 5; i++) {
      html += `<svg viewBox="0 0 24 24" fill="${i <= r ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    }
    html += "</span>";
    return html;
  }

  function ratingChip(rating) {
    const r = Math.round(rating);
    return `<span class="chip chip-rating-${r}">${r}★</span>`;
  }

  /* Icons (inline SVG helpers) */
  const icons = {
    inbox: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/></svg>`,
    leads: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>`,
    reviews: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>`,
    chevronDown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>`,
  };

  global.AJUI = {
    initTheme,
    applyTheme,
    toggleTheme,
    getPreferredTheme,
    toast,
    openModal,
    closeModal,
    initSegmented,
    escapeHtml,
    starsHtml,
    ratingChip,
    icons,
  };
})(typeof window !== "undefined" ? window : globalThis);
