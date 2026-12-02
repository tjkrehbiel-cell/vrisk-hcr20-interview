/* Offline app shell. Same-origin only; never caches or forwards anything else. */
const CACHE = "vrhcr-v6-3.0.1";
const ASSETS = ["./", "index.html", "styles.css?v=31", "data.js?v=31", "app.js?v=31", "export.js?v=31", "forms.js?v=31", "manifest.json",
  "icon-192.png", "icon-512.png", "icon-192-maskable.png", "icon-512-maskable.png", "apple-touch-icon.png",
  "vendor/jspdf.umd.min.js?v=1"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (e.request.mode === "navigate") { e.respondWith(caches.match("index.html").then(r => r || fetch(e.request))); return; }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
