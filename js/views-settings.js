/* ------------------------------------------------------------------
   AfterJob Settings — business profile (17 verticals), notifications
   (AJNotify tones + push approval guard + OS limitation notes),
   integrations (Google disconnect -> read-only, Twilio, n8n, AI
   offline-fallback test), Creem billing (trial, 402 simulation,
   legacy pricing audit note), demo controls (forcedemo, reset).
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};
  var ui = AJ.ui, esc = ui.escapeHtml;

  AJ.views = AJ.views || {};
  AJ.views.settings = function (root, ctx) {
    var b = AJ.state.business || {}, st = AJ.state.settings || {}, it = AJ.state.integrations || {};
    var plan = AJ.state.plan || { tier: 'pro', trial: { total: 14, day: 3, cardOnFile: true } };
    var toneKeys = Object.keys(ui.AJNotify.tones);

    root.innerHTML = '<div class="section" style="max-width:860px;padding-top:26px">' +
      '<h2 style="font-size:21px;margin-bottom:4px">Settings</h2>' +
      '<div class="small muted" style="margin-bottom:16px">' + (ctx.demo ? 'Demo workspace — changes live until you reset demo data.' : 'Saved to your workspace on the server.') + '</div>' +

      /* ---- business profile ---- */
      '<div class="card card-pad" style="margin-bottom:14px"><b class="card-title">' + ui.icon('store', 15) + ' Business profile</b>' +
      '<div class="pillars" style="grid-template-columns:1fr 1fr;margin-top:14px">' +
      '<div class="field"><label class="label" for="aj-set-name">Business name</label><input class="input" id="aj-set-name" value="' + esc(b.name || '') + '"></div>' +
      '<div class="field"><label class="label" for="aj-set-vert">Vertical</label><select class="select" id="aj-set-vert">' +
      AJ.verticals.map(function (v) { return '<option value="' + v[0] + '"' + (v[0] === b.vertical ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label class="label" for="aj-set-city">City</label><input class="input" id="aj-set-city" value="' + esc(b.city || '') + '"></div>' +
      '<div class="field"><label class="label" for="aj-set-phone">Public phone</label><input class="input" id="aj-set-phone" value="' + esc(b.phone || '') + '"></div></div>' +
      '<button class="btn btn-primary btn-sm" id="aj-set-save" style="margin-top:14px">Save profile</button></div>' +

      /* ---- notifications ---- */
      '<div class="card card-pad" style="margin-bottom:14px" id="notify"><b class="card-title">' + ui.icon('bell', 15) + ' Notifications &amp; sounds</b>' +
      '<div class="pillars" style="grid-template-columns:1fr 1fr;margin-top:14px">' +
      '<div class="field"><label class="label" for="aj-set-tone">Tone</label><select class="select" id="aj-set-tone">' +
      toneKeys.map(function (t) { return '<option value="' + t + '"' + (t === st.tone ? ' selected' : '') + '>' + t.charAt(0).toUpperCase() + t.slice(1) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label class="label" for="aj-set-vol">Volume (' + Math.round((st.volume || .5) * 100) + '%)</label>' +
      '<input class="input" id="aj-set-vol" type="range" min="0" max="1" step="0.05" value="' + (st.volume == null ? .5 : st.volume) + '" style="padding:0;height:auto"></div></div>' +
      '<div class="stack" style="margin-top:12px;gap:10px">' +
      '<label class="between card card-pad" style="padding:10px 13px;cursor:pointer"><span class="small"><b>Mute all tones</b> — visual pulse stays on as the accessibility fallback</span>' +
      '<span class="toggle"><input type="checkbox" id="aj-set-mute"' + (st.muted ? ' checked' : '') + '><span class="toggle-track"><span class="toggle-thumb"></span></span></span></label>' +
      '<label class="between card card-pad" style="padding:10px 13px;cursor:pointer"><span class="small"><b>Urgent pulse for critical reviews (1-3\u2605)</b> — tone repeats, edge flash</span>' +
      '<span class="toggle"><input type="checkbox" id="aj-set-urgent"' + (st.urgentPulse ? ' checked' : '') + '><span class="toggle-track"><span class="toggle-thumb"></span></span></span></label></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn btn-sm" id="aj-tone-test">Test tone</button>' +
      '<button class="btn btn-sm" id="aj-tone-urgent">Test urgent pulse</button>' +
      '<button class="btn btn-sm btn-ghost" id="aj-push-test">Test approval push</button></div>' +
      '<div class="xsmall muted" style="margin-top:10px">OS push limits: desktop web push may not play sounds or badges on every OS, and iOS shows banners only when the browser is foregrounded. In-app tones and the screen-edge pulse always work — the notification <b>routes attention to the approval drawer and never approves anything itself</b>.</div></div>' +

      /* ---- integrations ---- */
      '<div class="card card-pad" style="margin-bottom:14px"><b class="card-title">' + ui.icon('plug', 15) + ' Integrations</b>' +
      '<div class="stack" style="margin-top:14px;gap:10px">' +
      googleCard() +
      '<div class="between card card-pad" style="padding:12px 14px">' + ui.icon('message', 16) +
      '<div style="flex:1"><b style="font-size:13px">Twilio SMS</b><div class="xsmall muted">' + (it.twilio && it.twilio.status === 'connected' ? 'Connected · ' + esc(it.twilio.number || '') + ' · ' + (it.twilio.sentThisMonth || 0) + ' texts this month' : 'Not configured — Lead Saver waits for your sender number.') + '</div></div>' +
      '<span class="chip ' + (it.twilio && it.twilio.status === 'connected' ? 'chip-ok' : 'chip-warn') + '">' + esc(it.twilio ? it.twilio.status : 'unknown') + '</span></div>' +
      '<div class="card card-pad" style="padding:12px 14px">' + ui.icon('workflow', 16) +
      '<div style="flex:1"><b style="font-size:13px">n8n automation webhook</b>' +
      '<div class="row" style="margin-top:6px"><code style="flex:1;overflow:hidden;text-overflow:ellipsis" id="aj-n8n-url">' + esc(it.n8n && it.n8n.url || 'not set') + '</code>' +
      '<button class="btn btn-sm btn-ghost" id="aj-n8n-copy">' + ui.icon('copy', 13) + '</button></div>' +
      '<div class="xsmall muted" style="margin-top:5px">Post-call routing, CRM hand-off, anything n8n can do — AfterJob sends the event, your workflow owns the rest.</div></div></div>' +
      '<div class="between card card-pad" style="padding:12px 14px">' + ui.icon('sparkle', 16) +
      '<div style="flex:1"><b style="font-size:13px">AI draft service</b><div class="xsmall muted">15 drafts per rolling minute. Unreachable service falls back to offline templates — same guardrails.</div></div>' +
      '<label class="row small" style="gap:7px;cursor:pointer" title="Edge-case check: force the offline template fallback path"><input type="checkbox" id="aj-ai-offline"' + (it.ai && it.ai.forcedOffline ? ' checked' : '') + '> force offline fallback</label></div></div>' +

      /* ---- billing ---- */
      '<div class="card card-pad" style="margin-bottom:14px" id="billing"><b class="card-title">' + ui.icon('card', 15) + ' Billing — Creem</b>' +
      '<div class="between wrap" style="margin-top:12px;gap:10px">' +
      '<span class="chip chip-ok">' + esc(plan.tier || 'pro') + ' plan · $' + ({ starter: 49, pro: 99, growth: 199 }[plan.tier] || 99) + '/mo</span>' +
      '<span class="chip">trial day ' + (plan.trial ? plan.trial.day : 0) + ' of ' + (plan.trial ? plan.trial.total : 14) + '</span>' +
      '<span class="chip">' + (plan.trial && plan.trial.cardOnFile ? 'card on file' : 'no card') + '</span></div>' +
      '<div class="pillars" style="grid-template-columns:repeat(3,1fr);margin-top:14px">' +
      AJ.pricing.plans.map(function (p) {
        return '<div class="card card-pad" style="text-align:center"><b style="font-size:13px">' + p.name + '</b><div class="mono" style="font-size:19px;font-weight:600;margin:6px 0">$' + p.monthly + '</div><button class="btn btn-sm ' + (p.key === plan.tier ? '' : 'btn-primary') + ' aj-plan" data-plan="' + p.key + '" ' + (p.key === plan.tier ? 'disabled' : '') + '>' + (p.key === plan.tier ? 'current' : 'switch') + '</button></div>';
      }).join('') + '</div>' +
      '<div class="row wrap" style="margin-top:12px;gap:9px">' +
      '<button class="btn btn-sm" id="aj-402">' + ui.icon('alert', 13) + 'Simulate trial expiry (402)</button>' +
      '<button class="btn btn-sm btn-ghost" id="aj-402-clear">Restore trial</button></div>' +
      '<details class="faq-item card" style="margin-top:12px;padding:0 14px"><summary class="small" style="font-weight:600;padding:11px 0">Legacy pricing audit note</summary><div class="faq-body">' + esc(AJ.pricing.legacy.audit) + '</div></details>' +
      '<p class="xsmall muted" style="margin:10px 0 0">Annual billing on any plan is real arithmetic: 10 months billed, 12 delivered. No strikethrough theater, no invented "compare-at" numbers.</p></div>' +

      /* ---- demo controls ---- */
      '<div class="card card-pad" style="margin-bottom:14px"><b class="card-title">' + ui.icon('settings', 15) + ' Demo &amp; data controls</b>' +
      '<div class="stack" style="margin-top:12px;gap:10px">' +
      '<label class="between card card-pad" style="padding:10px 13px;cursor:pointer"><span class="small"><b>Always start in demo</b> — <code>afterjob.forcedemo</code> persists in localStorage</span>' +
      '<span class="toggle"><input type="checkbox" id="aj-forced"' + (localStorage.getItem('afterjob.forcedemo') === '1' ? ' checked' : '') + '><span class="toggle-track"><span class="toggle-thumb"></span></span></span></label>' +
      '<div class="row"><button class="btn btn-sm" id="aj-reset-demo">Reset demo data</button>' +
      '<button class="btn btn-sm btn-ghost" id="aj-exit-demo">Exit demo to landing</button></div></div></div>';

    /* ---- wiring ---- */
    function saveProfile() {
      b.name = root.querySelector('#aj-set-name').value;
      b.vertical = root.querySelector('#aj-set-vert').value;
      b.city = root.querySelector('#aj-set-city').value;
      b.phone = root.querySelector('#aj-set-phone').value;
      if (AJ.state.mode === 'demo') { AJ.demo.data.business = JSON.parse(JSON.stringify(b)); ui.toast('Profile saved (demo — persists until reset).', 'ok'); }
      else { AJ.store.saveSettings({ business: b }).then(function (r) { ui.toast(r && r.ok ? 'Profile saved.' : 'Could not reach the server — profile kept locally.', r && r.ok ? 'ok' : 'warn'); }); }
    }
    root.querySelector('#aj-set-save').addEventListener('click', saveProfile);

    root.querySelector('#aj-set-tone').addEventListener('change', function () {
      st.tone = this.value;
      if (AJ.state.mode === 'demo') AJ.demo.data.settings.tone = st.tone;
      ui.AJNotify.play(st.tone, false);
    });
    root.querySelector('#aj-set-vol').addEventListener('input', function () {
      st.volume = parseFloat(this.value);
      this.closest('.field').querySelector('.label').textContent = 'Volume (' + Math.round(st.volume * 100) + '%)';
      if (AJ.state.mode === 'demo') AJ.demo.data.settings.volume = st.volume;
    });
    root.querySelector('#aj-set-mute').addEventListener('change', function () {
      st.muted = this.checked;
      if (AJ.state.mode === 'demo') AJ.demo.data.settings.muted = st.muted;
      ui.toast(st.muted ? 'Tones muted — the visual pulse stays as the accessibility fallback.' : 'Tones on.', 'ok', 2400);
    });
    root.querySelector('#aj-set-urgent').addEventListener('change', function () {
      st.urgentPulse = this.checked;
      if (AJ.state.mode === 'demo') AJ.demo.data.settings.urgentPulse = st.urgentPulse;
    });
    root.querySelector('#aj-tone-test').addEventListener('click', function () { ui.AJNotify.play(st.tone, false); });
    root.querySelector('#aj-tone-urgent').addEventListener('click', function () { ui.AJNotify.play(st.tone, true); });
    root.querySelector('#aj-push-test').addEventListener('click', function () {
      var fake = { id: 'r' + Date.now(), author: 'Test Customer', rating: 2 };
      var via = AJ.pushApproval(fake);
      ui.toast('Sent via ' + via + '. Clicking it opens the approval drawer — it can never approve on its own.', 'brand', 4200);
    });

    function googleCard() {
      var g = it.google || {};
      var connected = g.status === 'connected';
      var sync = g.lastSync ? ui.relTime(g.lastSync) : 'not yet';
      return '<div class="card card-pad" style="padding:12px 14px">' + ui.googleG(18) +
        '<div style="flex:1"><b style="font-size:13px">Google Business Profile</b>' +
        '<div class="xsmall muted">' + (connected ? 'Reviews sync live · last sync ' + sync : '<b>Disconnected — inbox is read-only</b> until reconnected.') + '</div></div>' +
        (connected ? '<button class="btn btn-sm btn-danger" id="aj-g-disc">Disconnect</button>' : '<button class="btn btn-sm btn-primary" id="aj-g-conn">Connect</button>') + '</div>';
    }
    function wireGoogle() {
      var disc = root.querySelector('#aj-g-disc');
      if (disc) disc.addEventListener('click', function () {
        ui.confirm({ title: 'Disconnect Google Business Profile?', body: 'The review inbox drops into read-only mode: drafts still work as local templates, publishing is disabled, nothing is lost.', danger: true, confirmLabel: 'Disconnect' }).then(function (yes) {
          if (!yes) return;
          AJ.store.google('disconnect').then(function () {
            it.google.status = 'disconnected';
            if (AJ.state.mode === 'demo') AJ.demo.data.integrations.google.status = 'disconnected';
            ui.toast('Google disconnected — read-only mode on. Drafts stay, publishing paused.', 'warn', 4200);
            AJ.views.settings(root, ctx);
          });
        });
      });
      var conn = root.querySelector('#aj-g-conn');
      if (conn) conn.addEventListener('click', function () {
        AJ.store.google('connect').then(function () {
          it.google.status = 'connected'; it.google.lastSync = new Date().toISOString();
          if (AJ.state.mode === 'demo') AJ.demo.data.integrations.google.status = 'connected';
          ui.toast('Google Business Profile connected — publishing re-enabled.', 'ok');
          AJ.views.settings(root, ctx);
        });
      });
    }
    wireGoogle();
    root.querySelector('#aj-n8n-copy').addEventListener('click', function () {
      ui.copyText((it.n8n && it.n8n.url) || '', 'Webhook URL');
    });
    root.querySelector('#aj-ai-offline').addEventListener('change', function () {
      var checked = this.checked;
      if (AJ.state.mode === 'demo') { AJ.demo.data.integrations.ai.forcedOffline = checked; it.ai = AJ.demo.data.integrations.ai; }
      else { it.ai = it.ai || {}; it.ai.forcedOffline = checked; }
      ui.toast(checked ? 'AI marked offline — drafts will use template fallback.' : 'AI back online.', 'ok', 2400);
    });

    Array.prototype.forEach.call(root.querySelectorAll('.aj-plan'), function (btn) {
      btn.addEventListener('click', function () {
        AJ.store.checkout(btn.getAttribute('data-plan')).then(function (res) {
          ui.toast(res && res.ok ? 'Plan switch started via Creem checkout. ' + (res.demo ? '(Demo — nothing charged.)' : '') : 'Checkout unavailable right now.', res && res.ok ? 'ok' : 'warn');
        });
      });
    });
    root.querySelector('#aj-402').addEventListener('click', function () {
      AJ.store.expireTrial().then(function (res) {
        if (AJ.state.mode === 'demo') { plan.trial = plan.trial || {}; }
        AJ.paywall.set('trial_expired');
      });
    });
    root.querySelector('#aj-402-clear').addEventListener('click', function () {
      AJ.paywall.clear();
      ui.toast('Trial restored — publishing re-enabled. (Testing affordance only.)', 'ok');
    });
    root.querySelector('#aj-forced').addEventListener('change', function () {
      try { localStorage.setItem('afterjob.forcedemo', this.checked ? '1' : '0'); } catch (e) { }
      ui.toast(this.checked ? 'Demo will be the default mode on next load.' : 'Demo no longer forced.', 'ok', 2400);
    });
    root.querySelector('#aj-reset-demo').addEventListener('click', function () {
      AJ.demo.reset();
      AJ.enterDemo(true);
      AJ.views.settings(root, ctx);
      ui.toast('Demo data reset to fixtures.', 'ok');
    });
    root.querySelector('#aj-exit-demo').addEventListener('click', function () { AJ.exitDemo(); });

    AJ.viewCleanup = null;
  };
})(window);
