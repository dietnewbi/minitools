// cloth.mjs 시험 — 천 꼴 · 세 장면이 터지지 않고 · 목 립이 늘고 · 탈수 자세가 대각선인가.
import assert from 'node:assert';
import { 천, 돌리기, 안 } from './cloth.mjs';
const c = 천();
assert(!안(0.5, 0.05) && 안(0.5, 0.6) && 안(0.1, 0.15), '목 구멍 · 몸판 · 소매');
assert(c.립.length > 10, '목 립 제약 있음');
const 끝 = (r) => { const p = r.c.p; let L = [9, 0], R = [-9, 0]; for (let i = 0; i < r.c.n; i++) { if (p[2 * i] < L[0]) L = [p[2 * i], p[2 * i + 1]]; if (p[2 * i] > R[0]) R = [p[2 * i], p[2 * i + 1]]; } return { L, R }; };
const 결과 = {};
for (const k of ['세탁', '탈수', '널기']) {
  const r = 돌리기(k); 결과[k] = r;
  assert(r.c.p.every(Number.isFinite), `${k} 숫자 안 터짐`);
  assert(r.최대 > 0.01, `${k} 목 립이 늘어남`);
}
const w = 끝(결과.세탁); assert(w.L[0] >= -0.26 && w.R[0] <= 1.26, '세탁 — 통 안에 머묾');
const s = 끝(결과.탈수); assert(s.R[1] - s.L[1] > 0.1, '탈수 — 한쪽 소매 위 · 반대쪽 아래(대각선)');
assert(돌리기('널기', 240, 0.9).끝 < 결과.널기.끝, '덜 젖어 뻣뻣하면 덜 늘어남');
console.log('OK cloth', Object.entries(결과).map(([k, r]) => `${k} 최대 ${(r.최대 * 100).toFixed(1)}%`).join(' · '));

// 세탁 물살: 두 소용돌이 — 옷이 구석에 머물지 않고 통을 돎(무게중심이 가로 · 세로로 통의 절반 넘게 움직임)
import { 천 as 새천, 걸음 as 한걸음, 장면 as 장 } from './cloth.mjs';
{ const c = 새천(), sc = 장.세탁, xs = [], ys = [];
  for (let s = 0; s < 600; s++) { 한걸음(c, sc.힘, s / 60, { 강성: sc.강성, 벽: sc.벽 }); if (s % 30 === 29) { let sx = 0, sy = 0; for (let i = 0; i < c.n; i++) { sx += c.p[2 * i]; sy += c.p[2 * i + 1]; } xs.push(sx / c.n); ys.push(sy / c.n); } }
  const 폭 = Math.max(...xs) - Math.min(...xs), 높 = Math.max(...ys) - Math.min(...ys);
  assert(폭 > 0.75 && 높 > 0.8, `세탁 — 통을 돎(구석에 안 뭉침) 가로 ${폭.toFixed(2)} · 세로 ${높.toFixed(2)}`);
  console.log('OK 세탁 돎', 폭.toFixed(2), 높.toFixed(2)); }
