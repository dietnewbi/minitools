// sleep/song.mjs — 갤럭시 워치 수면 값으로 노래(WAV)를 만든다. 의존성 없음.
// 입력 = 삼성 헬스 «개인 데이터 다운로드» 폴더(com.samsung.health.*.csv) 또는 HC Webhook 이 보낸 JSON 이 쌓인 폴더(receive.mjs). 읽는 꼴은 실물 내보내기(첫 줄 앞머리 · 둘째 줄 머리)와
// davidmosiah/samsung-health-mcp(MIT) summary.ts 의 단계 코드(40001 깸 · 40002 얕음 · 40003 깊음 · 40004 렘)를 갖다 씀.
// 쓰는 법: node song.mjs <내보내기 폴더> [--minutes 3] [--out night.wav] [--night 0(가장 긴 밤) | last(마지막 밤) | YYYY-MM-DD]
//   하룻밤을 --minutes 로 줄여 들려준다. 단계 → 화음 · 높이 · 잡음 크기 / 심박 → 맥박 빠르기 · 크기.
//   읽기 · 밤 고르기 · 합성은 core.mjs(브라우저 app.html 과 같이 씀 · gal-2rz).
import fs from 'node:fs';
import path from 'node:path';
import { load, pickNight, synth, wav } from './core.mjs';

const args = process.argv.slice(2);
const dir = args[0];
if (!dir) throw new Error('쓰는 법: node song.mjs <삼성 헬스 내보내기 폴더> [--minutes 3] [--out night.wav]');
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const MIN = Number(opt('minutes', 3));
const OUT = opt('out', 'night.wav');

// ── 읽기 ─────────────────────────────────────────────
const files = fs.readdirSync(dir).filter(n => n.endsWith('.json') || n.endsWith('.csv')).map(name => ({ name, text: fs.readFileSync(path.join(dir, name), 'utf8') }));
const src = load(files);

// ── 값 목록(이 폴더에서 수면 쪽으로 나오는 것) ────────────
console.log('값 목록 (종류 · 줄 수)');
for (const [k, n] of Object.entries(src.count)) console.log(`  ${k.padEnd(24)} ${n}줄`);

// ── 밤 고르기 ─────────────────────────────────────────
const p = pickNight(src, opt('night', '0'));
console.log(`밤 ${p.fmt(p.A)} → ${p.fmt(p.B)} · ${((p.B - p.A) / 3600e3).toFixed(1)}시간 · 단계 ${p.night.length}조각 · 심박 ${p.hr.length}점 (밤 ${p.nights.length}개 중)`);
console.log('  ' + Object.entries(p.sum).map(([k, v]) => `${k} ${Math.round(v)}분`).join(' · '));

// ── 만들기 ────────────────────────────────────────────
const SR = 22050;
fs.writeFileSync(OUT, wav(synth(p, MIN, SR), SR));
console.log(`소리 → ${path.resolve(OUT)} · ${MIN}분 · ${SR}Hz 모노`);
