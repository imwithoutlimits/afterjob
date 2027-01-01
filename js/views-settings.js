/* ============================================================
   AfterJob — Settings views (PRD §6.9):
   Profile · AI Voice · Notifications (email / SMS / push /
   NOTIFICATION SOUND tone picker) · Integrations · Billing ·
   Danger zone. Tabs map to /app/settings/:tab, with
   /app/settings/integrations and /app/settings/billing as the
   PRD's dedicated routes.
   ============================================================ */

const AJViewsSettings = (() => {
  "use strict";
  const { esc, icon, switchHtml, relTime } = AJUI;

  const TABS = [
    { id: "profile", label: "Profile", icon: "user" },
    { id: "voice", label: "AI voice", icon: "mic" },
    { id: "notifications", label: "Notifications", icon: "bell" },
    { id: "integrations", label: "Integrations", icon: "link" },
    { id: "billing", label: "Billing", icon: "dollar" },
    { id: "danger", label: "Danger zone", icon: "trash" },
  ];

  /* ---------- tone picker builders (the new feature) ---------- */

  function toneGrid(selectedId, groupLabel, idPrefix) {
    return `
      <div class="tone-grid" role="radiogroup" aria-label="${esc(groupLabel)}">
        ${AJTones.catalog.map((t) => `
          <button type="button" class="tone-card ${t.id === selectedId ? "selected" : ""}"
                  role="radio" aria-checked="${t.id === selectedId}"
                  data-tone="${t.id}" data-prefix="${idPrefix}">
            <span class="tone-play" data-play="${t.id}" role="button" tabindex="0"
                  aria-label="Preview ${esc(t.name)}">${icon("play", 13)}</span>
            <span class="tone-name">${esc(t.name)}</span>
            <span class="tone-desc">${esc(t.desc)}</span>
            <span class="tone-check">${icon("check", 12)}</span>
          </button>`).join("")}
      </div>`;
  }

  function wireToneGrid(root, idPrefix, onChange) {
    root.querySelectorAll(`.tone-card[data-prefix="${idPrefix}"]`).forEach((card) => {
      const select = () => {
        root.querySelectorAll(`.tone-card[data-prefix="${idPrefix}"]`).forEach((c) => {
          c.classList.toggle("selected", c === card);
          c.setAttribute("aria-checked", c === card ? "true" : "false");
        });
        onChange(card.dataset.tone);
      };
      card.addEventListener("click", select);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(); }
      });
      const playBtn = card.querySelector(`.tone-play[data-play="${card.dataset.tone}"]`);
      playBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const vol = AJStore.state.settings.volume;
        AJTones.preview(card.dataset.tone, { volume: AJStore.state.settings.soundEnabled ? vol : 0.8 });
      });
      playBtn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault(); e.stopPropagation();
          playBtn.click();
        }
      });
    });
  }

  /* ---------- Notifications tab ---------- */

  function proGateCard(feature, text) {
    return `
      <div class="card settings-card pro-locked">
        <div class="pro-lock-head">
          <h2>${icon("lock", 15)} ${esc(feature)}</h2>
          <span class="pill pill-amber">Pro</span>
        </div>
        <p class="muted">${esc(text)}</p>
        <a class="btn btn-secondary btn-sm" href="#/app/settings/billing">Upgrade to Pro</a>
      </div>`;
  }

  function notificationsTab(root) {
    const s = AJStore.state.settings;
    const u = AJStore.state.user || {};
    const pro = AJStore.hasProFeatures();

    const permText = {
      default: "Not asked yet — click the button to allow notifications for this site.",
      granted: "Allowed. Push-style alerts will show even when you're in another tab.",
      denied: "Blocked. Your browser was denied — unblock this site in browser settings to use push.",
    }[s.pushPermission] || "";

    return `
      <div class="card settings-card">
        <h2>${icon("mail", 15)} Email</h2>
        <p class="muted">Every plan gets email. Negative alerts are on by default.</p>
        ${switchHtml("set-email-neg", s.notifyEmailNegative, "Email me on 1–3★ reviews", { hint: "Recommended — this is the one you don't want to miss." })}
        ${switchHtml("set-email-all", s.notifyEmailEveryNew, "Email me on every new review", { hint: "Handy while volume is low." })}
      </div>

      ${pro ? `
      <div class="card settings-card">
        <h2>${icon("phone", 15)} SMS</h2>
        <p class="muted">Pro plan. Sent for 1–3★ reviews only, to your phone number.</p>
        ${u.phone
          ? switchHtml("set-sms", s.notifySmsNegative, `Text ${esc(u.phone)} on 1–3★ reviews`)
          : `<p class="inline-hint">${icon("alert", 14)} Add a phone number in <a href="#/app/settings/profile">Profile</a> first — SMS needs a verified number.</p>`}
      </div>

      <div class="card settings-card">
        <h2>${icon("bell", 15)} Web push (Pro)</h2>
        <p class="muted">Install AfterJob as an app, approve straight from the notification. Requires permission from your browser.</p>
        <div class="push-row">
          <button type="button" class="btn btn-secondary btn-sm" id="push-perm">${icon("bell", 14)} Enable browser notifications</button>
          <button type="button" class="btn btn-secondary btn-sm" id="push-test">Send test push</button>
          <button type="button" class="btn btn-secondary btn-sm" id="push-off">Turn off on this device</button>
          <span class="push-status muted small" id="push-status">${esc(permText)}</span>
        </div>
        ${switchHtml("set-push", s.notifyPush, "Push me on 1–3★ reviews", { hint: "You can turn this off without losing email or SMS." })}
      </div>` : proGateCard("SMS + Web push", "Get texts and lock-screen notifications on 1–3★ reviews — with one-tap approve so a job-site minute is enough.")}

      <div class="card settings-card tone-card-section" id="sound-section">
        <div class="tone-section-head">
          <h2>${icon("volume", 15)} Notification sound</h2>
          <p class="muted">The moment a new review comes in, AfterJob plays your tone — so you know it's a new review before you even look at the screen. Sounds are generated on your device; nothing to download. Saved on this device.</p>
        </div>
        ${switchHtml("set-sound", s.soundEnabled, "Play a sound when a new review arrives")}
        <div class="tone-pickers ${s.soundEnabled ? "" : "is-muted"}">
          <div class="tone-block">
            <div class="tone-block-label">Tone for new reviews</div>
            ${toneGrid(s.tonePositive, "Tone for new reviews", "pos")}
          </div>
          ${switchHtml("set-tone-neg", s.toneNegativeEnabled, "Use a distinct tone for negative reviews (1–3★)", { hint: "You'll know it's bad news before you look." })}
          <div class="tone-block ${s.toneNegativeEnabled ? "" : "is-hidden"}" id="neg-tone-block">
            <div class="tone-block-label">Tone for negative reviews</div>
            ${toneGrid(s.toneNegative, "Tone for negative reviews", "neg")}
          </div>
          <div class="volume-row">
            <label class="field-label" for="set-volume">${icon("volume", 13)} Volume</label>
            <input type="range" id="set-volume" min="0" max="100" value="${Math.round(s.volume * 100)}" aria-label="Notification volume">
            <span class="volume-val" id="volume-val">${Math.round(s.volume * 100)}%</span>
          </div>
          <div class="tone-test-row">
            <button type="button" class="btn btn-secondary btn-sm" id="test-pos">${icon("star", 14)} Test 5★ alert</button>
            <button type="button" class="btn btn-secondary btn-sm" id="test-neg">${icon("alert", 14)} Test 3★ alert</button>
            <span class="muted small">Shows the exact alert a new review triggers — sound included.</span>
          </div>
        </div>
      </div>`;
  }

  function wireNotificationsTab(root) {
    const bindSwitch = (id, key, after) => {
      const el = root.querySelector("#" + id);
      if (!el) return;
      el.addEventListener("change", () => {
        AJStore.updateSettings({ [key]: el.checked });
        if (after) after(el.checked);
      });
    };

    bindSwitch("set-email-neg", "notifyEmailNegative");
    bindSwitch("set-email-all", "notifyEmailEveryNew");
    bindSwitch("set-sms", "notifySmsNegative");
    bindSwitch("set-push", "notifyPush");

    const pushStatus = root.querySelector("#push-status");
    const setPushStatus = (msg) => { if (pushStatus) pushStatus.textContent = msg; };
    if (permBtn) {
      permBtn.addEventListener("click", async () => {
        if (!window.AJPush || !AJPush.supported()) {
          AJUI.toast({ kind: "error", title: "Notifications not supported", body: "This browser has no Web Push. On iPhone, add AfterJob to your Home Screen first (iOS 16.4+)." });
          return;
        }
        permBtn.disabled = true;
        try {
          const out = await AJPush.enable();
          if (out.ok) {
            AJStore.updateSettings({ pushPermission: "granted", notifyPush: true });
            AJStore.track("push-subscribed");
            setPushStatus("On for this device. 1–3★ reviews will push here even when AfterJob is closed.");
            AJUI.toast({ kind: "success", title: "Push enabled", body: "Press \u201cSend test push\u201d to prove it on this device." });
          } else if (out.reason === "not-configured") {
            setPushStatus("Push keys are not set on the server yet — this turns on once they are (docs/PUSH-SETUP.md).");
            AJUI.toast({ kind: "error", title: "Push not configured yet", body: "Server VAPID keys still need setting. Nothing is broken on this device." });
          } else {
            AJStore.updateSettings({ pushPermission: "denied" });
            setPushStatus("Blocked. Unblock this site in browser settings to use push.");
          }
        } catch (ex) {
          AJUI.toast({ kind: "error", title: "Could not enable push", body: ex.message || "Try again." });
        } finally { permBtn.disabled = false; }
      });
    }
    const pushTestBtn = root.querySelector("#push-test");
    if (pushTestBtn) {
      pushTestBtn.addEventListener("click", async () => {
        pushTestBtn.disabled = true;
        try {
          const out = await AJPush.test();
          AJUI.toast(out.sent > 0
            ? { kind: "success", title: "Test push sent", body: "Check this device's notifications — tap opens your inbox." }
            : { kind: "error", title: "No device received it", body: "Enable push on this device first, then test again." });
        } catch (ex) {
          AJUI.toast({ kind: "error", title: "Test push failed", body: ex.message || "Try again." });
        } finally { pushTestBtn.disabled = false; }
      });
    }
    const pushOffBtn = root.querySelector("#push-off");
    if (pushOffBtn) {
      pushOffBtn.addEventListener("click", async () => {
        await AJPush.disable().catch(() => {});
        setPushStatus("Off on this device. Email and SMS are unchanged.");
      });
    }

    const section = root.querySelector("#sound-section");

    bindSwitch("set-sound", "soundEnabled", (checked) => {
      section.querySelector(".tone-pickers").classList.toggle("is-muted", !checked);
    });
    bindSwitch("set-tone-neg", "toneNegativeEnabled", (checked) => {
      const block = section.querySelector("#neg-tone-block");
      block.classList.toggle("is-hidden", !checked);
      if (checked) AJTones.preview(AJStore.state.settings.toneNegative, { volume: AJStore.state.settings.volume });
    });

    wireToneGrid(section, "pos", (id) => {
      AJStore.updateSettings({ tonePositive: id });
      AJTones.preview(id, { volume: AJStore.state.settings.volume });
    });
    wireToneGrid(section, "neg", (id) => {
      AJStore.updateSettings({ toneNegative: id });
      AJTones.preview(id, { volume: AJStore.state.settings.volume });
    });

    const vol = root.querySelector("#set-volume");
    if (vol) {
      vol.addEventListener("input", () => {
        root.querySelector("#volume-val").textContent = vol.value + "%";
      });
      vol.addEventListener("change", () => {
        const v = Number(vol.value) / 100;
        AJStore.updateSettings({ volume: v });
        if (v > 0) AJTones.preview(AJStore.state.settings.tonePositive, { volume: v });
      });
    }

    const testPos = root.querySelector("#test-pos");
    if (testPos) {
      testPos.addEventListener("click", () => {
        if (AJNotify) AJNotify.demoAlert(5);
      });
    }
    const testNeg = root.querySelector("#test-neg");
    if (testNeg) {
      testNeg.addEventListener("click", () => {
        if (AJNotify) AJNotify.demoAlert(3);
      });
    }
  }

  /* ---------- Profile tab ---------- */

  function industryOptionsHtml(selectedId) {
    return AJIndustries.groups().map((group) => {
      const opts = AJIndustries.all()
        .filter((i) => i.group === group)
        .map((i) => `<option value="${i.id}" ${i.id === selectedId ? "selected" : ""}>${esc(i.label)}</option>`)
        .join("");
      return `<optgroup label="${esc(group)}">${opts}</optgroup>`;
    }).join("");
  }

  function profileTab() {
    const u = AJStore.state.user || {};
    return `
      <div class="card settings-card">
        <h2>${icon("user", 15)} Profile</h2>
        <p class="muted">Used across drafts, alerts and your request page. Changing your industry re-tailors the sample inbox.</p>
        <form id="profile-form" novalidate>
          <div class="field-row">
            <div class="field">
              <label for="pf-name">Your name</label>
              <input id="pf-name" type="text" value="${esc(u.name || "")}">
            </div>
            <div class="field">
              <label for="pf-company">Business display name</label>
              <input id="pf-company" type="text" value="${esc(u.company || "")}" placeholder="${esc(AJStore.industry().sampleCompany)}">
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label for="pf-vertical">Industry</label>
              <select id="pf-vertical">${industryOptionsHtml(u.industry || AJIndustries.DEFAULT_ID)}</select>
            </div>
            <div class="field">
              <label for="pf-city">Location <span class="optional">one location</span></label>
              <input id="pf-city" type="text" value="${esc(u.city || "")}" placeholder="City, State">
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label for="pf-phone">Phone (for SMS + negative-review replies)</label>
              <input id="pf-phone" type="tel" value="${esc(u.phone || "")}" placeholder="(555) 555-0100">
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Save profile</button>
        </form>
      </div>
      <div class="card settings-card account-card">
        <h2>${icon("logout", 15)} Account</h2>
        <p class="muted">${u.email ? `Signed in as <strong>${esc(u.email)}</strong>. ` : ""}Sign out of AfterJob on this device. Your reviews, drafts and plan stay saved.</p>
        <button type="button" class="btn btn-secondary signout-btn" data-signout>${icon("logout", 15)}<span>Sign out</span></button>
      </div>
      <div class="card settings-card">
        <h2>${icon("mail", 15)} Help &amp; support</h2>
        <p class="muted">Questions, billing help, or something not working? Email <a href="mailto:support@useafterjob.app">support@useafterjob.app</a> — a human replies.</p>
      </div>`;
  }

  function wireProfileTab(root) {
    root.querySelector("#profile-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const company = root.querySelector("#pf-company").value.trim();
      if (!company) {
        AJUI.toast({ kind: "error", title: "Business name is required", body: "Drafts sign off with it." });
        return;
      }
      const prevIndustry = AJStore.currentIndustryId();
      const nextIndustry = root.querySelector("#pf-vertical").value;
      const city = root.querySelector("#pf-city").value.trim();
      const i = AJIndustries.get(nextIndustry);
      AJStore.updateUser({
        name: root.querySelector("#pf-name").value.trim(),
        company,
        industry: nextIndustry,
        vertical: i.label,
        city,
        phone: root.querySelector("#pf-phone").value.trim(),
      });
      if (nextIndustry !== prevIndustry) {
        AJUI.confirm({
          title: `Switch to ${i.label}?`,
          body: "Replace the sample reviews with ones for this industry? Cancel keeps your current inbox — the vocabulary and templates switch either way.",
          confirmLabel: "Replace samples",
        }).then((ok) => {
          if (ok) {
            AJStore.reseedIndustry(nextIndustry, company);
            AJRouter.render();
          }
        });
      }
      AJUI.toast({ kind: "success", title: "Profile saved" });
      AJRouter.render();
    });
  }

  /* ---------- AI voice tab ---------- */

  function voiceTab() {
    const s = AJStore.state.settings;
    return `
      <div class="card settings-card">
        <h2>${icon("mic", 15)} AI voice</h2>
        <p class="muted">Steers every draft: professional, concise, no slang, no emojis — always. Add anything specific about how your shop talks.</p>
        <form id="voice-form" novalidate>
          <div class="field">
            <label for="vf-notes">How we sound</label>
            <textarea id="vf-notes" rows="4" placeholder="e.g. Plain-spoken and friendly. Mention same-day service when it applies. Sign off with '— Ridgeline crew'.">${esc(s.aiVoiceNotes || "")}</textarea>
          </div>
          <div class="field">
            <label for="vf-example">Example of a reply you like <span class="optional">optional</span></label>
            <textarea id="vf-example" rows="4" placeholder="Paste one reply you've written that sounds right. New drafts will follow it.">${esc(s.aiVoiceExample || "")}</textarea>
            <p class="field-hint">If set, drafts follow this example directly. Leave empty for the standard AfterJob voice.</p>
          </div>
          <button type="submit" class="btn btn-primary">Save voice</button>
        </form>
      </div>`;
  }

  function wireVoiceTab(root) {
    root.querySelector("#voice-form").addEventListener("submit", (e) => {
      e.preventDefault();
      AJStore.updateSettings({
        aiVoiceNotes: root.querySelector("#vf-notes").value.trim(),
        aiVoiceExample: root.querySelector("#vf-example").value.trim(),
      });
      AJUI.toast({ kind: "success", title: "AI voice saved", body: "Next draft you generate will use it." });
    });
  }

  /* ---------- Integrations tab (PRD §5.6) ---------- */

  function integrationsTab() {
    const g = AJStore.state.google;
    const connected = g.status === "connected";
    return `
      <div class="card settings-card">
        <h2>${icon("google", 15)} Google Business Profile</h2>
        <div class="integration-status ${connected ? "is-ok" : "is-off"}">
          <span class="status-dot"></span>
          <div>
            <strong>${connected ? "Connected" : "Disconnected"}</strong>
            <div class="muted small">
              ${connected
                ? `${esc(g.locationName)} · last sync ${relTime(g.lastSyncAt)}`
                : "Historical reviews stay read-only. No new reviews while disconnected."}
            </div>
          </div>
        </div>
        <div class="composer-actions">
          ${connected ? `
            <button type="button" class="btn btn-secondary btn-sm" id="sync-now">${icon("refresh", 14)} Sync now</button>
            <button type="button" class="btn btn-ghost" id="disconnect">${icon("x", 14)} Disconnect</button>`
          : `<button type="button" class="btn btn-primary" id="reconnect">${icon("google", 15)} Reconnect Google</button>`}
        </div>
        <p class="field-hint">AfterJob checks for new reviews every 15–30 minutes. Disconnecting stops all new syncs; nothing is ever posted while disconnected.</p>
      </div>
      <div data-agency-card data-agency-context="settings"></div>`;
  }

  function wireIntegrationsTab(root) {
    const sync = root.querySelector("#sync-now");
    if (sync) {
      sync.addEventListener("click", () => {
        sync.disabled = true;
        sync.innerHTML = '<span class="spinner spinner-sm"></span> Syncing…';
        setTimeout(() => {
          AJStore.markSynced();
          AJUI.toast({ kind: "info", title: "Sync complete", body: "No new reviews since the last check." });
          AJRouter.render();
        }, 900);
      });
    }
    const disc = root.querySelector("#disconnect");
    if (disc) {
      disc.addEventListener("click", async () => {
        const ok = await AJUI.confirm({
          title: "Disconnect Google?",
          body: "New reviews stop syncing right away. Your existing reviews stay here, read-only, and a banner will remind you to reconnect.",
          confirmLabel: "Disconnect",
          danger: true,
        });
        if (ok) {
          AJStore.disconnectGoogle();
          AJUI.toast({ kind: "info", title: "Google disconnected", body: "Reconnect any time from this page." });
          AJRouter.render();
        }
      });
    }
    const recon = root.querySelector("#reconnect");
    if (recon) {
      recon.addEventListener("click", () => {
        const m = AJUI.modal(`
          <div class="oauth-head">${icon("google", 22)} <span>Sign in with Google</span></div>
          <p class="modal-body">Reconnect your Google Business Profile to resume review syncs.</p>
          <ul class="oauth-scopes">
            <li>Read reviews and ratings</li>
            <li>Post public replies you approved</li>
          </ul>
          <p class="demo-note">Demo consent screen — no real Google account is involved.</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" id="oa-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="oa-approve">Allow</button>
          </div>`);
        m.el.querySelector("#oa-cancel").addEventListener("click", m.close);
        m.el.querySelector("#oa-approve").addEventListener("click", () => {
          m.close();
          AJStore.connectGoogle();
          AJUI.toast({ kind: "success", title: "Google reconnected", body: "New reviews will sync again." });
          AJRouter.render();
        });
      });
    }
  }

  /* ---------- Billing tab (PRD §6.10) ---------- */

  const PLANS = {
    trial: { label: "Free trial", monthly: 0, annual: 0, features: ["Full feature access", "14 days · card required, no charge for 14 days"] },
    starter: { label: "Starter", monthly: 49, annual: 490, features: ["1 location", "Review inbox + instant negative alerts", "AI reply drafts — you approve every one", "Request link + QR", "Backlog cleanup view", "Basic analytics · 2 users"] },
    pro: { label: "Pro", monthly: 99, annual: 990, features: ["Everything in Starter, plus:", "Automated review requests by text (ask everyone)", "Weekly Google post drafts in your approve inbox", "Monthly reputation report"] },
    growth: { label: "Growth", monthly: 199, annual: 1990, features: ["Everything in Pro, plus:", "Missed-call text-back + AI qualification", "Owner summary text + leads inbox", "Weekly \u201cleads recovered\u201d report"] },
  };

  const PLAN_KEY_LABELS = {
    starter: "Starter", pro: "Pro", growth: "Growth",
    "starter-annual": "Starter (annual)", "pro-annual": "Pro (annual)", "growth-annual": "Growth (annual)",
    "founding-499": "Growth (founding $499 first year, then $59/mo)",
    "founding-starter": "Starter (founding, legacy)", "founding-pro": "Pro (founding, legacy)",
    "lifetime-pro": "Lifetime · Growth incl. Lead Saver (founding)",
  };
  function billingTab() {
    const u = AJStore.state.user || {};
    const plan = PLANS[u.plan || "trial"] ? (u.plan || "trial") : "trial";
    const billing = u.billing || {};
    const planKey = billing.planKey || null;
    const currentLabel = (planKey && PLAN_KEY_LABELS[planKey]) || PLANS[plan].label;
    const priceCents = typeof billing.priceCents === "number" ? billing.priceCents : null;
    const currentPrice = priceCents !== null
      ? `$${(priceCents / 100).toLocaleString()}${planKey === "lifetime-pro" ? " once" : planKey === "founding-499" ? " first year, then $59/mo" : planKey && planKey.endsWith("-annual") ? "/yr" : "/mo"}`
      : `$${plan === "trial" ? "0" : PLANS[plan].monthly}/mo`;
    const trialing = billing.status === "trialing";
    const trialEndLabel = trialing && u.trialEnds
      ? new Date(u.trialEnds).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
      : null;
    const daysLeft = AJStore.trialDaysLeft();
    const live = AJStore.getMode() === "live";
    const billingLive = live && AJApi.billingEnabled();
    return `
      <div class="card settings-card">
        <h2>${icon("dollar", 15)} Current plan</h2>
        <div class="billing-current">
          <div><strong>${currentLabel}</strong> — ${currentPrice}
            ${trialing ? `<span class="pill pill-green">Trialing</span>${trialEndLabel ? ` <span class="muted">· trial ends ${trialEndLabel}, then ${currentPrice}</span>` : ""}` : ""}
            ${plan === "trial" && !trialing && !AJStore.isTrialExpired() ? `<span class="muted">· ${daysLeft} day${daysLeft === 1 ? "" : "s"} left</span>` : ""}
            ${AJStore.isTrialExpired() ? '<span class="pill pill-red">Trial ended</span>' : ""}</div>
          <span class="muted small">${live
            ? (billingLive
              ? "Payments run through Creem (creem.io), merchant of record — cards, invoices and taxes handled there."
              : "Live mode: billing is not configured yet (set CREEM_API_KEY + product IDs — see docs/CREEM-SETUP.md).")
            : "Demo mode: checkout is simulated locally, no payment is made."}</span>
        </div>
        ${live ? '<button type="button" class="btn btn-secondary btn-sm" id="portal-btn">Manage subscription (Creem)</button>' : '<button type="button" class="btn btn-secondary btn-sm" id="portal-btn">Manage billing (demo)</button>'}
      </div>

      <div class="billing-cycle" role="group" aria-label="Billing cycle">
        <button type="button" class="chip chip-active" data-cycle="monthly">Monthly</button>
        <button type="button" class="chip" data-cycle="annual">Annual <span class="chip-note">2 months free</span></button>
        <button type="button" class="chip" data-cycle="founding">Founding (Growth) <span class="chip-note">$499 first year, then $59/mo</span></button>
        <button type="button" class="chip" data-cycle="lifetime">Lifetime (Growth) <span class="chip-note">$999 · 10 spots</span></button>
      </div>

      <div class="pricing-grid settings-pricing">
        ${["starter", "pro", "growth"].map((p) => {
          const pl = PLANS[p];
          return `
          <div class="card price-card ${p === "pro" ? "price-featured" : ""} ${plan === p ? "is-current" : ""}">
            ${plan === p ? '<div class="pill pill-green price-flag">Current plan</div>' : p === "pro" ? '<div class="pill pill-green price-flag">Recommended for most shops</div>' : ""}
            <h3>${pl.label}</h3>
            <div class="price" data-price="${p}">$${pl.monthly}<span>/mo</span></div>
            <ul>${pl.features.map((f) => `<li>${f}</li>`).join("")}</ul>
            ${plan === p
              ? '<button type="button" class="btn btn-secondary btn-block" disabled>Your plan</button>'
              : `<button type="button" class="btn ${p === "pro" ? "btn-primary" : "btn-secondary"} btn-block" data-upgrade="${p}">Switch to ${pl.label}</button>`}
          </div>`;
        }).join("")}
      </div>
      <p class="muted small">Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life. Regular plans: 14-day trial, card required, no charge for 14 days, cancel anytime before day 14. Founding plans have no free trial — charged today. 30-day money-back guarantee from your first charge on every plan, founding included. Founding 20: $499 for your first year, then $59/mo locked while subscribed — or $999 Lifetime (10 spots). Both founding doors are Growth in full, Lead Saver missed-call text-back included, one location, fair-use. Nothing posts without your tap.</p>`;
  }

  function wireBillingTab(root) {
    let cycle = "monthly";
    root.querySelectorAll("[data-cycle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cycle = btn.dataset.cycle;
        root.querySelectorAll("[data-cycle]").forEach((b) => b.classList.toggle("chip-active", b === btn));
        root.querySelectorAll("[data-price]").forEach((el) => {
          const p = el.dataset.price;
          el.innerHTML = cycle === "founding"
            ? `$499<span> first year · then $59/mo locked · Growth</span>`
            : cycle === "lifetime"
            ? `$999<span> once · Growth for life</span>`
            : cycle === "annual"
              ? `$${PLANS[p].annual.toLocaleString()}<span>/yr · 2 months free</span>`
              : `$${PLANS[p].monthly}<span>/mo launch price</span>`;
        });
      });
    });

    root.querySelectorAll("[data-upgrade]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const p = btn.dataset.upgrade;
        const live = AJStore.getMode() === "live" && AJApi.billingEnabled();
        if (!live) {
          const amount = cycle === "founding" ? 499 : cycle === "lifetime" ? 999 : cycle === "annual" ? PLANS[p].annual : PLANS[p].monthly;
          const m = AJUI.modal(`
            <div class="oauth-head">${icon("dollar", 20)} <span>${cycle === "founding" ? "Founding" : cycle === "lifetime" ? "Lifetime" : "Monthly"} checkout — ${PLANS[p].label}</span></div>
            <div class="checkout-summary">
              <div><span>AfterJob ${PLANS[p].label}</span><strong>$${amount.toLocaleString()}${cycle === "founding" ? " first year, then $59/mo" : cycle === "lifetime" ? " once" : cycle === "annual" ? "/yr" : "/mo"}</strong></div>
              ${cycle === "annual" ? '<div class="muted small">Includes 2 months free.</div>' : ""}
            </div>
            <p class="demo-note">Demo checkout — no payment call is made. In live mode this opens a Creem.io checkout: card required, no charge for 14 days on trial plans, cancel anytime before day 14, 30-day money-back guarantee from your first charge.</p>
            <div class="modal-actions">
              <button type="button" class="btn btn-secondary" id="co-cancel">Cancel</button>
              <button type="button" class="btn btn-primary" id="co-pay">Confirm switch to ${PLANS[p].label}</button>
            </div>`);
          m.el.querySelector("#co-cancel").addEventListener("click", m.close);
          m.el.querySelector("#co-pay").addEventListener("click", () => {
            m.close();
            AJStore.setPlan(p);
            AJUI.toast({ kind: "success", title: `You're on ${PLANS[p].label}`, body: "Demo checkout — plan switched locally." });
            AJRouter.render();
          });
          return;
        }

        // live: create a Creem checkout session and redirect
        btn.disabled = true;
        btn.textContent = "Opening checkout…";
        try {
          const res = await AJApi.createCheckout(cycle === "founding" ? "founding-499" : cycle === "lifetime" ? "lifetime" : cycle === "annual" ? p + "-annual" : p);
          if (res && res.url) {
            window.location.href = res.url;
            return;
          }
          AJUI.toast({ kind: "error", title: "Checkout unavailable", body: (res && res.error) || "Billing is not configured yet." });
        } catch (err) {
          AJUI.toast({ kind: "error", title: "Checkout failed", body: err.message || "Try again in a moment." });
        } finally {
          btn.disabled = false;
          btn.textContent = `Switch to ${PLANS[p].label}`;
        }
      });
    });

    const portal = root.querySelector("#portal-btn");
    if (portal) {
      portal.addEventListener("click", () => {
        const live = AJStore.getMode() === "live";
        const m = AJUI.modal(`
          <div class="oauth-head">${icon("external", 18)} <span>${live ? "Creem customer portal" : "Billing portal (demo)"}</span></div>
          <p class="modal-body">${live
            ? "Creem hosts the customer portal (update card, invoices, cancel). Connect a portal link once your Creem account has one — see docs/CREEM-SETUP.md."
            : "In production this opens the Creem customer portal where you can update cards, switch plans or cancel. The demo stops here — billing state is local."}</p>
          <div class="modal-actions"><button type="button" class="btn btn-primary" id="pt-ok">Got it</button></div>`);
        m.el.querySelector("#pt-ok").addEventListener("click", m.close);
      });
    }
  }

  /* ---------- Danger zone ---------- */

  function dangerTab() {
    const live = AJStore.getMode() === "live";
    return `
      ${live ? "" : `
      <div class="card settings-card danger-card">
        <h2>Reset demo data</h2>
        <p class="muted">Brings back the sample reviews for your industry and clears replies. Keeps your profile and device preferences (including your notification tone).</p>
        <button type="button" class="btn btn-secondary" id="reset-demo">${icon("refresh", 14)} Reset demo data</button>
      </div>`}
      <div class="card settings-card danger-card">
        <h2>Delete account</h2>
        <p class="muted">${live
          ? "Permanently removes your account, reviews, drafts and synced data from our servers, and cancels any active subscription."
          : "Removes your profile and all local data, and severs the Google connection. Nothing is recoverable."}</p>
        <button type="button" class="btn btn-danger" id="delete-account">${icon("trash", 14)} Delete account</button>
      </div>`;
  }

  function wireDangerTab(root) {
    const resetBtn = root.querySelector("#reset-demo");
    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        const ok = await AJUI.confirm({
          title: "Reset demo data?",
          body: "Sample reviews and replies are restored. Your profile and notification preferences are kept.",
          confirmLabel: "Reset demo",
        });
        if (ok) {
          AJStore.resetDemo(true);
          AJUI.toast({ kind: "success", title: "Demo data reset" });
          AJRouter.render();
        }
      });
    }
    const del = root.querySelector("#delete-account");
    if (del) {
      del.addEventListener("click", async () => {
        const live = AJStore.getMode() === "live";
        const ok = await AJUI.confirm({
          title: "Delete account?",
          body: live
            ? "All server data (profile, reviews, drafts) is permanently removed and your subscription is canceled. This cannot be undone."
            : "All local data is wiped and the Google connection is severed. This cannot be undone.",
          confirmLabel: "Delete everything",
          danger: true,
        });
        if (ok) {
          if (live) {
            await AJApi.deleteAccount().catch(() => {});
            AJApi.logout().catch(() => {});
          }
          AJStore.wipeAll();
          AJUI.toast({ kind: "info", title: "Account deleted", body: live ? "All server and local data removed." : "All local data removed." });
          AJRouter.go("");
        }
      });
    }
  }

  /* ---------- settings page ---------- */

  function settings(params) {
    const tab = TABS.some((t) => t.id === params.tab) ? params.tab : "profile";
    let content = "";
    if (tab === "profile") content = profileTab();
    else if (tab === "voice") content = voiceTab();
    else if (tab === "notifications") content = notificationsTab();
    else if (tab === "integrations") content = integrationsTab();
    else if (tab === "billing") content = billingTab();
    else content = dangerTab();

    const html = `
      ${AJShell("settings", `
        <div class="page-head">
          <div>
            <h1>Settings</h1>
            <p class="page-sub">Account, voice, alerts and billing.</p>
          </div>
        </div>
        <div class="settings-grid">
          <nav class="settings-tabs" aria-label="Settings sections">
            ${TABS.map((t) => `
              <a class="settings-tab ${t.id === tab ? "active" : ""} ${t.id === "danger" ? "tab-danger" : ""}"
                 href="#/app/settings/${t.id}">
                ${icon(t.icon, 15)} ${t.label}
              </a>`).join("")}
          </nav>
          <div class="settings-content">${content}</div>
        </div>
      `)}`;

    return {
      html,
      mount(root) {
        if (tab === "profile") wireProfileTab(root);
        else if (tab === "voice") wireVoiceTab(root);
        else if (tab === "notifications") wireNotificationsTab(root);
        else if (tab === "integrations") wireIntegrationsTab(root);
        else if (tab === "billing") wireBillingTab(root);
        else wireDangerTab(root);
      },
    };
  }

  return { settings };
})();
