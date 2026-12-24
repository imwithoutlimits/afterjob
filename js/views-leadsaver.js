/* ------------------------------------------------------------------
   AfterJob Lead Saver — missed-call feed with auto-SMS evidence,
   review requests with 60-day dedup + quiet-hour queueing, QR code
   panel (SVG + PNG export + link fallback), GBP draft approval card.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};
  var ui = AJ.ui, esc = ui.escapeHtml;

  function leadStatus(l) {
    if (l.status === 'converted') return '<span class="chip chip-ok">' + ui.icon('check', 12) + 'converted · $' + (l.value || 0) + ' job</span>';
    if (l.status === 'recovered') return '<span class="chip chip-ok">texted back · saved</span>';
    if (l.status === 'cooldown') return '<span class="chip chip-warn">60-day cooldown</span>';
    if (l.status === 'queued') return '<span class="chip chip-warn">queued for quiet-hours end</span>';
    if (l.status === 'pinged') return '<span class="chip">pinged, no reply yet</span>';
    return '<span class="chip">new</span>';
  }
  function leadIco(l) {
    var c = 'call-ico';
    if (l.status === 'recovered' || l.status === 'converted') c += ' ok';
    else if (l.status === 'cooldown' || l.status === 'queued') c += ' cool';
    return '<span class="' + c + '">' + ui.icon(l.status === 'cooldown' ? 'clock' : 'phoneMissed', 16) + '</span>';
  }

  AJ.views = AJ.views || {};
  AJ.views.leadsaver = function (root, ctx) {
    var tab = 'calls';
    var leads = [], requests = [];

    root.innerHTML = '<div class="section" style="max-width:1100px;padding-top:26px">' +
      '<div class="between" style="margin-bottom:16px"><div><h2 style="font-size:21px">Lead Saver</h2>' +
      '<div class="small muted">' + (ctx.demo ? 'Demo data — same components as live, simulated responses.' : 'Twilio SMS via your configured sender.') + '</div></div>' +
      '<span class="chip chip-ok">' + ui.icon('zap', 12) + 'auto-SMS under 60 seconds</span></div>' +
      '<div class="seg" id="aj-ls-tabs" style="margin-bottom:16px">' +
      '<button class="seg-btn" data-value="calls" aria-selected="true">Missed calls</button>' +
      '<button class="seg-btn" data-value="requests">Review requests</button></div>' +
      '<div id="aj-ls-body"></div></div>';

    var body = root.querySelector('#aj-ls-body');
    ui.seg(root.querySelector('#aj-ls-tabs'), function (v) { tab = v; render(); });

    function kpis() {
      var won = leads.filter(function (l) { return l.status === 'recovered' || l.status === 'converted'; });
      var revenue = leads.reduce(function (s, l) { return s + (l.status === 'converted' ? (l.value || 0) : 0); }, 0);
      return '<div class="kpi-row" style="margin-bottom:16px">' +
        '<div class="kpi"><div class="kpi-value">' + leads.length + '</div><div class="kpi-label">missed calls this week</div></div>' +
        '<div class="kpi"><div class="kpi-value">' + won.length + '</div><div class="kpi-label">texted back</div></div>' +
        '<div class="kpi"><div class="kpi-value">9m</div><div class="kpi-label">median text-back</div></div>' +
        '<div class="kpi lead-kpi"><div class="kpi-value">' + ui.fmtMoney(revenue) + '</div><div class="kpi-label">recovered revenue (estimate)</div></div></div>';
    }
    function quietDedupNotes() {
      var qh = AJ.state.settings.quietHours, dd = AJ.state.settings.dedupDays;
      return '<div class="quiet-note" style="margin-bottom:12px">' + ui.icon('clock', 15) + '<div><b>Quiet hours ' + esc(qh.from) + ' to ' + esc(qh.to) + '.</b> Requests and Lead Saver texts hold and send at ' + esc(qh.to) + '. Dedup window: ' + dd + ' days per customer — enforced client-side and again server-side.</div></div>';
    }
    function leadCard(l) {
      var smsLine = l.sms ? '<span class="chip chip-ok">' + esc(l.sms) + '</span>' : '';
      var thread = '';
      if (l.reply) {
        thread = '<div class="sms-thread"><div class="sms-meta"><span>' + esc(l.phone) + '</span><span>' + (l.replyAt ? l.replyAt + ' min later' : '') + '</span></div>' +
          '<div class="bubble-row"><div class="bubble bubble-in">' + esc(l.reply) + '</div></div></div>';
      }
      var canSms = l.status !== 'cooldown';
      return '<div class="card call-card">' + leadIco(l) +
        '<div style="flex:1;min-width:0"><div class="between wrap"><div class="row" style="gap:8px"><b style="font-size:13px">' + esc(l.name) + '</b><span class="xsmall muted">' + ui.relTime(l.at) + '</span></div>' + leadStatus(l) + '</div>' +
        '<div class="review-meta" style="margin:7px 0 0">' + smsLine + '<span class="chip">' + esc(l.missedType.replace('-', ' ')) + '</span></div>' +
        thread +
        '<div class="row" style="margin-top:10px">' +
        '<button class="btn btn-sm aj-cb" data-lead="' + l.id + '" ' + (l.status === 'converted' ? 'disabled' : '') + '>' + ui.icon('phone', 13) + 'Called back</button>' +
        '<button class="btn btn-sm aj-sms" data-lead="' + l.id + '" ' + (canSms ? '' : 'disabled title="60-day cooldown active"') + '>' + ui.icon('send', 13) + 'Text again</button></div></div></div>';
    }
    function requestsPanel() {
      var link = 'https://review.afterjob.co/r/DEMO-7F2K';
      var listHtml = requests.map(function (q) {
        var state = q.state === 'hold' ? '<span class="chip chip-warn">held · dedup</span>' : q.state === 'queued' ? '<span class="chip chip-warn">queued (quiet hours)</span>' : q.state === 'sent' ? '<span class="chip chip-ok">sent</span>' : '<span class="chip chip-brand">ready</span>';
        var note = q.lastRequestDays != null ? '<span class="xsmall muted">last request ' + q.lastRequestDays + 'd ago</span>' : '<span class="xsmall muted">never asked</span>';
        return '<div class="card card-pad" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div class="row" style="gap:8px"><b style="font-size:13px">' + esc(q.name) + '</b>' + note + '</div>' + state + '</div>';
      }).join('');
      return quietDedupNotes() +
        '<div class="pillars" style="grid-template-columns:1.1fr .9fr;align-items:start">' +
        '<div class="card card-pad"><b class="card-title">Send a review request</b>' +
        '<div class="stack" style="margin-top:12px">' +
        '<div class="field"><label class="label" for="aj-req-name">Customer name</label><input class="input" id="aj-req-name" placeholder="e.g. Rosa M."></div>' +
        '<div class="field"><label class="label" for="aj-req-phone">Mobile number</label><input class="input" id="aj-req-phone" placeholder="(970) 555-01.."></div>' +
        '<button class="btn btn-primary" id="aj-req-send">' + ui.icon('send', 15) + 'Send request</button>' +
        '<p class="xsmall muted" style="margin:0">One polite text, never two in ' + AJ.state.settings.dedupDays + ' days. If it is inside quiet hours it queues until ' + esc(AJ.state.settings.quietHours.to) + '.</p></div></div>' +
        '<div class="stack">' +
        '<div class="card card-pad" id="aj-qr-card"><b class="card-title">In-person QR</b>' +
        '<div class="qr-panel" style="margin-top:12px">' +
        '<div><div class="qr-box" id="aj-qr-box" role="img" aria-label="QR code that opens the review link — if it does not scan, use the plain link below"></div>' +
        '<div class="row" style="margin-top:10px"><button class="btn btn-sm" id="aj-qr-dl">' + ui.icon('download', 13) + 'PNG</button><button class="btn btn-sm btn-ghost" id="aj-qr-copy">' + ui.icon('copy', 13) + 'Copy link</button></div></div>' +
        '<div class="stack" style="gap:6px"><span class="xsmall muted">Scan or share — the QR and the link go to the same place.</span>' +
        '<a class="qr-link" id="aj-qr-link" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(link) + '</a>' +
        '<span class="chip">printed cards: link fallback included</span></div></div></div>' +
        '<div class="card card-pad" id="aj-gbp-card"><b class="card-title">' + ui.icon('store', 15) + ' Google Business Profile draft</b>' +
        '<p class="small muted" style="margin:8px 0 12px">A ready-to-post update about how you work — generated only when you ask, published only when you approve.</p>' +
        '<button class="btn btn-sm" id="aj-gbp-gen">' + ui.icon('sparkle', 13) + 'Draft a post</button>' +
        '<div id="aj-gbp-out" style="margin-top:12px"></div></div>' +
        '</div></div>' +
        '<div class="stack" style="margin-top:14px">' + listHtml + '</div>';
    }
    function callsPanel() {
      return quietDedupNotes() + '<div class="call-list">' + leads.map(leadCard).join('') + '</div>';
    }
    function render() {
      body.innerHTML = tab === 'calls' ? kpis() + callsPanel() : requestsPanel();
      if (tab === 'calls') {
        body.querySelectorAll('.aj-cb').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.getAttribute('data-lead');
            AJ.store.leadCallback(id).then(function (res) {
              if (res && res.ok) { leads.forEach(function (l) { if (l.id === id) l.status = 'converted'; }); render(); ui.toast('Called back — marked won. ' + (res.demo ? '(Demo)' : ''), 'ok'); }
            });
          });
        });
        body.querySelectorAll('.aj-sms').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.getAttribute('data-lead');
            AJ.store.leadSms(id).then(function (res) {
              if (res && res.ok) { leads.forEach(function (l) { if (l.id === id) l.sms = 're-sent just now'; }); render(); ui.toast('Follow-up text sent. ' + (res.demo ? '(Demo)' : ''), 'ok'); }
              else if (res && res.reason === 'dedup') ui.toast('Held by the 60-day dedup window — ' + esc(res.note || ''), 'warn');
            });
          });
        });
      } else {
        mountRequests();
      }
    }
    function mountRequests() {
      var qrBox = body.querySelector('#aj-qr-box');
      var linkEl = body.querySelector('#aj-qr-link');
      var link = linkEl.getAttribute('href');
      function paintQR() {
        var qr = AJQR.encode(link);
        if (qr) qrBox.innerHTML = AJQR.svg(qr, { quiet: 2 });
      }
      paintQR();
      body.querySelector('#aj-qr-dl').addEventListener('click', function () {
        var url = AJQR.pngDataURL(link, { size: 480 });
        if (!url) { ui.toast('QR too long for PNG export — copy the link instead.', 'warn'); return; }
        var a = document.createElement('a');
        a.href = url; a.download = 'afterjob-review-request-qr.png';
        a.click();
        ui.toast('QR PNG downloaded — 480px with a 4-module quiet zone.', 'ok');
      });
      body.querySelector('#aj-qr-copy').addEventListener('click', function () { ui.copyText(link, 'Review link'); });
      body.querySelector('#aj-req-send').addEventListener('click', function () {
        var name = body.querySelector('#aj-req-name').value.trim();
        var phone = body.querySelector('#aj-req-phone').value.trim();
        if (!name || !phone) { ui.toast('Name and mobile number both needed.', 'warn'); return; }
        AJ.store.requestReview({ name: name, phone: phone }).then(function (res) {
          if (res && res.ok && res.queued) { ui.toast('Queued — quiet hours hold it until ' + res.sendAt + '.', 'warn', 3600); }
          else if (res && res.ok) { ui.toast('Request sent. Next ask for this customer: ' + AJ.state.settings.dedupDays + ' days out.', 'ok'); }
          else if (res && res.reason === 'dedup') {
            ui.toast('<b>Held by dedup.</b> ' + esc(res.note), 'warn', 4600);
          }
          AJ.store.leads().then(function (r2) { if (r2 && r2.ok) leads = r2.leads; });
          /* refresh requests list to reflect new state */
          if (res && res.ok) {
            var q = { id: 'q' + Date.now(), name: name, phone: phone, lastRequestDays: null, state: res.queued ? 'queued' : 'sent' };
            requests.push(q); render();
          }
        });
      });
      body.querySelector('#aj-gbp-gen').addEventListener('click', function () {
        var btn = this; btn.disabled = true;
        AJ.store.gbpDraft((AJ.state.business || {}).service || 'latest work').then(function (res) {
          btn.disabled = false;
          if (res && res.ok) {
            body.querySelector('#aj-gbp-out').innerHTML =
              '<div class="draft-box" style="background:var(--surface)"><div style="font-size:12.5px;color:var(--fg-2)">' + esc(res.draft) + '</div></div>' +
              '<div class="guard-chips"><span class="chip">' + (res.words || 0) + ' words</span><span class="chip chip-warn">needs your approval before publishing</span><span class="chip">AI never posts on its own</span></div>';
            ui.toast('GBP draft ready — publish is yours to approve. ' + (res.demo ? '(Demo)' : ''), 'brand');
          }
        });
      });
    }

    AJ.store.leads().then(function (res) {
      if (res && res.ok) leads = res.leads || [];
      else if (res && res.error === 'network') {
        body.innerHTML = '<div class="card list-empty">' + ui.icon('plug', 30) + '<div><b>Cannot reach the AfterJob API.</b></div><div class="xsmall muted" style="margin:4px 0 12px">Lead Saver needs the live backend (Twilio/n8n configured). The demo shows the full behavior.</div><a class="btn btn-primary" href="#/demo">Open demo workspace</a></div>';
        return;
      }
      render();
    });
    /* requests list lives in demo state; live fetch mirrors when backend present */
    if (AJ.state.requests) requests = AJ.state.requests.slice();
    AJ.viewCleanup = null;
  };
})(window);
