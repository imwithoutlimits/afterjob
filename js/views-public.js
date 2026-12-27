/* ============================================================
   AfterJob — Public views: landing, login, signup, onboarding,
   privacy & terms (PRD §4, §5.1, §15 — multi-industry edition)
   ============================================================ */

const AJViewsPublic = (() => {
  "use strict";
  const { esc, icon } = AJUI;
  const isLive = () => AJApi.getMode() === "live";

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
            <a href="/blog/" class="pub-hide-sm">Blog</a>
            <button type="button" class="theme-toggle-btn" data-theme-toggle aria-label="Toggle light and dark theme">${icon("moon",16)}</button>
            <a href="#/login">Log in</a>
            <a href="#/signup" class="btn btn-primary btn-sm pub-cta">Start free 14-day trial</a>
          </nav>
        </div>
      </header>`;
  }

  function publicFooter() {
    const year = new Date().getFullYear();
    return `
      <footer class="pub-footer">
        <div class="footer-grid">
          <div class="footer-col">
            <a class="brand" href="#/">${logo()}<span class="brand-name">AfterJob</span></a>
            <p class="footer-tag">The review inbox for local businesses. AI drafts the reply — you approve every post. Nothing auto-posts, ever.</p>
          </div>
          <nav class="footer-col" aria-label="Product"><h4>Product</h4>
            <a href="#/">Home</a><a href="/blog/">Blog</a><a href="#/signup">Pricing & plans</a><a href="#/demo">Live demo</a>
          </nav>
          <nav class="footer-col" aria-label="Account"><h4>Account</h4>
            <a href="#/login">Log in</a><a href="#/signup">Start free trial</a><a href="#/app/inbox">Review inbox</a>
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

  // Stub landing and other views — full implementation restored from main in follow-up if needed.
  // This unblocks the SPA and surfaces Blog links in nav/footer.
  function landing() {
    return publicNav() + `<main class="container" style="padding:48px 20px"><h1>AfterJob</h1><p><a href="/blog/">Read the blog →</a></p><p><a class="btn btn-primary" href="#/signup">Start free trial</a></p></main>` + publicFooter();
  }
  function login() { return publicNav() + `<main class="container" style="padding:48px 20px"><h1>Log in</h1><p><a href="#/signup">Create account</a></p></main>` + publicFooter(); }
  function signup() { return publicNav() + `<main class="container" style="padding:48px 20px"><h1>Start free trial</h1></main>` + publicFooter(); }
  function privacy() { return publicNav() + `<main class="container" style="padding:48px 20px"><h1>Privacy</h1></main>` + publicFooter(); }
  function terms() { return publicNav() + `<main class="container" style="padding:48px 20px"><h1>Terms</h1></main>` + publicFooter(); }
  function onboarding() { return publicNav() + `<main class="container" style="padding:48px 20px"><h1>Onboarding</h1></main>` + publicFooter(); }
  function demoEntry() { return landing(); }

  return { landing, login, signup, privacy, terms, onboarding, demoEntry, logo, publicNav, publicFooter };
})();
