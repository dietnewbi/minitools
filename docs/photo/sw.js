// 짓기(build.mjs)가 만든 파일 — 손으로 고치지 않는다. 바탕: pwa-builder/pwa-starter-basic public/sw.js
const CACHE = "photo@117471211c";
const FILES = ["/photo/app.css","/photo/app.js","/photo/icon-192.png","/photo/icon-512.png","/photo/icon.svg","/photo/","/photo/ko/","/photo/manifest.webmanifest","/photo/shrink.mjs","/assets/eq.css","/assets/base.css","/assets/shell.css","/assets/pwa.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("photo@") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => e.request.mode === 'navigate' ? caches.match("/photo/") : Response.error())));
});
