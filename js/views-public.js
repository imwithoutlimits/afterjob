/**
 * AfterJob public landing, pricing, FAQ, legal — interactive workspace simulator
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
  ];

  const SCENARIOS = [
    {
      id: "missed-call",
      label: "Missed Call → Lead Saver",
      title: "Inbound missed call triggers Lead Saver SMS",
    },
    {
      id: "bad-review",
      label: "2★ Review → AI Draft",
      title: "Guardrailed AI draft for a critical review",
    },
    {
      id: "job-complete",
      label: "Job Complete → Request & GBP",
      title: "Review request + weekly GBP post draft",
    },
  ];

  let state = {
    industry: INDUSTRIES[0],
    scenario: SCENARIOS[0],
    billing: "annual",
  };

  function renderLanding(root) {
    root.innerHTML = `
      <nav class="public-nav" aria-label="Primary">
        <div class="flex items-center gap-3">
          <a href="#/" class="sidebar-brand" style="border:none;height:auto;padding:0;text-decoration:none;color:inherit">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="var(--accent)"/><path d="M10 16.5l4 4 8-9" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            AfterJob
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

      <div class="demo-workspace" id="demo-workspace" aria-label="Interactive product demo">
        <div class="demo-toolbar">
          <div class="segmented" id="scenario-segmented" role="tablist">
            <div class="segmented-indicator"></div>
            ${SCENARIOS.map((s, i) => `
              <button type="button" class="segmented-btn ${i === 0 ? "active" : ""}" role="tab"
                data-value="${s.id}" aria-selected="${i === 0}">${s.label}</button>
            `).join("")}
          </div>
          <div class="segmented" id="industry-segmented" role="tablist" style="margin-left:auto">
            <div class="segmented-indicator"></div>
            ${INDUSTRIES.slice(0, 5).map((ind, i) => `
              <button type="button" class="segmented-btn ${i === 0 ? "active" : ""}" role="tab"
                data-value="${ind.id}" aria-selected="${i === 0}">${ind.label}</button>
            `).join("")}
          </div>
        </div>
        <div class="demo-stage" id="demo-stage" role="tabpanel" aria-live="polite">
          ${renderScenario(state.scenario, state.industry)}
        </div>
        <div class="demo-status" id="demo-status">Scenario: ${state.scenario.title} · Industry: ${state.industry.label}</div>
      </div>

      <section class="bento" id="product" aria-labelledby="capabilities-heading">
        <h2 id="capabilities-heading" class="sr-only">Capabilities</h2>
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

      <section class="pricing-section" id="pricing">
        <div class="pricing-header">
          <h2>Simple pricing for local teams</h2>
          <p class="text-secondary">14-day trial (card required, no charge). 30-day money-back from first charge. Annual = 2 months free.</p>
          <div class="pricing-toggle-wrap">
            <span class="text-sm font-medium">Monthly</span>
            <div class="segmented" id="billing-segmented" role="tablist">
              <div class="segmented-indicator"></div>
              <button type="button" class="segmented-btn" data-value="monthly" aria-selected="false">Monthly</button>
              <button type="button" class="segmented-btn active" data-value="annual" aria-selected="true">Annual <span class="chip" style="height:18px;padding:0 6px;margin-left:4px;background:var(--success-muted);color:var(--success)">2 mo free</span></button>
            </div>
            <span class="text-sm font-medium">Annual</span>
          </div>
        </div>
        <div class="founding-banner" role="status">
          Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life.
        </div>
        <div class="pricing-grid" id="pricing-grid">
          ${renderPricingCards(state.billing)}
        </div>
      </section>

      <section class="faq-section" id="faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" style="text-align:center;margin-bottom:var(--space-8);font-size:1.75rem">Questions</h2>
        ${[
          { q: "Does AfterJob auto-post replies or GBP posts?", a: "No. Every AI draft is a suggestion only. You must explicitly approve before anything is posted or sent. Human-in-the-loop is non-negotiable." },
          { q: "What happens during the 14-day trial?", a: "A card is required up front. You are not charged for 14 days. Cancel any time before day 14 and pay nothing. After the first charge there is a 30-day money-back guarantee." },
          { q: "Can I use AfterJob without connecting Google yet?", a: "Yes. Demo mode works fully with simulated reviews and leads. In Live mode, when GBP API access is still pending, you get Copy-reply fallback and manual Add review." },
          { q: "What industries are supported?", a: "17 verticals plus Other: HVAC, plumbing, electrical, roofing, solar, landscaping, pest, cleaning, painting, dental, medspa, chiro, salon, auto, vet, fitness, restaurant — and a flexible fallback." },
          { q: "Is there a free plan?", a: "No free forever plan. The 14-day trial with card is the evaluation path. Starter starts at $49/mo (or annual equivalent)." },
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
          <div class="footer-brand">AfterJob</div>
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
    if (scenario.id === "missed-call") {
      return `
        <div class="flex gap-4" style="flex-wrap:wrap">
          <div style="flex:1;min-width:240px">
            <div class="text-xs text-tertiary mb-2 mono">INBOUND · MISSED</div>
            <div class="card" style="padding:var(--space-4)">
              <div class="flex items-center gap-3 mb-3">
                <div style="width:40px;height:40px;border-radius:50%;background:var(--danger-muted);color:var(--danger);display:flex;align-items:center;justify-content:center;font-weight:600">!</div>
                <div>
                  <div class="font-semibold">${industry.customer}</div>
                  <div class="text-xs text-tertiary">Missed call · just now</div>
                </div>
              </div>
              <p class="text-sm text-secondary">Caller hung up after 4 rings. Lead Saver SMS fired automatically.</p>
            </div>
            <div class="lead-conversation mt-3" style="max-height:220px">
              <div class="lead-bubble outbound">Hi ${industry.customer.split(" ")[0]}, we missed your call about ${industry.job}. Reply with a quick description and preferred time — we’ll get back ASAP.</div>
              <div class="lead-bubble inbound">Need ${industry.job} this week if possible. Around north side.</div>
              <div class="lead-bubble outbound">Got it. One of our techs will confirm a window within the hour. Anything else we should know?</div>
            </div>
          </div>
          <div style="flex:1;min-width:240px">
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
              <button type="button" class="btn btn-primary w-full btn-sm">Open in Lead Saver</button>
            </div>
          </div>
        </div>
      `;
    }

    if (scenario.id === "bad-review") {
      const draft = `Hi ${industry.customer.split(" ")[0]}, thank you for taking the time to share this. I’m sorry your ${industry.job} experience didn’t meet the standard we hold ourselves to. I’d like to make this right — please reply here or call us so we can resolve it directly. We value your feedback and your business.`;
      return `
        <div class="flex gap-4" style="flex-wrap:wrap">
          <div style="flex:1;min-width:240px">
            <div class="text-xs text-tertiary mb-2 mono">NEW REVIEW · 2★</div>
            <div class="card" style="padding:var(--space-4)">
              <div class="flex items-center justify-between mb-2">
                <div class="font-semibold">${industry.customer}</div>
                ${AJUI.starsHtml(2)}
              </div>
              <p class="text-sm text-secondary">"Waited longer than expected for the ${industry.job}. Communication could have been better."</p>
              <div class="text-xs text-muted mt-2 mono">Google · 12 min ago</div>
            </div>
          </div>
          <div style="flex:1;min-width:240px">
            <div class="text-xs text-tertiary mb-2 mono flex items-center gap-2">
              AI DRAFT · <span class="chip chip-draft">Workers AI</span> · &lt;120 words · policy-safe
            </div>
            <div class="card" style="padding:var(--space-4)">
              <p class="text-sm" style="line-height:1.55">${draft}</p>
              <div class="flex gap-2 mt-4">
                <button type="button" class="btn btn-primary btn-sm" data-demo-approve>One-tap Approve</button>
                <button type="button" class="btn btn-secondary btn-sm">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm">Regenerate</button>
              </div>
              <p class="text-xs text-tertiary mt-3">Nothing posts until you approve. No invented refunds.</p>
            </div>
          </div>
        </div>
      `;
    }

    // job-complete
    return `
      <div class="flex gap-4" style="flex-wrap:wrap">
        <div style="flex:1;min-width:240px">
          <div class="text-xs text-tertiary mb-2 mono">JOB COMPLETE · REVIEW REQUEST</div>
          <div class="card" style="padding:var(--space-4)">
            <div class="font-semibold mb-1">${industry.customer} · ${industry.job}</div>
            <p class="text-sm text-secondary mb-3">Completed yesterday. 60-day dedupe clear. Quiet hours respected (send after 9am local).</p>
            <div class="banner banner-info" style="margin:0">
              Suggested SMS: “Thanks again for choosing us for your ${industry.job}. If you’re happy with the work, a quick Google review helps a lot: [link]”
            </div>
            <button type="button" class="btn btn-primary btn-sm mt-3 w-full">Approve &amp; queue send</button>
          </div>
        </div>
        <div style="flex:1;min-width:240px">
          <div class="text-xs text-tertiary mb-2 mono">WEEKLY GBP DRAFT · AWAITING APPROVAL</div>
          <div class="card" style="padding:var(--space-4)">
            <p class="text-sm" style="line-height:1.55">This week our team completed several ${industry.job} jobs across ${industry.city}. Grateful for the trust local homeowners place in us. Questions about ${industry.label.toLowerCase()}? We’re here.</p>
            <div class="flex gap-2 mt-4">
              <button type="button" class="btn btn-primary btn-sm">Approve post</button>
              <button type="button" class="btn btn-secondary btn-sm">Edit</button>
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
      {
        name: "Starter",
        monthly: 49,
        desc: "Single location, core inbox + Lead Saver",
        features: ["Review inbox & AI drafts", "Missed-call Lead Saver", "Review request sends", "Web Audio alerts", "Email support"],
        cta: "Start trial",
      },
      {
        name: "Pro",
        monthly: 99,
        desc: "Full workspace + GBP drafts + priority",
        features: ["Everything in Starter", "GBP weekly drafts", "Voice & tone engine", "QR code reviews", "Priority support", "Founding rate locked for life"],
        cta: "Start trial",
        featured: true,
      },
      {
        name: "Growth",
        monthly: 199,
        desc: "Higher limits & dedicated onboarding",
        features: ["Everything in Pro", "Higher rate limits", "Dedicated onboarding", "Custom voice samples", "Quarterly strategy call"],
        cta: "Start trial",
      },
    ];
    return plans
      .map((p) => {
        const price = isAnnual ? Math.round((p.monthly * 10) / 12) : p.monthly;
        return `
        <div class="pricing-card ${p.featured ? "featured" : ""}">
          ${p.featured ? `<span class="chip chip-live" style="position:absolute;top:12px;right:12px">Most popular</span>` : ""}
          <div class="text-sm font-semibold text-secondary">${p.name}</div>
          <div class="price mt-2">$${price}<span>/${isAnnual ? "mo billed annually" : "mo"}</span></div>
          <p class="text-sm text-tertiary mt-2">${p.desc}</p>
          <ul class="pricing-features">
            ${p.features.map((f) => `<li>${AJUI.icons.check}${f}</li>`).join("")}
          </ul>
          <a href="#/onboarding" class="btn ${p.featured ? "btn-primary" : "btn-secondary"} w-full">${p.cta}</a>
        </div>
      `;
      })
      .join("");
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
        updateDemo();
      });
    }

    const indSeg = root.querySelector("#industry-segmented");
    if (indSeg) {
      AJUI.initSegmented(indSeg);
      indSeg.addEventListener("segment-change", (e) => {
        state.industry = INDUSTRIES.find((i) => i.id === e.detail.value) || INDUSTRIES[0];
        updateDemo();
      });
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

    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-demo-approve]")) {
        AJUI.toast("Draft approved (demo)", { detail: "In Live mode this would queue the reply for posting after your confirmation." });
      }
    });

    // Mobile menu visibility
    const mq = window.matchMedia("(max-width: 899px)");
    const menuBtn = root.querySelector(".mobile-menu-btn");
    function syncMenu() {
      if (menuBtn) menuBtn.style.display = mq.matches ? "inline-flex" : "none";
    }
    mq.addEventListener("change", syncMenu);
    syncMenu();
    if (menuBtn) {
      menuBtn.addEventListener("click", () => openMobileDrawer());
    }
  }

  function updateDemo() {
    const stage = document.getElementById("demo-stage");
    const status = document.getElementById("demo-status");
    if (stage) stage.innerHTML = renderScenario(state.scenario, state.industry);
    if (status) status.textContent = `Scenario: ${state.scenario.title} · Industry: ${state.industry.label}`;
  }

  function openMobileDrawer() {
    const backdrop = document.createElement("div");
    backdrop.className = "mobile-drawer-backdrop open";
    const drawer = document.createElement("div");
    drawer.className = "mobile-drawer open";
    drawer.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" style="align-self:flex-end;margin-bottom:var(--space-4)" aria-label="Close">Close</button>
      <a href="#/product">Product</a>
      <a href="#/workflows">Workflows</a>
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
      setTimeout(() => {
        backdrop.remove();
        drawer.remove();
      }, 300);
    };
    backdrop.addEventListener("click", close);
    drawer.querySelector("button").addEventListener("click", close);
    drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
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

  function legalPage(title, body) {
    return `
      <nav class="public-nav"><a href="#/" class="sidebar-brand" style="border:none;height:auto;padding:0;text-decoration:none;color:inherit">AfterJob</a>
        <a href="#/" class="btn btn-ghost btn-sm">Back</a></nav>
      <div style="max-width:640px;margin:0 auto;padding:var(--space-12) var(--space-6)">
        <h1 style="font-size:1.75rem;margin-bottom:var(--space-4)">${title}</h1>
        <p class="text-secondary" style="line-height:1.7">${body}</p>
      </div>
    `;
  }

  function renderOnboarding(root) {
    const steps = ["Welcome", "Your Business", "Connect Google", "Location", "Plan"];
    let step = 0;
    const data = { name: "", industry: "hvac", city: "", phone: "", voice: "" };

    function paint() {
      root.innerHTML = `
        <div class="onboarding-wrap">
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
            ${["Starter · $49/mo", "Pro · $99/mo", "Growth · $199/mo"].map(
              (p, i) => `
              <label class="card" style="padding:var(--space-4);cursor:pointer;display:flex;align-items:center;gap:var(--space-3)">
                <input type="radio" name="plan" value="${["starter", "pro", "growth"][i]}" ${i === 1 ? "checked" : ""} />
                <span class="font-medium">${p}</span>
              </label>
            `
            ).join("")}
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
        } catch (_) {}
        AJUI.toast("Trial started (demo)", { detail: "Redirecting to Inbox" });
        AJRouter.navigate("/app/inbox");
      });
    }
    paint();
  }

  function renderSignIn(root) {
    root.innerHTML = `
      <nav class="public-nav"><a href="#/" class="sidebar-brand" style="border:none;height:auto;padding:0;text-decoration:none;color:inherit">AfterJob</a></nav>
      <div style="max-width:400px;margin:var(--space-16) auto;padding:0 var(--space-4)">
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
