/* Adds Blog links to AfterJob public nav/footer if missing */
(function () {
  function addBlog(sel, where) {
    document.querySelectorAll(sel).forEach(function (root) {
      if (root.querySelector('a[href="/blog/"]')) return;
      var a = document.createElement('a');
      a.href = '/blog/';
      a.textContent = 'Blog';
      if (where === 'start' && root.firstChild) root.insertBefore(a, root.firstChild);
      else root.appendChild(a);
    });
  }
  function run() {
    addBlog('.pub-links', 'before-login');
    addBlog('.footer-links', 'start');
    addBlog('.footer-col[aria-label="Product"]', 'after-home');
    document.querySelectorAll('.pub-links').forEach(function (nav) {
      if (nav.querySelector('a[href="/blog/"]')) return;
      var pricing = nav.querySelector('a[href="#pricing"]');
      var a = document.createElement('a');
      a.href = '/blog/';
      a.textContent = 'Blog';
      a.className = 'pub-hide-sm';
      if (pricing && pricing.nextSibling) nav.insertBefore(a, pricing.nextSibling);
      else nav.appendChild(a);
    });
    document.querySelectorAll('.footer-links').forEach(function (fl) {
      if (fl.querySelector('a[href="/blog/"]')) return;
      var a = document.createElement('a');
      a.href = '/blog/';
      a.textContent = 'Blog';
      fl.insertBefore(a, fl.firstChild);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  setTimeout(run, 500);
  setTimeout(run, 1500);
})();
