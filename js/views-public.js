/**
 * AfterJob public landing, pricing, FAQ, legal — interactive workspace simulator
 * v2: founding offer, sliding industries, stronger demo feedback, FAQ from product
 */
(function (global) {
  "use strict";

  const INDUSTRIES = [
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

  const SCENARIOS = [
    { id: "missed-call", label: "Missed Call → Lead Saver", title: "Inbound missed call triggers Lead Saver SMS" },
    { id: "bad-review", label: "2★ Review → AI Draft", title: "Guardrailed AI draft for a critical review" },
    { id: "job-complete", label: "Job Complete → Request & GBP", title: "Review request + weekly GBP post draft" },
  ];

  const DRAFT_VARIANTS = [
    (ind, name) => `Hi ${name}, thank you for taking the time to share this. I’m sorry your ${ind.job} experience didn’t meet the standard we hold ourselves to. I’d like to make this right — please reply here or call us so we can resolve it directly. We value your feedback and your business.`,
    (ind, name) => `Hi ${name}, I appreciate you writing this. Falling short on your ${ind.job} is on us. Let’s fix it — reach out and we’ll make it right without excuses.`,
    (ind, name) => `${name}, thank you for the honest review. Your ${ind.job} should have gone better. I’m personally following up — please contact us so we can address this properly.`,
  ];

  let state = {
    industry: INDUSTRIES[0],
    scenario: SCENARIOS[0],
    billing: "annual",
    draftIndex: 0,
  };

  const LOGO_IMG = `<img src="assets/icon.svg" width="28" height="28" alt="" class="brand-icon" />`;

  function renderLanding(root) {
    root.innerHTML = `
      <nav class="public-nav" aria-label="Primary">
        <div class="flex items-center gap-3">
          <a href="#/" class="brand-link">
            ${LOGO_IMG}
            <span class="brand-text">AfterJob</span>
          </a>
        </div>
        <div class="public-nav-links">
          <a href="#/product">Product</a>
          <a href="#/workflows">Workflows</a>
          <a href="#/pricing">Pricing</a>
          <a href="#/demo">Demo</a>
        </div>
        <div class="public-nav-actions">
          <button class="theme-toggle" type="button" aria-label="Toggle theme" id="public-theme-toggle">${AJUI.icons.moon}</button>
          <a href="#/signin" class="btn btn-ghost btn-sm">Sign in</a>
          <a href="#/onboarding" class="btn btn-primary btn-sm">Start free trial</a>
          <button class="btn btn-ghost btn-sm btn-icon mobile-menu-btn" type="button" aria-label="Menu" style="display:none">
            ${AJUI.icons.menu}
          </button>
        </div>
      </nav>

      <section class="hero">
        <div class="hero-badge">
          <span class="chip chip-dot chip-live" style="height:20px;padding:0 8px">Human-in-the-loop</span>
          Review inbox + missed-call leads for local businesses
        </div>
        <h1>Own every review. Catch every missed call.</h1>
        <p class="hero-sub">AfterJob is the review inbox and Lead Saver workspace for service businesses. AI drafts suggestions — you approve every reply and post.</p>
        <div class="hero-ctas">
          <a href="#/onboarding" class="btn btn-primary btn-lg">Start 14-day trial</a>
          <a href="#/demo" class="btn btn-secondary btn-lg">Try interactive demo</a>
        </div>
        <div class="hero-proof">
          <span>Card required · no charge for 14 days</span>
          <span>·</span>
          <span>30-day money-back after first charge</span>
          <span>·</span>
          <span>Cancel anytime before day 14</span>
        </div>
      </section>

      <!-- Interactive demo -->
      <div class="demo-workspace section-pad" id="demo-workspace" aria-label="Interactive product demo">
        <div class="demo-toolbar">
          <div class="segmented" id="scenario-segmented" role="tablist">
            <div class="segmented-indicator"></div>
            ${SCENARIOS.map((s, i) => `
              <button type="button" class="segmented-btn ${i === 0 ? "active" : ""}" role="tab"
                data-value="${s.id}" aria-selected="${i === 0}">${s.label}</button>
            `).join("")}
          </div>
        </div>

        <!-- Sliding industry marquee -->
        <div class="industry-marquee-wrap" aria-label="Choose industry">
          <div class="industry-marquee" id="industry-marquee">
            ${[...INDUSTRIES, ...INDUSTRIES].map((ind) => `
              <button type="button" class="industry-pill ${ind.id === state.industry.id ? "active" : ""}" data-industry="${ind.id}">
                ${ind.label}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="demo-stage" id="demo-stage" role="tabpanel" aria-live="polite">
          ${renderScenario(state.scenario, state.industry)}
        </div>
        <div class="demo-status" id="demo-status">Scenario: ${state.scenario.title} · Industry: ${state.industry.label}</div>
      </div>

      <!-- FOUNDING MEMBERS SECTION — right after demo -->
      <!-- When founding cohort is full, comment out this entire section so only regular pricing remains. -->
      <section class="founding-section section-pad" id="founding" aria-labelledby="founding-heading">
        <div class="founding-inner">
          <div class="founding-header">
            <span class="chip chip-trial chip-dot">20 founding seats</span>
            <h2 id="founding-heading">Founding member pricing</h2>
            <p class="founding-lead">
              The first 20 workspaces lock a lifetime rate. No countdown gimmicks — when the seats fill, or January 31 arrives, this section goes away and standard pricing is all that remains. Founding members keep their rate for life.
            </p>
          </div>

          <div class="founding-grid">
            <article class="founding-card">
              <div class="founding-card-top">
                <h3>Starter · lifetime rate</h3>
                <div class="founding-price">$29<span>/mo forever</span></div>
                <p class="founding-desc">Lock Starter at founding price. Single location, inbox + Lead Saver, AI drafts with human approval.</p>
              </div>
              <ul class="founding-features">
                <li>${AJUI.icons.check} Review inbox &amp; AI drafts</li>
                <li>${AJUI.icons.check} Missed-call Lead Saver</li>
                <li>${AJUI.icons.check} Review request sends</li>
                <li>${AJUI.icons.check} Rate locked for life</li>
              </ul>
              <a href="#/onboarding?plan=founding-starter" class="btn btn-secondary w-full">Claim founding Starter</a>
            </article>

            <article class="founding-card founding-card-lifetime founding-card-center">
              <span class="founding-badge founding-badge-scarce">Only 10 seats</span>
              <div class="founding-card-top">
                <h3>Lifetime access</h3>
                <div class="founding-price">$999<span> one time</span></div>
                <p class="founding-desc">Pay once. Own AfterJob forever — no monthly bill. Capped at 10 seats so we can sustain support for life buyers.</p>
              </div>
              <ul class="founding-features">
                <li>${AJUI.icons.check} Full Pro feature set</li>
                <li>${AJUI.icons.check} No recurring charge</li>
                <li>${AJUI.icons.check} Direct line to the team</li>
                <li>${AJUI.icons.check} Hard cap: 10 seats only</li>
              </ul>
              <a href="#/onboarding?plan=lifetime" class="btn btn-primary w-full">Claim lifetime seat</a>
            </article>

            <article class="founding-card founding-card-featured">
              <span class="founding-badge">Most chosen</span>
              <div class="founding-card-top">
                <h3>Pro · lifetime rate</h3>
                <div class="founding-price">$49<span>/mo forever</span></div>
                <p class="founding-desc">Full workspace at founding Pro rate. GBP drafts, voice engine, QR, priority support — locked forever.</p>
              </div>
              <ul class="founding-features">
                <li>${AJUI.icons.check} Everything in Starter</li>
                <li>${AJUI.icons.check} GBP weekly drafts</li>
                <li>${AJUI.icons.check} Voice &amp; tone engine</li>
                <li>${AJUI.icons.check} QR review codes</li>
                <li>${AJUI.icons.check} Priority support · life lock</li>
              </ul>
              <a href="#/onboarding?plan=founding-pro" class="btn btn-secondary w-full">Claim founding Pro</a>
            </article>
          </div>

          <p class="founding-footnote">
            After these 20 seats fill — or January 31, whichever comes first — founding rates close permanently. Standard pricing (Starter $49 · Pro $99 · Growth $199) is what everyone else sees.
          </p>
        </div>
      </section>

      <section class="bento section-pad" id="product" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading" class="section-title">Everything you need to own the conversation</h2>
        ${[
          { icon: AJUI.icons.inbox, title: "Review Inbox", body: "Master-detail workspace for every Google review. Filter by rating or status. AI draft badge shows Workers AI or offline template." },
          { icon: AJUI.icons.leads, title: "Lead Saver", body: "Missed calls become structured SMS conversations. Qualify job scope automatically. Owner sees a clear lead card — never a voicemail black hole." },
          { icon: AJUI.icons.reviews, title: "Review Requests", body: "Job-complete triggers with 60-day dedupe and quiet-hours respect. One-tap send after you approve the message." },
          { icon: AJUI.icons.settings, title: "GBP Drafts", body: "Weekly Google Business Profile post drafts await your approval. Nothing auto-posts. Copy-reply fallback when API access is pending." },
          { icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M12 2a3 3 0 013 3v7a3 3 0 01-6 0V5a3 3 0 013-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v3"/></svg>`, title: "Voice & Tone Engine", body: "Per-industry voice notes and example replies. AI stays on-brand and under 120 words. No invented refunds or policy violations." },
          { icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>`, title: "Web Audio Alerts", body: "AJNotify tones for new reviews. Separate urgent pulse for ≤3★. Explicit caveat: OS-level Web Push sound is limited; in-app audio works when the tab is open." },
        ].map((c) => `
          <article class="bento-card">
            <div class="bento-icon">${c.icon}</div>
            <h3>${c.title}</h3>
            <p>${c.body}</p>
          </article>
        `).join("")}
      </section>

      <section class="pricing-section section-pad" id="pricing">
        <div class="pricing-header">
          <h2 class="section-title">Standard pricing</h2>
          <p class="text-secondary">For everyone after the founding cohort. 14-day trial (card required, no charge). 30-day money-back from first charge. Annual = 2 months free.</p>
          <div class="pricing-toggle-wrap">
            <div class="segmented segmented-pricing" id="billing-segmented" role="tablist">
              <div class="segmented-indicator"></div>
              <button type="button" class="segmented-btn" data-value="monthly" aria-selected="false">Monthly</button>
              <button type="button" class="segmented-btn active" data-value="annual" aria-selected="true">Annual <span class="chip chip-save">2 mo free</span></button>
            </div>
          </div>
        </div>
        <div class="pricing-grid" id="pricing-grid">
          ${renderPricingCards(state.billing)}
        </div>
      </section>

      <section class="faq-section section-pad" id="faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" class="section-title" style="text-align:center">Questions</h2>
        ${[
          { q: "What happens if Google Business Profile disconnects?", a: "AfterJob drops into read-only mode: the inbox stays readable, drafts still work locally as templates, and publishing is disabled with a clear banner until you reconnect. You are never left guessing what went out." },
          { q: "Are the AI drafts limited?", a: "Generation is capped at 15 drafts per rolling minute — a throttle, not a quota — so a runaway tab cannot spam the endpoint. When the AI service is unreachable, every draft falls back to an offline template so you are never stuck mid-argument with a 1-star review." },
          { q: "How does the trial work?", a: "14 days, card required at signup, cancel in a click. If you pay and regret it within 30 days, we refund the first paid month — no interrogation." },
          { q: "What are the founding seats?", a: "The first 20 workspaces (or signups before January 31, whichever comes first) lock lifetime rates: Starter at $29/mo, Pro at $49/mo, or a $999 one-time lifetime seat (capped at 10). It is a real limit, not a countdown timer theater. When seats fill, founding pricing is removed from the page." },
          { q: "Why no \"was $99, now $49\" pricing?", a: "Because fake strikethroughs are a tax on trust — the one thing a review tool cannot afford to burn. Prices shown are the prices; the only discount on this page is arithmetic (annual = 10 months billed for 12)." },
          { q: "Does AfterJob auto-post replies or GBP posts?", a: "No. Every AI draft is a suggestion only. You must explicitly approve before anything is posted or sent. Human-in-the-loop is non-negotiable." },
          { q: "What industries are supported?", a: "17 verticals plus Other: HVAC, plumbing, electrical, roofing, solar, landscaping, pest, cleaning, painting, dental, medspa, chiro, salon, auto, vet, fitness, restaurant — and a flexible fallback." },
        ].map((item, i) => `
          <div class="faq-item ${i === 0 ? "active" : ""}" data-faq>
            <button type="button" class="faq-trigger" aria-expanded="${i === 0}">
              ${item.q}
              ${AJUI.icons.chevronDown}
            </button>
            <div class="faq-panel">${item.a}</div>
          </div>
        `).join("")}
      </section>

      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-brand flex items-center gap-2">${LOGO_IMG}<span class="brand-text">AfterJob</span></div>
          <div class="footer-links">
            <a href="#/privacy">Privacy</a>
            <a href="#/terms">Terms</a>
            <a href="#/signin">Sign in</a>
            <a href="#/onboarding">Start trial</a>
          </div>
          <p class="footer-copy">© ${new Date().getFullYear()} AfterJob. Prototype / plain-language legal notices. Single-location MVP for local service businesses.</p>
        </div>
      </footer>
    `;

    wireLanding(root);
  }

  function renderScenario(scenario, industry) {
    const first = industry.customer.split(" ")[0];

    if (scenario.id === "missed-call") {
      return `
        <div class="demo-panels">
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono">INBOUND · MISSED</div>
            <div class="card demo-card">
              <div class="flex items-center gap-3 mb-3">
                <div class="demo-avatar danger">!</div>
                <div>
                  <div class="font-semibold">${industry.customer}</div>
                  <div class="text-xs text-tertiary">Missed call · just now</div>
                </div>
              </div>
              <p class="text-sm text-secondary">Caller hung up after 4 rings. Lead Saver SMS fired automatically.</p>
            </div>
            <div class="lead-conversation mt-3" style="max-height:200px">
              <div class="lead-bubble outbound">Hi ${first}, we missed your call about ${industry.job}. Reply with a quick description and preferred time — we’ll get back ASAP.</div>
              <div class="lead-bubble inbound">Need ${industry.job} this week if possible. Around north side.</div>
              <div class="lead-bubble outbound">Got it. One of our techs will confirm a window within the hour. Anything else we should know?</div>
            </div>
          </div>
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono">STRUCTURED LEAD CARD</div>
            <div class="lead-card">
              <div class="lead-card-header">
                <div>
                  <div class="font-semibold">${industry.customer}</div>
                  <div class="text-xs text-tertiary">${industry.city} · ${industry.label}</div>
                </div>
                <span class="chip chip-pending">New lead</span>
              </div>
              <div class="lead-fields">
                <div class="lead-field"><label>Job</label><div class="value">${industry.job}</div></div>
                <div class="lead-field"><label>Urgency</label><div class="value">This week</div></div>
                <div class="lead-field"><label>Area</label><div class="value">North side</div></div>
                <div class="lead-field"><label>Source</label><div class="value">Missed call → SMS</div></div>
              </div>
              <button type="button" class="btn btn-primary w-full btn-sm" data-demo-action="open-lead">Open in Lead Saver</button>
            </div>
          </div>
        </div>
      `;
    }

    if (scenario.id === "bad-review") {
      const draft = DRAFT_VARIANTS[state.draftIndex % DRAFT_VARIANTS.length](industry, first);
      return `
        <div class="demo-panels">
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono">NEW REVIEW · 2★</div>
            <div class="card demo-card">
              <div class="flex items-center justify-between mb-2">
                <div class="font-semibold">${industry.customer}</div>
                ${AJUI.starsHtml(2)}
              </div>
              <p class="text-sm text-secondary">"Waited longer than expected for the ${industry.job}. Communication could have been better."</p>
              <div class="text-xs text-muted mt-2 mono">Google · 12 min ago</div>
            </div>
          </div>
          <div class="demo-panel">
            <div class="text-xs text-tertiary mb-2 mono flex items-center gap-2">
              AI DRAFT · <span class="chip chip-draft">Workers AI</span> · &lt;120 words · policy-safe
            </div>
            <div class="card demo-card">
              <p class="text-sm demo-draft-text" style="line-height:1.55">${draft}</p>
              <div class="flex gap-2 mt-4 flex-wrap">
                <button type="button" class="btn btn-primary btn-sm" data-demo-action="approve">One-tap Approve</button>
                <button type="button" class="btn btn-secondary btn-sm" data-demo-action="edit">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" data-demo-action="regenerate">Regenerate</button>
              </div>
              <p class="text-xs text-tertiary mt-3">Nothing posts until you approve. No invented refunds.</p>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="demo-panels">
        <div class="demo-panel">
          <div class="text-xs text-tertiary mb-2 mono">JOB COMPLETE · REVIEW REQUEST</div>
          <div class="card demo-card">
            <div class="font-semibold mb-1">${industry.customer} · ${industry.job}</div>
            <p class="text-sm text-secondary mb-3">Completed yesterday. 60-day dedupe clear. Quiet hours respected (send after 9am local).</p>
            <div class="banner banner-info" style="margin:0">
              Suggested SMS: “Thanks again for choosing us for your ${industry.job}. If you’re happy with the work, a quick Google review helps a lot: [link]”
            </div>
            <button type="button" class="btn btn-primary btn-sm mt-3 w-full" data-demo-action="approve-request">Approve &amp; queue send</button>
          </div>
        </div>
        <div class="demo-panel">
          <div class="text-xs text-tertiary mb-2 mono">WEEKLY GBP DRAFT · AWAITING APPROVAL</div>
          <div class="card demo-card">
            <p class="text-sm" style="line-height:1.55">This week our team completed several ${industry.job} jobs across ${industry.city}. Grateful for the trust local homeowners place in us. Questions about ${industry.label.toLowerCase()}? We’re here.</p>
            <div class="flex gap-2 mt-4 flex-wrap">
              <button type="button" class="btn btn-primary btn-sm" data-demo-action="approve-gbp">Approve post</button>
              <button type="button" class="btn btn-secondary btn-sm" data-demo-action="edit-gbp">Edit</button>
            </div>
            <p class="text-xs text-tertiary mt-3">GBP sync pending API access in some accounts — Copy-post fallback available.</p>
          </div>
        </div>
      </div>
    `;
  }

  function renderPricingCards(billing) {
    const isAnnual = billing === "annual";
    const plans = [
      { name: "Starter", monthly: 49, desc: "Single location, core inbox + Lead Saver", features: ["Review inbox & AI drafts", "Missed-call Lead Saver", "Review request sends", "Web Audio alerts", "Email support"], cta: "Start trial" },
      { name: "Pro", monthly: 99, desc: "Full workspace + GBP drafts + priority", features: ["Everything in Starter", "GBP weekly drafts", "Voice & tone engine", "QR code reviews", "Priority support"], cta: "Start trial", featured: true },
      { name: "Growth", monthly: 199, desc: "Higher limits & dedicated onboarding", features: ["Everything in Pro", "Higher rate limits", "Dedicated onboarding", "Custom voice samples", "Quarterly strategy call"], cta: "Start trial" },
    ];
    return plans.map((p) => {
      // Annual = 2 months free → pay 10 months, show effective monthly + yearly total
      const yearly = p.monthly * 10;
      const effectiveMo = Math.round(yearly / 12);
      const priceLabel = isAnnual
        ? `$${effectiveMo}<span class="price-period">/mo</span>`
        : `$${p.monthly}<span class="price-period">/mo</span>`;
      const subLabel = isAnnual
        ? `$${yearly}/yr · billed annually`
        : `Billed monthly`;
      return `
        <div class="pricing-card ${p.featured ? "featured" : ""}">
          ${p.featured ? `<span class="chip chip-live" style="position:absolute;top:12px;right:12px">Most popular</span>` : ""}
          <div class="text-sm font-semibold text-secondary">${p.name}</div>
          <div class="price mt-2">${priceLabel}</div>
          <div class="price-sub">${subLabel}</div>
          <p class="text-sm text-tertiary mt-2">${p.desc}</p>
          <ul class="pricing-features">
            ${p.features.map((f) => `<li>${AJUI.icons.check}${f}</li>`).join("")}
          </ul>
          <a href="#/onboarding" class="btn ${p.featured ? "btn-primary" : "btn-secondary"} w-full">${p.cta}</a>
        </div>
      `;
    }).join("");
  }

  function updateDemo() {
    const stage = document.getElementById("demo-stage");
    const status = document.getElementById("demo-status");
    if (stage) {
      stage.classList.add("demo-stage-fade");
      stage.innerHTML = renderScenario(state.scenario, state.industry);
      requestAnimationFrame(() => stage.classList.remove("demo-stage-fade"));
    }
    if (status) status.textContent = `Scenario: ${state.scenario.title} · Industry: ${state.industry.label}`;
    document.querySelectorAll(".industry-pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.industry === state.industry.id);
    });
  }

  function wireLanding(root) {
    const themeBtn = root.querySelector("#public-theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const next = AJUI.toggleTheme();
        themeBtn.innerHTML = next === "dark" ? AJUI.icons.sun : AJUI.icons.moon;
      });
      themeBtn.innerHTML = document.documentElement.getAttribute("data-theme") === "dark" ? AJUI.icons.sun : AJUI.icons.moon;
    }

    const scenarioSeg = root.querySelector("#scenario-segmented");
    if (scenarioSeg) {
      AJUI.initSegmented(scenarioSeg);
      scenarioSeg.addEventListener("segment-change", (e) => {
        state.scenario = SCENARIOS.find((s) => s.id === e.detail.value) || SCENARIOS[0];
        state.draftIndex = 0;
        updateDemo();
      });
    }

    // Industry pills — click effect + select
    root.querySelectorAll(".industry-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        pill.classList.add("pill-press");
        setTimeout(() => pill.classList.remove("pill-press"), 180);
        const ind = INDUSTRIES.find((i) => i.id === pill.dataset.industry);
        if (ind) {
          state.industry = ind;
          state.draftIndex = 0;
          updateDemo();
          AJUI.toast(`${ind.label} workspace`, { detail: `Demo voice & sample copy updated for ${ind.city}`, duration: 2200 });
        }
      });
    });

    // Pause marquee on hover/focus for accessibility
    const marquee = root.querySelector(".industry-marquee-wrap");
    if (marquee) {
      marquee.addEventListener("mouseenter", () => marquee.classList.add("paused"));
      marquee.addEventListener("mouseleave", () => marquee.classList.remove("paused"));
      marquee.addEventListener("focusin", () => marquee.classList.add("paused"));
      marquee.addEventListener("focusout", () => marquee.classList.remove("paused"));
    }

    const billSeg = root.querySelector("#billing-segmented");
    if (billSeg) {
      AJUI.initSegmented(billSeg);
      billSeg.addEventListener("segment-change", (e) => {
        state.billing = e.detail.value;
        const grid = root.querySelector("#pricing-grid");
        if (grid) grid.innerHTML = renderPricingCards(state.billing);
      });
    }

    root.querySelectorAll("[data-faq]").forEach((item) => {
      const trigger = item.querySelector(".faq-trigger");
      trigger.addEventListener("click", () => {
        const open = item.classList.contains("active");
        root.querySelectorAll("[data-faq]").forEach((i) => {
          i.classList.remove("active");
          i.querySelector(".faq-trigger").setAttribute("aria-expanded", "false");
        });
        if (!open) {
          item.classList.add("active");
          trigger.setAttribute("aria-expanded", "true");
        }
      });
    });

    // Demo action feedback — feels like in-app
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-demo-action]");
      if (!btn) return;
      const action = btn.dataset.demoAction;

      if (action === "approve") {
        btn.classList.add("btn-success-flash");
        AJUI.toast("Reply approved", { detail: "Queued for posting · human-approved · nothing auto-sent", duration: 3200 });
        setTimeout(() => btn.classList.remove("btn-success-flash"), 600);
      } else if (action === "regenerate") {
        state.draftIndex = (state.draftIndex + 1) % DRAFT_VARIANTS.length;
        updateDemo();
        AJUI.toast("Draft regenerated", { detail: "New suggestion · still requires your approval", duration: 2800 });
      } else if (action === "edit") {
        AJUI.toast("Edit mode", { detail: "In the real app the composer opens with this draft loaded", duration: 2500 });
      } else if (action === "approve-request") {
        AJUI.toast("Review request queued", { detail: "Will send after quiet hours · 60-day dedupe applied", duration: 3000 });
      } else if (action === "approve-gbp") {
        AJUI.toast("GBP post approved", { detail: "Queued · will not publish without this explicit approval", duration: 3000 });
      } else if (action === "edit-gbp") {
        AJUI.toast("Edit GBP draft", { detail: "Composer opens with the weekly post draft", duration: 2500 });
      } else if (action === "open-lead") {
        AJUI.toast("Opening Lead Saver", { detail: "In-app this navigates to the structured lead card", duration: 2500 });
      }
    });

    const mq = window.matchMedia("(max-width: 899px)");
    const menuBtn = root.querySelector(".mobile-menu-btn");
    function syncMenu() {
      if (menuBtn) menuBtn.style.display = mq.matches ? "inline-flex" : "none";
    }
    mq.addEventListener("change", syncMenu);
    syncMenu();
    if (menuBtn) menuBtn.addEventListener("click", () => openMobileDrawer());
  }

  function openMobileDrawer() {
    const backdrop = document.createElement("div");
    backdrop.className = "mobile-drawer-backdrop open";
    const drawer = document.createElement("div");
    drawer.className = "mobile-drawer open";
    drawer.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" style="align-self:flex-end;margin-bottom:var(--space-4)" aria-label="Close">Close</button>
      <a href="#/product">Product</a>
      <a href="#/founding">Founding</a>
      <a href="#/pricing">Pricing</a>
      <a href="#/demo">Demo</a>
      <a href="#/signin">Sign in</a>
      <a href="#/onboarding" class="btn btn-primary mt-4">Start free trial</a>
    `;
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    const close = () => {
      backdrop.classList.remove("open");
      drawer.classList.remove("open");
      setTimeout(() => { backdrop.remove(); drawer.remove(); }, 300);
    };
    backdrop.addEventListener("click", close);
    drawer.querySelector("button").addEventListener("click", close);
    drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
  }

  function legalPage(title, body) {
    return `
      <nav class="public-nav">
        <a href="#/" class="brand-link">${LOGO_IMG}<span class="brand-text">AfterJob</span></a>
        <a href="#/" class="btn btn-ghost btn-sm">Back</a>
      </nav>
      <div class="legal-wrap section-pad">
        <h1 style="font-size:1.75rem;margin-bottom:var(--space-4)">${title}</h1>
        <p class="text-secondary" style="line-height:1.7">${body}</p>
      </div>
    `;
  }

  function renderPrivacy(root) {
    root.innerHTML = legalPage(
      "Privacy (prototype notice)",
      "This is a plain-language prototype privacy notice for the AfterJob demo. It is not formal legal advice. AfterJob processes business contact data, review text you choose to manage, and account credentials via Better Auth. We do not sell personal data. Demo mode stores data only in your browser session. Live mode uses Cloudflare D1 and Workers under your account controls. Contact support to request deletion."
    );
  }

  function renderTerms(root) {
    root.innerHTML = legalPage(
      "Terms (prototype notice)",
      "This is a plain-language prototype terms notice. AfterJob is provided as software for local businesses to manage reviews and missed-call leads. You remain responsible for all replies and posts you approve. AI drafts are suggestions only. Pricing, founding cohort limits, and the 14-day trial / 30-day money-back terms are described on the pricing page. Cancel before day 14 to avoid charges."
    );
  }

  function renderOnboarding(root) {
    const steps = ["Welcome", "Your Business", "Connect Google", "Location", "Plan"];
    let step = 0;
    const data = { name: "", industry: "hvac", city: "", phone: "", voice: "" };

    function paint() {
      root.innerHTML = `
        <div class="onboarding-wrap section-pad">
          <div class="onboarding-steps" aria-hidden="true">
            ${steps.map((_, i) => `<div class="onboarding-step-dot ${i < step ? "done" : ""} ${i === step ? "current" : ""}"></div>`).join("")}
          </div>
          <div id="onb-panel"></div>
        </div>
      `;
      const panel = root.querySelector("#onb-panel");
      if (step === 0) {
        panel.innerHTML = `
          <h1 style="font-size:1.75rem;margin-bottom:var(--space-3)">Welcome to AfterJob</h1>
          <p class="text-secondary mb-4">Set up your single-location review inbox and Lead Saver in a few steps. AI drafts are always suggestions — you approve every action.</p>
          <button type="button" class="btn btn-primary" data-next>Continue</button>
        `;
      } else if (step === 1) {
        panel.innerHTML = `
          <h1 style="font-size:1.5rem;margin-bottom:var(--space-4)">Your business</h1>
          <label class="label">Business name</label>
          <input class="input mb-3" id="ob-name" value="${AJUI.escapeHtml(data.name)}" placeholder="Acme HVAC" />
          <label class="label">Industry</label>
          <select class="select mb-3" id="ob-industry">
            ${INDUSTRIES.map((i) => `<option value="${i.id}" ${data.industry === i.id ? "selected" : ""}>${i.label}</option>`).join("")}
            <option value="other">Other</option>
          </select>
          <label class="label">City / region</label>
          <input class="input mb-3" id="ob-city" value="${AJUI.escapeHtml(data.city)}" placeholder="Austin, TX" />
          <label class="label">Phone</label>
          <input class="input mb-3" id="ob-phone" value="${AJUI.escapeHtml(data.phone)}" placeholder="+1 555 0100" />
          <label class="label">Voice notes / example reply (optional)</label>
          <textarea class="textarea mb-4" id="ob-voice" placeholder="Warm, direct, no excuses. Always offer to fix it on a call.">${AJUI.escapeHtml(data.voice)}</textarea>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary" data-back>Back</button>
            <button type="button" class="btn btn-primary" data-next>Continue</button>
          </div>
        `;
      } else if (step === 2) {
        panel.innerHTML = `
          <h1 style="font-size:1.5rem;margin-bottom:var(--space-3)">Connect Google</h1>
          <div class="banner banner-info">Live Google Business Profile sync & reply posting is being finalized. You can continue with simulated connection for Demo, or connect when ready.</div>
          <button type="button" class="btn btn-primary w-full mb-3" data-sim-oauth>Simulate Google connection</button>
          <button type="button" class="btn btn-secondary w-full mb-4" data-next>Skip for now</button>
          <button type="button" class="btn btn-ghost" data-back>Back</button>
        `;
      } else if (step === 3) {
        const name = data.name || "Your business";
        const city = data.city || "your city";
        panel.innerHTML = `
          <h1 style="font-size:1.5rem;margin-bottom:var(--space-3)">Confirm location</h1>
          <div class="card" style="padding:var(--space-5);margin-bottom:var(--space-4)">
            <div class="font-semibold" style="font-size:1.125rem">${AJUI.escapeHtml(name)} — ${AJUI.escapeHtml(city)}</div>
            <p class="text-sm text-tertiary mt-2">Single-location MVP. Multi-location comes later.</p>
          </div>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary" data-back>Back</button>
            <button type="button" class="btn btn-primary" data-next>Looks good</button>
          </div>
        `;
      } else {
        panel.innerHTML = `
          <h1 style="font-size:1.5rem;margin-bottom:var(--space-3)">Choose a plan</h1>
          <p class="text-secondary mb-4">14-day trial · card required · no charge until day 15 · 30-day money-back after first charge</p>
          <div class="flex flex-col gap-3 mb-4">
            ${[
              { id: "founding-starter", label: "Founding Starter · $29/mo for life" },
              { id: "founding-pro", label: "Founding Pro · $49/mo for life" },
              { id: "lifetime", label: "Lifetime · $999 one-time (10 seats)" },
              { id: "starter", label: "Starter · $49/mo" },
              { id: "pro", label: "Pro · $99/mo" },
              { id: "growth", label: "Growth · $199/mo" },
            ].map((p, i) => `
              <label class="card" style="padding:var(--space-4);cursor:pointer;display:flex;align-items:center;gap:var(--space-3)">
                <input type="radio" name="plan" value="${p.id}" ${i === 1 ? "checked" : ""} />
                <span class="font-medium">${p.label}</span>
              </label>
            `).join("")}
          </div>
          <button type="button" class="btn btn-primary w-full" data-finish>Start trial</button>
          <button type="button" class="btn btn-ghost w-full mt-2" data-back>Back</button>
        `;
      }

      panel.querySelector("[data-next]")?.addEventListener("click", () => {
        if (step === 1) {
          data.name = panel.querySelector("#ob-name")?.value || "";
          data.industry = panel.querySelector("#ob-industry")?.value || "hvac";
          data.city = panel.querySelector("#ob-city")?.value || "";
          data.phone = panel.querySelector("#ob-phone")?.value || "";
          data.voice = panel.querySelector("#ob-voice")?.value || "";
        }
        step = Math.min(step + 1, steps.length - 1);
        paint();
      });
      panel.querySelector("[data-back]")?.addEventListener("click", () => {
        step = Math.max(step - 1, 0);
        paint();
      });
      panel.querySelector("[data-sim-oauth]")?.addEventListener("click", () => {
        AJUI.toast("Google connection simulated", { detail: "Demo mode · reconnect any time from Settings" });
        step++;
        paint();
      });
      panel.querySelector("[data-finish]")?.addEventListener("click", () => {
        try {
          localStorage.setItem("afterjob-onboarded", "1");
          localStorage.setItem("afterjob-biz", JSON.stringify(data));
          localStorage.setItem("afterjob-session", "demo");
        } catch (_) {}
        AJUI.toast("Trial started", { detail: "Welcome to your workspace" });
        AJRouter.navigate("/app/inbox");
      });
    }
    paint();
  }

  function renderSignIn(root) {
    root.innerHTML = `
      <nav class="public-nav">
        <a href="#/" class="brand-link">${LOGO_IMG}<span class="brand-text">AfterJob</span></a>
      </nav>
      <div class="auth-wrap section-pad">
        <h1 style="font-size:1.5rem;margin-bottom:var(--space-2)">Sign in</h1>
        <p class="text-secondary text-sm mb-4">Demo mode accepts any email. Live mode uses Better Auth.</p>
        <label class="label">Email</label>
        <input class="input mb-3" type="email" id="si-email" placeholder="you@business.com" />
        <label class="label">Password</label>
        <input class="input mb-4" type="password" id="si-pass" placeholder="••••••••" />
        <button type="button" class="btn btn-primary w-full" id="si-submit">Sign in</button>
        <p class="text-xs text-tertiary mt-4 text-center"><a href="#/onboarding">Start a trial instead</a></p>
      </div>
    `;
    root.querySelector("#si-submit").addEventListener("click", () => {
      localStorage.setItem("afterjob-session", "demo");
      AJRouter.navigate("/app/inbox");
    });
  }

  global.AJPublic = {
    renderLanding,
    renderPrivacy,
    renderTerms,
    renderOnboarding,
    renderSignIn,
  };
})(typeof window !== "undefined" ? window : globalThis);
