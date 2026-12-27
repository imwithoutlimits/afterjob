/* Load full views-public from main, then patch Blog links */
(function () {
  function patch(code) {
    code = code.replace(
      '<a href="#pricing" class="pub-hide-sm">Pricing</a>\n            <button type="button" class="theme-toggle-btn',
      '<a href="#pricing" class="pub-hide-sm">Pricing</a>\n            <a href="/blog/" class="pub-hide-sm">Blog</a>\n            <button type="button" class="theme-toggle-btn'
    );
    code = code.replace(
      '<a href="#/">Home</a><a href="#/signup">Pricing & plans</a>',
      '<a href="#/">Home</a><a href="/blog/">Blog</a><a href="#/signup">Pricing & plans</a>'
    );
    code = code.replace(
      '<a href="#/signup">Pricing</a>\n            <a href="#/privacy">Privacy</a>\n            <a href="#/terms">Terms</a>\n            <a href="mailto:support@useafterjob.app">Contact</a>\n            <a href="#/login">Log in</a>\n            <a href="#/signup">Start trial</a>',
      '<a href="/blog/">Blog</a>\n            <a href="#/signup">Pricing</a>\n            <a href="#/privacy">Privacy</a>\n            <a href="#/terms">Terms</a>\n            <a href="mailto:support@useafterjob.app">Contact</a>\n            <a href="#/login">Log in</a>\n            <a href="#/signup">Start trial</a>'
    );
    return code;
  }
  function run(code) {
    (0, eval)(patch(code));
    window.__AJVP_READY = true;
    window.dispatchEvent(new Event('ajvp-ready'));
  }
  var urls = [
    'https://cdn.jsdelivr.net/gh/imwithoutlimits/afterjob@main/js/views-public.js',
    'https://raw.githubusercontent.com/imwithoutlimits/afterjob/main/js/views-public.js'
  ];
  function tryLoad(i) {
    if (i >= urls.length) {
      console.error('views-public load failed');
      return;
    }
    fetch(urls[i])
      .then(function (r) {
        if (!r.ok) throw new Error('status ' + r.status);
        return r.text();
      })
      .then(run)
      .catch(function () { tryLoad(i + 1); });
  }
  tryLoad(0);
})();
