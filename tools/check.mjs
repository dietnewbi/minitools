// check.mjs — 지은 docs/ 를 실제 크롬으로 연다: 서비스 워커 등록 · 캐시 · 망 끊고 다시 열기(오프라인) · 설치 조건(manifest · 아이콘) · 한/영 · axe 접근성.
// 쓰는 법: node tools/check.mjs [앱 id …]   (docs/ 를 스스로 띄운다 · 기본은 apps.json 의 앱 전부)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { CFG, ROOT } from '../build.mjs';

const require = createRequire(import.meta.url);
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const DOCS = path.join(ROOT, 'docs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
const srv = http.createServer((q, s) => {
  let p = path.join(DOCS, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (p.endsWith(path.sep) || (fs.existsSync(p) && fs.statSync(p).isDirectory())) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { s.writeHead(404); return s.end('404'); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
}).listen(0, 'localhost');
await new Promise((r) => srv.once('listening', r));
const BASE = `http://localhost:${srv.address().port}`;
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : CFG.apps.map((a) => a.id);
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) bad++; };

for (const id of ids) {
  const ctx = await browser.newContext({ locale: 'en-US', bypassCSP: true })   // axe 를 넣으려고 — 쪽의 CSP 는 위반 콘솔로 따로 본다;
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(`${BASE}/${id}/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const cached = await page.evaluate(async () => { const k = await caches.keys(); return k.length ? (await (await caches.open(k[0])).keys()).length : 0; });
  ok(cached > 0, `${id} 서비스 워커 · 미리 담음 ${cached} 파일`);
  const man = await page.evaluate(async () => { const h = document.querySelector('link[rel=manifest]').href; const m = await (await fetch(h)).json();
    const big = m.icons.find((i) => i.sizes === '512x512'); const r = await fetch(new URL(big.src, h)); return { name: m.name, start: m.start_url, display: m.display, icon: r.ok }; });
  ok(man.name && man.start && man.display === 'standalone' && man.icon, `${id} manifest(${man.name} · ${man.start} · ${man.display} · 512 아이콘 ${man.icon})`);
  for (const [lang, url] of [['en', `${BASE}/${id}/`], ['ko', `${BASE}/${id}/ko/`]]) {
    if (lang === 'ko') await page.evaluate(() => localStorage.setItem('mt.lang', 'ko'));
    await page.goto(url);
    ok(await page.evaluate(() => document.documentElement.lang) === lang, `${id} ${lang} 쪽 lang`);
    await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((x) => `${x.id}(${x.impact}) ${x.nodes.length}`));
    ok(v.length === 0, `${id} ${lang} axe 위반 ${v.length}${v.length ? ' — ' + v.join(' · ') : ''}`);
  }
  await ctx.setOffline(true);
  for (const u of [`${BASE}/${id}/`, `${BASE}/${id}/ko/`]) {
    const r = await page.goto(u).catch((e) => ({ ok: () => false, e }));
    const h1 = await page.locator('h1').first().textContent().catch(() => '');
    ok(r.ok() && h1, `${id} 망 끊고 ${u.replace(BASE, '')} 열림 — «${(h1 || '').trim()}»`);
  }
  await ctx.setOffline(false);
  ok(errs.filter((e) => !/favicon/.test(e)).length === 0, `${id} 콘솔 오류 ${errs.length}${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}
await browser.close(); srv.close();
console.log(bad ? `FAIL ${bad}` : '모두 지남');
process.exit(bad ? 1 : 0);
