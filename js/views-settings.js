/**
 * AfterJob Settings & Billing
 */
(function (global) {
  "use strict";

  const TONES = [
    { id: "chime", label: "Chime" },
    { id: "soft", label: "Soft bell" },
    { id: "pulse", label: "Pulse" },
    { id: "bright", label: "Bright" },
    { id: "low", label: "Low tone" },
    { id: "urgent", label: "Urgent pulse" },
  ];

  let activeSection = "business";
  let audioCtx = null;

  function render(root, ctx = {}) {
    const mode = ctx.mode || "demo";
    const trialExpired = !!ctx.trialExpired;
    const googleConnected = ctx.googleConnected !== false;

    root.innerHTML = `
      <h1 style="font-size:1.25rem;margin-bottom:var(--space-5)">Settings</h1>
      <div class="settings-layout">
        <nav class="settings-nav" aria-label="Settings sections">
          ${[
            ["business", "Business"],
            ["voice", "AI Voice"],
            ["notifications", "Notifications"],
            ["qr", "QR Code"],
            ["integrations", "Integrations"],
            ["billing", "Billing"],
          ].map(([id, label]) => `
            <button type="button" class="settings-nav-btn ${activeSection === id ? "active" : ""}" data-section="${id}">${label}</button>
          `).join("")}
        </nav>
        <div class="settings-panel" id="settings-panel">
          ${renderSection(activeSection, { mode, trialExpired, googleConnected })}
        </div>
      </div>
    `;

    root.querySelectorAll("[data-section]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSection = btn.dataset.section;
        render(root, ctx);
      });
    });

    wireSection(root, ctx);
  }

  function renderSection(id, ctx) {
    if (id === "business") {
      return `
        <div class="settings-card">
          <h3>Business & industry</h3>
          <p class="card-desc">Changes re-tailor AI voice and sample reviews immediately.</p>
          <label class="label">Business name</label>
          <input class="input mb-3" id="set-name" value="Acme HVAC" />
          <label class="label">Industry</label>
          <select class="select mb-3" id="set-industry">
            <option value="hvac" selected>HVAC</option>
            <option value="dental">Dental</option>
            <option value="medspa">Med Spa</option>
            <option value="roofing">Roofing</option>
            <option value="auto">Auto Repair</option>
            <option value="plumbing">Plumbing</option>
            <option value="other">Other</option>
          </select>
          <label class="label">City / region</label>
          <input class="input mb-4" id="set-city" value="Austin, TX" />
          <button type="button" class="btn btn-primary btn-sm" id="btn-save-biz">Save & re-tailor</button>
        </div>
      `;
    }
    if (id === "voice") {
      return `
        <div class="settings-card">
          <h3>AI voice & example reply</h3>
          <p class="card-desc">Used to steer draft tone. Keep under 120 words; no invented refunds.</p>
          <label class="label">Voice notes</label>
          <textarea class="textarea mb-3" id="set-voice" rows="3">Warm, direct, accountable. Offer to fix issues on a call. Never invent refunds or policy exceptions.</textarea>
          <label class="label">Example reply</label>
          <textarea class="textarea mb-4" id="set-example" rows="4">Thank you for the feedback. I’m sorry we missed the mark — please call us so we can make it right.</textarea>
          <button type="button" class="btn btn-primary btn-sm" id="btn-save-voice">Save voice</button>
        </div>
      `;
    }
    if (id === "notifications") {
      return `
        <div class="settings-card">
          <h3>Web Audio · AJNotify</h3>
          <p class="card-desc">In-app tones when this tab is open. OS-level Web Push sound is limited by the browser — do not rely on it for urgent ≤3★ alerts.</p>
          <label class="label">Tone</label>
          <select class="select mb-3" id="set-tone">
            ${TONES.map((t) => `<option value="${t.id}">${t.label}</option>`).join("")}
          </select>
          <label class="label">Volume</label>
          <input type="range" id="set-volume" min="0" max="100" value="70" class="w-full mb-3" />
          <label class="flex items-center gap-2 mb-3 text-sm">
            <input type="checkbox" id="set-mute" /> Mute all tones
          </label>
          <label class="flex items-center gap-2 mb-4 text-sm">
            <input type="checkbox" id="set-urgent" checked /> ≤3★ Urgent Pulse (separate toggle)
          </label>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary btn-sm" id="test-5">Test 5★</button>
            <button type="button" class="btn btn-secondary btn-sm" id="test-3">Test 3★</button>
          </div>
        </div>
      `;
    }
    if (id === "qr") {
      return `
        <div class="settings-card">
          <h3>Review QR code</h3>
          <p class="card-desc">Print or share so customers can leave a Google review. Export as PNG.</p>
          <div id="qr-frame" style="width:200px;height:200px;background:var(--bg-muted);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;margin-bottom:var(--space-4);border:1px solid var(--border-hairline)">
            <span class="text-xs text-tertiary mono">QR placeholder · vendor/qrcode-generator.js</span>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-qr-export">Export PNG</button>
        </div>
      `;
    }
    if (id === "integrations") {
      return `
        <div class="settings-card">
          <h3>Integrations</h3>
          <p class="card-desc">Google Business Profile connection status.</p>
          ${ctx.googleConnected
            ? `<div class="banner banner-info">Connected · Live mode can sync when API access is granted. Demo tools remain available only in Demo mode.</div>
               <button type="button" class="btn btn-danger btn-sm" id="btn-disconnect">Disconnect Google</button>`
            : `<div class="banner banner-danger">Disconnected · Reviews are read-only. Composer disabled.</div>
               <button type="button" class="btn btn-primary btn-sm" id="btn-reconnect">Reconnect Google</button>`}
        </div>
        ${ctx.mode === "demo" ? `
        <div class="settings-card mt-4">
          <h3>Demo tools</h3>
          <p class="card-desc">Only visible in Demo mode.</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn btn-secondary btn-sm" id="demo-sim-review">Simulate review</button>
            <button type="button" class="btn btn-secondary btn-sm" id="demo-expire">Expire trial</button>
            <button type="button" class="btn btn-ghost btn-sm" id="demo-reset">Reset demo</button>
          </div>
        </div>` : ""}
      `;
    }
    // billing
    return `
      <div class="settings-card">
        <h3>Billing & plan</h3>
        <p class="card-desc">Starter $49 · Pro $99 · Growth $199 / mo. Annual = 2 months free. Founding cohort keeps rate for life.</p>
        ${ctx.trialExpired
          ? `<div class="banner banner-warning">Trial expired. Choose a plan to restore Approve / Regenerate.</div>`
          : `<div class="banner banner-info">Trial active · card on file · no charge until day 15 · 30-day money-back after first charge.</div>`}
        <div class="flex flex-col gap-3 mt-4">
          ${[
            { name: "Starter", price: 49 },
            { name: "Pro", price: 99 },
            { name: "Growth", price: 199 },
          ].map((p) => `
            <div class="card" style="padding:var(--space-4);display:flex;align-items:center;justify-content:space-between">
              <div>
                <div class="font-semibold">${p.name}</div>
                <div class="text-sm text-tertiary">$${p.price}/mo</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-checkout="${p.name.toLowerCase()}">Checkout (Creem)</button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function wireSection(root, ctx) {
    root.querySelector("#btn-save-biz")?.addEventListener("click", () => {
      AJUI.toast("Business saved", { detail: "AI voice and sample reviews will re-tailor on next draft." });
    });
    root.querySelector("#btn-save-voice")?.addEventListener("click", () => {
      AJUI.toast("Voice settings saved");
    });
    root.querySelector("#test-5")?.addEventListener("click", () => playTone(false));
    root.querySelector("#test-3")?.addEventListener("click", () => playTone(true));
    root.querySelector("#btn-qr-export")?.addEventListener("click", () => {
      AJUI.toast("PNG export", { detail: "In production, vendor/qrcode-generator.js renders and downloads the QR." });
    });
    root.querySelector("#btn-disconnect")?.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("afterjob:flags", { detail: { googleConnected: false } }));
      AJUI.toast("Google disconnected");
      render(root, { ...ctx, googleConnected: false });
    });
    root.querySelector("#btn-reconnect")?.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("afterjob:flags", { detail: { googleConnected: true } }));
      AJUI.toast("Google reconnected (simulated)");
      render(root, { ...ctx, googleConnected: true });
    });
    root.querySelector("#demo-sim-review")?.addEventListener("click", () => {
      if (ctx.googleConnected === false) {
        AJUI.toast("Blocked", { detail: "Reconnect Google to simulate reviews." });
        return;
      }
      AJUI.toast("Simulated 3★ review added", { detail: "Check Inbox" });
    });
    root.querySelector("#demo-expire")?.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("afterjob:flags", { detail: { trialExpired: true } }));
      AJUI.toast("Trial marked expired (demo)");
      render(root, { ...ctx, trialExpired: true });
    });
    root.querySelector("#demo-reset")?.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("afterjob:flags", { detail: { trialExpired: false, googleConnected: true } }));
      AJUI.toast("Demo reset");
      render(root, { ...ctx, trialExpired: false, googleConnected: true });
    });
    root.querySelectorAll("[data-checkout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        AJUI.toast("Creem checkout", { detail: `Plan: ${btn.dataset.checkout} · demo hook only` });
      });
    });
  }

  function playTone(urgent) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = urgent ? 880 : 523.25;
      gain.gain.value = 0.08;
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (urgent ? 0.35 : 0.2));
      osc.stop(audioCtx.currentTime + (urgent ? 0.4 : 0.25));
      AJUI.toast(urgent ? "Played ≤3★ urgent pulse" : "Played 5★ tone", { duration: 2000 });
    } catch (e) {
      AJUI.toast("Audio blocked", { detail: "Allow sound or interact with the page first." });
    }
  }

  global.AJSettings = { render };
})(typeof window !== "undefined" ? window : globalThis);
