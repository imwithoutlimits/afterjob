/* ------------------------------------------------------------------
   AfterJob app core — state, pricing source of truth, demo store with
   simulated API, live API client (Better Auth + D1 backend assumed),
   15/min AI rate limiter, guardrail AI drafts with offline template
   fallback, trial-402 soft paywall, push approval guard, boot.
   AI never publishes: the only code path that can publish a reply is
   the human "Approve & publish" click handler (guarded by isTrusted).
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};

  /* ---------- pricing: single source of truth (landing + settings) ---------- */
  AJ.pricing = {
    plans: [
      { key: 'starter', name: 'Starter', monthly: 49, tagline: 'One location, getting the basics right.',
        features: ['Review inbox for 1 location', 'Guardrail AI reply drafts', 'Lead Saver SMS: 100 texts/mo', 'Review request links + QR codes', 'Email support'] },
      { key: 'pro', name: 'Pro', monthly: 99, tagline: 'The working setup for most local businesses.',
        features: ['Everything in Starter', 'Lead Saver SMS: 500 texts/mo', 'Google Business Profile post drafts', 'Quiet hours + 60-day request dedup', 'Approval push notifications', 'Up to 3 team seats'] },
      { key: 'growth', name: 'Growth', monthly: 199, tagline: 'Higher volume and multi-location teams.',
        features: ['Everything in Pro', 'Lead Saver SMS: 2,000 texts/mo', 'Up to 5 locations', 'n8n + Twilio BYO routing', 'Priority support + guided onboarding'] }
    ],
    annualMonthsBilled: 10, /* pay for 10, get 12 — "2 months free" is real math */
    annualMonthlyEquiv: function (m) { return (m * 10 / 12); },
    trial: { days: 14, cardRequired: true, refundDays: 30 },
    founder: { seats: 20, deadline: 'January 31, 2027' },
    legacy: {
      tiers: [{ old: 29 }, { old: 49 }],
      audit: 'Legacy $29/$49 plans (pre-2026 billing) are grandfathered for existing customers. Before any legacy price is ever surfaced, product IDs must be verified in Creem. No legacy price is displayed anywhere in this UI, and no strikethrough or "compare-at" pricing is shown.'
    }
  };

  /* ---------- 17 verticals ---------- */
  AJ.verticals = [
    ['hvac', 'HVAC'], ['plumbing', 'Plumbing'], ['electrical', 'Electrical'], ['roofing', 'Roofing'],
    ['landscaping', 'Landscaping'], ['autorepair', 'Auto Repair'], ['dental', 'Dentistry'], ['medspa', 'Medical Spa'],
    ['vet', 'Veterinary'], ['chiro', 'Chiropractic'], ['optometry', 'Optometry'], ['pt', 'Physical Therapy'],
    ['salon', 'Salon & Spa'], ['restaurant', 'Restaurant'], ['gym', 'Gym & Fitness'], ['cleaning', 'Cleaning Services'],
    ['pest', 'Pest Control']
  ];

  /* ---------- state ---------- */
  AJ.state = {
    mode: 'live', online: true, health: null, me: null,
    business: null, plan: null, integrations: null, settings: null,
    reviews: [], leads: [], requests: [],
    paywalled: false, pendingReviewId: null
  };
  AJ.openReviewHook = null;

  /* ---------- demo fixtures (source of truth for demo mode) ---------- */
  function minsAgo(m) { return new Date(Date.now() - m * 60000).toISOString(); }
  var FIXTURES = {
    me: { name: 'Dana Whitfield', email: 'dana@summit-heating.example', initials: 'DW' },
    business: { name: 'Summit Heating & Air', vertical: 'hvac', city: 'Fort Collins, CO', phone: '(970) 555-0142', timezone: 'America/Denver' },
    plan: { tier: 'pro', trial: { total: 14, day: 3, cardOnFile: true }, seats: 2 },
    integrations: {
      google: { status: 'connected', lastSync: minsAgo(4) },
      twilio: { status: 'connected', number: '(970) 555-0142', sentThisMonth: 213 },
      n8n: { status: 'connected', url: 'https://hooks.n8n.example/webhook/aj-38f2' },
      ai: { status: 'online', forcedOffline: false }
    },
    settings: { quietHours: { enabled: true, from: '20:00', to: '08:00' }, dedupDays: 60, tone: 'chime', volume: 0.5, muted: false, urgentPulse: true },
    reviews: [
      { id: 'r1', author: 'Rosa M.', initials: 'RM', rating: 5, vertical: 'hvac', job: 'Furnace replacement', at: minsAgo(34), status: 'new', flagged: false, text: 'Furnace quit on the coldest night of the year. Tech arrived by 9 the next morning, walked me through the quote line by line, and the invoice matched to the dollar. Rare these days.' },
      { id: 'r2', author: 'D. Okafor', initials: 'DO', rating: 2, vertical: 'hvac', job: 'AC repair', at: minsAgo(118), status: 'new', flagged: false, text: 'Was quoted $890 on the phone, final bill came to $1,150. Three weeks later and I am still waiting for the itemized invoice I asked for twice.' },
      { id: 'r3', author: 'Jess T.', initials: 'JT', rating: 5, vertical: 'hvac', job: 'Spring tune-up', at: minsAgo(1500), status: 'replied', flagged: false, text: 'Second tune-up with Summit and just as smooth as the first. Booked online, text reminders, done in an hour flat.' },
      { id: 'r4', author: 'M. Alvarez', initials: 'MA', rating: 1, vertical: 'hvac', job: 'Service call', at: minsAgo(2900), status: 'flagged', flagged: true, text: 'No-show on a Monday service window. Waited four hours, no call, no text. Then they rescheduled on me twice more.' },
      { id: 'r5', author: 'Priya S.', initials: 'PS', rating: 4, vertical: 'hvac', job: 'AC recharge', at: minsAgo(4300), status: 'new', flagged: false, text: 'Solid work on the AC recharge, though the arrival window ran an hour past the estimate.' },
      { id: 'r6', author: 'Tom B.', initials: 'TB', rating: 3, vertical: 'hvac', job: 'Thermostat install', at: minsAgo(6000), status: 'replied', flagged: false, text: 'Work itself was fine. Communication could be clearer about parts ordering.' },
      { id: 'r7', author: 'K. Nowak', initials: 'KN', rating: 5, vertical: 'dental', job: 'Cleaning', at: minsAgo(7600), status: 'new', flagged: false, text: 'No lecture, gentle hygienist, out the door on time. My whole family switched here.' },
      { id: 'r8', author: 'Tess G.', initials: 'TG', rating: 4, vertical: 'medspa', job: 'Follow-up facial', at: minsAgo(9000), status: 'replied', flagged: false, text: 'Results were great by week two. Front desk booking is still a little clunky.' },
      { id: 'r9', author: 'L. Hart', initials: 'LH', rating: 5, vertical: 'roofing', job: 'Storm repair', at: minsAgo(11500), status: 'replied', flagged: false, text: 'Tarps at dusk, crew at dawn, insurance photos documented better than my adjuster asked for.' },
      { id: 'r10', author: 'Ray D.', initials: 'RD', rating: 2, vertical: 'autorepair', job: 'Diagnostics', at: minsAgo(14000), status: 'new', flagged: false, text: 'Charged a diagnostic fee after quoting it as free with repair. Repair never happened either.' },
      { id: 'r11', author: 'Ana K.', initials: 'AK', rating: 5, vertical: 'salon', job: 'Cut + color', at: minsAgo(20000), status: 'replied', flagged: false, text: 'Listened to exactly what I wanted, pushed back honestly on what would damage my hair. Result is the best in years.' },
      { id: 'r12', author: 'S. Ferreira', initials: 'SF', rating: 4, vertical: 'vet', job: 'Wellness visit', at: minsAgo(26000), status: 'new', flagged: false, text: 'Kind with my anxious dog, no upsell pressure. Only docked a star for the wait.' }
    ],
    leads: [
      { id: 'l1', name: 'Nick F.', phone: '(•••) •••-••18', at: minsAgo(18), missedType: 'during-job', sms: 'sent 38s after miss', reply: 'Texting you my address — can someone come by today?', replyAt: 4, status: 'recovered' },
      { id: 'l2', name: 'Unknown caller', phone: '(•••) •••-••44', at: minsAgo(120), missedType: 'after-hours', sms: 'sent 42s after miss', reply: 'Opened 8:02 AM', replyAt: null, status: 'pinged' },
      { id: 'l3', name: 'Katie R.', phone: '(•••) •••-••09', at: minsAgo(960), missedType: 'quiet-hours', sms: 'queued for 8:00 AM (quiet hours)', reply: null, replyAt: null, status: 'queued' },
      { id: 'l4', name: 'Marcus L.', phone: '(•••) •••-••61', at: minsAgo(17500), missedType: 'during-job', sms: 'none — 60-day cooldown (last contacted 12 days ago)', reply: null, replyAt: null, status: 'cooldown' },
      { id: 'l5', name: 'Dee W.', phone: '(•••) •••-••27', at: minsAgo(2600), missedType: 'during-job', sms: 'sent 51s after miss', reply: 'Called back, booked brake service for Thursday', replyAt: 22, status: 'converted', value: 420 },
      { id: 'l6', name: 'R. Patel', phone: '(•••) •••-••73', at: minsAgo(1440), missedType: 'after-hours', sms: 'sent 40s after miss', reply: null, replyAt: null, status: 'pinged' },
      { id: 'l7', name: 'Unknown caller', phone: '(•••) •••-••02', at: minsAgo(6), missedType: 'during-job', sms: 'sent 41s after miss', reply: 'Do you service Westminster too?', replyAt: 2, status: 'recovered' }
    ],
    requests: [
      { id: 'q1', name: 'Marcus L.', phone: '(•••) •••-••61', lastRequestDays: 12, state: 'hold' },
      { id: 'q2', name: 'Ana K.', phone: '(•••) •••-••55', lastRequestDays: null, state: 'ready' },
      { id: 'q3', name: 'Leo & Sam H.', phone: '(•••) •••-••90', lastRequestDays: 3, state: 'sent' }
    ]
  };

  /* ---------- demo API simulation ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  AJ.demo = {
    data: null,
    reset: function () { AJ.demo.data = clone(FIXTURES); },
    api: function (path, opts) {
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(AJ.demo.handle(path, opts)); }, 160 + Math.random() * 180);
      });
    },
    handle: function (path, opts) {
      opts = opts || {};
      var m = opts.method || 'GET';
      var d = AJ.demo.data;
      if (path === '/api/reviews' && m === 'GET') return { ok: true, reviews: d.reviews };
      var ap = path.match(/^\/api\/reviews\/([^/]+)\/approve-reply$/);
      if (ap && m === 'POST') {
        var rv = d.reviews.filter(function (r) { return r.id === ap[1]; })[0];
        if (!rv) return { ok: false };
        rv.status = 'replied'; rv.publishedAt = new Date().toISOString(); rv.replyText = opts.body && opts.body.text;
        return { ok: true, demo: true };
      }
      var fp = path.match(/^\/api\/reviews\/([^/]+)\/flag$/);
      if (fp && m === 'POST') {
        var fr = d.reviews.filter(function (r) { return r.id === fp[1]; })[0];
        if (!fr) return { ok: false };
        fr.flagged = !fr.flagged; fr.status = fr.flagged ? 'flagged' : 'new';
        return { ok: true, flagged: fr.flagged, demo: true };
      }
      if (path === '/api/leads' && m === 'GET') return { ok: true, leads: d.leads };
      var cb = path.match(/^\/api\/leads\/([^/]+)\/callback$/);
      if (cb && m === 'POST') {
        var cl = d.leads.filter(function (l) { return l.id === cb[1]; })[0];
        if (!cl) return { ok: false };
        cl.status = 'converted'; cl.value = 380;
        return { ok: true, demo: true };
      }
      var sm = path.match(/^\/api\/leads\/([^/]+)\/sms$/);
      if (sm && m === 'POST') {
        var sl = d.leads.filter(function (l) { return l.id === sm[1]; })[0];
        if (!sl) return { ok: false };
        if (sl.status === 'cooldown') return { ok: false, reason: 'dedup', note: '60-day cooldown active (contacted ' + 48 + ' days ago)' };
        sl.sms = 're-sent just now'; sl.status = sl.status === 'queued' ? 'pinged' : sl.status;
        return { ok: true, demo: true };
      }
      if (path === '/api/request-review' && m === 'POST') {
        var b = opts.body || {};
        var qh = d.settings.quietHours;
        var hour = new Date().getHours();
        var inQuiet = qh.enabled && (hour >= 20 || hour < 8);
        var match = d.requests.filter(function (r) { return r.name === b.name && r.lastRequestDays != null && r.lastRequestDays < d.settings.dedupDays; })[0];
        if (match) return { ok: false, reason: 'dedup', note: 'Last request went out ' + match.lastRequestDays + ' days ago — holds until day ' + d.settings.dedupDays, demo: true };
        d.requests.push({ id: 'q' + (d.requests.length + 1), name: b.name, phone: b.phone, lastRequestDays: null, state: inQuiet ? 'queued' : 'sent' });
        if (inQuiet) return { ok: true, queued: true, sendAt: qh.to, demo: true };
        return { ok: true, queued: false, demo: true };
      }
      if (path === '/api/ai/gbp-draft' && m === 'POST') {
        var job = (opts.body && opts.body.job) || 'service';
        return { ok: true, demo: true, draft: 'Heating season is here. Our ' + job + ' slots fill fast in Fort Collins — ' + d.business.name + ' is booking next-week visits with same-day diagnostics. Every job is quoted before work starts and photographed when it is done. Questions? Text us, a person answers.', words: 46, approval: 'required' };
      }
      if (path === '/api/settings' && m === 'POST') {
        Object.keys(opts.body || {}).forEach(function (k) {
          if (typeof d.settings[k] === 'object' && d.settings[k] && typeof opts.body[k] === 'object') Object.assign(d.settings[k], opts.body[k]);
          else d.settings[k] = opts.body[k];
        });
        return { ok: true, demo: true };
      }
      if (path === '/api/billing/checkout' && m === 'POST') return { ok: true, demo: true, note: 'Demo mode — no charge, no card touched.' };
      if (path === '/api/trial/expire' && m === 'POST') return { ok: false, status: 402, error: 'trial_expired', demo: true };
      var gd = path.match(/^\/api\/integrations\/google\/(connect|disconnect)$/);
      if (gd && m === 'POST') {
        d.integrations.google.status = gd[1] === 'disconnect' ? 'disconnected' : 'connected';
        d.integrations.google.lastSync = new Date().toISOString();
        return { ok: true, demo: true };
      }
      if (path === '/api/ai/offline' && m === 'POST') {
        d.integrations.ai.forcedOffline = !d.integrations.ai.forcedOffline;
        return { ok: true, forcedOffline: d.integrations.ai.forcedOffline, demo: true };
      }
      if (path === '/api/me' && m === 'GET') return { ok: true, me: d.me, plan: d.plan, demo: true };
      if (path === '/api/health' && m === 'GET') return { ok: true, demo: true };
      return { ok: false, error: 'not_found', demo: true };
    }
  };

  /* ---------- live API client ---------- */
  AJ.api = function (path, opts) {
    opts = opts || {};
    return fetch(path, {
      method: opts.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      if (res.status === 402) { AJ.paywall.set('trial_expired'); }
      return res.json().catch(function () { return { ok: false, error: 'bad_json' }; });
    }).catch(function () {
      AJ.state.online = false;
      AJ.ui.offlineBanner(true);
      return { ok: false, error: 'network' };
    });
  };

  /* ---------- unified store: demo and live render through one code path ---------- */
  AJ.store = {
    call: function (path, opts) {
      if (AJ.state.mode === 'demo') return AJ.demo.api(path, opts);
      return AJ.api(path, opts);
    },
    reviews: function () { return AJ.store.call('/api/reviews'); },
    approveReply: function (id, text) { return AJ.store.call('/api/reviews/' + id + '/approve-reply', { method: 'POST', body: { text: text } }); },
    flag: function (id) { return AJ.store.call('/api/reviews/' + id + '/flag', { method: 'POST' }); },
    leads: function () { return AJ.store.call('/api/leads'); },
    leadCallback: function (id) { return AJ.store.call('/api/leads/' + id + '/callback', { method: 'POST' }); },
    leadSms: function (id) { return AJ.store.call('/api/leads/' + id + '/sms', { method: 'POST' }); },
    requestReview: function (body) { return AJ.store.call('/api/request-review', { method: 'POST', body: body }); },
    gbpDraft: function (job) { return AJ.store.call('/api/ai/gbp-draft', { method: 'POST', body: { job: job } }); },
    saveSettings: function (patch) { return AJ.store.call('/api/settings', { method: 'POST', body: patch }); },
    checkout: function (plan) { return AJ.store.call('/api/billing/checkout', { method: 'POST', body: { plan: plan } }); },
    google: function (verb) { return AJ.store.call('/api/integrations/google/' + verb, { method: 'POST' }); },
    aiOffline: function () { return AJ.store.call('/api/ai/offline', { method: 'POST' }); },
    expireTrial: function () { return AJ.store.call('/api/trial/expire', { method: 'POST' }); }
  };

  /* ---------- AI rate limiter: 15 drafts per rolling minute ---------- */
  AJ.rate = {
    max: 15, used: 0, resetAt: 0,
    tick: function () {
      var now = Date.now();
      if (now >= this.resetAt) { this.used = 0; this.resetAt = now + 60000; }
    },
    remaining: function () { this.tick(); return Math.max(0, this.max - this.used); },
    retryIn: function () { this.tick(); return Math.max(0, Math.ceil((this.resetAt - Date.now()) / 1000)); },
    tryConsume: function () {
      this.tick();
      if (this.used >= this.max) return { ok: false, retryIn: this.retryIn() };
      this.used++;
      return { ok: true, remaining: this.max - this.used };
    }
  };

  /* ---------- guardrail AI drafts (AI only ever suggests; humans approve) ---------- */
  function wordCount(s) { return s.trim().split(/\s+/).filter(Boolean).length; }
  function trim120(s) {
    var w = s.trim().split(/\s+/);
    if (w.length <= 120) return s.trim();
    return w.slice(0, 120).join(' ');
  }
  AJ.GUARDRAILS = ['Under 120 words', 'No refunds or price promises', 'Moves it to a private channel', 'Publishes only on your approval'];
  function draftTemplate(review) {
    var b = AJ.state.business || {};
    var first = (review.author || 'there').split(' ')[0];
    var phone = b.phone || 'our office';
    var name = b.name || 'our team';
    if (review.rating >= 4) {
      return 'Thank you, ' + first + ' — glad to hear it. We would rather fix a wrinkle than never hear about it, so if anything felt off, call or text ' + phone + ' and a person will pick it up. Appreciate you taking the time. — ' + name;
    }
    if (review.rating === 3) {
      return 'Thanks for the balanced note, ' + first + '. Happy the core work held up — clearer updates on parts and timing is fair criticism, and we are tightening that. If anything still feels unclear, text ' + phone + ' directly. — ' + name;
    }
    return first + ', thank you for flagging this — that does not meet our bar, and I want to make it right rather than argue it here. Could you call or text ' + phone + ' this week? We will listen first, then fix what we can, in that order. — ' + name;
  }
  AJ.ai = {
    draft: function (review) {
      var budget = AJ.rate.tryConsume();
      if (!budget.ok) return Promise.reject({ rateLimited: true, retryIn: budget.retryIn });
      var forcedOffline = AJ.state.mode === 'demo' ? AJ.demo.data.integrations.ai.forcedOffline : false;
      var offline = forcedOffline || AJ.state.online === false || !navigator.onLine;
      if (AJ.state.mode === 'demo' && !offline) {
        return AJ.store.call('/api/ai/draft', { method: 'POST', body: { reviewId: review.id } }).then(function (res) {
          if (res && res.ok) {
            return { text: res.text || draftTemplate(review), words: 0, source: 'ai', budget: budget.remaining };
          }
          return fallback(review);
        });
      }
      return fallback(review);
      function fallback(r) {
        var t = trim120(draftTemplate(r));
        return Promise.resolve({ text: t, words: wordCount(t), source: 'template', budget: budget.remaining });
      }
    }
  };
  /* demo-mode AI endpoint returns the guardrail template, flagged as AI when online */
  AJ.demo.handle = (function (orig) {
    return function (path, opts) {
      if (path === '/api/ai/draft') {
        var body = (opts && opts.body) || {};
        var rv = null;
        AJ.demo.data.reviews.forEach(function (r) { if (r.id === body.reviewId) rv = r; });
        var t = trim120(draftTemplate(rv || { rating: 5, author: 'friend' }));
        return { ok: true, text: t, demo: true };
      }
      return orig(path, opts);
    };
  })(AJ.demo.handle);

  /* ---------- trial expiry (402) soft paywall ---------- */
  AJ.paywall = {
    set: function (reason) {
      if (AJ.state.paywalled) return;
      AJ.state.paywalled = true;
      var el = document.createElement('div');
      el.className = 'paywall-ribbon';
      el.id = 'aj-paywall';
      el.innerHTML =
        '<span style="color:var(--brand)">' + AJ.ui.icon('card', 20) + '</span>' +
        '<div class="grow"><b>Trial ended.</b> Reading is unrestricted — publishing replies and sending requests needs an active plan. ' +
        '<span class="muted small">(Server responded 402.)</span></div>' +
        '<button class="btn btn-primary btn-sm" id="aj-pw-up">Upgrade plan</button>';
      document.body.appendChild(el);
      el.querySelector('#aj-pw-up').addEventListener('click', function () {
        AJ.router.navigate((AJ.router.isDemo() ? '/demo' : '') + '/settings');
        var scroll = function () { var b = document.getElementById('billing'); if (b) b.scrollIntoView(AJ.ui.reduced() ? undefined : { behavior: 'smooth' }); };
        setTimeout(scroll, 120);
      });
      AJ.ui.toast('Trial expired — soft paywall active (402). The app stays usable and read-only.', 'warn', 5200);
    },
    clear: function () {
      AJ.state.paywalled = false;
      var el = document.getElementById('aj-paywall');
      if (el) el.remove();
    }
  };

  /* ---------- push approval guard: notifications only route attention ---------- */
  AJ.pushApproval = function (review) {
    var body = review.author + ' left a ' + review.rating + '\u2605 review. A guardrail draft is waiting — nothing publishes without your tap.';
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        var n = new Notification('AfterJob — approval needed', { body: body, tag: 'aj-approve-' + review.id });
        n.onclick = function () { global.focus(); AJ.focusReview(review.id); n.close(); };
        return 'os';
      } catch (e) { /* fall through to in-app */ }
    }
    var dismiss = AJ.ui.toast('<b>Approval needed.</b> ' + body + ' <button class="btn btn-sm" id="aj-push-open">Open review</button>', 'brand', 9000);
    setTimeout(function () {
      var btn = document.getElementById('aj-push-open');
      if (btn) btn.addEventListener('click', function () { dismiss && dismiss(); AJ.focusReview(review.id); });
    }, 40);
    return 'in-app';
  };
  AJ.focusReview = function (id) {
    AJ.state.pendingReviewId = id;
    var cur = AJ.router.current();
    if (cur && cur.view === 'inbox') { if (AJ.openReviewHook) AJ.openReviewHook(id); }
    else AJ.router.navigate((AJ.router.isDemo() ? '/demo' : '') + '/inbox');
  };

  /* ---------- demo entry / exit ---------- */
  AJ.enterDemo = function (fromRouter) {
    if (AJ.state.mode !== 'demo' || !AJ.demo.data) {
      AJ.demo.reset();
      var d = AJ.demo.data;
      AJ.state.mode = 'demo';
      AJ.state.me = clone(d.me);
      AJ.state.business = clone(d.business);
      AJ.state.plan = clone(d.plan);
      AJ.state.integrations = clone(d.integrations);
      AJ.state.settings = clone(d.settings);
      AJ.state.reviews = d.reviews; AJ.state.leads = d.leads; AJ.state.requests = d.requests;
      AJ.paywall.clear();
      AJ.ui.toast('Demo workspace — simulated data, nothing is really sent or published.', 'brand', 4200);
    }
    if (!fromRouter) AJ.router.start ? AJ.router.navigate('/demo/inbox') : null;
  };
  AJ.exitDemo = function () {
    AJ.state.mode = 'live';
    try { localStorage.removeItem('afterjob.forcedemo'); } catch (e) { }
    AJ.router.navigate('/');
  };

  /* ---------- boot ---------- */
  function loadLiveSession() {
    return AJ.api('/api/health').then(function (h) {
      AJ.state.health = h && h.ok ? { ok: true, at: Date.now() } : null;
      if (!h.ok) return null;
      return AJ.api('/api/me').then(function (me) { return me; }).catch(function () { return null; });
    }).catch(function () { return null; });
  }
  AJ.boot = function () {
    var forced = false;
    try { forced = localStorage.getItem('afterjob.forcedemo') === '1'; } catch (e) { }
    var hash = location.hash || '#/';
    var wantDemo = forced || hash.indexOf('#/demo') === 0;

    if (wantDemo) {
      if (forced && hash.indexOf('#/demo') !== 0) {
        history.replaceState(null, '', '#/demo/inbox');
      }
      AJ.enterDemo(true);
      AJ.router.start();
      return;
    }
    /* live boot: check backend + session, then let the router take over */
    AJ.state.mode = 'live';
    AJ.state.settings = clone(FIXTURES.settings);
    AJ.state.business = clone(FIXTURES.business);
    AJ.state.integrations = { google: { status: 'connecting', lastSync: null }, twilio: { status: 'connecting' }, n8n: { status: 'connecting' }, ai: { status: 'online' } };
    loadLiveSession().then(function (me) {
      if (me && me.ok && me.me) {
        AJ.state.me = me.me; AJ.state.plan = me.plan || null;
      } else {
        AJ.state.health = AJ.state.health || null;
        if (AJ.state.online === false) {
          AJ.ui.toast('Backend unreachable — static build. <a class="btn btn-sm" style="margin-left:6px" href="#/demo">Open demo</a>', 'warn', 8000);
        }
      }
      AJ.router.start();
    });
    global.addEventListener('online', function () {
      AJ.state.online = true; AJ.ui.offlineBanner(false);
      AJ.ui.toast('Back online — retrying live data.', 'ok', 2500);
    });
    global.addEventListener('offline', function () {
      AJ.state.online = false; AJ.ui.offlineBanner(true);
      AJ.ui.toast('You are offline. Live actions pause; demo mode stays fully interactive.', 'warn', 5000);
    });
    /* health heartbeat every 30s while in a live app view */
    setInterval(function () {
      if (AJ.state.mode === 'live' && AJ.router.current() && AJ.router.current().app) {
        AJ.api('/api/health').then(function (h) { AJ.state.health = h.ok ? { ok: true, at: Date.now() } : null; });
      }
    }, 30000);
  };

  global.addEventListener('DOMContentLoaded', function () { AJ.boot(); });
})(window);
