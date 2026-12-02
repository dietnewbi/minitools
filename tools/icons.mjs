// icons.mjs — apps.json 의 앱마다 아이콘 PNG(192 · 512)를 src/icons/ 에 굽는다. 그리는 것은 깔린 크롬(머리 없이 화면 찍기) — 따로 깔 것 없음.
// 쓰는 법: node tools/icons.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CFG, ROOT, iconSvg } from '../build.mjs';

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('크롬 · 엣지가 없다');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-icon-'));
fs.mkdirSync(path.join(ROOT, 'src', 'icons'), { recursive: true });
for (const a of CFG.apps) {
  for (const s of [192, 512]) {
    const html = path.join(tmp, `${a.id}-${s}.html`);
    fs.writeFileSync(html, `<!doctype html><style>html,body{margin:0;overflow:hidden}svg{display:block;width:${s}px;height:${s}px}</style>${iconSvg(a)}`);
    const out = path.join(ROOT, 'src', 'icons', `${a.id}-${s}.png`);
    execFileSync(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', `--window-size=${s},${s}`, `--screenshot=${out}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' });
    console.log(out, fs.statSync(out).size);
  }
}
