// fit.mjs 시험 — 둘레 · 늘어남 · 고리 점이 맞나, 틀린 값을 통과시키지 않나.
import assert from 'node:assert';
import { 단면, 둘레, 늘어남, 구역늘어남, 고리 } from './fit.mjs';
import { 구역 } from './design.mjs';

assert(Math.abs(둘레(1, 1) - 2 * Math.PI) < 1e-9);                       // 원
assert(Math.abs(둘레(2, 1) - 9.6884) < 1e-3);                            // 타원 2×1 (알려진 값 9.6884)
assert(둘레(3, 1) > 둘레(2, 1));
assert.equal(늘어남({ w: 1, h: 1, 양말: 2 * Math.PI }), 1);
assert(늘어남({ w: 1, h: 1, 양말: Math.PI }) > 1.99);

const 이름들 = new Set(구역.map((z) => z.이름));
for (const s of 단면) assert(이름들.has(s.구역), `${s.구역} 이 설계도 구역에 없음`);
const m = 구역늘어남();
assert(m.뒤꿈치 < m.발 && m.뒤꿈치 < m.고무단, '뒤꿈치 주머니가 가장 덜 늘어나야');

const r = 고리(5, 8, 1);
assert.equal(r.length, 8);
for (const p of r) {                                                      // 고리 점은 그 단면 중심에서 반지름 안팎
  const d = Math.hypot(p[0] - 단면[5].at[0], p[1] - 단면[5].at[1], p[2] - 단면[5].at[2]);
  assert(d >= Math.min(단면[5].w, 단면[5].h) - 1e-9 && d <= Math.max(단면[5].w, 단면[5].h) + 1e-9);
}
const 큰 = 고리(5, 8, 1.1);
assert(Math.hypot(...큰[0].map((v, i) => v - 단면[5].at[i])) > Math.hypot(...r[0].map((v, i) => v - 단면[5].at[i])));
console.log('OK', Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +v.toFixed(2)])));
