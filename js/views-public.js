/* ============================================================
   AfterJob — Public views: landing (with interactive live demo),
   login, signup, onboarding, privacy & terms
   ============================================================ */

const AJViewsPublic = (() => {
  "use strict";
  const { esc, icon } = AJUI;

  const isLive = () => AJApi.getMode() === "live";

  /* ---------- shared bits ---------- */

  function logo(size = 26) {
    return `<span class="logo-mark" style="width:${size}px;height:${size}px">${icon("star", Math.round(size * 0.56))}</span>`;
  }

  function themeToggleBtn() {
    const isDark = (typeof window !== "undefined" && window.AJTheme && window.AJTheme.get() === "dark");
    return `
      <button type="button" class="theme-toggle" data-theme-toggle aria-pressed="${isDark}" aria-label="${isDark ? "Switch to light mode" : "Switch to dark mode"}">
        <span class="theme-icon-light" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </span>
        <span class="theme-icon-dark" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
        </span>
      </button>`;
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
            <a href="#/login">Log in</a>
            ${themeToggleBtn()}
            <a href="#/signup" class="btn btn-primary btn-sm pub-cta">Start free 14-day trial</a>
          </nav>
        </div>
      </header>`;
  }

  function publicFooter() {
    return `
      <footer class="pub-footer">
        <div class="container footer-inner">
          <span>© 2026 AfterJob — the review inbox for local businesses</span>
          <span class="footer-links"><a href="#/privacy">Privacy</a> · <a href="#/terms">Terms</a></span>
        </div>
      </footer>`;
  }

  /* ---------- interactive landing demo data ---------- */

  const DEMO_SCENARIOS = {
    review: {
      label: "2★ Review → AI Draft",
      url: "app.afterjob.co/inbox/rv-204",
      industries: {
        hvac: {
          name: "HVAC", author: "Carlos M.", rating: 2, time: "2m ago",
          quote: "Three-hour arrival window blew past five hours. Bill didn't match the estimate either.",
          drafts: [
            "Carlos, thank you for flagging this. Missing our arrival window and surprising you on the invoice is not how we want to run a job. Please call our office at (555) 555-0140 and ask for the owner so we can review what happened. — The team at Ridgeline HVAC",
            "We appreciate your honest feedback, Carlos. You deserve an accurate arrival time and clear pricing up front. Give us a call at (555) 555-0140 so we can look into your ticket directly. — Ridgeline HVAC"
          ],
          meta: "Workers AI · Ownership tone · <120 words"
        },
        dental: {
          name: "Dental", author: "Rachel K.", rating: 2, time: "4m ago",
          quote: "Front desk ran 35 minutes behind schedule and nobody gave us a heads-up in the waiting room.",
          drafts: [
            "Rachel, we're sorry we kept you waiting without an update. Respecting your time matters to our practice. Please call (555) 555-0192 and ask for our office manager so we can make sure your next visit runs smoothly. — The team at Harbor Dental",
            "Thank you for sharing this, Rachel. Waiting 35 minutes without communication isn't the standard we hold ourselves to. Reach us at (555) 555-0192 if you'd like to discuss your visit. — Harbor Dental"
          ],
          meta: "Workers AI · Patient care tone · <120 words"
        },
        roofing: {
          name: "Roofing", author: "Derek P.", rating: 2, time: "1m ago",
          quote: "Crew left stray nails near our driveway after finishing the ridge cap repair.",
          drafts: [
            "Derek, thank you for letting us know. Leaving debris behind is unacceptable and we take full responsibility for cleanup. Call us at (555) 555-0118 and we'll get our crew back out for a thorough magnet sweep right away. — The team at Summit Roofing",
            "We appreciate the heads-up, Derek. A clean driveway is part of every job we finish. Please call (555) 555-0118 so we can take care of this properly. — Summit Roofing"
          ],
          meta: "Workers AI · Trade voice · <120 words"
        },
        medspa: {
          name: "Med Spa", author: "Nina T.", rating: 2, time: "6m ago",
          quote: "Parking directions in the confirmation text were confusing and I felt rushed during checkout.",
          drafts: [
            "Nina, thank you for telling us. You should feel calm and clear from arrival through checkout. Please call (555) 555-0166 and ask for our clinic lead so we can review your experience directly. — The team at Lumina Med Spa",
            "We value your feedback, Nina. We're updating our parking note and reviewing our checkout pace. Reach out at (555) 555-0166 anytime. — Lumina Med Spa"
          ],
          meta: "Workers AI · Hospitality tone · <120 words"
        }
      }
    },
    leadsaver: {
      label: "Missed Call → Lead Saver",
      url: "app.afterjob.co/leadsaver",
      industries: {
        hvac: { name: "HVAC", author: "Missed call · (555) 234-8910", rating: 0, time: "Just now", quote: "Caller hung up after 3 rings. Instant SMS sent in 8 seconds: “Sorry we missed your call at Ridgeline HVAC! What can we help you with today?”", drafts: ["Lead reply: “AC is blowing warm air upstairs. 742 Oak St. Hoping for today or tomorrow.” → Qualified summary texted to owner. Never quotes price or time."], meta: "Twilio + n8n · Workers AI qualification" },
        dental: { name: "Dental", author: "Missed call · (555) 482-1102", rating: 0, time: "Just now", quote: "Caller hung up after hours. Instant SMS sent: “Sorry we missed you at Harbor Dental! Are you looking for a checkup, cleaning, or urgent visit?”", drafts: ["Lead reply: “Broken molar, hurts when drinking cold water. Flexible tomorrow morning.” → Urgent lead flagged in owner summary."], meta: "Twilio + n8n · Quiet-hours aware" },
        roofing: { name: "Roofing", author: "Missed call · (555) 901-3342", rating: 0, time: "Just now", quote: "Instant SMS sent: “Sorry we missed your call at Summit Roofing! Tell us what's going on with your roof and your address.”", drafts: ["Lead reply: “Small leak near chimney after last night's storm. 18 Maple Ave.” → Storm-leak summary sent to owner inbox."], meta: "Twilio + n8n · Lead captured" },
        medspa: { name: "Med Spa", author: "Missed call · (555) 774-2091", rating: 0, time: "Just now", quote: "Instant SMS sent: “Hi from Lumina Med Spa! Sorry we missed your call—which treatment can we help you book?”", drafts: ["Lead reply: “Looking to book a consultation for facial balancing next week.” → Summary ready for front-desk callback."], meta: "Twilio + n8n · Human follow-up" }
      }
    },
    gbp: {
      label: "Request + GBP Draft",
      url: "app.afterjob.co/posts",
      industries: {
        hvac: { name: "HVAC", author: "Weekly Google post draft", rating: 5, time: "Draft ready", quote: "60-day dedupe active · STOP honoured · Quiet hours enforced.", drafts: ["“Before the heat wave hits, swap your air filter and clear 2 feet around your outdoor unit. Quick 5-minute check helps keep your AC running smoothly all season. Call Ridgeline HVAC to schedule a tune-up.”"], meta: "Human approval required before publish" },
        dental: { name: "Dental", author: "Weekly Google post draft", rating: 5, time: "Draft ready", quote: "Review request SMS queued for completed appointments only (no gating).", drafts: ["“School break is the easiest time to knock out routine cleanings and checkups before schedules fill up. Book your visit with Harbor Dental online or by phone this week.”"], meta: "Human approval required before publish" },
        roofing: { name: "Roofing", author: "Weekly Google post draft", rating: 5, time: "Draft ready", quote: "Review request SMS queued · 60-day dedupe enforced.", drafts: ["“High winds this week? Take a quick look from the ground for lifted shingles or granules in your gutters. If anything looks off, Summit Roofing is happy to inspect.”"], meta: "Human approval required before publish" },
        medspa: { name: "Med Spa", author: "Weekly Google post draft", rating: 5, time: "Draft ready", quote: "Review request link + QR ready for front-desk checkout.", drafts: ["“Winter dryness is here—pairing gentle exfoliation with barrier repair keeps skin glowing without irritation. Ask Lumina Med Spa about our seasonal treatment options.”"], meta: "Human approval required before publish" }
      }
    }
  };

  /* ---------- landing (#/) ---------- */

  function landing() {
    const industryList = AJIndustries.all().filter((i) => i.id !== "other");
    const strip = industryList.map((i) =>
      `<a class="ind-chip" href="#/signup" title="${esc(i.blurb)}">${icon(i.icon, 15)} <span>${esc(i.label.replace(" company", "").replace(" practice", ""))}</span></a>`
    ).join("");

    const html = `
      ${publicNav()}
      <main>
        <section class="hero">
          <div class="container hero-grid">
            <div class="hero-copy">
              <span class="hero-eyebrow"><span class="hero-eyebrow-dot"></span> 17 trades & counting · Human approval on every post</span>
              <h1>Review inbox for local businesses</h1>
              <p class="hero-h2">New Google reviews in one place. AI drafts the reply — in your trade's voice. You approve in one tap. Nothing ever auto-posts.</p>
              <div class="hero-cta">
                <a href="#/signup" class="btn btn-primary btn-lg">Start free 14-day trial</a>
                <a href="#/demo" class="btn btn-secondary btn-lg">${icon("play", 15)} Try the live demo</a>
              </div>
              <p class="hero-note">Card required at checkout, $0 for 14 days · cancel anytime before day 14 · 30-day money-back guarantee from first charge.</p>
            </div>

            <div class="demo-frame" id="aj-live-demo" aria-label="Interactive AfterJob product preview">
              <div class="demo-chrome">
                <div class="demo-dots" aria-hidden="true"><span></span><span></span><span></span></div>
                <span class="demo-url" id="demo-url">app.afterjob.co/inbox/rv-204</span>
                <span class="pill pill-neutral">Interactive preview</span>
              </div>
              <div class="demo-tabs" role="tablist" aria-label="Product workflows">
                <button type="button" class="demo-tab is-active" data-demo-tab="review" role="tab" aria-selected="true">2★ Review → AI Draft</button>
                <button type="button" class="demo-tab" data-demo-tab="leadsaver" role="tab" aria-selected="false">Missed Call → Lead Saver</button>
                <button type="button" class="demo-tab" data-demo-tab="gbp" role="tab" aria-selected="false">Request + GBP Draft</button>
              </div>
              <div class="demo-body" id="demo-body" aria-live="polite"></div>
            </div>
          </div>
        </section>

        <section class="section section-alt" id="industries">
          <div class="container">
            <h2 class="section-title">Built for your trade, not just trades</h2>
            <p class="section-sub">Onboarding asks what kind of business you run — then everything inside adapts: the sample reviews, the reply templates, the wording, even what the AI calls your customers.</p>
            <div class="ind-strip">${strip}</div>
            <p class="muted center">…plus <strong>“Other local business”</strong> — any single-location shop works the same way.</p>
          </div>
        </section>

        <section class="trust">
          <div class="container trust-row">
            <span>${icon("google", 15)} Google Business Profile</span>
            <span>${icon("bell", 15)} Email + SMS + push alerts</span>
            <span>${icon("lock", 15)} Human approval on every post</span>
            <span>${icon("message", 15)} Installable as a PWA</span>
          </div>
        </section>

        <section class="section" id="how">
          <div class="container">
            <h2 class="section-title">Built for the workday, not the desk</h2>
            <p class="section-sub">You're with customers, patients or clients — not on email. AfterJob keeps the review inbox in your pocket and the replies professional.</p>
            <div class="steps-grid">
              <div class="card step-card">
                <div class="step-num">01</div>
                <h3>Connect Google</h3>
                <p>One sign-in pulls your recent reviews and keeps checking for new ones every 15–30 minutes. One shop, one location — that's the whole setup.</p>
              </div>
              <div class="card step-card">
                <div class="step-num">02</div>
                <h3>AI drafts the reply</h3>
                <p>Every review gets a professional draft in your trade's voice: thanks for the good ones, ownership and a phone call for the bad ones. No slang, no invented offers.</p>
              </div>
              <div class="card step-card">
                <div class="step-num">03</div>
                <h3>You approve in one tap</h3>
                <p>Edit if you want, then <strong>Approve & Post</strong>. On Pro, a thumbs-up straight from the push notification posts the current draft.</p>
              </div>
            </div>
            <div class="card callout-card">
              <h3>${icon("alert", 16)} Bad review while you're working?</h3>
              <p>A 1–3★ review triggers email on every plan, and SMS + push on Pro within about 2 minutes. The app plays your chosen notification tone the moment it comes in — so you know it's a new review before you even look. You can pick a distinct tone for negative reviews.</p>
            </div>
          </div>
        </section>

        <section class="section section-alt" id="pricing">
          <div class="container">
            <h2 class="section-title">Every review answered. Nothing posts without you.</h2>
            <p class="section-sub">Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life. Nothing auto-posts — you approve every reply.</p>
            <p class="center"><span class="pill pill-green">30-day money-back guarantee</span> <span class="muted small">Card required to start the trial, no charge for 14 days. Cancel anytime before day 14 and pay nothing.</span></p>
            <div class="pub-cycle-wrap">
              <div class="billing-cycle" role="group" aria-label="Billing cycle">
                <button type="button" class="chip chip-active" data-launch-cycle="monthly">Monthly</button>
                <button type="button" class="chip" data-launch-cycle="annual">Annual <span class="chip-note">2 months free</span></button>
              </div>
            </div>
            <div class="pricing-grid">
              <div class="card price-card">
                <h3>Starter</h3>
                <p class="muted small">Never miss or mishandle a review.</p>
                <div class="price" data-launch-price data-monthly="49" data-annual="490">$49<span>/mo launch price</span></div>
                <ul><li>1 location</li><li>Review inbox + instant negative alerts</li><li>AI reply drafts — you approve every one</li><li>Request link + QR</li><li>Backlog cleanup view</li><li>Basic analytics · 2 users</li></ul>
                <a href="#/signup" class="btn btn-secondary btn-block">Start 14-day trial</a>
                <p class="muted small" style="margin-top:10px">14-day trial · card required, no charge for 14 days · cancel anytime before day 14 · per location</p>
              </div>
              <div class="card price-card price-featured">
                <div class="pill pill-green price-flag">Recommended for most shops</div>
                <h3>Pro</h3>
                <p class="muted small">Get more reviews, consistently.</p>
                <div class="price" data-launch-price data-monthly="99" data-annual="990">$99<span>/mo launch price</span></div>
                <ul><li>Everything in Starter, plus:</li><li>Automated review requests by text — ask everyone, reminder included</li><li>Weekly Google post drafts in the same approve inbox</li><li>Monthly reputation report</li></ul>
                <a href="#/signup" class="btn btn-primary btn-block">Start 14-day trial</a>
                <p class="muted small" style="margin-top:10px">14-day trial · card required, no charge for 14 days · cancel anytime before day 14 · per location</p>
              </div>
              <div class="card price-card">
                <h3>Growth</h3>
                <p class="muted small">Never lose a lead.</p>
                <div class="price" data-launch-price data-monthly="199" data-annual="1990">$199<span>/mo launch price</span></div>
                <ul><li>Everything in Pro, plus:</li><li>Missed-call text-back + AI qualification (job, address, urgency — never quotes price or time)</li><li>Owner summary text + leads inbox</li><li>Weekly “leads recovered” report</li></ul>
                <a href="#/signup" class="btn btn-secondary btn-block">Start 14-day trial</a>
                <p class="muted small" style="margin-top:10px">14-day trial · card required, no charge for 14 days · cancel anytime before day 14 · per location</p>
              </div>
            </div>
            <div class="card price-card" style="margin-top:16px">
              <h3>Founding 20 — foundation offer</h3>
              <p>Founding Starter <strong>$29/mo</strong> / Founding Pro <strong>$49/mo</strong>, locked for life while subscribed. Founding Pro $49 locked — launch price $99. Includes 14-day trial (card required, no charge for 14 days, cancel anytime before day 14), done-with-you setup, backlog cleanup (up to 25 drafts) and the private founding group. Capped at 20 shops because setup is personal.</p>
              <p style="margin-top:8px"><strong>$999 lifetime</strong> (10 spots): the review suite — Starter + Pro features — for one location, fair-use, life of the product. Growth missed-call telephony is a founding add-on, not included in lifetime, because call/text costs recur every month.</p>
              <p class="muted small" style="margin-top:8px">Honest scarcity only: 20 founding spots, 10 lifetime spots — the caps are real because setup is personal. No invented proof, no crossed-out future prices. Nothing posts without your tap — on every plan.</p>
              <p style="margin-top:8px"><strong>30-day money-back guarantee.</strong> Try it through a full monthly review cycle. If AfterJob is not earning its keep within 30 days of your first charge, email us and we refund that charge — no forms, no exit interview. The 14-day trial comes first, so you judge on real reviews, not promises.</p>
            </div>
          </div>
        </section>
      </main>
      ${publicFooter()}`;

    return {
      html,
      mount(root) {
        const scope = root || document;

        // Pricing cycle switcher
        scope.querySelectorAll("[data-launch-cycle]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const cycle = btn.dataset.launchCycle;
            scope.querySelectorAll("[data-launch-cycle]").forEach((b) => b.classList.toggle("chip-active", b === btn));
            scope.querySelectorAll("[data-launch-price]").forEach((el) => {
              el.innerHTML = cycle === "annual"
                ? `$${Number(el.dataset.annual).toLocaleString()}<span>/yr · 2 months free</span>`
                : `$${el.dataset.monthly}<span>/mo launch price</span>`;
            });
          });
        });

        // Interactive Live Demo Engine
        let activeTab = "review";
        let activeInd = "hvac";
        let draftIdx = 0;
        let approved = false;

        const bodyEl = scope.querySelector("#demo-body");
        const urlEl = scope.querySelector("#demo-url");

        function renderDemo() {
          if (!bodyEl) return;
          const sc = DEMO_SCENARIOS[activeTab];
          const d = sc.industries[activeInd];
          if (urlEl) urlEl.textContent = sc.url;
          const draftText = d.drafts[draftIdx % d.drafts.length];
          const starsHtml = d.rating > 0 ? AJUI.stars(d.rating, 13) : `<span class="pill pill-amber">Missed call</span>`;

          bodyEl.innerHTML = `
            <div class="demo-ind-bar">
              <div class="demo-ind-pills" role="group" aria-label="Choose industry preview">
                ${["hvac", "dental", "roofing", "medspa"].map((id) =>
                  `<button type="button" class="demo-ind-btn ${activeInd === id ? "is-active" : ""}" data-demo-ind="${id}">${esc(sc.industries[id].name)}</button>`
                ).join("")}
              </div>
              <span class="pill ${approved ? "pill-green" : "pill-amber"}">${approved ? "Approved (demo)" : "Needs tap"}</span>
            </div>
            <div class="demo-card-inner">
              <div class="demo-row-head">
                ${starsHtml}
                <span class="demo-author">${esc(d.author)}</span>
                <span class="demo-time">${esc(d.time)}</span>
              </div>
              <p class="demo-quote">${esc(d.quote)}</p>
            </div>
            <div class="demo-draft">
              <div class="demo-draft-label">
                <span>${esc(d.meta)}</span>
                <span>Draft ${d.drafts.length > 1 ? `${(draftIdx % d.drafts.length) + 1}/${d.drafts.length}` : "1/1"}</span>
              </div>
              <div>${esc(draftText)}</div>
            </div>
            <div class="demo-actions">
              <button type="button" class="btn btn-primary btn-sm" id="demo-approve" ${approved ? "disabled" : ""}>${approved ? icon("check", 13) + " Approved" : "Approve & Post"}</button>
              ${d.drafts.length > 1 ? `<button type="button" class="btn btn-secondary btn-sm" id="demo-regen">${icon("refresh", 13)} Regenerate</button>` : ""}
              <span class="demo-status">${approved ? "Human approved — nothing auto-posted" : "Waiting for your tap"}</span>
            </div>`;

          bodyEl.querySelectorAll("[data-demo-ind]").forEach((b) => {
            b.addEventListener("click", () => { activeInd = b.dataset.demoInd; draftIdx = 0; approved = false; renderDemo(); });
          });
          const approveBtn = bodyEl.querySelector("#demo-approve");
          if (approveBtn) approveBtn.addEventListener("click", () => { approved = true; renderDemo(); });
          const regenBtn = bodyEl.querySelector("#demo-regen");
          if (regenBtn) regenBtn.addEventListener("click", () => { draftIdx += 1; approved = false; renderDemo(); });
        }

        scope.querySelectorAll("[data-demo-tab]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeTab = btn.dataset.demoTab;
            draftIdx = 0;
            approved = false;
            scope.querySelectorAll("[data-demo-tab]").forEach((b) => {
              const on = b === btn;
              b.classList.toggle("is-active", on);
              b.setAttribute("aria-selected", on ? "true" : "false");
            });
            renderDemo();
          });
        });

        renderDemo();
      },
    };
  }

  /* ---------- auth ---------- */

  function authCard({ mode }) {
    const isSignup = mode === "signup";
    const live = isLive();
    const html = `
      ${publicNav()}
      <main class="auth-main">
        <div class="card auth-card">
          <h1 class="auth-title">${isSignup ? "Create your account" : "Welcome back"}</h1>
          <p class="auth-sub">${isSignup ? "Start your 14-day trial. Card required at checkout, no charge for 14 days — cancel anytime before day 14." : "Log in to your review inbox."}</p>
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
              <input id="f-pass" name="password" type="password" autocomplete="${isSignup ? "new-password" : "current-password"}" placeholder="${live ? "At least 8 characters" : "At least 6 characters"}" required minlength="${live ? 8 : 6}">
            </div>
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
          ${live
            ? `<p class="demo-note">Live app — accounts and data are stored securely on Cloudflare. Prefer to look around first? <a href="#/demo">Open the demo</a> (no account, local data).</p>`
            : `<p class="demo-note">Demo mode: any email and a ${live ? 8 : 6}+ character password work. All data stays in this browser — nothing is sent anywhere.</p>`}
        </div>
      </main>
      ${publicFooter()}`;

    return {
      html,
      mount(root) {
        const form = root.querySelector("#auth-form");
        const errEl = root.querySelector("#auth-error");
        const fail = (msg) => { errEl.textContent = msg; errEl.hidden = false; };
        const btn = form.querySelector('button[type="submit"]');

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

  function demoEntry() {
    AJStore.forceDemo();
    AJRouter.go("");
    return { html: `<div class="boot-splash"><span class="spinner"></span> Opening the demo…</div>`, mount() {} };
  }

  /* ---------- onboarding ---------- */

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
            <button type="submit" class="btn btn-primary btn-lg">Save & continue</button>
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
          <button type="button" class="btn btn-primary btn-lg" id="ob-sync">Confirm location & pull reviews</button>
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
        const advance = () => { AJStore.updateUser({ onboardingStep: Math.min(4, step + 1) }); AJRouter.render(); };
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
            if (!company) return AJUI.toast({ kind: "error", title: "Business name required", body: "It's what your replies sign off with." });
            if (!city) return AJUI.toast({ kind: "error", title: "Location required", body: "City or region of your single location." });
            const i = AJIndustries.get(industryId);
            const firstTime = !u.company;
            AJStore.updateUser({
              company, industry: industryId,
              industryLabel: industryId === "other" ? sel.selectedOptions[0].textContent : "",
              vertical: i.label, city, phone: root.querySelector("#ob-phone").value.trim(),
            });
            AJStore.updateSettings({ aiVoiceNotes: root.querySelector("#ob-voice").value.trim() });
            if (firstTime) AJStore.reseedIndustry(industryId, company);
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
            AJUI.toast({ kind: "success", title: "You're set up", body: `Your ${AJStore.industry().label.toLowerCase()} inbox is ready — tailored and live.` });
            AJRouter.go("app/inbox");
          });
        }
      },
    };
  }

  /* ---------- privacy & terms ---------- */

  function legal(kind) {
    const isPrivacy = kind === "privacy";
    const html = `
      ${publicNav()}
      <main class="legal-main">
        <div class="container legal-wrap">
          <h1>${isPrivacy ? "Privacy policy" : "Terms of service"}</h1>
          <p class="muted">Plain-language version. Replace with reviewed legal copy before launch.</p>
          ${isPrivacy ? `
            <h2>What we process</h2>
            <p>AfterJob connects to your Google Business Profile to read reviews and post the replies you approve. We store your account details, business profile (name, industry, location), reviews, drafts and notification preferences for the sole purpose of providing the service. Reviews are processed to provide the service — that is the whole job. Payments are handled by Creem (merchant of record); we never see your card details.</p>
            <h2>What we never do</h2>
            <p>We never post a public reply without an explicit approval action from you — in the app or from a push notification. We do not sell your data, and we do not email your customers.</p>
            <h2>Deleting your account</h2>
            <p>Deleting your account removes your personal data and severs the Google connection. Disconnected history stays read-only until deletion.</p>` : `
            <h2>The service</h2>
            <p>AfterJob is a review inbox for single-location local businesses of any trade: it pulls Google reviews, drafts replies with AI, and posts only what you approve. One account covers one business location.</p>
            <h2>Plans and billing</h2>
            <p>Trial: 14 days with full feature access. A payment card is required to start the trial; no charge is made for 14 days, and you may cancel anytime before day 14 to avoid any charge. Money-back guarantee: if you are not satisfied within 30 days of your first charge, contact us for a refund of that charge. Launch prices: Starter $49/month, Pro $99/month, Growth $199/month. Launch pricing is for the founding cohort. When the 20 founding spots fill — or January 31, whichever comes first — prices go up for everyone after. Founding members keep their rate for life. Annual billing includes 2 months free ($490/$990/$1,990 per year). Founding 20: Starter $29 / Pro $49 locked for life while subscribed; $999 lifetime covers the review suite (Starter + Pro features) for one location, fair-use, Growth telephony excluded. Payments and invoicing run through Creem (creem.io) as merchant of record; cancel any time and access continues to the end of the paid period.</p>
            <h2>Acceptable use</h2>
            <p>Use AfterJob for locations you own or manage. Replies must comply with Google's policies — no spam, no fake engagement. The AI never posts without your approval, and you remain responsible for approved content.</p>`}
          <p><a href="#/">← Back to home</a></p>
        </div>
      </main>
      ${publicFooter()}`;
    return { html, mount() {} };
  }

  const privacy = () => legal("privacy");
  const terms = () => legal("terms");

  return { landing, login, signup, onboarding, privacy, terms, demoEntry, logo, publicNav, publicFooter };
})();
