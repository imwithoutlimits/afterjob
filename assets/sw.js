/* ============================================================
   AfterJob — Service worker (PWA + offline shell, PRD §6.7)
   Minimal and conservative: precache the app shell, serve stale
   with a background refresh for same-origin GETs. No push server
   Web Push handlers below (src/push.ts + docs/PUSH-SETUP.md);
   inert until VAPID secrets are set on the Worker.
   ============================================================ */

const VERSION = "afterjob-v5";
const PRECACHE = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./css/leadsaver.css",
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
  "./js/push.js",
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

/* ---- Web Push (Pro): payload from src/push.ts, click opens inbox ---- */
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { /* plain text */ }
  event.waitUntil(self.registration.showNotification(data.title || "AfterJob", {
    body: data.body || "You have a new review to approve.",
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
