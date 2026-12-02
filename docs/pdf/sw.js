// 짓기(build.mjs)가 만든 파일 — 손으로 고치지 않는다. 바탕: pwa-builder/pwa-starter-basic public/sw.js
const CACHE = "pdf@126f04daaf";
const FILES = ["/pdf/app.css","/pdf/app.js","/pdf/eng/clean.mjs","/pdf/eng/redact.mjs","/pdf/eng/text.mjs","/pdf/fb.mjs","/pdf/icon-192.png","/pdf/icon-512.png","/pdf/icon.svg","/pdf/","/pdf/ko/","/pdf/manifest.webmanifest","/pdf/vendor/pdf-lib.esm.min.js","/pdf/vendor/pdf.min.mjs","/pdf/vendor/pdf.worker.min.mjs","/pdf/vendor/standard_fonts/FoxitDingbats.pfb","/pdf/vendor/standard_fonts/FoxitFixed.pfb","/pdf/vendor/standard_fonts/FoxitFixedBold.pfb","/pdf/vendor/standard_fonts/FoxitFixedBoldItalic.pfb","/pdf/vendor/standard_fonts/FoxitFixedItalic.pfb","/pdf/vendor/standard_fonts/FoxitSerif.pfb","/pdf/vendor/standard_fonts/FoxitSerifBold.pfb","/pdf/vendor/standard_fonts/FoxitSerifBoldItalic.pfb","/pdf/vendor/standard_fonts/FoxitSerifItalic.pfb","/pdf/vendor/standard_fonts/FoxitSymbol.pfb","/pdf/vendor/standard_fonts/LiberationSans-Bold.ttf","/pdf/vendor/standard_fonts/LiberationSans-BoldItalic.ttf","/pdf/vendor/standard_fonts/LiberationSans-Italic.ttf","/pdf/vendor/standard_fonts/LiberationSans-Regular.ttf","/assets/eq.css","/assets/base.css","/assets/shell.css","/assets/pwa.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("pdf@") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => e.request.mode === 'navigate' ? caches.match("/pdf/") : Response.error())));
});
