/* ============================================================
   AfterJob — Public views: landing, login, signup, onboarding,
   privacy & terms (PRD §4, §5.1, §15 — multi-industry edition)
   Onboarding: Welcome → Your business (name + industry + city)
   → Connect Google → Your location → Plan. The industry chosen
   here tailors the seeds, templates, vocabulary and AI voice of
   everything inside the app (js/industries.js is the catalog).
   ============================================================ */

const AJViewsPublic = (() => {
  "use strict";
  const { esc, icon } = AJUI;

  const isLive = () => AJApi.getMode() === "live";

  /* ---------- shared bits ---------- */

  function logo(size = 26) {
    return `<span class="logo-mark" style="width:${size}px;height:${size}px">${icon("star", Math.round(size * 0.58))}</span>`;
  }

  function publicNav() {
    return `
      <header class="pub-nav">
        <div class="container pub-nav-inner">
          <a class="brand" href="#/">${logo()}<span class="brand-name">AfterJob</span></a>
          <nav class="pub-links" aria-label="Main">
            <a href="#industries" class="pub-hide-sm">Industries</a>
            <a href="#how" class="pub-hide-sm">How it works</a>
            <a href="#pricing" class="pub-hide-sm">Pricing</a>
            <button type="button" class="theme-toggle-btn" data-theme-toggle aria-label="Toggle light and dark theme">${icon("moon",16)}</button>
            <a href="#/login">Log in</a>
            <a href="#/signup" class="btn btn-primary btn-sm pub-cta">Start free 14-day trial</a>
          </nav>
        </div>
      </header>`;
  }


  /* socials @afterjobapp (2026-12-27; no Pinterest/Threads account on file) */
  function socialRow() {
    const ic = {
      YouTube: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 9.5v5l4.5-2.5z" fill="#0F1B2D"/></svg>',
      TikTok: '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="currentColor"><path d="M16.6 3c.4 2.2 1.8 3.6 4.1 3.8v3c-1.6 0-3-.5-4.1-1.3v6.3c0 3.4-2.4 5.7-5.6 5.7A5.5 5.5 0 0 1 5.5 15c0-3.2 2.6-5.6 6-5.4v3.1c-1.6-.3-3 .8-3 2.3 0 1.3 1 2.4 2.4 2.4 1.5 0 2.6-1.1 2.6-2.9V3h3.1z"/></svg>',
      X: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 4l16 16M20 4L4 20"/></svg>',
    };
    const links = [
      ["YouTube", "https://www.youtube.com/@afterjobapp"],
      ["TikTok", "https://www.tiktok.com/@afterjobapp"],
      ["X", "https://x.com/afterjobapp"],
    ].map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener" aria-label="AfterJob on ${n}" title="${n}" style="display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;color:inherit">${ic[n]}</a>`).join("");
    return `<span aria-label="AfterJob on social media" style="display:inline-flex;gap:2px;vertical-align:middle">${links}</span>`;
  }

  function publicFooter() {
    const year = new Date().getFullYear();
    return `
      <footer class="pub-footer">
        <div class="footer-grid">
          <div class="footer-col">
            <a class="brand" href="#/">${logo()}<span class="brand-name">AfterJob</span></a>
            <p class="footer-tag">The review inbox for local businesses. AI drafts the reply — you approve every post. Nothing auto-posts, ever.</p>${socialRow()}
          </div>
          <nav class="footer-col" aria-label="Product"><h4>Product</h4>
            <a href="#/">Home</a><a href="#/signup">Pricing &amp; plans</a><a href="#/demo">Live demo</a>
          </nav>
          <nav class="footer-col" aria-label="Account"><h4>Account</h4>
            <a href="#/login">Log in</a><a href="#/signup">Start free trial</a><a href="#/app/inbox">Review inbox</a>
          </nav>
          <nav class="footer-col" aria-label="From the blog"><h4>From the blog</h4>
            <a href="/blog/missed-call-text-back/">Missed Call = Lost Job</a><a href="/blog/how-to-respond-to-google-reviews/">How to Respond to Google Reviews</a><a href="/blog/how-to-ask-for-google-reviews/">How to Ask for Google Reviews</a><a href="/blog/negative-review-response-templates/">Negative Review Response Templates</a><a href="/blog/how-to-handle-fake-google-reviews/">How to Handle Fake Google Reviews</a>
          </nav>
          <nav class="footer-col" aria-label="Legal and contact"><h4>Legal</h4>
            <a href="#/privacy">Privacy policy</a><a href="#/terms">Terms of service</a>
            <a href="mailto:support@useafterjob.app">Contact support</a>
          </nav>
        </div>
        <div class="footer-bottom">
          <span>© ${year} AfterJob · FreshBread Publishing. All rights reserved.</span>
          <span>Payments by Creem, merchant of record.</span>
        </div>
      </footer>`;
  }

  /* ---------- landing (#/) — Grok design graft (afterjob-grok) ----------
     Markup/demo/design from the afterjob-grok branch, scoped via
     css/grok-landing.css (.grok-landing). All copy, pricing, founding
     terms and checkout wiring are main's: founding $499 year one then
     $59/mo + $999 Lifetime above regular $49/$99/$199 (2027-01-01;
     old founding $29/$49 monthly removed), founding no trial charged today,
     regular 14-day card-upfront trial, data-founding-checkout ->
     AJApi.createCheckout (signup + pending plan when signed out). */

  const GROK_INDUSTRIES = [
    { id: "hvac", label: "HVAC", job: "AC repair", customer: "Marcus T.", city: "Austin" },
    { id: "dental", label: "Dental", job: "cleaning & exam", customer: "Priya S.", city: "Denver" },
    { id: "medspa", label: "Med Spa", job: "facial treatment", customer: "Elena R.", city: "Miami" },
    { id: "roofing", label: "Roofing", job: "roof inspection", customer: "James K.", city: "Phoenix" },
    { id: "auto", label: "Auto Repair", job: "brake service", customer: "Chris L.", city: "Chicago" },
    { id: "plumbing", label: "Plumbing", job: "water heater install", customer: "Dana M.", city: "Seattle" },
    { id: "electrical", label: "Electrical", job: "panel upgrade", customer: "Omar H.", city: "Atlanta" },
    { id: "landscaping", label: "Landscaping", job: "lawn renovation", customer: "Sofia P.", city: "Portland" },
    { id: "pest", label: "Pest Control", job: "termite inspection", customer: "Nina W.", city: "Houston" },
    { id: "cleaning", label: "Cleaning", job: "deep clean", customer: "Alex B.", city: "Boston" },
    { id: "salon", label: "Salon", job: "color treatment", customer: "Taylor Q.", city: "Nashville" },
    { id: "fitness", label: "Fitness", job: "personal training", customer: "Jordan V.", city: "San Diego" },
  ];
  const GROK_SCENARIOS = [
    { id: "missed-call", label: "Missed Call → Lead Saver", short: "Missed Call", title: "Inbound missed call triggers Lead Saver SMS" },
    { id: "bad-review", label: "2★ Review → AI Draft", short: "2★ Review", title: "Guardrailed AI draft for a critical review" },
    { id: "job-complete", label: "Job Complete → Request & GBP", short: "Job Done", title: "Review request + weekly GBP post draft" },
  ];
  const GROK_DRAFTS = [
    (ind, name) => `Hi ${name}, thank you for taking the time to share this. I'm sorry your ${ind.job} experience didn't meet the standard we hold ourselves to. I'd like to make this right — please reply here or call us so we can resolve it directly. We value your feedback and your business.`,
    (ind, name) => `Hi ${name}, I appreciate you writing this. Falling short on your ${ind.job} is on us. Let's fix it — reach out and we'll make it right without excuses.`,
    (ind, name) => `${name}, thank you for the honest review. Your ${ind.job} should have gone better. I'm personally following up — please contact us so we can address this properly.`,
  ];
  const MOON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  const CHEV_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;

  function grokScenario(scenario, ind, draftIndex, demo = {}) {
    const first = ind.customer.split(" ")[0];
    if (scenario.id === "missed-call") {
      return `
        <div class="demo-panels">
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono">INBOUND · MISSED</div>
            <div class="card demo-card">
              <div class="flex items-center gap-3 mb-3">
                <div class="demo-avatar danger">!</div>
                <div><div class="font-semibold">${ind.customer}</div>
                <div class="text-xs text-tertiary">Missed call · just now</div></div>
              </div>
              <p class="text-sm text-secondary">Caller hung up after 4 rings. Lead Saver SMS fired automatically.</p>
            </div>
            <div class="lead-conversation mt-3" style="max-height:200px">
              <div class="lead-bubble outbound">Hi ${first}, we missed your call about ${ind.job}. Reply with a quick description and preferred time — we'll get back ASAP.</div>
              <div class="lead-bubble inbound">Need ${ind.job} this week if possible. Around north side.</div>
              <div class="lead-bubble outbound">Got it. One of our techs will confirm a window within the hour. Anything else we should know?</div>
            </div>
          </div>
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono">STRUCTURED LEAD CARD</div>
            <div class="lead-card">
              <div class="lead-card-header">
                <div><div class="font-semibold">${ind.customer}</div>
                <div class="text-xs text-tertiary">${ind.city} · ${ind.label}</div></div>
                <span class="chip chip-pending">New lead</span>
              </div>
              <div class="lead-fields">
                <div class="lead-field"><label>Job</label><div class="value">${ind.job}</div></div>
                <div class="lead-field"><label>Urgency</label><div class="value">This week</div></div>
                <div class="lead-field"><label>Area</label><div class="value">North side</div></div>
                <div class="lead-field"><label>Source</label><div class="value">Missed call → SMS</div></div>
              </div>
              <a href="#/signup" class="btn btn-primary w-full btn-sm">Get Lead Saver on Growth</a>
            </div>
          </div>
        </div>`;
    }
    if (scenario.id === "bad-review") {
      const draft = demo.editedDraft || GROK_DRAFTS[draftIndex % GROK_DRAFTS.length](ind, first);
      return `
        <div class="demo-panels">
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono">NEW REVIEW · 2★</div>
            <div class="card demo-card">
              <div class="flex items-center justify-between mb-2">
                <div class="font-semibold">${ind.customer}</div>${AJUI.stars(2, 14)}
              </div>
              <p class="text-sm text-secondary">"Waited longer than expected for the ${ind.job}. Communication could have been better."</p>
              <div class="text-xs text-muted mt-2 mono">Google · 12 min ago</div>
            </div>
          </div>
          <div class="demo-panel">
            <div class="demo-meta-line"><span>AI DRAFT</span><span class="chip chip-draft">Workers AI</span><span>&lt;120 words</span><span class="demo-meta-safe">policy-safe</span></div>
            <div class="card demo-card">
              ${demo.editing ? `<textarea class="demo-edit-area" rows="5" aria-label="Edit reply draft">${esc(draft)}</textarea>
              <div class="flex gap-2 mt-4 flex-wrap">
                <button type="button" class="btn btn-primary btn-sm" data-demo-action="save-edit">Save edit</button>
                <button type="button" class="btn btn-ghost btn-sm" data-demo-action="cancel-edit">Cancel</button>
              </div>` : `<p class="text-sm demo-draft-text" style="line-height:1.55">${esc(draft)}</p>
              <div class="flex gap-2 mt-4 flex-wrap">
                <button type="button" class="btn btn-primary btn-sm" data-demo-action="approve" ${demo.approved ? "disabled" : ""}>${demo.approved ? "✓ Approved (demo)" : "One-tap Approve"}</button>
                <button type="button" class="btn btn-secondary btn-sm" data-demo-action="edit">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" data-demo-action="regenerate">Regenerate</button>
                ${demo.approved ? `<button type="button" class="btn btn-ghost btn-sm" data-demo-action="undo-approve">Undo</button>` : ""}
              </div>`}
              <p class="text-xs text-tertiary mt-3">${demo.approved ? "Approved in this demo — in the app, this is the tap that posts. Undo to try again." : "Nothing posts until you approve. No invented refunds."}</p>
            </div>
          </div>
        </div>`;
    }
    return `
      <div class="demo-panels">
        <div class="demo-panel">
          <div class="text-xs text-tertiary mb-2 mono">JOB COMPLETE · REVIEW REQUEST</div>
          <div class="card demo-card">
            <div class="font-semibold mb-1">${ind.customer} · ${ind.job}</div>
            <p class="text-sm text-secondary mb-3">Completed yesterday. 60-day dedupe clear. Quiet hours respected (send after 9am local).</p>
            <div class="banner banner-info" style="margin:0">Suggested SMS: "Thanks again for choosing us for your ${ind.job}. If you're happy with the work, a quick Google review helps a lot: [link]"</div>
            <button type="button" class="btn btn-primary btn-sm mt-3 w-full" data-demo-action="approve-request" ${demo.requestQueued ? "disabled" : ""}>${demo.requestQueued ? "✓ Queued — sends after 9am (demo)" : "Approve &amp; queue send"}</button>
          </div>
        </div>
        <div class="demo-panel">
          <div class="text-xs text-tertiary mb-2 mono">WEEKLY GBP DRAFT · AWAITING APPROVAL</div>
          <div class="card demo-card">
            ${demo.editingGbp ? `<textarea class="demo-edit-area" rows="4" aria-label="Edit GBP post">${esc(demo.editedGbp || `This week our team completed several ${ind.job} jobs across ${ind.city}. Grateful for the trust local homeowners place in us. Questions about ${ind.label.toLowerCase()}? We're here.`)}</textarea>
            <div class="flex gap-2 mt-4 flex-wrap">
              <button type="button" class="btn btn-primary btn-sm" data-demo-action="save-gbp">Save edit</button>
              <button type="button" class="btn btn-ghost btn-sm" data-demo-action="cancel-gbp">Cancel</button>
            </div>` : `<p class="text-sm" style="line-height:1.55">${esc(demo.editedGbp || `This week our team completed several ${ind.job} jobs across ${ind.city}. Grateful for the trust local homeowners place in us. Questions about ${ind.label.toLowerCase()}? We're here.`)}</p>
            <div class="flex gap-2 mt-4 flex-wrap">
              <button type="button" class="btn btn-primary btn-sm" data-demo-action="approve-gbp" ${demo.gbpApproved ? "disabled" : ""}>${demo.gbpApproved ? "✓ Approved (demo)" : "Approve post"}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-demo-action="edit-gbp">Edit</button>
            </div>`}
            <p class="text-xs text-tertiary mt-3">Drafts wait for your approval — approve-and-copy into Google until API posting lands.</p>
          </div>
        </div>
      </div>`;
  }

  function landing() {
    const check = icon("check", 15);
    const state = { industry: GROK_INDUSTRIES[0], scenario: GROK_SCENARIOS[0], draftIndex: 0, demo: {} };
    const bento = [
      { icon: "inbox", title: "Review Inbox", body: "Every Google review in one place, with instant negative alerts. AI draft badge shows Workers AI or offline template." },
      { icon: "phone", title: "Lead Saver", body: "Missed calls become structured SMS conversations. Qualify job scope automatically. Owner sees a clear lead card — never a voicemail black hole. (Growth)" },
      { icon: "message", title: "Review Requests", body: "Job-complete triggers with 60-day dedupe and quiet-hours respect. Ask everyone, no gating. One-tap send after you approve." },
      { icon: "settings", title: "GBP Drafts", body: "Weekly Google Business Profile post drafts await your approval. Nothing auto-posts. Copy-post fallback until API access lands. (Pro)" },
      { icon: "mic", title: "Voice & Tone Engine", body: "Per-industry voice notes and example replies. AI stays on-brand and under 120 words. No invented refunds or policy violations." },
      { icon: "volume", title: "Web Audio Alerts", body: "Notification tones for new reviews, with a separate urgent pulse for ≤3★ — so you know before you even look." },
    ];
    const faq = [
      { q: "Does AfterJob auto-post replies or GBP posts?", a: "No. Every AI draft is a suggestion only. You must explicitly approve before anything is posted or sent. Human-in-the-loop is non-negotiable, on every plan." },
      { q: "How does the trial work?", a: "Regular plans ($49/$99/$199) start with a 14-day trial: card required at signup, no charge for 14 days, cancel anytime before day 14 and pay nothing. Founding plans have no free trial — the founding rate is the deal — so the first founding charge ($499 for year one, or $999 Lifetime) is charged today, covered by the 30-day money-back guarantee." },
      { q: "What are the founding seats?", a: "The first 20 founding members choose: $499 for your first year, then $59/mo locked while subscribed — or a $999 one-time Lifetime seat, capped at 10. Both are Growth in full, Lead Saver included, and include done-for-you setup, backlog reply drafts, and a private founding group." },
      { q: "When do prices go up?", a: "Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life while subscribed." },
      { q: "How does Lead Saver handle a missed call?", a: "On Growth, when Lead Saver is enabled on your number, a missed call triggers a text-back to the caller. The conversation collects the job, address, and urgency, and you get a clear lead card instead of a voicemail black hole. Nothing is sent to your customers without the rules you approve in setup." },
      { q: "How do review requests work — do you gate reviews?", a: "No gating, ever. After a job, your customer gets a text or email with a direct link to your public Google review page, and everyone is asked the same way. Requests respect quiet hours and a 60-day dedupe so nobody gets nagged, and you approve sends before they go out." },
      { q: "How long does setup take?", a: "Setup is done-for-you. We configure your workspace, industry voice, review-request link, and backlog reply drafts with you — you approve the wording, and nothing goes live to customers until you say so. Most of your time is one setup conversation, not software homework." },
      { q: "Can I cancel? What about refunds?", a: "Cancel anytime. Regular plans: cancel before day 14 of the trial and pay nothing. Every plan, including founding, is covered by a 30-day money-back guarantee from the first charge — email us within 30 days and we refund that charge, no forms and no exit interview." },
      { q: "I have multiple locations. How does pricing work?", a: "Pricing is per location, because each location has its own reviews, rating, and Google profile. Founding and lifetime seats cover one location. Running several locations? Contact us and we will set each one up properly rather than cramming them into one inbox." },
      { q: "What exactly does the $999 lifetime seat include?", a: "Growth in full, for life, at one location, fair-use: review inbox, AI reply drafts you approve, automated review requests, GBP post drafts, and Lead Saver missed-call text-back — pay once, never pay again." },
      { q: "Do you need my Google password? Is my data safe?", a: "Never your password. Where Google access is needed, you add us as a manager on your Google Business Profile — access you can revoke anytime. Until Google API sync is approved, the flow is approve-and-copy: AfterJob drafts, you tap approve, and the reply goes into Google in seconds. API sync, when it lands, is an automation upgrade founding members get at their locked price." },
      { q: "What happens if Google Business Profile disconnects?", a: "The inbox stays readable and drafts still work; publishing pauses with a clear banner until you reconnect. You are never left guessing what went out." },
      { q: "What support do I get?", a: "Real support from the team building AfterJob — email support@useafterjob.app. Founding members also get a direct line, a private founding group, and priority on feature requests. We would rather fix your problem than send you a help-centre maze." },
      { q: "What industries are supported?", a: "17 verticals plus Other: HVAC, plumbing, electrical, roofing, solar, landscaping, pest, cleaning, painting, dental, med spa, chiro, salon, auto, vet, fitness, restaurant — and a flexible fallback for any review-driven local business." },
      { q: "Why no crossed-out \"was\" pricing?", a: "Because fake strikethroughs are a tax on trust — the one thing a review tool cannot afford to burn. Prices shown are the prices; the only discount arithmetic on this page is annual = 10 months billed for 12, and the founding rate above." },
    ];

    const html = `
    <div class="grok-landing">
      <nav class="public-nav" aria-label="Primary">
        <div class="flex items-center gap-3">
          <a href="#/" class="brand-link"><img src="assets/icon.svg" width="28" height="28" alt="" class="brand-icon" /><span class="brand-text">AfterJob</span></a>
        </div>
        <div class="public-nav-links">
          <button type="button" data-scroll-to="product">Product</button>
          <button type="button" data-scroll-to="founding">Founding</button>
          <button type="button" data-scroll-to="pricing">Pricing</button>
          <button type="button" data-scroll-to="demo-workspace">Demo</button>
        </div>
        <div class="public-nav-actions">
          <button class="theme-toggle" type="button" aria-label="Toggle theme" id="public-theme-toggle">${MOON_SVG}</button>
          <a href="#/login" class="btn btn-ghost btn-sm">Log in</a>
          <a href="#/signup" class="btn btn-primary btn-sm nav-cta">Start free trial</a>
          <button class="btn btn-ghost btn-sm btn-icon mobile-menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="mobile-menu" id="mobile-menu-btn">${icon("menu", 18)}</button>
        </div>
      </nav>
      <div class="mobile-menu" id="mobile-menu" hidden>
        <button type="button" data-scroll-to="product">Product</button>
        <button type="button" data-scroll-to="founding">Founding</button>
        <button type="button" data-scroll-to="pricing">Pricing</button>
        <button type="button" data-scroll-to="demo-workspace">Demo</button>
        <a href="/blog/">Blog</a>
        <a href="#/login">Log in</a>
        <a href="#/signup">Start free trial</a>
      </div>

      <section class="hero">
        <div class="hero-badge">
          <span class="chip chip-dot chip-live" style="height:20px;padding:0 8px">Human-in-the-loop</span>
          Review inbox + missed-call leads for local businesses
        </div>
        <h1>Own every review. Catch every missed call.</h1>
        <p class="hero-sub">AfterJob is the review inbox and Lead Saver workspace for service businesses. AI drafts suggestions — you approve every reply and post.</p>
        <div class="hero-ctas">
          <a href="#/signup" class="btn btn-primary btn-lg">Start 14-day trial</a>
          <a href="#/demo" class="btn btn-secondary btn-lg">Try interactive demo</a>
        </div>
        <div class="hero-proof">
          <span>Card required · no charge for 14 days</span><span>·</span>
          <span>30-day money-back after first charge</span><span>·</span>
          <span>Cancel anytime before day 14</span>
        </div>
      </section>

      <div class="demo-workspace section-pad" id="demo-workspace" aria-label="Interactive product demo">
        <div class="demo-toolbar">
          <div class="segmented" id="scenario-segmented" role="tablist">
            ${GROK_SCENARIOS.map((s, i) => `<button type="button" class="segmented-btn ${i === 0 ? "active" : ""}" role="tab" data-scenario="${s.id}" aria-selected="${i === 0}"><span class="seg-label-full">${s.label}</span><span class="seg-label-short">${s.short}</span></button>`).join("")}
          </div>
        </div>
        <div class="industry-marquee-wrap" aria-label="Choose industry">
          <div class="industry-marquee" id="industry-marquee">
            ${[...GROK_INDUSTRIES, ...GROK_INDUSTRIES].map((ind) => `<button type="button" class="industry-pill ${ind.id === state.industry.id ? "active" : ""}" data-industry="${ind.id}">${ind.label}</button>`).join("")}
          </div>
        </div>
        <div class="demo-stage" id="demo-stage" role="tabpanel" aria-live="polite">${grokScenario(state.scenario, state.industry, 0)}</div>
        <div class="demo-status" id="demo-status">Scenario: ${state.scenario.title} · Industry: ${state.industry.label}</div>
      </div>

      <section class="founding-section section-pad" id="founding" aria-labelledby="founding-heading">
        <div class="founding-inner">
          <div class="founding-header">
            <span class="chip chip-trial chip-dot">20 founding seats</span>
            <h2 id="founding-heading">Founding member pricing</h2>
            <p class="founding-lead">Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life. <strong>No free trial on founding — charged today</strong>, covered by the 30-day money-back guarantee. Done-for-you setup, backlog cleanup (up to 25 drafts) and the private founding group included.</p>
          </div>
          <div class="founding-grid founding-grid-two">
            <article class="founding-card founding-card-featured">
              <span class="founding-badge">Founding rate — locked</span>
              <div class="founding-card-top">
                <h3>Founding Member · Growth</h3>
                <div class="founding-price">$499<span> first year</span></div>
                <p class="founding-desc">Then <strong>$59/mo locked</strong> while you stay subscribed. Everything in Growth (launch price $199/mo) — reviews answered and missed calls recovered, at the founding rate.</p>
              </div>
              <ul class="founding-features">
                <li>${check} Review inbox &amp; AI drafts — you approve every one</li>
                <li>${check} Automated review requests + weekly Google post drafts</li>
                <li>${check} Lead Saver missed-call text-back included</li>
                <li>${check} Done-for-you setup + backlog cleanup</li>
                <li>${check} No free trial — $499 charged today, then $59/mo after year one</li>
                <li>${check} 30-day money-back guarantee</li>
              </ul>
              <button type="button" class="btn btn-primary w-full" data-founding-checkout="founding-499">Claim Founding — $499 first year</button>
              <p class="text-xs text-tertiary mt-2" style="text-align:center">Then $59/mo locked while subscribed · per location</p>
            </article>

            <article class="founding-card founding-card-lifetime founding-card-center">
              <span class="founding-badge founding-badge-scarce">Pay once · only 10 spots</span>
              <div class="founding-card-top">
                <h3>Founding Lifetime · Growth</h3>
                <div class="founding-price">$999<span> one time</span></div>
                <p class="founding-desc">Pay once. Growth in full — Lead Saver included — never pay again.</p>
              </div>
              <ul class="founding-features">
                <li>${check} Everything in Growth, incl. Lead Saver missed-call text-back</li>
                <li>${check} One location, fair-use</li>
                <li>${check} No recurring charge — life of the product</li>
                <li>${check} Done-for-you setup + backlog cleanup</li>
                <li>${check} No free trial — $999 charged today</li>
                <li>${check} 30-day money-back guarantee</li>
              </ul>
              <button type="button" class="btn btn-primary btn-lifetime w-full" data-founding-checkout="lifetime">Claim Lifetime — $999 once</button>
              <p class="text-xs text-tertiary mt-2" style="text-align:center">10 spots only · Growth incl. Lead Saver, for life</p>
            </article>
          </div>
          <p class="founding-footnote">After these 20 seats fill — or January 31, whichever comes first — founding rates close permanently. Standard pricing (Starter $49 · Pro $99 · Growth $199) is what everyone else sees.</p>
        </div>
      </section>

      <section class="bento section-pad" id="product" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading" class="section-title">Everything you need to own the conversation</h2>
        ${bento.map((c) => `<article class="bento-card"><div class="bento-icon">${icon(c.icon, 20)}</div><h3>${c.title}</h3><p>${c.body}</p></article>`).join("")}
      </section>

      <section class="pricing-section section-pad" id="pricing">
        <div class="pricing-header">
          <h2 class="section-title">Regular launch plans</h2>
          <p class="text-secondary">For everyone after the founding cohort. 14-day trial (card required, no charge for 14 days, cancel anytime before day 14). 30-day money-back from first charge. Annual = 2 months free.</p>
          <div class="pricing-toggle-wrap">
            <div class="segmented segmented-pricing" role="tablist" aria-label="Billing cycle">
              <button type="button" class="segmented-btn active" data-launch-cycle="monthly" aria-selected="true">Monthly</button>
              <button type="button" class="segmented-btn" data-launch-cycle="annual" aria-selected="false">Annual <span class="chip chip-save">2 mo free</span></button>
            </div>
          </div>
        </div>
        <div class="pricing-grid">
          <div class="pricing-card">
            <div class="text-sm font-semibold text-secondary">Starter</div>
            <div class="price mt-2" data-launch-price data-monthly="49" data-annual="490">$49<span class="price-period">/mo launch price</span></div>
            <p class="text-sm text-tertiary mt-2">Never miss or mishandle a review.</p>
            <ul class="pricing-features">
              <li>${check}1 location</li>
              <li>${check}Review inbox + instant negative alerts</li>
              <li>${check}AI reply drafts — you approve every one</li>
              <li>${check}Request link + QR</li>
              <li>${check}Backlog cleanup view</li>
              <li>${check}Basic analytics · 2 users</li>
            </ul>
            <a href="#/signup" class="btn btn-primary w-full">Start 14-day trial</a>
            <p class="text-xs text-tertiary mt-2" style="text-align:center">Card required, no charge for 14 days · per location</p>
          </div>
          <div class="pricing-card featured">
            <span class="chip chip-live" style="position:absolute;top:12px;right:12px">Recommended</span>
            <div class="text-sm font-semibold text-secondary">Pro</div>
            <div class="price mt-2" data-launch-price data-monthly="99" data-annual="990">$99<span class="price-period">/mo launch price</span></div>
            <p class="text-sm text-tertiary mt-2">Get more reviews, consistently.</p>
            <ul class="pricing-features">
              <li>${check}Everything in Starter, plus:</li>
              <li>${check}Automated review requests by text — ask everyone, reminder included</li>
              <li>${check}Weekly Google post drafts in the same approve inbox</li>
              <li>${check}Instant 1–3★ alerts by email, SMS + push</li>
            </ul>
            <a href="#/signup" class="btn btn-primary w-full">Start 14-day trial</a>
            <p class="text-xs text-tertiary mt-2" style="text-align:center">Card required, no charge for 14 days · per location</p>
          </div>
          <div class="pricing-card">
            <div class="text-sm font-semibold text-secondary">Growth</div>
            <div class="price mt-2" data-launch-price data-monthly="199" data-annual="1990">$199<span class="price-period">/mo launch price</span></div>
            <p class="text-sm text-tertiary mt-2">Never lose a lead.</p>
            <ul class="pricing-features">
              <li>${check}Everything in Pro, plus:</li>
              <li>${check}Missed-call text-back + AI qualification (job, address, urgency — never quotes price or time)</li>
              <li>${check}Owner summary text + leads inbox</li>
              <li>${check}Leads inbox with owner summary text</li>
            </ul>
            <a href="#/signup" class="btn btn-primary w-full">Start 14-day trial</a>
            <p class="text-xs text-tertiary mt-2" style="text-align:center">Card required, no charge for 14 days · per location</p>
          </div>
        </div>
        <div class="tier-compare" aria-labelledby="tier-compare-heading">
          <h3 id="tier-compare-heading">Compare plans, job by job</h3>
          <p class="tier-compare-sub">Starter protects the reputation you have. Pro gets you more reviews. Growth catches the leads you would have lost. Founding members get <strong>Growth in full, Lead Saver included</strong>: <strong>$499 first year, then $59/mo locked</strong> — or <strong>$999 Lifetime</strong> (one location, fair-use). Founding has no free trial — charged today, 30-day money-back.</p>
          <div class="tier-table-wrap">
            <table class="tier-table">
              <caption class="tier-caption">AfterJob plan comparison. Prices per location, launch pricing.</caption>
              <thead>
                <tr>
                  <th scope="col"><span class="tier-caption">Feature</span></th>
                  <th scope="col">Starter<span class="tier-price">$49/mo</span></th>
                  <th scope="col" class="tier-featured">Pro<span class="tier-price">$99/mo</span></th>
                  <th scope="col">Growth<span class="tier-price">$199/mo</span><span class="tier-founding">Founding: $499 yr 1 → $59/mo · or $999 Lifetime</span></th>
                </tr>
              </thead>
              <tbody>
              <tr class="tier-group"><th scope="colgroup" colspan="4">Protect your reputation — every plan</th></tr>
              <tr><th scope="row">Review inbox, one location</th><td>${check}</td><td class="tier-featured">${check}</td><td>${check}</td></tr>
              <tr><th scope="row">AI reply drafts — you approve every one, nothing auto-posts</th><td>${check}</td><td class="tier-featured">${check}</td><td>${check}</td></tr>
              <tr><th scope="row">Instant 1–3★ alerts</th><td>Email</td><td class="tier-featured">Email + SMS + push</td><td>Email + SMS + push</td></tr>
              <tr><th scope="row">Request link + QR, backlog cleanup view</th><td>${check}</td><td class="tier-featured">${check}</td><td>${check}</td></tr>
              <tr class="tier-group"><th scope="colgroup" colspan="4">Get more reviews — Pro</th></tr>
              <tr><th scope="row">Automated review-request texts (ask everyone, no gating, reminder included)</th><td><span class="tier-no" aria-label="Not included">—</span></td><td class="tier-featured">${check}</td><td>${check}</td></tr>
              <tr><th scope="row">Weekly Google post drafts in your approve inbox</th><td><span class="tier-no" aria-label="Not included">—</span></td><td class="tier-featured">${check}</td><td>${check}</td></tr>
              <tr class="tier-group"><th scope="colgroup" colspan="4">Never lose a lead — Growth</th></tr>
              <tr><th scope="row">Missed-call text-back + AI qualification (job, address, urgency)</th><td><span class="tier-no" aria-label="Not included">—</span></td><td class="tier-featured"><span class="tier-no" aria-label="Not included">—</span></td><td>${check}</td></tr>
              <tr><th scope="row">Owner summary text + leads inbox</th><td><span class="tier-no" aria-label="Not included">—</span></td><td class="tier-featured"><span class="tier-no" aria-label="Not included">—</span></td><td>${check}</td></tr>
              <tr class="tier-group"><th scope="colgroup" colspan="4">Terms</th></tr>
              <tr><th scope="row">Trial</th><td>14 days, card required</td><td class="tier-featured">14 days, card required</td><td>14 days, card required</td></tr>
              <tr><th scope="row">Annual billing</th><td>$490/yr · 2 mo free</td><td class="tier-featured">$990/yr · 2 mo free</td><td>$1,990/yr · 2 mo free</td></tr>
              <tr><th scope="row">30-day money-back guarantee</th><td>${check}</td><td class="tier-featured">${check}</td><td>${check}</td></tr>
              </tbody>
            </table>
          </div>
          <p class="tier-compare-foot">Not sure? Start the 14-day trial — it includes full feature access, so you can feel Pro and Growth before you pick. Nothing posts or texts a customer without the rules you approve, on any plan.</p>
        </div>
        <div class="card" style="max-width:860px;margin:24px auto 0;padding:20px">
          <p class="text-sm" style="line-height:1.6"><strong>30-day money-back guarantee.</strong> Try it through a full monthly review cycle. If AfterJob is not earning its keep within 30 days of your first charge, email us and we refund that charge — no forms, no exit interview. On regular plans the 14-day trial comes first; founding plans start today, with the guarantee running from that first charge. Nothing posts without your tap — on every plan.</p>
        </div>
      </section>

      <section class="faq-section section-pad" id="faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" class="section-title" style="text-align:center">Questions</h2>
        <p class="faq-sub">Straight answers — pricing, trials, Google access, and what AfterJob will never do without your tap.</p>
        <div class="faq-list">
        ${faq.map((item, i) => `
          <div class="faq-item ${i === 0 ? "active" : ""}" data-faq>
            <button type="button" class="faq-trigger" aria-expanded="${i === 0}"><span class="faq-q">${item.q}</span>${CHEV_SVG}</button>
            <div class="faq-panel"><p>${item.a}</p></div>
          </div>`).join("")}
        </div>
      </section>

      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-brand flex items-center gap-2"><img src="assets/icon.svg" width="24" height="24" alt="" /><span class="brand-text">AfterJob</span></div>
          <div class="footer-links">
            <a href="#/signup">Pricing</a>
            <a href="#/privacy">Privacy</a>
            <a href="#/terms">Terms</a>
            <a href="mailto:support@useafterjob.app">Contact</a>
            <a href="#/login">Log in</a>
            <a href="#/signup">Start trial</a>
          </div>
          ${socialRow()}
          <p class="footer-copy">© ${new Date().getFullYear()} AfterJob · FreshBread Publishing. All rights reserved. Nothing auto-posts, ever.</p>
        </div>
      </footer>
    </div>`;

    return {
      html,
      mount(root) {
        const scope = root || document;
        const toast = (title, body) => AJUI.toast({ kind: "info", title, body });

        /* theme toggle (persisted; bootstrap in index.html) */
        const themeBtn = scope.querySelector("#public-theme-toggle");
        const paintThemeBtn = () => {
          if (themeBtn) themeBtn.innerHTML = document.documentElement.getAttribute("data-theme") === "dark" ? icon("sun", 17) : MOON_SVG;
        };
        paintThemeBtn();
        if (themeBtn) themeBtn.addEventListener("click", () => {
          const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
          document.documentElement.setAttribute("data-theme", next);
          try { localStorage.setItem("afterjob.theme", next); } catch (e) {}
          const meta = document.querySelector('meta[name="theme-color"]');
          if (meta) meta.content = next === "dark" ? "#09090B" : "#FAFAFA";
          paintThemeBtn();
        });

        /* in-page scroll (hash is the router's, so no #anchor links) */
        scope.querySelectorAll("[data-scroll-to]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const el = scope.querySelector("#" + btn.dataset.scrollTo);
            if (el) el.scrollIntoView({ behavior: "smooth" });
          });
        });
        const menuBtn = scope.querySelector("#mobile-menu-btn");
        const mobileMenu = scope.querySelector("#mobile-menu");
        if (menuBtn && mobileMenu) {
          menuBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const open = mobileMenu.hasAttribute("hidden");
            if (open) mobileMenu.removeAttribute("hidden"); else mobileMenu.setAttribute("hidden", "");
            menuBtn.setAttribute("aria-expanded", String(open));
          });
          mobileMenu.addEventListener("click", () => { mobileMenu.setAttribute("hidden", ""); menuBtn.setAttribute("aria-expanded", "false"); });
          document.addEventListener("keydown", (e) => { if (e.key === "Escape") { mobileMenu.setAttribute("hidden", ""); menuBtn.setAttribute("aria-expanded", "false"); } });
        }

        /* interactive demo */
        const updateDemo = () => {
          const stage = scope.querySelector("#demo-stage");
          const status = scope.querySelector("#demo-status");
          if (stage) stage.innerHTML = grokScenario(state.scenario, state.industry, state.draftIndex, state.demo);
          if (status) status.textContent = `Scenario: ${state.scenario.title} · Industry: ${state.industry.label}`;
          scope.querySelectorAll(".industry-pill").forEach((p) => p.classList.toggle("active", p.dataset.industry === state.industry.id));
          scope.querySelectorAll("[data-scenario]").forEach((b) => {
            const on = b.dataset.scenario === state.scenario.id;
            b.classList.toggle("active", on);
            b.setAttribute("aria-selected", String(on));
          });
        };
        scope.querySelectorAll("[data-scenario]").forEach((btn) => btn.addEventListener("click", () => {
          state.scenario = GROK_SCENARIOS.find((s) => s.id === btn.dataset.scenario) || GROK_SCENARIOS[0];
          state.draftIndex = 0; state.demo = {};
          updateDemo();
        }));
        scope.querySelectorAll(".industry-pill").forEach((pill) => pill.addEventListener("click", () => {
          const ind = GROK_INDUSTRIES.find((i) => i.id === pill.dataset.industry);
          if (ind) { state.industry = ind; state.draftIndex = 0; state.demo = {}; updateDemo(); }
        }));
        const marquee = scope.querySelector(".industry-marquee-wrap");
        if (marquee) {
          marquee.addEventListener("mouseenter", () => marquee.classList.add("paused"));
          marquee.addEventListener("mouseleave", () => marquee.classList.remove("paused"));
          marquee.addEventListener("focusin", () => marquee.classList.add("paused"));
          marquee.addEventListener("focusout", () => marquee.classList.remove("paused"));
        }
        scope.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-demo-action]");
          if (!btn) return;
          const action = btn.dataset.demoAction;
          const d = state.demo;
          if (action === "approve") { d.approved = true; updateDemo(); toast("Reply approved (demo)", "In the app this posts only after your tap — nothing auto-sent."); }
          else if (action === "undo-approve") { d.approved = false; updateDemo(); }
          else if (action === "regenerate") { state.draftIndex += 1; d.editedDraft = null; d.approved = false; d.editing = false; updateDemo(); toast("Draft regenerated (demo)", "Still requires your approval."); }
          else if (action === "edit") { d.editing = true; updateDemo(); const ta = scope.querySelector(".demo-edit-area"); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
          else if (action === "save-edit") { const ta = scope.querySelector(".demo-edit-area"); d.editedDraft = ta ? ta.value.trim() : d.editedDraft; d.editing = false; d.approved = false; updateDemo(); toast("Edit saved (demo)", "Your wording — approve when ready."); }
          else if (action === "cancel-edit") { d.editing = false; updateDemo(); }
          else if (action === "approve-request") { d.requestQueued = true; updateDemo(); toast("Review request queued (demo)", "Sends after quiet hours · 60-day dedupe applied."); }
          else if (action === "approve-gbp") { d.gbpApproved = true; updateDemo(); toast("GBP post approved (demo)", "Publishes only after this explicit approval."); }
          else if (action === "edit-gbp") { d.editingGbp = true; updateDemo(); const ta = scope.querySelector(".demo-edit-area"); if (ta) ta.focus(); }
          else if (action === "save-gbp") { const ta = scope.querySelector(".demo-edit-area"); d.editedGbp = ta ? ta.value.trim() : d.editedGbp; d.editingGbp = false; d.gbpApproved = false; updateDemo(); toast("Edit saved (demo)", "Approve when ready."); }
          else if (action === "cancel-gbp") { d.editingGbp = false; updateDemo(); }
        });

        /* FAQ */
        scope.querySelectorAll("[data-faq]").forEach((item) => {
          const trigger = item.querySelector(".faq-trigger");
          trigger.addEventListener("click", () => {
            const open = item.classList.contains("active");
            scope.querySelectorAll("[data-faq]").forEach((i) => {
              i.classList.remove("active");
              i.querySelector(".faq-trigger").setAttribute("aria-expanded", "false");
            });
            if (!open) { item.classList.add("active"); trigger.setAttribute("aria-expanded", "true"); }
          });
        });

        /* founding checkout — main's wiring, unchanged */
        scope.querySelectorAll("[data-founding-checkout]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const plan = btn.dataset.foundingCheckout;
            if (plan === "founding-499" && isLive() && AJApi.billingEnabled() && !AJApi.founding499Enabled()) {
              AJUI.toast({ kind: "info", title: "Founding $499 checkout opening shortly", body: "Email support@useafterjob.app and we will hold your founding seat." });
              return;
            }
            const live = isLive() && AJApi.billingEnabled();
            if (!live || !AJStore.state.user) {
              try { sessionStorage.setItem("aj_pending_plan", plan); } catch (e) {}
              location.hash = "#/signup";
              return;
            }
            btn.disabled = true;
            const label = btn.textContent;
            btn.textContent = "Opening checkout…";
            try {
              const res = await AJApi.createCheckout(plan);
              if (res && res.url) { window.location.href = res.url; return; }
              AJUI.toast({ kind: "error", title: "Checkout unavailable", body: (res && res.error) || "Billing is not configured yet." });
            } catch (err) {
              AJUI.toast({ kind: "error", title: "Checkout failed", body: err.message || "Try again in a moment." });
            } finally { btn.disabled = false; btn.textContent = label; }
          });
        });

        /* regular billing-cycle toggle — main's wiring, unchanged */
        scope.querySelectorAll("[data-launch-cycle]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cycle = btn.dataset.launchCycle;
            scope.querySelectorAll("[data-launch-cycle]").forEach((b) => {
              b.classList.toggle("active", b === btn);
              b.setAttribute("aria-selected", String(b === btn));
            });
            scope.querySelectorAll("[data-launch-price]").forEach((el) => {
              el.innerHTML = cycle === "annual"
                ? `$${Number(el.dataset.annual).toLocaleString()}<span class="price-period">/yr · 2 months free</span>`
                : `$${el.dataset.monthly}<span class="price-period">/mo launch price</span>`;
            });
          });
        });
      },
    };
  }

  /* ---------- auth ---------- */

  function authCard({ mode }) {
    const isSignup = mode === "signup";
    let pendingPlan = null;
    try { pendingPlan = sessionStorage.getItem("aj_pending_plan"); } catch (e) {}
    const foundingSignup = isSignup && (pendingPlan === "founding-499" || pendingPlan === "lifetime");
    const live = isLive();
    const hubPanel = isSignup ? "" : `
        <aside class="hub-brand" aria-hidden="true">
          <div class="hub-brand-top">${logo(34)}<span>AfterJob</span></div>
          <div class="hub-heart">${icon("heart", 54)}</div>
          <h2>Every review answered.<br>In your voice.</h2>
          <p>AI drafts it. You approve it. Nothing posts without you.</p>
          <ul class="hub-points">
            <li>${icon("check", 15)} New reviews land in one inbox</li>
            <li>${icon("check", 15)} One tap approves the reply</li>
            <li>${icon("check", 15)} Nothing ever auto-posts</li>
          </ul>
        </aside>`;
    const html = `
      ${isSignup ? publicNav() : ""}
      <main class="${isSignup ? "auth-main" : "hub-main"}">${isSignup ? "" : `<button type="button" class="theme-toggle-btn hub-theme" data-theme-toggle aria-label="Toggle light and dark theme">${icon("moon",16)}</button>`}
        ${hubPanel}
        <div class="card auth-card${isSignup ? "" : " hub-card"}">
          ${isSignup ? "" : `<div class="hub-mobile-brand">${logo(30)}<span>AfterJob</span></div>`}
          <h1 class="auth-title">${isSignup ? "Create your account" : "Welcome back"}</h1>
          <p class="auth-sub">${foundingSignup ? (pendingPlan === "lifetime" ? "Claim your Founding Lifetime seat — $999 charged today at checkout, no free trial, 30-day money-back guarantee." : "Claim your founding seat — $499 charged today for year one, then $59/mo locked. No free trial on founding, 30-day money-back guarantee.") : isSignup ? "Start your 14-day trial. Card required at checkout, no charge for 14 days — cancel anytime before day 14." : "Log in to your dashboard."}</p>
          <form id="auth-form" novalidate>
            ${isSignup ? `
            <div class="field">
              <label for="f-name">Your name</label>
              <input id="f-name" name="name" type="text" autocomplete="name" placeholder="Sam Rivera" required>
            </div>` : ""}
            <div class="field">
              <label for="f-email">Email</label>
              <input id="f-email" name="email" type="email" autocomplete="email" placeholder="you@company.com" required>
            </div>
            <div class="field">
              <label for="f-pass">Password</label>
              <div class="password-field">
                <input id="f-pass" name="password" type="password" autocomplete="${isSignup ? "new-password" : "current-password"}" placeholder="${live ? "At least 8 characters" : "At least 6 characters"}" required minlength="${live ? 8 : 6}">
                <button type="button" class="password-toggle" id="f-pass-toggle" aria-label="Show password" aria-pressed="false" aria-controls="f-pass">${icon("eye", 18)}</button>
              </div>
            </div>
            ${!isSignup && live ? `<p style="text-align:right;margin:0 0 12px"><a href="#/forgot-password">Forgot password?</a></p>` : ""}
            <div class="form-error" id="auth-error" hidden></div>
            <button type="submit" class="btn btn-primary btn-block">${isSignup ? "Create account" : "Log in"}</button>
          </form>
          ${live ? "" : `
          <div class="divider"><span>or</span></div>
          <button type="button" class="btn btn-secondary btn-block" id="auth-google">${icon("google", 16)} Continue with Google <span class="demo-tag">demo</span></button>`}
          <p class="auth-alt">
            ${isSignup ? `Already have an account? <a href="#/login">Log in</a>` : `New to AfterJob? <a href="#/signup">Start free 14-day trial</a>`}
            ${AJStore.isDemoForced() ? ` · <a href="#/exit-demo" id="exit-demo-link">Exit demo</a>` : ""}
          </p>
          ${isSignup ? `<p class="field-hint" style="text-align:center;margin-top:12px">By creating an account you agree to our <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy policy</a>.</p>` : ""}
          ${live
            ? `<p class="demo-note">Live app — accounts and data are stored securely on Cloudflare. Prefer to look around first? <a href="#/demo">Open the demo</a> (no account, local data).</p>`
            : `<p class="demo-note">Demo mode: any email and a ${live ? 8 : 6}+ character password work. All data stays in this browser — nothing is sent anywhere.</p>`}
        </div>
      </main>
      ${isSignup ? publicFooter() : ""}`;

    return {
      html,
      mount(root) {
        const form = root.querySelector("#auth-form");
        const errEl = root.querySelector("#auth-error");
        const fail = (msg) => {
          errEl.textContent = msg;
          errEl.hidden = false;
        };
        const btn = form.querySelector('button[type="submit"]');
        const passInput = root.querySelector("#f-pass");
        const passToggle = root.querySelector("#f-pass-toggle");
        if (passInput && passToggle) {
          passToggle.addEventListener("click", () => {
            const show = passInput.type === "password";
            passInput.type = show ? "text" : "password";
            passToggle.setAttribute("aria-pressed", String(show));
            passToggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
            passToggle.innerHTML = icon(show ? "eye-off" : "eye", 18);
          });
        }

        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          errEl.hidden = true;
          const name = (root.querySelector("#f-name") || {}).value || "";
          const email = (root.querySelector("#f-email").value || "").trim().toLowerCase();
          const pass = root.querySelector("#f-pass").value || "";
          if (!email || !/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.");
          if (pass.length < (live ? 8 : 6)) return fail(`Password needs at least ${live ? 8 : 6} characters.`);
          btn.disabled = true;
          btn.textContent = live ? (isSignup ? "Creating account…" : "Logging in…") : "Signing up…";
          try {
            if (live) {
              if (isSignup) await AJApi.signup({ name: name.trim(), email, password: pass });
              else await AJApi.login({ email, password: pass });
              await bootLiveSession();
            } else {
              AJStore.createUser({ name: name.trim(), email });
            }
            AJRouter.go("onboarding");
          } catch (err) {
            btn.disabled = false;
            btn.textContent = isSignup ? "Create account" : "Log in";
            fail(err.message || "Something went wrong. Try again.");
          }
        });

        const g = root.querySelector("#auth-google");
        if (g) {
          g.addEventListener("click", () => {
            AJStore.createUser({ name: "Demo Owner", email: "owner@demo.example" });
            AJRouter.go("onboarding");
          });
        }
      },
    };
  }

  const login = () => authCard({ mode: "login" });
  const signup = () => authCard({ mode: "signup" });
  function forgotPassword() {
    const html = `
      ${publicNav()}
      <main class="auth-main"><div class="card auth-card">
        <h1 class="auth-title">Reset your password</h1>
        <p class="auth-sub">Enter your account email and we will send a secure reset link.</p>
        <form id="forgot-form" novalidate>
          <div class="field"><label for="f-email">Email</label>
          <input id="f-email" name="email" type="email" autocomplete="email" placeholder="you@company.com" required></div>
          <div class="form-error" id="auth-error" hidden></div>
          <div class="banner banner-info" id="forgot-sent" hidden>If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.</div>
          <button type="submit" class="btn btn-primary btn-block">Send reset link</button>
        </form>
        <p class="auth-alt"><a href="#/login">Back to log in</a></p>
      </div></main>${publicFooter()}`;
    return { html, mount(root) {
      const form=root.querySelector("#forgot-form"), err=root.querySelector("#auth-error"), sent=root.querySelector("#forgot-sent"), btn=form.querySelector('button[type="submit"]');
      form.addEventListener("submit", async (e)=>{ e.preventDefault(); err.hidden=true; sent.hidden=true;
        const email=(root.querySelector("#f-email").value||"").trim().toLowerCase();
        if(!/^\S+@\S+\.\S+$/.test(email)){err.textContent="Enter a valid email address.";err.hidden=false;return;}
        btn.disabled=true; btn.textContent="Sending…";
        try { await AJAuth.requestPasswordReset(email); sent.hidden=false; btn.textContent="Send another link"; }
        catch(ex){ err.textContent=ex.message||"Could not send the reset link. Try again."; err.hidden=false; btn.textContent="Send reset link"; }
        finally { btn.disabled=false; }
      });
    }};
  }

  function resetPassword() {
    const query=(location.hash.split("?")[1]||"");
    const params=new URLSearchParams(query);
    const token=params.get("token")||"";
    const invalid=!token || params.has("error");
    const html=`
      ${publicNav()}
      <main class="auth-main"><div class="card auth-card">
        <h1 class="auth-title">Choose a new password</h1>
        <p class="auth-sub">${invalid ? "This reset link is invalid or has expired." : "Use at least 8 characters. Resetting signs you out everywhere."}</p>
        ${invalid ? `<a class="btn btn-primary btn-block" href="#/forgot-password">Request a new link</a>` : `
        <form id="reset-form" novalidate>
          <div class="field"><label for="f-pass">New password</label>
          <input id="f-pass" type="password" autocomplete="new-password" placeholder="At least 8 characters" required minlength="8"></div>
          <div class="field"><label for="f-pass2">Confirm new password</label>
          <input id="f-pass2" type="password" autocomplete="new-password" placeholder="Repeat new password" required minlength="8"></div>
          <div class="form-error" id="auth-error" hidden></div>
          <button type="submit" class="btn btn-primary btn-block">Reset password</button>
        </form>`}
        <p class="auth-alt"><a href="#/login">Back to log in</a></p>
      </div></main>${publicFooter()}`;
    return { html, mount(root) {
      const form=root.querySelector("#reset-form"); if(!form) return;
      const err=root.querySelector("#auth-error"), btn=form.querySelector('button[type="submit"]');
      form.addEventListener("submit", async(e)=>{ e.preventDefault(); err.hidden=true;
        const pass=root.querySelector("#f-pass").value||"", pass2=root.querySelector("#f-pass2").value||"";
        if(pass.length<8){err.textContent="Password needs at least 8 characters.";err.hidden=false;return;}
        if(pass!==pass2){err.textContent="Passwords do not match.";err.hidden=false;return;}
        btn.disabled=true; btn.textContent="Resetting…";
        try { await AJAuth.resetPassword(token,pass); AJUI.toast({kind:"success",title:"Password reset",body:"Log in with your new password."}); location.hash="#/login"; }
        catch(ex){ err.textContent=ex.message||"This reset link is invalid or has expired."; err.hidden=false; btn.disabled=false; btn.textContent="Reset password"; }
      });
    }};
  }



  /* ---------- #/demo — force the offline demo ---------- */

  function demoEntry() {
    AJStore.forceDemo();
    AJRouter.go("");
    return { html: `<div class="boot-splash"><span class="spinner"></span> Opening the demo…</div>`, mount() {} };
  }

  /* ---------- onboarding (forced; Google cannot be skipped) ---------- */

  const STEPS = ["Welcome", "Your business", "Connect Google", "Your location", "Plan"];

  function industryOptions(selectedId) {
    return AJIndustries.groups().map((group) => {
      const opts = AJIndustries.all()
        .filter((i) => i.group === group)
        .map((i) => `<option value="${i.id}" ${i.id === selectedId ? "selected" : ""}>${esc(i.label)}</option>`)
        .join("");
      return `<optgroup label="${esc(group)}">${opts}</optgroup>`;
    }).join("");
  }

  function onboarding() {
    const u = AJStore.state.user;
    const step = Math.max(0, Math.min(4, (u && u.onboardingStep) || 0));
    const ind = AJStore.industry();

    const progress = `
      <div class="ob-progress" aria-label="Step ${step + 1} of 5">
        ${STEPS.map((s, i) => `
          <div class="ob-step ${i < step ? "done" : i === step ? "active" : ""}">
            <span class="ob-dot">${i < step ? icon("check", 11) : i + 1}</span>
            <span class="ob-label">${s}</span>
          </div>`).join("")}
      </div>`;

    let body = "";
    if (step === 0) {
      body = `
        <div class="ob-card card">
          <h1>Welcome to AfterJob${u && u.name ? ", " + esc(u.name.split(" ")[0]) : ""}</h1>
          <p>Here's the whole idea in 20 seconds:</p>
          <ol class="ob-list">
            <li>Tell us what kind of business you run — the whole app tailors itself to your trade.</li>
            <li>Connect your Google Business Profile — your recent reviews land in one inbox.</li>
            <li>Every new review gets an AI draft reply written the way you want to sound. You approve with one tap. Nothing is ever posted without you.</li>
          </ol>
          <p>When a 1–3★ review comes in, you'll get an alert fast — email on every plan, SMS and push on Pro — and the app plays your notification tone the moment it lands.</p>
          <button type="button" class="btn btn-primary btn-lg" id="ob-next">Get started</button>
        </div>`;
    } else if (step === 1) {
      body = `
        <div class="ob-card card">
          <h2>Tell us about the business</h2>
          <p>Your industry shapes everything: the sample inbox, reply templates, wording and the AI's vocabulary.</p>
          <form id="ob-profile" novalidate>
            <div class="field">
              <label for="ob-company">Business name</label>
              <input id="ob-company" type="text" value="${esc(u.company || "")}" placeholder="${esc(ind.sampleCompany)}" required>
              <p class="field-hint">This is what your replies sign off as.</p>
            </div>
            <div class="field">
              <label for="ob-industry">What kind of business is it?</label>
              <select id="ob-industry">${industryOptions(u.industry || AJIndustries.DEFAULT_ID)}</select>
              <div class="ob-ind-preview" id="ob-ind-preview">
                <span class="ob-ind-icon">${icon(ind.icon, 18)}</span>
                <span><strong>${esc(ind.label)}</strong> — ${esc(ind.blurb)}<br>
                <span class="muted small">The app will speak your customers' language: “${esc(ind.noun)}”, “${esc(ind.jobNoun)}”, replies signed “The team at …”.</span></span>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="ob-city">Where do you do business? <span class="optional">one location</span></label>
                <input id="ob-city" type="text" value="${esc(u.city || "")}" placeholder="e.g. ${esc(ind.sampleCity)}" required>
                <p class="field-hint">AfterJob watches one location — the MVP is single-location by design.</p>
              </div>
              <div class="field">
                <label for="ob-phone">Phone (for negative-review replies) <span class="optional">optional</span></label>
                <input id="ob-phone" type="tel" value="${esc(u.phone || "")}" placeholder="(555) 555-0100">
              </div>
            </div>
            <div class="field">
              <label for="ob-voice">How we sound <span class="optional">optional</span></label>
              <textarea id="ob-voice" rows="3" placeholder="${esc(ind.voicePlaceholder)}">${esc((AJStore.state.settings.aiVoiceNotes || ""))}</textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-lg">Save &amp; continue</button>
          </form>
        </div>`;
    } else if (step === 2) {
      body = `
        <div class="ob-card card">
          <h2>Connect your Google Business Profile</h2>
          <p>AfterJob reads your reviews and posts the replies you approve. We ask for access to reviews and public replies only.</p>
          <div class="ob-perm-list">
            <span>${icon("check", 15)} Read reviews and ratings</span>
            <span>${icon("check", 15)} Post public replies you approved</span>
            <span>${icon("check", 15)} See your business locations</span>
          </div>
          <button type="button" class="btn btn-primary btn-lg" id="ob-google">${icon("google", 18)} Continue with Google</button>
          <p class="ob-note">This step is required — AfterJob needs Google to pull your reviews.${isLive() ? " Google sync is being finalized; for now the inbox is preloaded with sample data for your industry and manual import." : " This is a demo, so no real Google account is touched."}</p>
          <div data-agency-card data-agency-context="prompt"></div>
        </div>`;
    } else if (step === 3) {
      const g = AJStore.state.google;
      body = `
        <div class="ob-card card">
          <h2>Select your primary location</h2>
          <p>MVP supports one business location. Pick the one AfterJob should watch.</p>
          <label class="radio-row">
            <input type="radio" name="loc" checked>
            <span class="radio-body">
              <strong>${esc(g.locationName || AJStore.companyName() + (u.city ? ` — ${u.city}` : " — primary location"))}</strong>
              <span class="muted">${esc(ind.label)} · ${esc(u.city || ind.sampleCity)} · Google Business Profile${isLive() ? "" : " · sample location for this demo"}</span>
            </span>
          </label>
          <button type="button" class="btn btn-primary btn-lg" id="ob-sync">Confirm location &amp; pull reviews</button>
          <div id="ob-syncing" hidden class="ob-syncing">
            <span class="spinner"></span> Pulling your last 50 reviews…
          </div>
        </div>`;
    } else {
      const plan = u.plan || "trial";
      body = `
        <div class="ob-card card">
          <h2>Choose your plan</h2>
          <p>Start on the trial — everything works. Card required at checkout, no charge for 14 days; cancel anytime before day 14. 30-day money-back guarantee after your first charge. Change any time in Settings → Billing.</p>
          <div class="plan-pick-grid">
            ${["trial", "starter", "pro"].map((p) => `
              <button type="button" class="plan-pick ${plan === p ? "selected" : ""}" data-plan="${p}">
                <span class="plan-pick-name">${p === "trial" ? "Free trial" : p === "starter" ? "Starter" : "Pro"}</span>
                <span class="plan-pick-price">${p === "trial" ? "14 days" : p === "starter" ? "$49/mo" : "$99/mo"}</span>
                <span class="plan-pick-desc">${p === "trial" ? "Full access · card required, $0 for 14 days" : p === "starter" ? "Inbox, AI drafts, email alerts" : "Adds SMS + push with one-tap approve"}</span>
              </button>`).join("")}
          </div>
          <button type="button" class="btn btn-primary btn-lg" id="ob-finish">Finish setup</button>
        </div>`;
    }

    const html = `
      ${publicNav()}
      <main class="ob-main">
        <div class="container ob-wrap">
          ${progress}
          ${body}
        </div>
      </main>
      ${publicFooter()}`;

    return {
      html,
      mount(root) {
        const advance = () => {
          AJStore.updateUser({ onboardingStep: Math.min(4, step + 1) });
          AJRouter.render();
        };

        if (step === 0) {
          root.querySelector("#ob-next").addEventListener("click", advance);
        } else if (step === 1) {
          const sel = root.querySelector("#ob-industry");
          const preview = root.querySelector("#ob-ind-preview");
          sel.addEventListener("change", () => {
            const i = AJIndustries.get(sel.value);
            preview.innerHTML = `
              <span class="ob-ind-icon">${icon(i.icon, 18)}</span>
              <span><strong>${esc(i.label)}</strong> — ${esc(i.blurb)}<br>
              <span class="muted small">The app will speak your customers' language: “${esc(i.noun)}”, “${esc(i.jobNoun)}”, replies signed “The team at …”.</span></span>`;
          });

          root.querySelector("#ob-profile").addEventListener("submit", (e) => {
            e.preventDefault();
            const company = root.querySelector("#ob-company").value.trim();
            const city = root.querySelector("#ob-city").value.trim();
            const industryId = sel.value;
            if (!company) {
              AJUI.toast({ kind: "error", title: "Business name required", body: "It's what your replies sign off with." });
              return;
            }
            if (!city) {
              AJUI.toast({ kind: "error", title: "Location required", body: "City or region of your single location." });
              return;
            }
            const i = AJIndustries.get(industryId);
            const firstTime = !u.company;
            AJStore.updateUser({
              company,
              industry: industryId,
              industryLabel: industryId === "other" ? root.querySelector("#ob-industry").selectedOptions[0].textContent : "",
              vertical: i.label,
              city,
              phone: root.querySelector("#ob-phone").value.trim(),
            });
            AJStore.updateSettings({ aiVoiceNotes: root.querySelector("#ob-voice").value.trim() });
            if (firstTime) {
              // fresh inbox in the chosen industry (keeps the user + settings)
              AJStore.reseedIndustry(industryId, company);
            }
            AJStore.updateUser({ onboardingStep: 2 });
            AJRouter.render();
          });
        } else if (step === 2) {
          root.querySelector("#ob-google").addEventListener("click", () => {
            const m = AJUI.modal(`
              <div class="oauth-head">${icon("google", 22)} <span>Sign in with Google</span></div>
              <p class="modal-body"><strong>AfterJob</strong> wants access to your Google Business Profile:</p>
              <ul class="oauth-scopes">
                <li>Read reviews and ratings</li>
                <li>Post public replies you approved</li>
                <li>See your business locations</li>
              </ul>
              <p class="demo-note">${isLive() ? "Google OAuth is being finalized — in this release the inbox is preloaded for your industry." : "Demo consent screen — no real Google account is involved."}</p>
              <div class="modal-actions">
                <button type="button" class="btn btn-secondary" id="oa-cancel">Cancel</button>
                <button type="button" class="btn btn-primary" id="oa-approve">Allow</button>
              </div>`);
            m.el.querySelector("#oa-cancel").addEventListener("click", m.close);
            m.el.querySelector("#oa-approve").addEventListener("click", () => {
              m.close();
              AJStore.connectGoogle();
              AJUI.toast({ kind: "success", title: "Google connected", body: "Sample location found. One more step to pick it." });
              advance();
            });
          });
        } else if (step === 3) {
          const btn = root.querySelector("#ob-sync");
          btn.addEventListener("click", () => {
            btn.disabled = true;
            root.querySelector("#ob-syncing").hidden = false;
            setTimeout(() => {
              // seed the inbox with the chosen industry's reviews
              AJStore.reseedIndustry(AJStore.currentIndustryId(), AJStore.companyName());
              AJStore.markSynced();
              AJStore.updateUser({ onboardingStep: 4 });
              AJRouter.render();
            }, 1100);
          });
        } else {
          let chosen = (AJStore.state.user && AJStore.state.user.plan) || "trial";
          root.querySelectorAll(".plan-pick").forEach((b) => {
            b.addEventListener("click", () => {
              chosen = b.dataset.plan;
              root.querySelectorAll(".plan-pick").forEach((x) => x.classList.toggle("selected", x === b));
            });
          });
          root.querySelector("#ob-finish").addEventListener("click", () => {
            AJStore.setPlan(chosen);
            AJStore.completeOnboarding();
            let pendingPlan = null;
            try { pendingPlan = sessionStorage.getItem("aj_pending_plan"); sessionStorage.removeItem("aj_pending_plan"); } catch (e) {}
            if (pendingPlan && isLive() && AJApi.billingEnabled()) {
              AJApi.createCheckout(pendingPlan).then((res) => {
                if (res && res.url) window.location.href = res.url;
                else AJRouter.go("app/settings/billing");
              }).catch(() => AJRouter.go("app/settings/billing"));
              return;
            }
            AJUI.toast({ kind: "success", title: "You're set up", body: `Your ${AJStore.industry().label.toLowerCase()} inbox is ready — tailored and live.` });
            AJRouter.go("app/inbox");
          });
        }
      },
    };
  }

  /* ---------- privacy & terms (plain-language, PRD §4) ---------- */

  function legal(kind) {
    const isPrivacy = kind === "privacy";
    const contact = `<a href="mailto:support@useafterjob.app">support@useafterjob.app</a>`;
    const body = isPrivacy ? `
      <h2>Who we are</h2>
      <p>AfterJob is operated by FreshBread Publishing. This policy explains what data AfterJob processes, why, and the control you keep over it. Questions: ${contact}.</p>
      <h2>What we process</h2>
      <ul>
        <li><strong>Account data</strong> — your name, email, business name, industry and location, and your notification preferences.</li>
        <li><strong>Review data</strong> — Google reviews for the business location you connect or enter, the AI-drafted replies, and the replies you approve.</li>
        <li><strong>Review-request data</strong> — the review link and QR code for your location, and any request messages you choose to send.</li>
        <li><strong>Lead Saver data (Growth / Lifetime)</strong> — missed-call numbers, text-message conversations and lead details, where that feature is enabled for your account.</li>
        <li><strong>Billing data</strong> — your plan and subscription status. Payments run through Creem as merchant of record; we never see or store your card details.</li>
      </ul>
      <h2>Why we process it</h2>
      <p>Only to run the service: show your reviews in one inbox, draft replies for your approval, alert you to new (especially negative) reviews, help you request more reviews, and — where enabled — text back missed calls. Reviews are processed to provide the service; that is the whole job.</p>
      <h2>AI drafts, human approval</h2>
      <p>Reply drafts are generated with AI from the review text and your business details. Nothing is ever posted publicly without your explicit approval action. You can edit every draft before approving it.</p>
      <h2>What we never do</h2>
      <ul>
        <li>Never post a public reply without your approval.</li>
        <li>Never sell your data or your customers' data.</li>
        <li>Never email or text your customers except messages you initiate through the product (for example a review request or a missed-call text-back you enabled).</li>
        <li>Never gate reviews — review requests go to every customer equally, in line with Google's policies.</li>
      </ul>
      <h2>Service providers</h2>
      <p>We use a small set of processors to run AfterJob: Cloudflare (hosting and database), Creem (payments and invoicing), an AI provider for reply drafts, and — only where Lead Saver is enabled — a telephony/SMS provider. Each receives only the data needed for its job.</p>
      <h2>Retention and deletion</h2>
      <p>Your data is kept while your account is active. To delete your account and personal data, or to export what we hold, email ${contact} from your account email and we will action it and confirm. Disconnecting Google stops new review sync; already-imported history stays read-only until you ask us to delete it.</p>
      <h2>Your choices</h2>
      <p>You can update your business details and notification preferences in Settings at any time, disconnect integrations, cancel your subscription, and request access, correction or deletion of your personal data via ${contact}.</p>
      <h2>Changes</h2>
      <p>If this policy changes materially, we will update this page and the date above; continued use after a change means you accept the updated policy.</p>`
    : `
      <h2>The service</h2>
      <p>AfterJob is a review inbox for single-location local businesses of any trade: it brings your Google reviews into one place, drafts replies with AI, and posts only what you approve. It also provides review-request links/QR codes and, on Growth and Lifetime, Lead Saver missed-call text-back. One account covers one business location unless your plan says otherwise.</p>
      <h2>Human approval, always</h2>
      <p>AfterJob never auto-posts a review reply. Every public reply requires your explicit approval, and you remain responsible for the content you approve. Where Google API posting is not yet enabled for your account, the flow is approve-and-copy into Google — the value (draft ready, nothing unanswered) is the same.</p>
      <h2>Plans and billing</h2>
      <p><strong>Regular plans:</strong> Starter $49/month, Pro $99/month, Growth $199/month; annual billing includes 2 months free ($490/$990/$1,990 per year). Regular plans start with a 14-day trial with full feature access: a payment card is required to start, no charge is made for 14 days, and you may cancel anytime before day 14 to avoid any charge.</p>
      <p><strong>Founding plans:</strong> $499 for your first year, then $59/month locked while you stay subscribed, or an optional $999 Lifetime (10 spots) — both covering Growth in full, Lead Saver included, for one location on a fair-use basis. Founding plans have <strong>no free trial</strong> — the first charge is made today at checkout; the founding rate is the deal.</p>
      <p><strong>Price rise:</strong> launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life.</p>
      <p><strong>Money-back guarantee:</strong> all plans, including founding — if you are not satisfied within 30 days of your first charge, contact us for a refund of that charge.</p>
      <p>Payments and invoicing run through Creem (creem.io) as merchant of record. Cancel any time; access continues to the end of the paid period. Founding locked rates end if the subscription lapses.</p>
      <h2>Acceptable use</h2>
      <ul>
        <li>Use AfterJob only for locations you own or manage.</li>
        <li>Replies and review requests must comply with Google's policies — no fake reviews, no review gating, no spam, no incentives for positive reviews.</li>
        <li>Lead Saver texting must comply with applicable messaging law and consent rules; you are responsible for the numbers you text.</li>
        <li>Do not misuse the service (scraping, reselling access, or interfering with other accounts).</li>
      </ul>
      <h2>Availability and limits</h2>
      <p>We work to keep AfterJob available and accurate, but AI drafts can be wrong — that is why your approval is required. Google, Creem and telephony providers control their own services; features that depend on their approvals (such as Google API sync/posting) may arrive as upgrades rather than at signup. To the extent permitted by law, our liability is limited to the fees you paid in the 3 months before a claim.</p>
      <h2>Cancellation and deletion</h2>
      <p>Cancel in Settings or via ${contact}; access runs to the end of the paid period. To delete your account and data, email ${contact} from your account email.</p>
      <h2>Contact</h2>
      <p>AfterJob · FreshBread Publishing — ${contact}. If these terms change materially, we will update this page and the date above.</p>`;
    const html = `
      ${publicNav()}
      <main class="legal-main">
        <div class="container legal-wrap">
          <article class="legal-card">
            <h1>${isPrivacy ? "Privacy policy" : "Terms of service"}</h1>
            <p class="legal-updated">Last updated 24 December 2026 · AfterJob · FreshBread Publishing</p>
            ${body}
            <p style="margin-top:28px"><a href="#/">← Back to home</a> · <a href="${isPrivacy ? "#/terms" : "#/privacy"}">${isPrivacy ? "Terms of service" : "Privacy policy"}</a></p>
          </article>
        </div>
      </main>
      ${publicFooter()}`;
    return { html, mount() {} };
  }

  const privacy = () => legal("privacy");
  const terms = () => legal("terms");

  return { landing, login, signup, forgotPassword, resetPassword, onboarding, privacy, terms, demoEntry, logo, publicNav, publicFooter };
})();
