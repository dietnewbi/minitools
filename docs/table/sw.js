// 짓기(build.mjs)가 만든 파일 — 손으로 고치지 않는다. 바탕: pwa-builder/pwa-starter-basic public/sw.js
const CACHE = "table@1e848133ea";
const FILES = ["/table/app.css","/table/app.js","/table/eng/benford.mjs","/table/eng/benford_item.js","/table/eng/csv.mjs","/table/fb.mjs","/table/icon-192.png","/table/icon-512.png","/table/icon.svg","/table/","/table/ko/","/table/manifest.webmanifest","/table/uses.mjs","/table/vendor/licenses/sql.js-LICENSE","/table/vendor/LICENSES-csv-look.md","/table/vendor/sql-wasm.js","/table/vendor/sql-wasm.wasm","/table/worker.js","/assets/eq.css","/assets/base.css","/assets/shell.css","/assets/pwa.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("table@") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => e.request.mode === 'navigate' ? caches.match("/table/") : Response.error())));
});
