/* ------------------------------------------------------------------
   AfterJob UI kit — icons, toasts, drawer, modals, segmented control,
   theme, skeletons, focus trap, AJNotify Web Audio tone engine.
   Motion honors prefers-reduced-motion everywhere.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};
  var ui = AJ.ui = {};

  /* ---------- helpers ---------- */
  ui.escapeHtml = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  ui.reduced = function () {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  (function watchReduced() {
    if (!global.matchMedia) return;
    var mq = global.matchMedia('(prefers-reduced-motion: reduce)');
    var apply = function () { document.documentElement.setAttribute('data-reduced', mq.matches ? '1' : '0'); };
    apply();
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else if (mq.addListener) mq.addListener(apply);
  })();
  ui.relTime = function (iso) {
    var ms = Date.now() - new Date(iso).getTime();
    if (ms < 0) ms = 0;
    var m = Math.floor(ms / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + 'm ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + 'h ago';
    var d = Math.floor(h / 24);
    if (d < 30) return d + 'd ago';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  ui.fmtMoney = function (n) { return '$' + Number(n).toLocaleString('en-US'); };

  /* ---------- icons (inline SVG only) ---------- */
  var S = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
  var ICONS = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    chevDown: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>',
    chevRight: '<path d="M9.5 6.5l5.5 5.5-5.5 5.5"/>',
    arrowRight: '<path d="M4.5 12h15M13 6l6.5 6-6.5 6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    inbox: '<path d="M4 13.5V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6.5"/><path d="M4 13.5l1.8-1.8a2 2 0 0 1 1.4-.6h9.6a2 2 0 0 1 1.4.6l1.8 1.8V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
    phoneMissed: '<path d="M3.5 5.5c0 8 7 15 15 15l1.9-1.9a1.6 1.6 0 0 0 .4-1.7l-.7-1.8a1.6 1.6 0 0 0-1.5-1l-2.3.2a12 12 0 0 1-5-5l.2-2.3a1.6 1.6 0 0 0-1-1.5L7.8 4.8a1.6 1.6 0 0 0-1.7.4z"/><path d="M15 4.5l4.5 4.5M19.5 4.5L15 9"/>',
    phone: '<path d="M3.5 5.5c0 8 7 15 15 15l1.9-1.9a1.6 1.6 0 0 0 .4-1.7l-.7-1.8a1.6 1.6 0 0 0-1.5-1l-2.3.2a12 12 0 0 1-5-5l.2-2.3a1.6 1.6 0 0 0-1-1.5L7.8 4.8a1.6 1.6 0 0 0-1.7.4z"/>',
    message: '<path d="M12 3.5c-4.7 0-8.5 3.3-8.5 7.4 0 2.3 1.2 4.4 3.1 5.8v3.3l3.6-1.9c.6.1 1.2.2 1.8.2 4.7 0 8.5-3.3 8.5-7.4S16.7 3.5 12 3.5z"/>',
    send: '<path d="M4 12l16-7.5L13 20l-2.2-6.2z"/>',
    star: '<path d="M12 3.6l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z" fill="currentColor" stroke="none"/>',
    alert: '<path d="M12 4.5L2.8 19.5h18.4z"/><path d="M12 10v4M12 16.8v.2"/>',
    flag: '<path d="M6 4.5v15M6 4.5c2.5-1.2 4.5 1.2 7 .2s3.5-.6 5-1.2v9c-1.5.6-2.5 1.5-5 1.5s-4.5-2.3-7-1.5"/>',
    sparkle: '<path d="M12 4l1.5 4.5L18 10l-4.5 1.5L12 16l-1.5-4.5L6 10l4.5-1.5z"/><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    shield: '<path d="M12 3.5l7 2.8v5.4c0 4.4-3 7.9-7 9.3-4-1.4-7-4.9-7-9.3V6.3z"/><path d="M9.2 12l2 2 3.6-3.8"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M4.9 7.8l1.9 1.1M17.2 15.1l1.9 1.1M4.9 16.2l1.9-1.1M17.2 8.9l1.9-1.1"/>',
    users: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3.2 2.9-5 5.5-5s4.9 1.8 5.5 5"/><path d="M15.5 6.6a3.2 3.2 0 0 1 0 4.8M17.5 14.4c1.7.8 2.7 2.3 3 4.6"/>',
    card: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M6.5 14.5h3"/>',
    qr: '<path d="M4.5 4.5h5v5h-5zM14.5 4.5h5v5h-5zM4.5 14.5h5v5h-5zM14.5 14.5h2v2h-2zM18 14.5h1.5v3H18zM14.5 18h3v1.5h-3z"/>',
    volume: '<path d="M4 10v4h3l4 3.5v-15L7 6H4z"/><path d="M15 9.5a3.6 3.6 0 0 1 0 5M17.5 7.5a6.5 6.5 0 0 1 0 9"/>',
    volumeOff: '<path d="M4 10v4h3l4 3.5v-15L7 6H4z"/><path d="M15 10l4.5 4.5M19.5 10L15 14.5"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5V4.5A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
    download: '<path d="M12 4v10M8 10l4 4 4-4M4.5 17.5v2h15v-2"/>',
    external: '<path d="M10 6H5.5A1.5 1.5 0 0 0 4 7.5v11A1.5 1.5 0 0 0 5.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/><path d="M13 4h7v7M20 4l-8.5 8.5"/>',
    plug: '<path d="M9 3.5v4M15 3.5v4M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0zM12 16v4.5"/>',
    link: '<path d="M10 14a4 4 0 0 1 0-5.7l2.3-2.3a4 4 0 0 1 5.7 5.7L16.8 13M14 10a4 4 0 0 1 0 5.7l-2.3 2.3a4 4 0 0 1-5.7-5.7L7.2 11"/>',
    zap: '<path d="M13 3.5L5.5 13.5H11l-1 7 8-10h-5.5z"/>',
    workflow: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.5"/><path d="M10 6.5h4.5a2.5 2.5 0 0 1 2.5 2.5v5"/>',
    calCheck: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M9.5 15l2 2 3.5-3.5"/>',
    refresh: '<path d="M19 12a7 7 0 1 1-2-4.9M19 3.5V7h-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
    moon: '<path d="M19.5 13.5A7.5 7.5 0 0 1 10.5 4.5a8 8 0 1 0 9 9z"/>',
    store: '<path d="M4 9.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V9.5"/><path d="M3 9.5l1.7-4.9A1.5 1.5 0 0 1 6.1 3.5h11.8a1.5 1.5 0 0 1 1.4 1.1L21 9.5a3 3 0 0 1-4.5 3.2A3 3 0 0 1 12 14a3 3 0 0 1-4.5-1.3A3 3 0 0 1 3 9.5z"/>'
  };
  ui.icon = function (name, size) {
    var p = ICONS[name] || ICONS.check;
    return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" ' + S + ' aria-hidden="true">' + p + '</svg>';
  };
  ui.logoMark = function (size) {
    size = size || 26;
    return '<svg viewBox="0 0 32 32" width="' + size + '" height="' + size + '" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--brand)"/><path d="M9 16.5l4.5 4.5L23 11.5" stroke="var(--brand-fg)" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };
  ui.googleG = function (size) {
    size = size || 16;
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<path fill="#4285F4" d="M23.1 12.2c0-.9-.1-1.6-.2-2.3H12v4.4h6.3c-.1 1.1-.8 2.8-2.3 3.9l3.5 2.7c2.1-2 3.6-5 3.6-8.7z"/>' +
      '<path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.5-2.7c-1 .7-2.3 1.1-4.1 1.1-3.1 0-5.7-2-6.7-4.8l-3.7 2.9c2 3.7 6 6.3 10.4 6.3z"/>' +
      '<path fill="#FBBC05" d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L1.6 6.9C.6 8.4 0 10.1 0 12s.6 3.6 1.6 5.1l3.7-2.8z"/>' +
      '<path fill="#EA4335" d="M12 4.6c2.2 0 3.7.9 4.6 1.7l3.3-3.2C17.7 1.1 15.2 0 12 0 7.6 0 3.6 2.6 1.6 6.9l3.7 2.8C6.3 6.6 8.9 4.6 12 4.6z"/></svg>';
  };
  ui.stars = function (rating, opts) {
    opts = opts || {};
    var out = '<span class="stars" role="img" aria-label="' + rating + ' out of 5 stars">';
    for (var i = 1; i <= 5; i++) {
      out += '<span class="' + (i <= Math.round(rating) ? 'stars-fill' : 'stars-empty') + '">' + ICONS.starSVG + '</span>';
    }
    return out + '</span>';
  };
  ICONS.starSVG = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 3.6l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z" fill="currentColor"/></svg>';

  /* ---------- toasts ---------- */
  var TOAST_ICO = { info: 'bell', ok: 'check', warn: 'alert', danger: 'alert', brand: 'sparkle' };
  ui.toast = function (msg, kind, timeout) {
    var root = document.getElementById('aj-toasts');
    if (!root) return;
    kind = kind || 'info';
    var el = document.createElement('div');
    el.className = 'toast toast-' + kind;
    el.innerHTML = '<span class="toast-ico">' + ui.icon(TOAST_ICO[kind] || 'bell', 16) + '</span><div class="grow">' + msg + '</div>';
    root.appendChild(el);
    var gone = false;
    var dismiss = function () {
      if (gone) return; gone = true;
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 180);
    };
    el.addEventListener('click', dismiss);
    setTimeout(dismiss, timeout || 4200);
    return dismiss;
  };

  /* ---------- overlay plumbing (drawer + modal + ESC) ---------- */
  var layerStack = [];
  function pushLayer(closeFn) {
    layerStack.push(closeFn);
    if (layerStack.length === 1) document.addEventListener('keydown', escHandler);
  }
  function popLayer() {
    layerStack.pop();
    if (layerStack.length === 0) document.removeEventListener('keydown', escHandler);
  }
  function escHandler(e) {
    if (e.key === 'Escape' && layerStack.length) { layerStack[layerStack.length - 1](); e.preventDefault(); }
  }
  function focusTrap(container) {
    var prev = document.activeElement;
    container.setAttribute('tabindex', '-1');
    container.focus({ preventScroll: true });
    container.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    });
    return function () { if (prev && prev.focus) prev.focus({ preventScroll: true }); };
  }

  ui.drawer = function (opts) {
    var root = document.getElementById('aj-drawer-root');
    var scrim = document.createElement('div');
    scrim.className = 'scrim';
    var drawer = document.createElement('aside');
    drawer.className = 'drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', opts.title || 'Panel');
    drawer.innerHTML =
      '<div class="drawer-head"><div class="grow"><div class="card-title">' + (opts.title || '') + '</div>' +
      (opts.subtitle ? '<div class="card-sub" style="margin-top:3px">' + opts.subtitle + '</div>' : '') + '</div>' +
      '<button class="x-btn" aria-label="Close panel">' + ui.icon('x', 16) + '</button></div>' +
      '<div class="drawer-body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<div class="drawer-foot">' + opts.footer + '</div>' : '');
    root.appendChild(scrim); root.appendChild(drawer);
    var closed = false;
    var restore = focusTrap(drawer);
    var close = function () {
      if (closed) return; closed = true;
      popLayer();
      drawer.remove(); scrim.remove(); restore();
      if (opts.onClose) opts.onClose();
    };
    drawer.querySelector('.x-btn').addEventListener('click', close);
    scrim.addEventListener('click', close);
    pushLayer(close);
    if (opts.onMount) opts.onMount(drawer);
    return { close: close, el: drawer };
  };

  ui.confirm = function (opts) {
    return new Promise(function (resolve) {
      var root = document.getElementById('aj-modal-root');
      var scrim = document.createElement('div');
      scrim.className = 'modal-scrim';
      var card = document.createElement('div');
      card.className = 'modal-card';
      card.setAttribute('role', 'alertdialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-label', opts.title || 'Confirm');
      card.innerHTML =
        '<div class="modal-head">' + (opts.title || 'Are you sure?') + '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        '<div class="modal-foot"><button class="btn btn-ghost aj-cancel">Cancel</button>' +
        '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + ' aj-ok">' + (opts.confirmLabel || 'Confirm') + '</button></div>';
      scrim.appendChild(card);
      root.appendChild(scrim);
      var restore = focusTrap(card);
      var done = function (val) {
        popLayer(); scrim.remove(); restore(); resolve(val);
      };
      card.querySelector('.aj-cancel').addEventListener('click', function () { done(false); });
      card.querySelector('.aj-ok').addEventListener('click', function () { done(true); });
      scrim.addEventListener('click', function () { done(false); });
      pushLayer(function () { done(false); });
    });
  };
  ui.infoModal = function (title, bodyHtml) {
    var root = document.getElementById('aj-modal-root');
    var scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    var card = document.createElement('div');
    card.className = 'modal-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.innerHTML = '<div class="modal-head">' + title + '</div><div class="modal-body">' + bodyHtml + '</div>' +
      '<div class="modal-foot"><button class="btn aj-x">Close</button></div>';
    scrim.appendChild(card); root.appendChild(scrim);
    var restore = focusTrap(card);
    var close = function () { popLayer(); scrim.remove(); restore(); };
    card.querySelector('.aj-x').addEventListener('click', close);
    scrim.addEventListener('click', close);
    pushLayer(close);
  };

  /* ---------- segmented control ---------- */
  ui.seg = function (container, onChange) {
    var btns = container.querySelectorAll('.seg-btn');
    if (!btns.length) return null;
    var ind = document.createElement('div');
    ind.className = 'seg-ind';
    ind.setAttribute('aria-hidden', 'true');
    container.appendChild(ind);
    function move(btn) {
      ind.style.width = btn.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + (btn.offsetLeft - 3) + 'px)';
    }
    function set(val, silent) {
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        var on = b.getAttribute('data-value') === String(val);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) move(b);
      }
      if (!silent && onChange) onChange(val);
    }
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () { set(b.getAttribute('data-value')); });
    });
    var initial = container.querySelector('.seg-btn[aria-selected="true"]') || btns[0];
    if (initial) set(initial.getAttribute('data-value'), true);
    var reMeasure = function () { var cur = container.querySelector('.seg-btn[aria-selected="true"]'); if (cur) move(cur); };
    global.addEventListener('resize', reMeasure);
    setTimeout(reMeasure, 60);
    return { set: set, refresh: reMeasure, destroy: function () { global.removeEventListener('resize', reMeasure); ind.remove(); } };
  };

  /* ---------- theme ---------- */
  ui.theme = {
    get: function () { return document.documentElement.getAttribute('data-theme') || 'light'; },
    set: function (t) {
      document.documentElement.setAttribute('data-theme', t);
      try { localStorage.setItem('afterjob.theme', t); } catch (e) { }
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'dark' ? '#09090B' : '#FAFAFA');
    },
    toggle: function () {
      var next = ui.theme.get() === 'dark' ? 'light' : 'dark';
      ui.theme.set(next);
      return next;
    }
  };
  ui.bindThemeButtons = function () {
    Array.prototype.forEach.call(document.querySelectorAll('.theme-btn'), function (b) {
      if (b.getAttribute('data-bound')) return;
      b.setAttribute('data-bound', '1');
      b.addEventListener('click', function () {
        var t = ui.theme.toggle();
        b.innerHTML = ui.icon(t === 'dark' ? 'sun' : 'moon', 16);
        b.setAttribute('aria-label', 'Switch to ' + (t === 'dark' ? 'light' : 'dark') + ' theme');
      });
      b.setAttribute('aria-label', 'Toggle color theme');
      b.innerHTML = ui.icon(ui.theme.get() === 'dark' ? 'sun' : 'moon', 16);
    });
  };

  /* ---------- skeletons / misc ---------- */
  ui.skeletonRows = function (n, h) {
    var out = '';
    for (var i = 0; i < (n || 5); i++) out += '<div class="skel" style="height:' + (h || 54) + 'px;border-radius:9px;margin-bottom:10px"></div>';
    return out;
  };
  ui.copyText = function (text, label) {
    var done = function () { ui.toast((label || 'Copied') + ' to clipboard', 'ok', 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { ui.fallbackCopy(text); done(); });
    } else { ui.fallbackCopy(text); done(); }
  };
  ui.fallbackCopy = function (text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    ta.remove();
  };
  ui.offlineBanner = function (show) {
    var el = document.getElementById('aj-offline');
    if (el) el.hidden = !show;
  };
  ui.flash = function (urgent) {
    if (ui.reduced()) return;
    var el = document.createElement('div');
    el.className = 'flash-pulse' + (urgent ? ' urgent' : '');
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 720);
  };

  /* ---------- AJNotify: Web Audio tone engine ---------- */
  var AJNotify = {
    ctx: null,
    tones: {
      chime: [{ f: 659, d: 0.13, t: 'sine' }, { f: 880, d: 0.24, t: 'sine' }],
      pulse: [{ f: 440, d: 0.09, t: 'sine' }, { f: 0, d: 0.07, t: 'sine' }, { f: 440, d: 0.14, t: 'sine' }],
      ding: [{ f: 1318, d: 0.19, t: 'sine' }],
      cascade: [{ f: 523, d: 0.11, t: 'sine' }, { f: 659, d: 0.11, t: 'sine' }, { f: 784, d: 0.22, t: 'sine' }],
      softbell: [{ f: 880, d: 0.3, t: 'triangle' }],
      timber: [{ f: 330, d: 0.16, t: 'triangle' }]
    },
    unlock: function () {
      if (AJNotify.ctx && AJNotify.ctx.state === 'suspended') AJNotify.ctx.resume();
    },
    _ensureCtx: function () {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!AJNotify.ctx) {
        try { AJNotify.ctx = new AC(); } catch (e) { return null; }
      }
      if (AJNotify.ctx.state === 'suspended') AJNotify.ctx.resume();
      return AJNotify.ctx;
    },
    _vol: function () {
      var s = (AJ.state && AJ.state.settings) ? AJ.state.settings : {};
      if (s.muted) return 0;
      return typeof s.volume === 'number' ? s.volume : 0.5;
    },
    _playOnce: function (notes, vol, when) {
      var ctx = AJNotify._ensureCtx();
      if (!ctx || !vol) return false;
      var t = (when || 0) + ctx.currentTime;
      notes.forEach(function (n) {
        if (!n.f) { t += n.d; return; }
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = n.t || 'sine';
        osc.frequency.value = n.f;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.22 * vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + n.d + 0.02);
        t += n.d;
      });
      return true;
    },
    play: function (toneKey, urgent) {
      var notes = AJNotify.tones[toneKey] || AJNotify.tones.chime;
      var vol = AJNotify._vol();
      var audible = vol > 0 && !ui.reduced() ? AJNotify._playOnce(notes, vol, 0) : false;
      if (urgent && vol > 0) {
        AJNotify._playOnce(notes, vol, 0.28);
        AJNotify._playOnce(notes, vol, 0.58);
      }
      ui.flash(urgent);
      return audible;
    }
  };
  ['pointerdown', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, function () { AJNotify.unlock(); }, { once: false, passive: true });
  });
  ui.AJNotify = AJNotify;
  /* ---------- app chrome: header + bottom nav ---------- */
  var HEADER_LANDING_LINKS = [
    ['simulator', 'Workspace'], ['pillars', 'Product'], ['pricing', 'Pricing'], ['faq', 'FAQ']
  ];
  function scrollSection(id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (ui.reduced()) el.scrollIntoView();
    else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  ui.header = function (route) {
    var head = document.getElementById('aj-header-inner');
    if (!head) return;
    var isLanding = !route || !route.app;
    var nav = '';
    if (isLanding) {
      nav = '<nav class="header-nav" aria-label="Sections">' +
        HEADER_LANDING_LINKS.map(function (l) {
          return '<button class="nav-link" data-scroll="' + l[0] + '">' + l[1] + '</button>';
        }).join('') + '</nav>';
    } else {
      var base = AJ.router.base();
      nav = '<nav class="header-nav" aria-label="Workspace">' + [
        ['inbox', 'Inbox'], ['leadsaver', 'Lead Saver'], ['settings', 'Settings']
      ].map(function (l) {
        var cur = route.view === l[0] ? ' aria-current="page"' : '';
        return '<a class="nav-link" href="#' + base + '/' + l[0] + '"' + cur + '>' + l[1] + '</a>';
      }).join('') + '</nav>';
    }
    var demo = route && route.demo;
    var right =
      '<div class="header-actions">' +
      (isLanding ? '' :
        '<span class="mode-chip' + (AJ.state && AJ.state.online === false ? ' off' : '') + '" title="Current workspace mode"><span class="dot"></span>' + (demo ? 'DEMO' : 'LIVE') + '</span>') +
      '<button class="theme-btn" aria-label="Toggle color theme">' + ui.icon(ui.theme.get() === 'dark' ? 'sun' : 'moon', 16) + '</button>' +
      (isLanding ?
        '<a class="btn btn-ghost btn-sm" href="#/signin">Sign in</a>' +
        '<a class="btn btn-primary btn-sm" href="#/demo">Open demo' + '</a>' :
        '<button class="btn btn-icon" id="aj-avatar" aria-label="Account menu">' + ui.avatarInitials() + '</button>') +
      '</div>';
    head.innerHTML =
      '<button class="brand" data-home>' + ui.logoMark(26) + '<span>AfterJob</span>' +
      (isLanding ? '' : '<span class="chip chip-demo" style="margin-left:2px">' + (demo ? 'demo' : 'live') + '</span>') + '</button>' +
      nav + right;
    head.querySelector('[data-home]').addEventListener('click', function () {
      AJ.router.navigate('/');
    });
    Array.prototype.forEach.call(head.querySelectorAll('[data-scroll]'), function (b) {
      b.addEventListener('click', function () { scrollSection(b.getAttribute('data-scroll')); });
    });
    var av = head.querySelector('#aj-avatar');
    if (av) av.addEventListener('click', function () { ui.accountMenu(route); });
    ui.bindThemeButtons();
  };
  ui.avatarInitials = function () {
    var me = (AJ.state && AJ.state.me) || { initials: 'AU' };
    return '<span class="avatar" style="width:30px;height:30px">' + ui.escapeHtml(me.initials || 'AU') + '</span>';
  };
  ui.accountMenu = function (route) {
    var me = (AJ.state && AJ.state.me) || {};
    var demo = !!(route && route.demo);
    ui.drawer({
      title: ui.escapeHtml(me.name || 'Account'),
      subtitle: ui.escapeHtml(me.email || '') + (demo ? ' · demo workspace' : ''),
      body: '<div class="stack">' +
        '<div class="card card-pad"><div class="row"><span class="chip ' + (demo ? 'chip-demo' : 'chip-ok') + '">' + (demo ? 'Demo data' : 'Live workspace') + '</span>' +
        '<span class="chip">' + (AJ.state.online === false ? 'offline' : 'online') + '</span></div>' +
        '<p class="small muted" style="margin-top:10px">Demo and live run the same components — only the data source differs. Demo actions are simulated and never leave your browser.</p></div>' +
        '<a class="btn btn-block' + (demo ? '' : ' btn-ghost') + '" href="#/demo">' + (demo ? 'Reset demo view' : 'Open demo workspace') + '</a>' +
        (demo ? '' : '<a class="btn btn-block btn-ghost" href="#/signin">Switch account</a>') +
        (demo ? '<a class="btn btn-block btn-ghost" href="#/">Exit demo to landing</a>' : '<a class="btn btn-block btn-ghost" href="#/">Back to landing</a>') +
        '</div>'
    });
  };
  ui.bottomNav = function (route) {
    var nav = document.getElementById('aj-bottomnav');
    if (!nav) return;
    var base = AJ.router.base();
    var items = [['inbox', 'Inbox', 'inbox'], ['leadsaver', 'Leads', 'phoneMissed'], ['settings', 'Settings', 'settings']];
    var cur = route ? route.view : '';
    nav.innerHTML = items.map(function (it) {
      return '<a class="bottom-nav-item" href="#' + base + '/' + it[0] + '"' + (cur === it[0] ? ' aria-current="page"' : '') + '>' +
        ui.icon(it[2], 20) + '<span>' + it[1] + '</span></a>';
    }).join('') +
      '<a class="bottom-nav-item" href="#/"' + (cur === 'public' ? ' aria-current="page"' : '') + '>' + ui.icon('store', 20) + '<span>' + (route && route.demo ? 'Exit' : 'Home') + '</span></a>';
  };

})(window);
