/* ------------------------------------------------------------------
   AfterJob public landing — hero, Workspace Simulator (3 scenarios x
   5 industry morphs, real QR render, reduced-motion aware), pillars,
   17 verticals, pricing (single source AJ.pricing), FAQ, footer.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};
  var ui = AJ.ui, esc = ui.escapeHtml;

  /* ---------- industry morph data (original copy) ---------- */
  var IND = {
    hvac: {
      label: 'HVAC', biz: 'Summit Heating & Air', owner: 'Dana', phone: '(970) 555-0142',
      service: 'furnace tune-up', caller: 'Nick F.',
      missedWhy: 'while the crew is under a furnace',
      leadSms: 'Hi Nick — Dana at Summit Heating & Air. Sorry we missed you. Furnace acting up? Reply here and we will find you a slot today, or call (970) 555-0142.',
      leadReply: 'Texting you my address — can someone come by today?',
      review2: { author: 'D. Okafor', text: 'Quoted $890 on the phone, final bill came to $1,150. Still waiting on the itemized invoice I asked for twice.' },
      happy: { author: 'Rosa M.', text: 'Tech arrived by 9 the next morning and the invoice matched the quote to the dollar.' },
      draft2: 'Mr. Okafor — thank you for flagging this, and you are right to expect the itemized invoice you asked for. I would rather fix this on a call than argue it in a review. Can you text (970) 555-0142 this week? We will listen first, then correct the paperwork, in that order. — Dana, Summit Heating & Air',
      gbp: 'Heating season is on us in Fort Collins. Furnace tune-up slots are booking out a week; same-day diagnostics if the heat is off. Every job is quoted before work starts and photographed when it is done. Questions? Text us — a person answers.',
      job: 'Furnace tune-up complete'
    },
    dental: {
      label: 'Dental', biz: 'Rosewood Family Dental', owner: 'Dr. Ruiz', phone: '(972) 555-0188',
      service: 'crown seat', caller: 'Katie R.',
      missedWhy: 'while Dr. Ruiz is mid-procedure',
      leadSms: 'Hi Katie — Rosewood Family Dental. Sorry we missed you while you were in the chair. Your crown is seated and ready when you are: reply here or call (972) 555-0188 and we will confirm a time.',
      leadReply: 'Thursday at 8 works — thank you!',
      review2: { author: 'H. Lin', text: 'Three calls to get a callback about my crown quote. Still no clear number.' },
      happy: { author: 'K. Nowak', text: 'No lecture, gentle hygienist, out the door on time. My whole family switched here.' },
      draft2: 'Mr. Lin — three calls for a quote is not the standard we hold, and I am sorry it was your experience. Dr. Ruiz would like to go over the crown estimate directly: call or text (972) 555-0188 and we will have the numbers ready before you arrive. — Rosewood Family Dental',
      gbp: 'Gentle, unhurried dentistry in Richardson — cleanings, crowns, same-week second opinions. No lecture policy, honest pricing printed before we start. Text the office and a person on our team answers.',
      job: 'Crown seat complete'
    },
    medspa: {
      label: 'Med Spa', biz: 'Lumen Skin Studio', owner: 'Camille', phone: '(480) 555-0166',
      service: 'follow-up facial', caller: 'Tess G.',
      missedWhy: 'during back-to-back appointments',
      leadSms: 'Hi Tess — Camille at Lumen Skin Studio. Sorry we missed you between appointments. Booking your follow-up facial? Reply here or call (480) 555-0166 and we will hold your usual slot.',
      leadReply: 'Hold Friday at 2 for me please',
      review2: { author: 'J. Marsh', text: 'Loved the results, but nobody warned me about the 48-hour downtime before my event.' },
      happy: { author: 'Ana K.', text: 'Results were great by week two, and the before/after photos are a nice touch.' },
      draft2: 'J. — thrilled the results landed, and the downtime warning should have come from us, not from a forum. For your next visit we will send prep notes a week out so your calendar wins. Text (480) 555-0166 and Camille will walk you through it. — Lumen Skin Studio',
      gbp: 'Results-first skin studio in Scottsdale: facials, peels, and follow-ups booked around your calendar, not ours. Every treatment includes written downtime expectations. Text us — a person answers.',
      job: 'Follow-up facial complete'
    },
    roofing: {
      label: 'Roofing', biz: 'Ironpeak Roofing', owner: 'Ray', phone: '(615) 555-0175',
      service: 'storm repair', caller: 'M. Alvarez',
      missedWhy: 'while the crew is on a ridge line',
      leadSms: 'Hi — Ray at Ironpeak Roofing. Sorry we missed you; crew is on a roof until dark. Storm damage? Reply here and we will tarp tonight or call (615) 555-0175.',
      leadReply: 'Two shingle rows gone — sending photos now',
      review2: { author: 'W. Dunn', text: 'Crew fixed the leak, but nail bits and scraps were left across the driveway for a week.' },
      happy: { author: 'L. Hart', text: 'Tarps at dusk, crew at dawn, insurance photos documented better than my adjuster asked for.' },
      draft2: 'Mr. Dunn — the repair is ours to stand behind, and so is the cleanup; nail bits in a driveway is a flat miss. Call or text (615) 555-0175 and we will run the magnet sweep this week, plus a walkthrough with you. — Ray, Ironpeak Roofing',
      gbp: 'Storm season in Middle Tennessee: Ironpeak tarps same-day, documents everything for your adjuster, and sweeps the property before we call it done. Estimates are free and printed, not spoken. Text us — a person answers.',
      job: 'Storm repair complete'
    },
    auto: {
      label: 'Auto Repair', biz: 'Fifth Gear Auto', owner: 'Sam', phone: '(313) 555-0139',
      service: 'brake service', caller: 'Dee W.',
      missedWhy: 'while two cars are on lifts',
      leadSms: 'Hi Dee — Sam at Fifth Gear Auto. Sorry we missed you with both lifts up. Brake noise or a quote? Reply here or call (313) 555-0139 and we will get you a number before end of day.',
      leadReply: 'Grinding when I brake — Thursday morning works',
      review2: { author: 'Ray D.', text: 'Charged a diagnostic fee after quoting it as free with repair. The repair never happened either.' },
      happy: { author: 'N. Ochoa', text: 'Texted a photo of the worn pads before touching anything. Quote matched the text to the dollar.' },
      draft2: 'Ray — you are right, and here is what should have happened: the diag fee folds into the repair quote, in writing, before work starts. Call or text (313) 555-0139 and Sam will re-run it properly, fee on us for the miss. — Fifth Gear Auto',
      gbp: 'Honest auto care in Dearborn: photos of worn parts before we touch them, quotes over text, brakes and diagnostics same-day. Old-school shop, modern paperwork. Text us — a person answers.',
      job: 'Brake service complete'
    }
  };
  var IND_ORDER = ['hvac', 'dental', 'medspa', 'roofing', 'auto'];

  /* ---------- scenario builders ---------- */
  function words(s) { return s.trim().split(/\s+/).length; }
  function callCard(ind, time) {
    return simCard('phoneMissed', time + ' — missed call', 'No voicemail left. ' + esc(ind.caller) + ' called ' + esc(ind.missedWhy) + '.', 'warn');
  }
  function leadSmsCard(ind) {
    return simCard('zap', 'Lead Saver — automatic text 38 seconds later',
      '<div class="bubble-row out"><div class="bubble bubble-out">' + esc(ind.leadSms) + '</div></div>' +
      '<div class="bubble-row"><div class="bubble bubble-in">' + esc(ind.leadReply) + '</div><div class="bubble-meta">4 minutes later</div></div>', 'ok');
  }
  function simCard(ico, title, body, kind) {
    return '<div class="sim-card"><div class="row" style="margin-bottom:8px"><span class="chip ' + (kind === 'ok' ? 'chip-ok' : kind === 'warn' ? 'chip-warn' : 'chip-brand') + '">' + ui.icon(ico, 12) + title + '</span></div>' + body + '</div>';
  }
  function reviewStep(ind) {
    return simCard('star', 'New Google review', '<div class="row" style="margin-bottom:6px">' + ui.stars(2) + '<b>' + esc(ind.review2.author) + '</b></div><div class="small" style="color:var(--fg-2)">' + esc(ind.review2.text) + '</div>', 'warn');
  }
  function draftStep(ind) {
    var t = ind.draft2;
    return simCard('sparkle', 'Guardrail AI draft — waiting for you',
      '<div class="draft-box" style="background:var(--surface)"><div style="font-size:12.5px;color:var(--fg-2)">' + esc(t) + '</div>' +
      '<div class="guard-chips"><span class="chip">' + words(t) + ' words · 120-word rule</span><span class="chip">no price promises</span><span class="chip">private channel</span></div></div>' +
      '<div class="row" style="margin-top:9px"><span class="btn btn-primary btn-sm" style="pointer-events:none">' + ui.icon('check', 13) + 'One-Tap Approve</span><span class="small muted">AI never publishes — you do</span></div>', 'brand');
  }
  function approvedStep(ind) {
    return simCard('check', 'Approved and live', 'Reply published 6 minutes after the review landed — you tapped, it went. <div class="row" style="margin-top:8px"><span class="chip chip-ok">public reply</span><span class="chip">voice: accountable</span><span class="chip">no refunds promised</span></div>', 'ok');
  }
  function jobDoneStep(ind) {
    return simCard('calCheck', esc(ind.job), esc(ind.happy.author) + ' · ' + esc(ind.service) + ' · invoice matched the quote. Job status moves to done — AfterJob asks: want a review?', 'ok');
  }
  function requestStep(ind) {
    var link = 'https://review.afterjob.co/r/' + (ind.label.split(' ')[0].toUpperCase()) + '-7';
    var qr = AJQR.encode ? AJQR.encode(link) : null;
    var qrSvg = qr ? AJQR.svg(qr, { quiet: 2 }) : '';
    return simCard('message', 'Review request — one text, one tap',
      '<div class="bubble-row out"><div class="bubble bubble-out">Thanks ' + esc(ind.happy.author.split(' ')[0]) + ' — if the crew earned it, a quick review helps neighbors find us: ' + esc(link) + ' No rush, no repeats.</div></div>' +
      '<div class="row" style="gap:12px;margin-top:6px"><div style="width:64px;flex:none;background:#fff;border:1px solid var(--border);border-radius:8px;padding:5px" aria-label="QR code linking to the review page" role="img">' + qrSvg + '</div>' +
      '<div class="stack" style="gap:5px"><span class="chip chip-ok">60-day dedup: never asked</span><span class="chip">quiet hours respected</span><span class="chip">QR + link fallback</span></div></div>', 'brand');
  }
  function gbpStep(ind) {
    return simCard('store', 'Google Business Profile draft — approval required',
      '<div class="draft-box" style="background:var(--surface)"><div style="font-size:12.5px;color:var(--fg-2)">' + esc(ind.gbp) + '</div></div>' +
      '<div class="guard-chips"><span class="chip">' + words(ind.gbp) + ' words</span><span class="chip chip-warn">needs your approval before publishing</span></div>', 'warn');
  }

  var SCENARIOS = [
    {
      key: 'lead', title: 'Missed call, saved lead', note: 'A call you could not take becomes a text thread that books itself.',
      steps: [callCard, leadSmsCard,
        function (ind) { return simCard('card', 'Thread converts', esc(ind.caller) + ' books a ' + esc(ind.service) + ' from the thread. Median text-back across shops like ' + esc(ind.biz) + ': under 10 minutes.', 'ok'); }]
    },
    {
      key: 'review', title: '2-star review, steady hands', note: 'The draft is written for you. Publishing it is a single tap — always yours.',
      steps: [reviewStep, draftStep, approvedStep,
        function (ind) { return simCard('shield', 'The guardrails', 'Every draft stays under 120 words, promises nothing on price or refunds, and moves the conversation to a private channel before anything goes public.', 'brand'); }]
    },
    {
      key: 'request', title: 'Job done, review earned', note: 'One polite text with a QR and a plain link — deduped, quiet-hour aware.',
      steps: [jobDoneStep, requestStep, gbpStep,
        function (ind) { return simCard('clock', 'Sent 2:14 PM', 'Inside quiet-hour rules (8 PM to 8 AM holds), 60-day dedup clear, and the next ask is 60 days out — automatically.', 'ok'); }]
    }
  ];

  /* ---------- simulator controller ---------- */
  function mountSimulator(root) {
    var state = { ind: 'hvac', scen: 0, step: 0, paused: false, timer: null, elapsed: 0 };
    var STEP_MS = 2800;
    var el = root.querySelector('#simulator');
    var stage = el.querySelector('.sim-main-cards');
    var dotsWrap = el.querySelector('.sim-dots');
    var progBar = el.querySelector('.sim-progress-bar');
    var title = el.querySelector('.sim-title');
    var note = el.querySelector('.sim-step-note');
    var scenSeg = null;

    function renderSteps() {
      var sc = SCENARIOS[state.scen];
      var ind = IND[state.ind];
      stage.innerHTML = sc.steps[state.step](ind);
      title.textContent = sc.title;
      note.textContent = sc.note;
      var dots = '';
      for (var i = 0; i < sc.steps.length; i++) dots += '<button class="sim-dot' + (i === state.step ? ' on' : '') + '" data-i="' + i + '" aria-label="Step ' + (i + 1) + '"></button>';
      dotsWrap.innerHTML = dots;
      Array.prototype.forEach.call(dotsWrap.querySelectorAll('.sim-dot'), function (d) {
        d.addEventListener('click', function () { state.step = +d.getAttribute('data-i'); state.elapsed = 0; renderSteps(); });
      });
      progBar.style.width = '0%';
      progBar.style.transitionDuration = ui.reduced() ? '0s' : STEP_MS + 'ms';
      progBar.style.transitionTimingFunction = 'linear';
      requestAnimationFrame(function () { progBar.style.width = '100%'; });
    }
    function advance() {
      var sc = SCENARIOS[state.scen];
      state.step = (state.step + 1) % sc.steps.length;
      renderSteps();
    }
    function tick() {
      if (ui.reduced()) return;            /* reduced-motion: manual stepping only */
      if (state.paused) { state.elapsed = 0; return; }
      state.elapsed += 100;
      if (state.elapsed >= STEP_MS) { state.elapsed = 0; advance(); }
    }
    state.timer = setInterval(tick, 100);

    el.addEventListener('mouseenter', function () { state.paused = true; });
    el.addEventListener('mouseleave', function () { state.paused = false; });
    el.addEventListener('focusin', function () { state.paused = true; });
    el.addEventListener('focusout', function () { state.paused = false; });

    /* industry pills */
    var pills = el.querySelectorAll('.sim-pill');
    Array.prototype.forEach.call(pills, function (p) {
      p.addEventListener('click', function () {
        state.ind = p.getAttribute('data-ind');
        Array.prototype.forEach.call(pills, function (q) { q.classList.toggle('on', q === p); });
        state.step = 0; state.elapsed = 0; renderSteps();
      });
    });
    /* scenario tabs */
    scenSeg = ui.seg(el.querySelector('.sim-scen-seg'), function (val) {
      state.scen = +val; state.step = 0; state.elapsed = 0; renderSteps();
    });
    renderSteps();
    return function () { clearInterval(state.timer); if (scenSeg) scenSeg.destroy(); };
  }

  /* ---------- pricing ---------- */
  function pricingSection() {
    var annual = false;
    function money(n) { return '$' + (n % 1 ? n.toFixed(2) : n); }
    function cardHtml(p, featured) {
      var price = annual ? AJ.pricing.annualMonthlyEquiv(p.monthly) : p.monthly;
      var note = annual ? 'per month, billed ' + money(p.monthly * AJ.pricing.annualMonthsBilled) + '/yr — 2 months free vs ' + money(p.monthly * 12) : 'per month, billed monthly';
      return '<div class="price-card card' + (featured ? ' featured' : '') + '">' +
        '<div class="between"><div class="card-title" style="font-size:16px">' + p.name + '</div>' + (featured ? '<span class="chip chip-brand">Most chosen</span>' : '') + '</div>' +
        '<div class="small muted" style="margin-top:4px">' + p.tagline + '</div>' +
        '<div class="price">' + money(price) + '</div><div class="price-note">' + note + '</div>' +
        '<ul class="feat-list">' + p.features.map(function (f) { return '<li>' + ui.icon('check', 14) + '<span>' + f + '</span></li>'; }).join('') + '</ul>' +
        '<a class="btn ' + (featured ? 'btn-primary' : '') + ' btn-block" href="#/demo" style="margin-top:auto">Start ' + AJ.pricing.trial.days + '-day trial</a>' +
        '<div class="xsmall muted" style="margin-top:9px;text-align:center">Card required at signup · cancel anytime</div></div>';
    }
    function render() {
      var wrap = document.getElementById('pricing-cards');
      wrap.innerHTML = AJ.pricing.plans.map(function (p) { return cardHtml(p, p.key === 'pro'); }).join('');
    }
    var html =
      '<div class="section-head"><h2>Pricing that a Main Street budget can read</h2>' +
      '<p>No per-review fees, no per-lead fees. Three flat plans, one honest toggle. The annual price is real arithmetic: pay for ten months, get twelve.</p></div>' +
      '<div style="display:flex;justify-content:center;margin-bottom:22px"><div class="seg" id="billing-seg">' +
      '<button class="seg-btn" data-value="monthly" aria-selected="true">Monthly</button>' +
      '<button class="seg-btn" data-value="annual">Annual · 2 months free</button></div></div>' +
      '<div class="pricing-grid" id="pricing-cards"></div>' +
      '<div class="card card-pad" style="margin-top:18px;max-width:720px;margin-left:auto;margin-right:auto">' +
      '<div class="row wrap" style="justify-content:center">' +
      '<span class="chip chip-ok">' + AJ.pricing.trial.days + '-day trial, card on file</span>' +
      '<span class="chip chip-ok">' + AJ.pricing.trial.refundDays + '-day money-back on your first paid month</span>' +
      '<span class="chip chip-warn">Founding cohort: ' + AJ.pricing.founder.seats + ' seats or ' + AJ.pricing.founder.deadline + ' — whichever comes first</span>' +
      '</div>' +
      '<div class="hr"></div>' +
      '<p class="small muted" style="margin:0">We do not show fake strikethrough prices or invented "compare-at" numbers. Legacy $29/$49 plans from our pre-2026 billing are grandfathered for existing customers only and are intentionally absent from this page until verified against live product records.</p>' +
      '</div>';
    return { html: html, mount: function (root) { render(); ui.seg(root.querySelector('#billing-seg'), function (v) { annual = v === 'annual'; render(); }); } };
  }

  /* ---------- view ---------- */
  AJ.views = AJ.views || {};
  AJ.views.public = function (root) {
    var pr = pricingSection();
    root.innerHTML =
      heroSection() +
      '<section id="simulator" class="section" style="padding-top:20px">' +
      '<div class="section-head"><h2>Watch AfterJob run a day at your shop</h2><p>Three moments every local business knows. Pick your trade — the words change, the behavior does not.</p></div>' +
      '<div class="sim-tabs" role="group" aria-label="Scenario">' +
      '<div class="seg sim-scen-seg">' + SCENARIOS.map(function (s, i) {
        return '<button class="seg-btn" data-value="' + i + '"' + (i === 0 ? ' aria-selected="true"' : '') + '>' + s.title + '</button>';
      }).join('') + '</div></div>' +
      '<div class="sim-tabs" role="group" aria-label="Industry">' +
      IND_ORDER.map(function (k, i) { return '<button class="chip sim-pill' + (i === 0 ? ' on chip-brand' : '') + '" data-ind="' + k + '" style="cursor:pointer;padding:6px 13px;font-size:12px">' + IND[k].label + '</button>'; }).join('') +
      '</div>' +
      '<div class="sim" id="simulator" style="max-width:880px;margin:0 auto">' +
      '<div class="sim-stage"><div class="sim-side"><div class="sim-title" style="margin-bottom:2px"></div><div class="sim-step-note small muted"></div>' +
      '<div class="grow" style="display:flex;align-items:flex-end;gap:6px;flex-wrap:wrap"><span class="xsmall muted">auto-plays unless you hover, focus, or prefer reduced motion</span></div></div>' +
      '<div class="sim-main"><div class="sim-main-cards stack"></div></div></div>' +
      '<div class="sim-foot"><button class="btn btn-sm" id="sim-prev" aria-label="Previous step">Back</button>' +
      '<div class="sim-progress"><div class="sim-progress-bar"></div></div>' +
      '<div class="sim-dots" style="display:flex;gap:7px;align-items:center"></div>' +
      '<button class="btn btn-sm" id="sim-next">Next ' + ui.icon('chevRight', 14) + '</button></div></div>' +
      '</section>' +
      pillarsSection() +
      verticalsSection() +
      '<section id="pricing" class="section" style="background:var(--surface-2);border-top:1px solid var(--border);border-bottom:1px solid var(--border)">' + pr.html + '</section>' +
      faqSection() +
      footerSection();
    var cleanup = mountSimulator(root);
    pr.mount(root);
    var simEl = root.querySelector('#simulator');
    function stepBy(delta) {
      var ds = simEl.querySelectorAll('.sim-dot');
      if (!ds.length) return;
      var cur = Array.prototype.findIndex.call(ds, function (d) { return d.classList.contains('on'); });
      var next = ((cur < 0 ? 0 : cur) + delta + ds.length) % ds.length;
      ds[next].click();
    }
    simEl.querySelector('#sim-next').addEventListener('click', function () { stepBy(1); });
    simEl.querySelector('#sim-prev').addEventListener('click', function () { stepBy(-1); });
    /* a11y: brand + CTA */
    root.querySelectorAll('[data-scroll-to]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = document.getElementById(b.getAttribute('data-scroll-to'));
        if (t) t.scrollIntoView(ui.reduced() ? undefined : { behavior: 'smooth' });
      });
    });
    AJ.viewCleanup = cleanup;
  };

  function heroSection() {
    return '<div class="hero"><h1 class="hero-title">Every review answered.<br>Every missed call, called back.</h1>' +
      '<p class="hero-sub">AfterJob turns your Google reviews and missed calls into kept customers — with AI drafts that write the first version and never publish a word without your tap.</p>' +
      '<div class="hero-ctas"><a class="btn btn-primary btn-lg" href="#/demo">Explore the live demo</a>' +
      '<button class="btn btn-lg" data-scroll-to="simulator">' + ui.icon('calCheck', 16) + 'Watch the workspace run</button></div>' +
      '<div class="trust-chips">' +
      '<span class="chip chip-ok">' + ui.icon('shield', 13) + 'Human approval on every AI draft</span>' +
      '<span class="chip">' + ui.icon('zap', 13) + 'Lead Saver texts missed calls in under a minute</span>' +
      '<span class="chip">' + ui.icon('qr', 13) + '17 verticals, single-location simple</span>' +
      '<span class="chip">' + ui.icon('clock', 13) + '60-second Google Business Profile connect</span>' +
      '</div></div>';
  }
  function pillarsSection() {
    var pillars = [
      ['inbox', 'Review Inbox', 'Every Google review in one queue. Guardrail AI drafts the reply — under 120 words, no promises made on your behalf — and one tap from you publishes it. Google goes down? The inbox stays readable.'],
      ['phoneMissed', 'Lead Saver', 'Missed calls become automatic text threads within a minute. Callers text back a time, you call back a customer. Quiet hours hold until morning; nobody gets a midnight ping.'],
      ['store', 'The Workbench', 'Finished jobs get one polite review request with a QR and a plain-text link — deduped for 60 days. Google Business Profile post drafts wait for your approval, same as everything else.']
    ];
    return '<section id="pillars" class="section"><div class="section-head"><h2>Three jobs, one place</h2><p>Built for the owner who answers the phone, closes the tickets, and reads the reviews at 9 PM.</p></div>' +
      '<div class="pillars">' + pillars.map(function (p) {
        return '<div class="card card-pad pillar-card"><div class="pillar-ico">' + ui.icon(p[0], 20) + '</div>' +
          '<div class="card-title" style="font-size:15px">' + p[1] + '</div><p class="small muted" style="margin-top:8px">' + p[2] + '</p></div>';
      }).join('') + '</div></section>';
  }
  function verticalsSection() {
    var morph = IND_ORDER.map(function (k) { return IND[k].label; });
    return '<section class="section" style="padding-top:8px"><div class="section-head"><h2>Seventeen trades, one temperament</h2>' +
      '<p>The simulator above morphs for ' + morph.join(', ') + '. The rest of the list is ready at signup:</p></div>' +
      '<div class="verticals">' + AJ.verticals.map(function (v) { return '<span class="chip">' + v[1] + '</span>'; }).join('') + '</div></section>';
  }
  function faqSection() {
    var faqs = [
      ['Does the AI ever post on its own?', 'No — and that is enforced in code, not just copy. The only code path that can publish a reply or a Google post is the click handler on your "Approve &amp; publish" button, and it ignores synthetic clicks. AI drafts; you publish.'],
      ['What happens if Google Business Profile disconnects?', 'AfterJob drops into read-only mode: the inbox stays readable, drafts still work locally as templates, and publishing is disabled with a clear banner until you reconnect. You are never left guessing what went out.'],
      ['Are the AI drafts limited?', 'Generation is capped at 15 drafts per rolling minute — a throttle, not a quota — so a runaway tab cannot spam the endpoint. When the AI service is unreachable, every draft falls back to an offline template so you are never stuck mid-argument with a 1-star review.'],
      ['How does the trial work?', AJ.pricing.trial.days + ' days, card required at signup, cancel in a click. If you pay and regret it within ' + AJ.pricing.trial.refundDays + ' days, we refund the first paid month — no interrogation.'],
      ['What are the founding seats?', 'The first ' + AJ.pricing.founder.seats + ' workspaces (or signups before ' + AJ.pricing.founder.deadline + ', whichever comes first) lock their plan price for 12 months and get a direct line to us. It is a real limit, not a countdown timer theater.'],
      ['Why no "was $99, now $49" pricing?', 'Because fake strikethroughs are a tax on trust — the one thing a review tool cannot afford to burn. Prices shown are the prices; the only discount on this page is arithmetic (annual = 10 months billed for 12).']
    ];
    return '<section id="faq" class="section" style="padding-top:30px"><div class="section-head"><h2>Fair questions</h2></div>' +
      '<div class="faq-list">' + faqs.map(function (f) {
        return '<details class="faq-item card"><summary>' + f[0] + ui.icon('chevDown', 15) + '</summary><div class="faq-body">' + f[1] + '</div></details>';
      }).join('') + '</div></section>';
  }
  function footerSection() {
    return '<footer class="site-footer"><div class="footer-inner">' +
      '<div class="row">' + ui.logoMark(22) + '<b style="font-family:var(--font-display)">AfterJob</b><span class="muted">· Reviews answered, leads called back.</span></div>' +
      '<div class="row wrap" style="gap:14px"><a href="#/demo">Demo</a><span>·</span><a href="#/signin">Sign in</a><span>·</span><span>Built for Main Street.</span></div>' +
      '<div>Demo data is fictional. Pricing current as of ' + new Date().getFullYear() + '.</div>' +
      '</div></footer>';
  }
  /* ---------- sign-in (live; Better Auth + D1 backend assumed) ---------- */
  AJ.views.signin = function (root) {
    root.innerHTML = '<div class="section" style="max-width:420px;padding-top:70px">' +
      '<div class="card card-pad"><h2 style="font-size:19px">Sign in to AfterJob</h2>' +
      '<p class="small muted" style="margin:8px 0 16px">Better Auth session, D1-backed. Running this static build without the backend? The demo below is the full product with simulated data.</p>' +
      '<div class="stack" style="gap:12px">' +
      '<div class="field"><label class="label" for="aj-sign-email">Email</label><input class="input" id="aj-sign-email" type="email" autocomplete="email" placeholder="you@yourshop.com"></div>' +
      '<div class="field"><label class="label" for="aj-sign-pass">Password</label><input class="input" id="aj-sign-pass" type="password" autocomplete="current-password"></div>' +
      '<button class="btn btn-primary btn-block" id="aj-sign-go">' + ui.icon('check', 15) + 'Sign in</button>' +
      '<div class="hr"></div>' +
      '<a class="btn btn-block" href="#/demo">' + ui.icon('zap', 15) + 'Explore the demo workspace</a>' +
      '<a class="btn btn-block btn-ghost" href="#/">Back to landing</a></div></div></div>';
    root.querySelector('#aj-sign-go').addEventListener('click', function () {
      var em = root.querySelector('#aj-sign-email').value.trim();
      var pw = root.querySelector('#aj-sign-pass').value;
      if (!em || !pw) { ui.toast('Email and password both needed.', 'warn'); return; }
      var btn = this; btn.disabled = true; btn.textContent = 'Signing in…';
      AJ.api('/api/auth/sign-in', { method: 'POST', body: { email: em, password: pw } }).then(function (res) {
        btn.disabled = false; btn.innerHTML = ui.icon('check', 15) + 'Sign in';
        if (res && res.ok) { AJ.state.me = res.me; AJ.router.navigate('/inbox'); }
        else { ui.toast('Sign-in failed — ' + (res && res.error === 'network' ? 'backend unreachable (static build). Use the demo.' : 'check your credentials.'), 'warn'); }
      });
    });
    AJ.viewCleanup = null;
  };
})(window);
