// ξmarni Service Worker (v28):
// - Stale-While-Revalidate (instant cache-first + background refresh) for static app shell
//   so the site loads in < 0.1s on repeat visits on GitHub Pages.
// - Never caches Firebase Realtime Database, Auth, API, or private user data.
// - Handles notification clicks including direct Accept / Decline actions for incoming calls.

const CACHE_NAME = "xmarni-shell-v30";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./style.css?v=28",
  "./xmarni-brand.css?v=28",
  "./profile-custom.css?v=28",
  "./profile-theme.js",
  "./firebase.js",
  "./ui.js",
  "./icons.js",
  "./prefs.js",
  "./i18n.js?v=28",
  "./app.js?v=28",
  "./call.js",
  "./chat.js",
  "./notify.js",
  "./environment.js?v=29",
  "./location-engine.js",
  "./geo-data.js",
  "./envcore.js",
  "./board.js",
  "./settings.js",
  "./profile.js",
  "./people.js",
  "./feed.js",
  "./market.js",
  "./monitor.js",
  "./postbox.js",
  "./sounds.js",
  "./ringtone.js",
  "./badges.js",
  "./brand.js",
  "./assets/emarni-ringtone.mp3",
  "./assets/xmarni-xi-white.png",
  "./assets/xmarni-logo.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./favicon.ico"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        for (const url of SHELL_ASSETS) {
          try { await cache.add(url); } catch (e) { /* optional asset: keep the shell bootable */ }
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("firebase") || url.pathname.endsWith("database.rules.json")) return;

  // Stale-While-Revalidate for instant (<0.1s) loads while staying up to date in background.
  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req)
        .then(res => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || (req.mode === "navigate" ? caches.match("./index.html") : undefined));

      return cached || fetchPromise;
    })
  );
});

self.addEventListener("notificationclick", event => {
  const notification = event.notification;
  const data = notification.data || {};
  const action = event.action || "";
  notification.close();

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (windows.length) {
        const win = windows[0];
        if (action === "accept" || action === "decline") {
          win.postMessage({ type: "xm-call-action", action, rid: data.rid || "" });
        }
        await win.focus();
        return;
      }
      if (data.kind === "call" && data.rid && (action === "accept" || action === "decline")) {
        await self.clients.openWindow(`./?callAction=${encodeURIComponent(action)}&rid=${encodeURIComponent(data.rid)}`);
        return;
      }
      await self.clients.openWindow("./");
    })()
  );
});
