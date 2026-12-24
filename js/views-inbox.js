/* ------------------------------------------------------------------
   AfterJob Review Inbox — KPI, filters, review cards, detail drawer
   with guardrail AI drafts (rate-limited 15/min, offline template
   fallback), one-tap approve gated by isTrusted (AI never publishes),
   read-only mode when Google Business Profile is disconnected.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};
  var ui = AJ.ui, esc = ui.escapeHtml;

  function readOnly() {
    return !!(AJ.state.integrations && AJ.state.integrations.google && AJ.state.integrations.google.status === 'disconnected');
  }
  function statusChip(r) {
    if (r.status === 'replied') return '<span class="chip chip-ok">' + ui.icon('check', 12) + 'replied</span>';
    if (r.flagged) return '<span class="chip chip-warn">' + ui.icon('flag', 12) + 'flagged</span>';
    return '<span class="chip chip-brand">needs reply</span>';
  }
  function kpiRow(reviews) {
    var today = reviews.filter(function (r) { return (Date.now() - new Date(r.at).getTime()) < 86400000; }).length;
    var avg = reviews.length ? (reviews.reduce(function (s, r) { return s + r.rating; }, 0) / reviews.length) : 0;
    var replied = reviews.filter(function (r) { return r.status === 'replied'; }).length;
    var rate = reviews.length ? Math.round(100 * replied / reviews.length) : 0;
    var recovered = (AJ.state.leads || []).filter(function (l) { return l.status === 'recovered' || l.status === 'converted'; }).length;
    return '<div class="kpi-row">' +
      '<div class="kpi"><div class="kpi-value">' + today + '</div><div class="kpi-label">reviews in 24h</div></div>' +
      '<div class="kpi"><div class="kpi-value">' + avg.toFixed(1) + '</div><div class="kpi-label">avg rating</div></div>' +
      '<div class="kpi"><div class="kpi-value">' + rate + '%</div><div class="kpi-label">replied</div><div class="kpi-delta up">+' + (rate > 60 ? 'above 60% target' : 'below 60% target') + '</div></div>' +
      '<div class="kpi"><div class="kpi-value">11m</div><div class="kpi-label">median reply time</div></div>' +
      '<div class="kpi"><div class="kpi-value">' + recovered + '</div><div class="kpi-label">missed calls recovered</div></div></div>';
  }

  AJ.views = AJ.views || {};
  AJ.views.inbox = function (root, ctx) {
    var filter = 'needs';
    var query = '';
    var list = [];

    root.innerHTML = '<div class="section" style="max-width:1100px;padding-top:26px">' +
      '<div class="between" style="margin-bottom:16px"><div><h2 style="font-size:21px">Review Inbox</h2>' +
      '<div class="small muted">' + (ctx.demo ? 'Demo data — same components as live, simulated responses.' : 'Connected to Google Business Profile.') + '</div></div>' +
      '<button class="btn btn-sm" id="aj-sim-review" title="Edge-case check: incoming negative review, tone + approval push, no auto-publish">' + ui.icon('bell', 14) + 'Simulate incoming 2\u2605 review</button></div>' +
      '<div id="aj-inbox-kpi"></div>' +
      '<div id="aj-inbox-notice"></div>' +
      '<div class="between wrap" style="margin:16px 0 12px;gap:12px">' +
      '<div class="seg" id="aj-inbox-filter">' +
      '<button class="seg-btn" data-value="needs" aria-selected="true">Needs reply</button>' +
      '<button class="seg-btn" data-value="all">All</button>' +
      '<button class="seg-btn" data-value="negative">Critical (1-3\u2605)</button>' +
      '<button class="seg-btn" data-value="flagged">Flagged</button></div>' +
      '<div class="searchbox" style="min-width:220px">' + ui.icon('search', 15) + '<input class="input" id="aj-inbox-q" placeholder="Search author or text" aria-label="Search reviews"></div>' +
      '</div>' +
      '<div id="aj-inbox-list" class="review-list">' + ui.skeletonRows(6, 58) + '</div></div>';

    ui.seg(root.querySelector('#aj-inbox-filter'), function (v) { filter = v; renderList(); });
    root.querySelector('#aj-inbox-q').addEventListener('input', function () {
      query = this.value.toLowerCase(); renderList();
    });
    root.querySelector('#aj-sim-review').addEventListener('click', function () {
      var r = { id: 'rs' + Date.now(), author: 'G. Vance', initials: 'GV', rating: 2, vertical: (AJ.state.business && AJ.state.business.vertical) || 'hvac', job: 'Service call', at: new Date().toISOString(), status: 'new', flagged: false, text: 'Second visit for the same rattling noise. Friendly crew, but the rattle is back and nobody called me about the follow-up they promised.' };
      list.unshift(r); renderList();
      ui.AJNotify.play(AJ.state.settings.tone || 'chime', r.rating <= 3 && AJ.state.settings.urgentPulse);
      AJ.pushApproval(r);
    });

    function notices() {
      var out = '';
      if (readOnly()) {
        out += '<div class="readonly-note" style="margin-top:16px">' + ui.icon('plug', 16) + '<div><b>Google Business Profile disconnected — read-only mode.</b> Replies and drafts stay local; publishing is disabled until you reconnect in Settings.</div></div>';
      }
      if (AJ.state.paywalled) {
        out += '<div class="readonly-note" style="margin-top:12px">' + ui.icon('card', 16) + '<div><b>Trial ended (402).</b> The inbox stays readable; publishing replies needs an active plan — upgrade in Settings.</div></div>';
      }
      return out;
    }

    function visible() {
      return list.filter(function (r) {
        if (filter === 'needs') return r.status === 'new' && !r.flagged;
        if (filter === 'negative') return r.rating <= 3;
        if (filter === 'flagged') return !!r.flagged;
        return true;
      }).filter(function (r) {
        if (!query) return true;
        return (r.author + ' ' + r.text).toLowerCase().indexOf(query) >= 0;
      });
    }

    function renderList() {
      var kpiEl = root.querySelector('#aj-inbox-kpi');
      kpiEl.innerHTML = kpiRow(list);
      root.querySelector('#aj-inbox-notice').innerHTML = notices();
      var arr = visible();
      var el = root.querySelector('#aj-inbox-list');
      if (!arr.length) {
        el.innerHTML = '<div class="card list-empty">' + ui.icon('inbox', 30) + '<div>No reviews in this view.</div><div class="xsmall muted">Try the All filter, or clear the search.</div></div>';
        return;
      }
      el.innerHTML = arr.map(function (r) {
        return '<button class="card card-hover review-card" data-review="' + r.id + '">' +
          '<span class="avatar">' + esc(r.initials || 'R') + '</span>' +
          '<span style="flex:1;min-width:0"><span class="row" style="gap:8px"><b style="font-size:13px">' + esc(r.author) + '</b>' + ui.stars(r.rating) + '<span class="xsmall muted">' + ui.relTime(r.at) + '</span></span>' +
          '<span class="review-snippet" style="display:block">' + esc(r.text) + '</span>' +
          '<span class="review-meta">' + statusChip(r) + '<span class="chip">' + esc(r.job || 'review') + '</span>' + (r.replyText ? '<span class="chip chip-ok">reply live</span>' : '') + '</span></span>' +
          '<span style="color:var(--fg-4);align-self:center">' + ui.icon('chevRight', 16) + '</span></button>';
      }).join('');
      Array.prototype.forEach.call(el.querySelectorAll('[data-review]'), function (b) {
        b.addEventListener('click', function () { openDrawer(b.getAttribute('data-review')); });
      });
    }

    function findReview(id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }

    function openDrawer(id, preDraft) {
      var r = findReview(id);
      if (!r) return;
      var ro = readOnly(), pw = AJ.state.paywalled;
      var body =
        '<div class="stack">' +
        '<div class="card card-pad"><div class="row" style="gap:8px"><b>' + esc(r.author) + '</b>' + ui.stars(r.rating) + '<span class="xsmall muted" style="margin-left:auto">' + ui.relTime(r.at) + '</span></div>' +
        '<p style="margin:10px 0 0;color:var(--fg-2);font-size:13px">' + esc(r.text) + '</p></div>' +
        '<table class="meta-table"><tr><th>Job</th><td>' + esc(r.job || 'not linked') + '</td></tr>' +
        '<tr><th>Source</th><td>Google Business Profile</td></tr>' +
        '<tr><th>Vertical</th><td>' + esc(r.vertical) + '</td></tr>' +
        '<tr><th>Status</th><td>' + (r.status === 'replied' ? 'replied publicly' : 'awaiting your reply') + '</td></tr></table>' +
        '<div class="draft-box" id="aj-draft-box">' +
        '<div class="between" style="margin-bottom:9px"><b class="small">' + ui.icon('sparkle', 14) + ' Guardrail draft</b><span class="chip" id="aj-budget-chip">drafts: ' + AJ.rate.remaining() + '/15 this minute</span></div>' +
        '<textarea class="textarea" id="aj-draft-text" aria-label="Reply draft" placeholder="Generate a draft, or write your own. Edits are yours — under 120 words either way."></textarea>' +
        '<div class="between" style="margin-top:8px"><span class="xsmall muted" id="aj-word-count">&nbsp;</span>' +
        '<span class="xsmall muted">source: <b id="aj-source">—</b></span></div>' +
        '<div class="guard-chips">' + AJ.GUARDRAILS.map(function (g) { return '<span class="chip">' + esc(g) + '</span>'; }).join('') + '</div>' +
        '<div class="row" style="margin-top:11px"><button class="btn btn-sm" id="aj-gen">' + ui.icon('refresh', 13) + (r.status === 'replied' ? 'Redraft' : 'Draft reply') + '</button>' +
        '<button class="btn btn-sm btn-ghost" id="aj-copy">Copy</button></div></div>' +
        (ro ? '<div class="readonly-note">' + ui.icon('plug', 16) + '<div><b>Read-only.</b> Google Business Profile is disconnected, so publishing is off. Reconnect in Settings.</div></div>' : '') +
        '</div>';
      var footer =
        '<button class="btn btn-danger btn-sm" id="aj-flag">' + ui.icon('flag', 13) + (r.flagged ? 'Unflag' : 'Flag') + '</button>' +
        '<button class="grow btn btn-primary" id="aj-approve" ' + ((ro || pw || r.status === 'replied') ? 'disabled' : '') + ' title="' + (ro ? 'Reconnect Google to publish' : pw ? 'Trial ended — upgrade to publish' : 'Publish this reply publicly') + '">' +
        ui.icon('check', 15) + 'Approve &amp; publish' + '</button>';

      var drawer = ui.drawer({ title: 'Review — ' + r.author, subtitle: r.rating + '\u2605 · ' + ui.relTime(r.at), body: body, footer: footer });
      var d = drawer.el;
      var ta = d.querySelector('#aj-draft-text');

      function countWords() {
        var w = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
        d.querySelector('#aj-word-count').textContent = w ? (w + ' words' + (w > 120 ? ' — trim under 120' : ' · under the 120-word rule')) : '';
        var ap = d.querySelector('#aj-approve');
        if (ap && !ro && !pw && r.status !== 'replied') ap.disabled = w === 0 || w > 120;
      }
      ta.addEventListener('input', countWords);
      d.querySelector('#aj-copy').addEventListener('click', function () { ui.copyText(ta.value, 'Draft copied'); });
      d.querySelector('#aj-gen').addEventListener('click', function () { generate(r, d); });
      d.querySelector('#aj-flag').addEventListener('click', function () {
        AJ.store.flag(r.id).then(function (res) {
          if (res && res.ok) { r.flagged = res.flagged; r.status = r.flagged ? 'flagged' : 'new'; renderList(); drawer.close(); ui.toast(res.flagged ? 'Flagged for private follow-up.' : 'Flag removed.', 'ok'); }
          else if (res && res.error === 'network') ui.toast('Offline — flagging will retry when the connection returns.', 'warn');
        });
      });
      d.querySelector('#aj-approve').addEventListener('click', function (ev) {
        /* Human-approval invariant: only genuine user events can publish.
           The AI draft path has no reference to this handler — ever. */
        if (!ev.isTrusted) return;
        if (ro || pw) return;
        var text = ta.value.trim();
        if (!text) return;
        ui.confirm({
          title: 'Publish this reply publicly?',
          body: 'This goes out on Google as ' + esc((AJ.state.business || {}).name || 'your business') + '. Nothing else is added — the words in the box are the words that go live.',
          confirmLabel: 'Publish reply'
        }).then(function (yes) {
          if (!yes) return;
          AJ.store.approveReply(r.id, text).then(function (res) {
            if (res && res.ok) {
              r.status = 'replied'; r.replyText = text;
              renderList(); drawer.close();
              ui.toast('Reply published. ' + (res.demo ? '(Demo — nothing actually went out.)' : 'Live on Google now.'), 'ok');
            } else if (res && res.status === 402) { AJ.paywall.set(); }
            else if (res && res.error === 'network') ui.toast('Offline — reply kept locally, publish when the connection returns.', 'warn');
          });
        });
      });
      if (preDraft) generate(r, d); else countWords();
      return drawer;
    }

    function generate(r, d) {
      var btn = d.querySelector('#aj-gen');
      var budgetChip = d.querySelector('#aj-budget-chip');
      btn.disabled = true;
      AJ.ai.draft(r).then(function (res) {
        var ta = d.querySelector('#aj-draft-text');
        ta.value = res.text;
        d.querySelector('#aj-source').textContent = res.source === 'ai' ? 'AI draft' : 'offline template fallback';
        budgetChip.textContent = 'drafts: ' + AJ.rate.remaining() + '/15 this minute';
        var ev2 = document.createEvent('HTMLEvents'); /* trigger word count without touching approval */
        ev2.initEvent('input', true, false); ta.dispatchEvent(ev2);
        if (res.source !== 'ai') ui.toast('AI unreachable — offline template used. Same 120-word guardrails.', 'warn', 3600);
        btn.disabled = false;
      }).catch(function (err) {
        if (err && err.rateLimited) {
          ui.toast('Draft rate limit hit (15/min). Try again in ' + err.retryIn + 's.', 'warn', 3000);
          btn.textContent = 'Retry in ' + err.retryIn + 's';
          setTimeout(function () { btn.disabled = false; btn.innerHTML = ui.icon('refresh', 13) + 'Draft reply'; }, err.retryIn * 1000);
        } else { btn.disabled = false; }
      });
    }

    /* open review from push notification deep-link */
    AJ.openReviewHook = function (id) {
      if (AJ.state.pendingReviewId === id) AJ.state.pendingReviewId = null;
      openDrawer(id, true);
    };

    AJ.store.reviews().then(function (res) {
      if (res && res.ok) { list = res.reviews || []; }
      else if (res && res.error === 'network') {
        root.querySelector('#aj-inbox-list').innerHTML =
          '<div class="card list-empty">' + ui.icon('plug', 30) + '<div><b>Cannot reach the AfterJob API.</b></div><div class="xsmall muted" style="margin:4px 0 12px">Live data needs the deployed backend (Better Auth + D1). Until then, everything works in the demo.</div><a class="btn btn-primary" href="#/demo">Open demo workspace</a></div>';
        return;
      }
      renderList();
      if (AJ.state.pendingReviewId) {
        var pid = AJ.state.pendingReviewId; AJ.state.pendingReviewId = null;
        openDrawer(pid, true);
      }
    });

    AJ.viewCleanup = function () { AJ.openReviewHook = null; };
  };
})(window);
