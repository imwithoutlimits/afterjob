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
            <a href="#/login">Log in</a>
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

  /* ---------- landing (#/) ---------- */

  function landing() {
    const u = AJStore.state.user;
    const demoActive = AJStore.isDemoForced() || (u && u.onboardingComplete && !isLive());
    const industryList = AJIndustries.all().filter((i) => i.id !== "other");
    const strip = industryList.map((i) =>
      `<a class="ind-chip" href="#/signup" title="${esc(i.blurb)}">${icon(i.icon, 16)} <span>${esc(i.label.replace(" company", "").replace(" practice", ""))}</span></a>`
    ).join("");

    const mockRow = (rating, name, text, pill) => `
      <div class="mock-row">
        <div class="mock-row-top">${AJUI.stars(rating, 13)}<span class="mock-name">${esc(name)}</span>${pill}</div>
        <div class="mock-text">${esc(text)}</div>
      </div>`;

    const html = `
      ${publicNav()}
      <main>
        <section class="hero">
          <div class="container hero-grid">
            <div class="hero-copy">
              <span class="hero-eyebrow">For single-location local businesses — 17 trades and counting</span>
              <h1>Review inbox for local businesses</h1>
              <p class="hero-h2">New Google reviews in one place. AI drafts the reply — in your trade's voice. You approve in one tap.</p>
              <div class="hero-cta">
                <a href="#/signup" class="btn btn-primary btn-lg">Start free 14-day trial</a>
                <a href="#/demo" class="btn btn-secondary btn-lg">${icon("play", 15)} Try the live demo</a>
              </div>
              <p class="hero-note">HVAC, plumbing, dental, med spas, solar, roofing, salons and more — pick your trade and the whole app tailors itself to it. No auto-posting, ever.</p>
            </div>
            <div class="hero-mock" aria-hidden="true">
              <div class="mock-card">
                <div class="mock-head"><span class="mock-title">Inbox</span><span class="pill pill-amber">2 need reply</span></div>
                ${mockRow(5, "Dana R.", "Mike showed up right when the text said he would. AC running again before my kids got home…", '<span class="pill pill-green">Replied</span>')}
                ${mockRow(1, "Carlos M.", "Three-hour arrival window blew past five hours. Bill didn't match the estimate either.", '<span class="pill pill-amber">Needs reply</span>')}
                <div class="mock-alert">${icon("volume", 14)} You'll hear the next one land — pick your notification tone in Settings.</div>
              </div>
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
            <span>${icon("google", 16)} Google Business Profile</span>
            <span>${icon("bell", 16)} Email + SMS + push alerts</span>
            <span>${icon("lock", 16)} Human approval on every post</span>
            <span>${icon("message", 16)} Installable as a PWA</span>
          </div>
        </section>

        <section class="section" id="how">
          <div class="container">
            <h2 class="section-title">Built for the workday, not the desk</h2>
            <p class="section-sub">You're with customers, patients or clients — not on email. AfterJob keeps the review inbox in your pocket and the replies professional.</p>
            <div class="steps-grid">
              <div class="card step-card">
                <div class="step-num">1</div>
                <h3>Connect Google</h3>
                <p>One sign-in pulls your recent reviews and keeps checking for new ones every 15–30 minutes. One shop, one location — that's the whole setup.</p>
              </div>
              <div class="card step-card">
                <div class="step-num">2</div>
                <h3>AI drafts the reply</h3>
                <p>Every review gets a professional draft in your trade's voice: thanks for the good ones, ownership and a phone call for the bad ones. No slang, no invented offers.</p>
              </div>
              <div class="card step-card">
                <div class="step-num">3</div>
                <h3>You approve in one tap</h3>
                <p>Edit if you want, then <strong>Approve &amp; Post</strong>. On Pro, a thumbs-up straight from the push notification posts the current draft.</p>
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
            <h2 class="section-title">Pricing</h2>
            <p class="section-sub">Founding 20: founding prices locked for life. One shop. One price. Every industry. Cancel any time.</p>
            <div class="pricing-grid">
              <div class="card price-card">
                <h3>Trial</h3>
                <div class="price">14 days <span>free</span></div>
                <ul>
                  <li>Full feature access</li>
                  <li>Google inbox + AI drafts</li>
                  <li>Approve &amp; post</li>
                </ul>
                <a href="#/signup" class="btn btn-secondary btn-block">Start free trial</a>
              </div>
              <div class="card price-card">
                <h3>Starter</h3>
                <div class="price">$29<span>/mo founding</span></div>
                <p class="muted small">Public price $59/mo — founding price locked for life.</p>
                <ul>
                  <li>Google review inbox</li>
                  <li>AI drafts + approve/post</li>
                  <li>Email alerts</li>
                  <li>Review request link + QR</li>
                </ul>
                <a href="#/signup" class="btn btn-secondary btn-block">Choose Starter</a>
              </div>
              <div class="card price-card price-featured">
                <div class="pill pill-green price-flag">Most protection</div>
                <h3>Pro</h3>
                <div class="price">$49<span>/mo founding</span></div>
                <p class="muted small">Public price $89/mo — founding price locked for life. Or $999 lifetime Pro (10 spots).</p>
                <ul>
                  <li>Everything in Starter</li>
                  <li>SMS on 1–3★ reviews</li>
                  <li>Web push with one-tap approve</li>
                  <li>Custom notification tones</li>
                  <li>Facebook reviews when ready</li>
                </ul>
                <a href="#/signup" class="btn btn-primary btn-block">Choose Pro</a>
              </div>
            </div>
          </div>
        </section>
      </main>
      ${publicFooter()}`;

    return {
      html,
      mount() {
        if (demoActive) { /* stays visual only */ }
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
          <p class="auth-sub">${isSignup ? "Start your free 14-day trial. No card needed until you pick a plan." : "Log in to your review inbox."}</p>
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
        const fail = (msg) => {
          errEl.textContent = msg;
          errEl.hidden = false;
        };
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
          <p>Start on the trial — everything works, no card needed. You can change any time in Settings → Billing.</p>
          <div class="plan-pick-grid">
            ${["trial", "starter", "pro"].map((p) => `
              <button type="button" class="plan-pick ${plan === p ? "selected" : ""}" data-plan="${p}">
                <span class="plan-pick-name">${p === "trial" ? "Free trial" : p === "starter" ? "Starter" : "Pro"}</span>
                <span class="plan-pick-price">${p === "trial" ? "14 days" : p === "starter" ? "$59/mo" : "$89/mo"}</span>
                <span class="plan-pick-desc">${p === "trial" ? "Full access, no card" : p === "starter" ? "Inbox, AI drafts, email alerts" : "Adds SMS + push with one-tap approve"}</span>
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
            <p>Trial: 14 days with full feature access. Starter: $59/month. Pro: $89/month (adds SMS on 1–3★ reviews and Web Push with one-tap approve). Annual billing includes 2 months free. Payments and invoicing run through Creem (creem.io) as merchant of record; cancel any time and access continues to the end of the paid period.</p>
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
