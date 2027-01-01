/* ============================================================
   AfterJob — Service worker (PWA shell + Web Push)
   Registered as assets/sw.js (scope /assets/, inherited — push
   works from this scope; moving to /sw.js would change the
   scope and orphan existing push subscriptions, so that is a
   separate decision, not a drive-by).

   Push/notificationclick handlers match the PR #37 contract
   (src/push.ts payload: { title, body, tag, url }); inert
   until VAPID secrets are set on the Worker.

   Day-0 fix: precache paths are absolute. They used to be
   relative ("./index.html"), which resolves under /assets/
   from this file's location — every entry 404'd, cache.addAll
   rejected, install failed, and no push subscription could
   ever be created. Entries are also added individually so one
   missing file can never kill the install again.
   ============================================================ */

// PR #37 bumps this to afterjob-v5; Day-0 is v6. On merge keep
// the highest version so stale caches are dropped.
const VERSION = "afterjob-v6";
const PRECACHE = [
  "/",
  "/index.html",
  "/css/styles.css",
  "/css/leadsaver.css",
  "/css/grok-landing.css",
  "/css/grok-app.css",
  "/css/dropdown.css",
  "/css/day0-onboarding.css",
  "/js/tones.js",
  "/js/industries.js",
  "/js/store.js",
  "/js/auth.js",
  "/js/api.js",
  "/js/api-leadsaver.js",
  "/js/drafts.js",
  "/js/ui.js",
  "/js/router.js",
  "/js/agency-card.js",
  "/js/views-public.js",
  "/js/views-inbox.js",
  "/js/views-settings.js",
  // "/js/push.js", // PR #37 adds this line on merge
  "/js/app.js",
  "/js/day0-onboarding.js",
  "/js/views-leadsaver.js",
  "/js/views-admin.js",
  "/js/dropdown.js",
  "/vendor/qrcode-generator.js",
  "/assets/manifest.webmanifest",
  "/assets/icon.svg",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/onboarding/gbp-access-walkthrough-poster.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // API responses are never cached: /api/me, /api/me/agency and
  // /api/push/config must always be live truth.
  if (url.pathname.startsWith("/api/")) return;

  // Network-first with cache fallback: demos always see fresh code when
  // online, and the precached shell keeps the app usable offline.
  event.respondWith(
    fetch(req)
      .then((res) => {
        // Don't stash the walkthrough video (or any media) in Cache
        // Storage — it is large and the browser HTTP cache handles it.
        const isMedia = /\.(mp4|webm|mov)$/i.test(url.pathname);
        if (res && res.status === 200 && !isMedia) {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || caches.match("/index.html"))
      )
  );
});

/* ---- Web Push (PR #37 contract): payload from src/push.ts,
        click focuses/opens the inbox ---- */
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { /* plain text */ }
  event.waitUntil(self.registration.showNotification(data.title || "AfterJob", {
    body: data.body || "You have a new review to approve.",
    icon: "/assets/icon-192.png",
    tag: data.tag || "afterjob-review",
    renotify: true,
    data: { url: data.url || "/#/app/inbox" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/#/app/inbox";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          if ("navigate" in client) client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
