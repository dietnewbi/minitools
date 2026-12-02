// toss/build.mjs — 지은 웹판(../docs/<id>/ko/)을 토스 미니앱 묶음(apps/<id>/dist/)으로 옮긴다. 쓰는 법: node build.mjs <id>  (먼저 ../build.mjs)
// 앱인토스 서비스 오픈 정책 · 비게임 체크리스트를 따라 바꾸는 것:
//  - 밖으로 나가는 링크를 뺀다(burbielab · 도구 모두 · 언어 바꾸기) — «자사 사이트(토스 도메인 외부)로 이동 … 할 수 없어요»
//  - 서비스 워커 · manifest · 언어 넘기기(pwa.js)를 뺀다 — 토스 앱 안에서 돌고, 한국 판이라 한국어 쪽만
//  - <a download> 받기를 SDK File.saveBase64 로 바꾸는 덧층(src/shim.js)을 붙인다
//  - 절대 주소(/<id>/ · /assets/)를 묶음 안 상대 주소로
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const id = process.argv[2];
if (!id) throw new Error('쓰는 법: node build.mjs <앱 id>');
const WEB = path.join(HERE, '..', 'docs');
const SRC = path.join(WEB, id);
if (!fs.existsSync(path.join(SRC, 'ko', 'index.html'))) throw new Error(`웹판이 없다 — 먼저 node ../build.mjs (${SRC})`);
const APP = path.join(HERE, 'apps', id);
const OUT = path.join(APP, 'dist');
fs.rmSync(OUT, { recursive: true, force: true });

const SKIP = new Set(['index.html', 'sw.js', 'manifest.webmanifest']);
(function copy(rel) {
  for (const d of fs.readdirSync(path.join(SRC, rel), { withFileTypes: true })) {
    const r = path.join(rel, d.name);
    if (d.isDirectory()) { if (r !== 'ko') copy(r); continue; }
    if (SKIP.has(r)) continue;
    fs.mkdirSync(path.dirname(path.join(OUT, r)), { recursive: true }); fs.copyFileSync(path.join(SRC, r), path.join(OUT, r));
  }
})('');
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
for (const f of ['eq.css', 'base.css', 'shell.css']) fs.copyFileSync(path.join(WEB, 'assets', f), path.join(OUT, 'assets', f));

await build({ entryPoints: [path.join(HERE, 'src', 'shim.js')], bundle: true, format: 'esm', minify: true, target: 'es2019', outfile: path.join(OUT, 'shim.js'), logLevel: 'warning' });

let html = fs.readFileSync(path.join(SRC, 'ko', 'index.html'), 'utf8');
html = html
  .replace(/<link rel="alternate"[^>]*>/g, '').replace(/<link rel="manifest"[^>]*>/, '').replace(/<link rel="apple-touch-icon"[^>]*>/, '')
  .replace(/<script src="\/assets\/pwa\.js"[^>]*><\/script>/, '<script type="module" src="./shim.js"></script>')
  .replace(/<a class="mt-lang"[^>]*>[^<]*<\/a>/, '')
  .replace(/<a class="mt-home"([^>]*)href="[^"]*"/, '<span class="mt-home"$1').replace(/(<span class="mt-home"[^>]*>[^<]*)<\/a>/, '$1</span>')
  .replace(/<footer class="mt-foot">[\s\S]*?<\/footer>/, '<footer class="mt-foot"><span>무료 · 광고 없음 · 파일은 기기 밖으로 나가지 않음</span></footer>')
  .replace(new RegExp(`(["'(])/${id}/`, 'g'), '$1./').replace(/(["'(])\/assets\//g, '$1./assets/');
if (/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<meta http-equiv[^>]*>/, ''))) throw new Error('밖으로 나가는 주소가 남았다');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('토스 묶음 —', OUT);
