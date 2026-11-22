/* TripSplit service worker: app shell + static assets cached; API reads fall back to the last good copy.
   Writes (POST/PUT/DELETE) are never queued or cached - financial data stays consistent with the server. */
// Works under any base path (e.g. GitHub Pages /Expense_Splitter/): derived from the SW registration scope.
const BASE = new URL(self.registration.scope).pathname;
const SHELL = "tripsplit-shell-v1";
const API = "tripsplit-api";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll([BASE, BASE + "manifest.webmanifest", BASE + "icon.svg", BASE + "icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== API).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.startsWith("/api/")) {
    if (/export\.(csv|pdf)$/.test(url.pathname) || url.pathname.startsWith("/api/join/")) return; // never cache downloads / invites
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(API).then((c) => c.put(url.pathname + url.search, copy)); }
          return res;
        })
        .catch(() => caches.open(API).then((c) => c.match(url.pathname + url.search)).then((hit) => hit || new Response(JSON.stringify({ error: { code: "OFFLINE", message: "You're offline." } }), { status: 503, headers: { "Content-Type": "application/json" } })))
    );
    return;
  }

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match(BASE)));
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && (url.pathname.startsWith(BASE + "assets/") || /\.(png|svg|webmanifest)$/.test(url.pathname))) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
