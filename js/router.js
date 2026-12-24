/* ------------------------------------------------------------------
   AfterJob hash router — guards, view lifecycle, per-route titles.
   Routes: /  /signin  /demo  /demo/{inbox,leadsaver,settings}
           /{inbox,leadsaver,settings} (live, session-guarded)
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  var AJ = global.AJ = global.AJ || {};

  var ROUTES = [
    { path: '', view: 'public', title: 'AfterJob — Review inbox & missed-call leads for local businesses' },
    { path: 'signin', view: 'signin', title: 'Sign in — AfterJob' },
    { path: 'demo', view: 'inbox', title: 'Review Inbox — AfterJob demo', app: true, demo: true },
    { path: 'demo/inbox', view: 'inbox', title: 'Review Inbox — AfterJob demo', app: true, demo: true },
    { path: 'demo/leadsaver', view: 'leadsaver', title: 'Lead Saver — AfterJob demo', app: true, demo: true },
    { path: 'demo/settings', view: 'settings', title: 'Settings — AfterJob demo', app: true, demo: true },
    { path: 'inbox', view: 'inbox', title: 'Review Inbox — AfterJob', app: true },
    { path: 'leadsaver', view: 'leadsaver', title: 'Lead Saver — AfterJob', app: true },
    { path: 'settings', view: 'settings', title: 'Settings — AfterJob', app: true }
  ];

  function parse() {
    var h = (location.hash || '#/').replace(/^#/, '');
    if (h.indexOf('/') !== 0) h = '/' + h;
    h = h.replace(/\/+$/, '') || '/';
    var segs = h.split('/').filter(Boolean);
    return { raw: h, segs: segs, joined: segs.join('/') };
  }
  function matchRoute(joined) {
    if (!joined) return ROUTES[0];
    for (var i = ROUTES.length - 1; i >= 0; i--) {  /* longest first by array order reversed */
      if (ROUTES[i].path === joined) return ROUTES[i];
    }
    return null;
  }
  function navigate(path) {
    if (('#' + path) === location.hash) { dispatch(); return; }
    location.hash = '#' + path;
  }
  var scrollMemo = {};
  var currentRoute = null;

  function dispatch() {
    var parsed = parse();
    var route = matchRoute(parsed.joined);
    if (!route) { navigate('/'); return; }
    /* demo routes must never render live data */
    if (route.demo && AJ.state.mode !== 'demo') { AJ.enterDemo(true); dispatch(); return; }
    var root = document.getElementById('aj-view');
    if (AJ.viewCleanup) { try { AJ.viewCleanup(); } catch (e) { } AJ.viewCleanup = null; }
    var prevKey = currentRoute ? currentRoute.path : null;
    if (prevKey) scrollMemo[prevKey] = global.scrollY || 0;
    currentRoute = route;
    document.title = route.title;
    document.body.classList.toggle('app-mode', !!route.app);
    AJ.ui.offlineBanner(AJ.state && AJ.state.online === false);
    var viewFn = AJ.views[route.view];
    if (!viewFn) { root.innerHTML = '<div class="section"><div class="list-empty">View unavailable.</div></div>'; return; }
    if (AJ.ui.reduced()) { root.classList.remove('view-enter'); }
    else {
      root.classList.remove('view-enter');
      void root.offsetWidth;
      root.classList.add('view-enter');
    }
    viewFn(root, { route: route, demo: !!route.demo, path: parsed.raw });
    AJ.ui.header(route);
    AJ.ui.bottomNav(route);
    AJ.ui.bindThemeButtons();
    var target = (route.path && scrollMemo[route.path] != null) ? scrollMemo[route.path] : 0;
    global.scrollTo(0, target);
  }

  function start() {
    global.addEventListener('hashchange', dispatch);
    dispatch();
  }

  AJ.router = {
    start: start,
    navigate: navigate,
    current: function () { return currentRoute; },
    base: function () {
      var r = currentRoute;
      if (!r) return '';
      if (r.demo) return '/demo';
      return '';
    },
    isDemo: function () { return !!(currentRoute && currentRoute.demo); }
  };
})(window);
