/* ============================================================
   AfterJob — Service worker (PWA + offline shell, PRD §6.7)
   Minimal and conservative: precache the app shell, serve stale
   with a background refresh for same-origin GETs. No push server
   in the prototype — real Web Push needs a backend with VAPID
   keys (see DECISIONS.md).
   ============================================================ */

const VERSION = "afterjob-v7";
const PRECACHE = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./css/leadsaver.css",
  "./css/theme.css",
  "./js/theme.js",
  "./js/tones.js",
  "./js/industries.js",
  "./js/store.js",
  "./js/api.js",
  "./js/api-leadsaver.js",
  "./js/drafts.js",
  "./js/ui.js",
  "./js/router.js",
  "./js/views-public.js",
  "./js/views-inbox.js",
  "./js/views-settings.js",
  "./js/app.js",
  "./js/views-leadsaver.js",
  "./vendor/qrcode-generator.js",
  "./assets/manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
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
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // Network-first with cache fallback: demos always see fresh code when
  // online, and the precached shell keeps the app usable offline.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || caches.match("./"))
      )
  );
});
