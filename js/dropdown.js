/* AfterJob — design-system dropdown + horizontal tab scroll (2026-12-25)
   Replaces EVERY native <select> picker (phone OS dropdown) with a custom
   component in the Grok design system: button trigger with chevron,
   popover on desktop, bottom sheet on mobile, check-marked active option,
   optgroup support, search on long lists, full keyboard + ARIA listbox.
   The native <select> stays in the DOM (hidden) as the value holder, so
   existing code reading .value / listening for change keeps working.
   Also keeps the active tab visible in horizontally scrolling tab bars
   (Settings: Profile / AI voice / Notifications / Integrations / Billing). */
(function () {
  "use strict";

  var CHEVRON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var uid = 0;
  var openState = null; // { select, trigger, panel, backdrop, onDoc, onKey, onResize }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function selectedLabel(select) {
    var opt = select.options[select.selectedIndex];
    return opt ? opt.textContent.trim() : "";
  }

  function syncTrigger(select) {
    var trigger = select._ajTrigger;
    if (!trigger) return;
    var label = trigger.querySelector(".aj-dd-label");
    if (label) label.textContent = selectedLabel(select);
    trigger.disabled = !!select.disabled;
    trigger.setAttribute("aria-disabled", select.disabled ? "true" : "false");
  }

  function enhance(select) {
    if (!select || select.dataset.ajDd === "1") return;
    select.dataset.ajDd = "1";
    uid += 1;
    var listId = "aj-dd-list-" + uid;

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "aj-dd-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", listId);
    if (select.id) trigger.id = select.id + "-dd";
    var ariaLabel = select.getAttribute("aria-label");
    if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);
    trigger.innerHTML = '<span class="aj-dd-label"></span><span class="aj-dd-chevron">' + CHEVRON + "</span>";

    // Associate the visible <label for="..."> with the trigger for a11y,
    // and make clicking the label open the custom dropdown, not the native one.
    if (select.id) {
      var label = document.querySelector('label[for="' + select.id + '"]');
      if (label) {
        if (!label.id) label.id = select.id + "-label";
        trigger.setAttribute("aria-labelledby", label.id + " " + trigger.id);
        label.addEventListener("click", function (e) {
          e.preventDefault();
          trigger.focus();
          toggle(select, trigger, listId);
        });
      }
    }

    select.parentNode.insertBefore(trigger, select);
    select.classList.add("aj-dd-native");
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    select._ajTrigger = trigger;
    syncTrigger(select);

    trigger.addEventListener("click", function () { toggle(select, trigger, listId); });
    trigger.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        open(select, trigger, listId);
      }
    });
    select.addEventListener("change", function () { syncTrigger(select); });
  }

  function toggle(select, trigger, listId) {
    if (openState && openState.select === select) close(true);
    else open(select, trigger, listId);
  }

  function buildOptions(select, panel) {
    var html = "";
    var count = 0;
    Array.prototype.forEach.call(select.children, function (child) {
      if (child.tagName === "OPTGROUP") {
        html += '<div class="aj-dd-group" role="presentation">' + esc(child.label) + "</div>";
        Array.prototype.forEach.call(child.children, function (opt) { html += optionHtml(opt); count += 1; });
      } else if (child.tagName === "OPTION") {
        html += optionHtml(child); count += 1;
      }
    });
    return { html: html, count: count };
    function optionHtml(opt) {
      var selected = opt.selected;
      return '<button type="button" role="option" class="aj-dd-option' + (selected ? " is-selected" : "") + '"' +
        ' aria-selected="' + (selected ? "true" : "false") + '"' +
        ' data-value="' + esc(opt.value) + '"' + (opt.disabled ? " disabled" : "") + ">" +
        '<span class="aj-dd-option-label">' + esc(opt.textContent.trim()) + "</span>" +
        '<span class="aj-dd-check">' + (selected ? CHECK : "") + "</span></button>";
    }
  }

  function open(select, trigger, listId) {
    if (select.disabled) return;
    close(false);
    syncTrigger(select);

    var backdrop = document.createElement("div");
    backdrop.className = "aj-dd-backdrop";
    var panel = document.createElement("div");
    panel.className = "aj-dd-panel";
    panel.id = listId;
    panel.setAttribute("role", "listbox");
    var ariaLabel = select.getAttribute("aria-label");
    if (ariaLabel) panel.setAttribute("aria-label", ariaLabel);

    var built = buildOptions(select, panel);
    var searchHtml = built.count > 12
      ? '<div class="aj-dd-search"><input type="text" placeholder="Search…" aria-label="Search options" autocomplete="off"></div>'
      : "";
    panel.innerHTML = '<div class="aj-dd-sheet-handle" aria-hidden="true"></div>' + searchHtml +
      '<div class="aj-dd-options">' + built.html + "</div>";

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);
    trigger.setAttribute("aria-expanded", "true");
    trigger.classList.add("is-open");
    position(trigger, panel);

    var optionsEl = panel.querySelector(".aj-dd-options");
    var selectedEl = optionsEl.querySelector(".aj-dd-option.is-selected");
    if (selectedEl) selectedEl.scrollIntoView({ block: "center" });

    function choose(btn) {
      var value = btn.getAttribute("data-value");
      if (select.value !== value) {
        select.value = value;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
      syncTrigger(select);
      close(true);
    }

    panel.addEventListener("click", function (e) {
      var btn = e.target.closest(".aj-dd-option");
      if (btn && !btn.disabled) choose(btn);
    });
    backdrop.addEventListener("click", function () { close(true); });

    var search = panel.querySelector(".aj-dd-search input");
    if (search) {
      search.addEventListener("input", function () {
        var q = search.value.trim().toLowerCase();
        optionsEl.querySelectorAll(".aj-dd-option").forEach(function (btn) {
          btn.style.display = btn.textContent.toLowerCase().indexOf(q) === -1 ? "none" : "";
        });
        optionsEl.querySelectorAll(".aj-dd-group").forEach(function (g) {
          var el = g.nextElementSibling, any = false;
          while (el && !el.classList.contains("aj-dd-group")) {
            if (el.style.display !== "none") any = true;
            el = el.nextElementSibling;
          }
          g.style.display = any ? "" : "none";
        });
      });
    }

    function visibleOptions() {
      return Array.prototype.filter.call(
        optionsEl.querySelectorAll(".aj-dd-option:not([disabled])"),
        function (b) { return b.style.display !== "none"; }
      );
    }
    function moveFocus(dir) {
      var opts = visibleOptions();
      if (!opts.length) return;
      var i = opts.indexOf(document.activeElement);
      var next = i === -1
        ? (dir > 0 ? opts[0] : opts[opts.length - 1])
        : opts[Math.min(opts.length - 1, Math.max(0, i + dir))];
      next.focus();
      next.scrollIntoView({ block: "nearest" });
    }

    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); close(true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); moveFocus(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); moveFocus(-1); }
      else if (e.key === "Home" && document.activeElement !== search) { e.preventDefault(); var o = visibleOptions(); if (o[0]) o[0].focus(); }
      else if (e.key === "End" && document.activeElement !== search) { e.preventDefault(); var o2 = visibleOptions(); if (o2.length) o2[o2.length - 1].focus(); }
      else if (e.key === "Tab") { close(false); }
      else if ((e.key === "Enter" || e.key === " ") && document.activeElement.classList &&
               document.activeElement.classList.contains("aj-dd-option")) {
        e.preventDefault(); choose(document.activeElement);
      }
    }
    function onDoc(e) {
      if (!panel.contains(e.target) && !trigger.contains(e.target)) close(false);
    }
    function onResize() { position(trigger, panel); }
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("mousedown", onDoc, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);

    openState = { select: select, trigger: trigger, panel: panel, backdrop: backdrop,
                  onKey: onKey, onDoc: onDoc, onResize: onResize };

    // Focus: search on long lists (desktop), else the selected option.
    if (search && window.matchMedia("(min-width: 641px)").matches) search.focus();
    else if (selectedEl) selectedEl.focus();
    else { var first = visibleOptions()[0]; if (first) first.focus(); }
  }

  function position(trigger, panel) {
    if (window.matchMedia("(max-width: 640px)").matches) {
      panel.style.left = ""; panel.style.top = ""; panel.style.width = ""; panel.style.maxHeight = "";
      return; // bottom sheet via CSS
    }
    var r = trigger.getBoundingClientRect();
    var width = Math.max(r.width, 220);
    var left = Math.min(r.left, window.innerWidth - width - 12);
    panel.style.width = width + "px";
    panel.style.left = Math.max(12, left) + "px";
    var spaceBelow = window.innerHeight - r.bottom - 16;
    var spaceAbove = r.top - 16;
    if (spaceBelow >= 240 || spaceBelow >= spaceAbove) {
      panel.style.top = (r.bottom + 6) + "px";
      panel.style.maxHeight = Math.min(360, spaceBelow) + "px";
      panel.classList.remove("is-above");
    } else {
      panel.style.maxHeight = Math.min(360, spaceAbove) + "px";
      panel.style.top = Math.max(12, r.top - 6 - Math.min(360, spaceAbove)) + "px";
      panel.classList.add("is-above");
    }
  }

  function close(refocus) {
    if (!openState) return;
    var s = openState;
    openState = null;
    document.removeEventListener("keydown", s.onKey, true);
    document.removeEventListener("mousedown", s.onDoc, true);
    window.removeEventListener("resize", s.onResize);
    window.removeEventListener("scroll", s.onResize, true);
    s.panel.remove();
    s.backdrop.remove();
    s.trigger.setAttribute("aria-expanded", "false");
    s.trigger.classList.remove("is-open");
    if (refocus) s.trigger.focus();
  }

  function enhanceAll(root) {
    (root || document).querySelectorAll("select:not([data-aj-dd])").forEach(enhance);
  }

  /* ---- horizontal tab bars: active tab always on screen ---- */
  function scrollActiveTab(bar) {
    if (!bar || bar.scrollWidth <= bar.clientWidth + 4) return;
    var active = bar.querySelector(".active, [aria-selected='true']");
    if (!active) return;
    // Centre the active tab inside its own scroll container only —
    // never scroll the page vertically.
    var target = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }
  function scrollAllTabBars() {
    document.querySelectorAll(".settings-tabs, .tab-bar, [data-tabbar]").forEach(scrollActiveTab);
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      enhanceAll(document);
      scrollAllTabBars();
    });
  }

  // Clicking a tab: after the route re-renders, centre the new active tab.
  document.addEventListener("click", function (e) {
    var tab = e.target.closest(".settings-tab, .tab-bar > *, [data-tabbar] > *");
    if (!tab) return;
    setTimeout(scrollAllTabBars, 60);
    setTimeout(scrollAllTabBars, 320);
  }, true);
  window.addEventListener("hashchange", function () { setTimeout(scrollAllTabBars, 60); });

  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule);
  else schedule();
})();
