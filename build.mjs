// build.mjs — 미니앱 판(tools.burbielab.com) 짓기. apps.json 의 앱마다 앱 저장소 release/open 을 고치지 않고 감싸 docs/ 에 PWA 로 싣는다.
// 감싸는 법은 지붕(burbielab tools/build.py)과 같다 — body.html 의 {{칸}} 을 strings.json 으로 채우고 #i18n 에 그 언어 글을 둔다.
// 더하는 것: manifest · 서비스 워커(PWABuilder pwa-starter-basic 의 sw.js 를 바탕으로 미리 담기 + 캐시 먼저) · 아이콘 · 한/영 쪽 · 접근성 속성.
// 쓰는 법: node build.mjs   (아이콘 PNG 는 node tools/icons.mjs 로 src/icons/ 에 먼저)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'docs');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf8'));
const ROOF = path.join(ROOT, '..', 'burbielab', 'out', 'assets');   // 지붕 서식(eq.css · base.css)을 그대로 갖다 쓴다
const L = { en: { other: 'ko', other_name: '한국어', home: 'All tools', made: 'Free · no ads · nothing leaves your device', skip: 'Skip to content' },
            ko: { other: 'en', other_name: 'English', home: '도구 모두', made: '무료 · 광고 없음 · 기기 밖으로 나가지 않음', skip: '본문으로' } };

const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rd = (p) => fs.readFileSync(p, 'utf8');
function wr(rel, data) { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); }
function cp(from, rel) { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.copyFileSync(from, p); }
function fill(t, S, where) { return t.replace(/\{\{([^{}]+)\}\}/g, (_, k) => { if (!(k in S)) throw new Error(`${where} 에 글 칸 {{${k}}} 이 없다`); return E(S[k]); }); }
function csp(c) {
  return `default-src 'none'; script-src 'self'${c.wasm ? " 'wasm-unsafe-eval'" : ''}; style-src 'self'; img-src 'self' data: ${(c.img || []).join(' ')}; media-src 'self' blob:; ` +
         `connect-src 'self' ${(c.connect || []).join(' ')}; worker-src 'self' ${(c.worker || []).filter((w) => w !== "'self'").join(' ')}; font-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'`;
}

function head(lang, title, desc, app, pol, extra) {
  const base = `/${app}/`;
  return `<!doctype html>\n<html lang="${lang}" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<meta http-equiv="Content-Security-Policy" content="${E(pol)}"><meta name="referrer" content="no-referrer">` +
    `<title>${E(title)}</title><meta name="description" content="${E(desc)}">` +
    `<link rel="alternate" hreflang="en" href="${CFG.site}${base}"><link rel="alternate" hreflang="ko" href="${CFG.site}${base}ko/">` +
    `<link rel="manifest" href="${base}manifest.webmanifest"><meta name="theme-color" content="#ffffff">` +
    `<link rel="icon" href="${base}icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${base}icon-192.png">` +
    `<link rel="stylesheet" href="/assets/eq.css"><link rel="stylesheet" href="/assets/base.css"><link rel="stylesheet" href="/assets/shell.css">${extra}` +
    `<script src="/assets/pwa.js" data-sw="${base}sw.js" data-lang="${lang}"></script></head><body>`;
}
function top(lang, name, here, homeHref) {
  const t = L[lang], other = t.other;
  const otherHref = here === 'home' ? (other === 'ko' ? '/ko/' : '/') : (other === 'ko' ? `/${here}/ko/` : `/${here}/`);
  return `<a class="mt-skip" href="#main">${t.skip}</a>` +
    `<header class="mt-top"><a class="mt-home" href="${homeHref}">${E(name)}</a>` +
    `<a class="mt-lang" href="${otherHref}" hreflang="${other}" lang="${other}" data-set-lang="${other}">${t.other_name}</a></header><main id="main">`;
}
function foot(lang) {
  const t = L[lang];
  return `</main><footer class="mt-foot"><span>${t.made}</span> · <a href="${lang === 'ko' ? '/ko/' : '/'}">${t.home}</a> · <a href="https://burbielab.com/${lang === 'ko' ? 'ko/' : ''}">burbielab</a></footer></body></html>\n`;
}
export function iconSvg(a) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="${a.color}"/>` +
    `<g transform="translate(6 6) scale(.5)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${a.glyph}</g></svg>\n`;
}

// 서비스 워커 — pwa-starter-basic sw.js(activate 에서 clients.claim · fetch 에서 캐시 넣기)에 미리 담기 · 판 이름 바뀌면 옛 캐시 지우기를 더했다.
// 오프라인이 먼저라 «캐시 먼저 → 없으면 망 → 망도 없으면 첫 쪽»(바탕의 500ms 망 경주는 뺐다 — 파일이 바뀌면 판 이름이 바뀌어 새로 담긴다).
function swSource(cache, files, start) {
  const pre = cache.split('@')[0] + '@';
  return `// 짓기(build.mjs)가 만든 파일 — 손으로 고치지 않는다. 바탕: pwa-builder/pwa-starter-basic public/sw.js
const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(${JSON.stringify(pre)}) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => e.request.mode === 'navigate' ? caches.match(${JSON.stringify(start)}) : Response.error())));
});
`;
}

function listFiles(dir, base = '') {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((d) => d.isDirectory() ? listFiles(dir, path.posix.join(base, d.name)) : [path.posix.join(base, d.name)]);
}

function build() {
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const f of ['eq.css', 'base.css']) cp(path.join(ROOF, f), 'assets/' + f);
  cp(path.join(ROOT, 'src', 'shell.css'), 'assets/shell.css');
  cp(path.join(ROOT, 'src', 'pwa.js'), 'assets/pwa.js');
  const cards = { en: [], ko: [] };

  for (const a of CFG.apps) {
    const dir = path.resolve(ROOT, a.src);
    const cfg = JSON.parse(rd(path.join(dir, 'app.json')));
    const S = JSON.parse(rd(path.join(dir, 'strings.json')));
    for (const [name, src] of Object.entries(cfg.files)) {
      const p = path.resolve(dir, src);
      if (!fs.existsSync(p)) throw new Error(`${a.id} 앱 파일이 없다 — ${p}`);
      cp(p, `${a.id}/${name}`);
    }
    const pol = csp(cfg);
    let body = rd(path.join(dir, 'body.html'));
    for (const [id, attr] of Object.entries(a.a11y || {})) body = body.replace(`id="${id}"`, `id="${id}" ${attr}`);
    for (const lang of ['en', 'ko']) {
      const AS = S[lang];
      const inner = fill(body, AS, `${a.id} body.html (${lang})`);
      const data = `<script type="application/json" id="i18n">${JSON.stringify(AS).replace(/<\//g, '<\\/')}</script>`;
      const extra = cfg.css ? `<link rel="stylesheet" href="/${a.id}/${cfg.css}">` : '';
      const js = `<script${cfg.module ? ' type="module"' : ' defer'} src="/${a.id}/${cfg.script}"></script>`;
      const robots = cfg.noindex ? '<meta name="robots" content="noindex">' : '';   // 앱이 첫 공개를 검색에서 뺀다고 선언(app.json noindex)하면 따른다
      const html = head(lang, AS.title.replace(/ · burbielab$/, ''), AS.desc, a.id, pol, robots + extra) + top(lang, AS.name, a.id, lang === 'ko' ? '/ko/' : '/') +
        `<div class="bl-page bl-app">${inner}</div>` + data + js + foot(lang);
      wr(`${a.id}/${lang === 'ko' ? 'ko/' : ''}index.html`, html);
      cards[lang].push(`<li><a class="mt-card panel" href="/${a.id}/${lang === 'ko' ? 'ko/' : ''}"><img src="/${a.id}/icon.svg" alt="" width="48" height="48"><span><b>${E(AS.name)}</b><span class="mut">${E(AS.one)}</span></span></a></li>`);
    }
    wr(`${a.id}/icon.svg`, iconSvg(a));
    for (const s of [192, 512]) {
      const png = path.join(ROOT, 'src', 'icons', `${a.id}-${s}.png`);
      if (!fs.existsSync(png)) throw new Error(`아이콘이 없다 — node tools/icons.mjs 먼저 (${png})`);
      cp(png, `${a.id}/icon-${s}.png`);
    }
    const man = {
      id: `/${a.id}/`, start_url: `/${a.id}/`, scope: `/${a.id}/`, name: S.en.name, short_name: S.en.name, description: S.en.one, lang: 'en', dir: 'ltr',
      display: 'standalone', orientation: 'any', background_color: '#ffffff', theme_color: '#ffffff', categories: a.categories || ['utilities'],
      icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }, { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      ...(a.manifest || {}),
    };
    wr(`${a.id}/manifest.webmanifest`, JSON.stringify(man, null, 1) + '\n');
    // 미리 담을 것 = 이 앱 폴더 전부 + 공용 서식 · pwa.js — lazy(정규식)에 걸린 큰 파일은 빼고 처음 쓸 때 담는다(fetch 가 담음)
    const lazy = (a.lazy || []).map((r) => new RegExp(r));
    const files = [...listFiles(path.join(OUT, a.id)).filter((f) => !lazy.some((r) => r.test(f))).map((f) => `/${a.id}/${f.replace(/(^|\/)index\.html$/, '$1')}`),
      '/assets/eq.css', '/assets/base.css', '/assets/shell.css', '/assets/pwa.js'];
    const h = crypto.createHash('sha256');
    for (const f of files) h.update(f).update(fs.readFileSync(path.join(OUT, f.endsWith('/') ? f + 'index.html' : f)));
    wr(`${a.id}/sw.js`, swSource(`${a.id}@${h.digest('hex').slice(0, 10)}`, files, `/${a.id}/`));
  }

  for (const lang of ['en', 'ko']) {
    const title = lang === 'ko' ? 'burbielab 도구' : 'burbielab tools';
    const lead = lang === 'ko' ? '설치해서 오프라인으로 쓰는 작은 무료 도구입니다. 파일은 기기 밖으로 나가지 않습니다.' : 'Small free tools you can install and use offline. Your files never leave your device.';
    const html = `<!doctype html>\n<html lang="${lang}" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
      `<meta http-equiv="Content-Security-Policy" content="${E(csp({}))}"><meta name="referrer" content="no-referrer"><title>${title}</title><meta name="description" content="${E(lead)}">` +
      `<link rel="alternate" hreflang="en" href="${CFG.site}/"><link rel="alternate" hreflang="ko" href="${CFG.site}/ko/">` +
      `<link rel="stylesheet" href="/assets/eq.css"><link rel="stylesheet" href="/assets/base.css"><link rel="stylesheet" href="/assets/shell.css"><script src="/assets/pwa.js" data-lang="${lang}"></script></head><body>` +
      top(lang, title, 'home', lang === 'ko' ? '/ko/' : '/') +
      `<div class="bl-page"><div class="wrap narrow hero"><h1>${title}</h1><p>${lead}</p></div><div class="wrap narrow"><ul class="mt-cards">${cards[lang].join('')}</ul></div></div>` + foot(lang);
    wr(`${lang === 'ko' ? 'ko/' : ''}index.html`, html);
  }
  wr('CNAME', new URL(CFG.site).host + '\n');
  wr('.nojekyll', '');
  wr('404.html', `<!doctype html><html lang="en"><meta charset="utf-8"><title>Not found</title><p>Not found · <a href="/">burbielab tools</a></p></html>\n`);
  console.log('지음 —', listFiles(OUT).length, '파일 →', OUT);
}

export { CFG, ROOT };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
