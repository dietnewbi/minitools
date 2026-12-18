// park.mjs 시험 — Helbing 타협(끌림 켜면 길 체계 짧아지고 조금 돌아감) · 땅마다 첫 길 날 순서 · 같은 씨앗 같은 결과 · 포장 그리면 씀.
import assert from 'node:assert';
import { 새공원, 날들, 포장칠, 길새로 } from './park.mjs';

const 곧 = 새공원({ A: 0 }), 끌 = 새공원();
const a = 날들(곧, 90), b = 날들(끌, 90);
assert(b.길칸 < a.길칸 * 0.9, `끌림 켜면 길 체계 짧아짐 ${b.길칸} < ${a.길칸}`);
assert(b.돌아감 > a.돌아감 && b.돌아감 < 1.15, `조금만 돌아감 ${b.돌아감.toFixed(3)}`);
assert(a.돌아감 < 1.01, '끌림 없으면 거의 곧장');

// 첫 길 날: 눈 < 고산 풀 < 질긴 풀 (회복 · 버팀 하나로 갈림)
const 첫 = 종류 => { const p = 새공원({ 종류 }); for (let d = 0; d < 120 && p.첫길날 === null; d++) 날들(p, 1); return p.첫길날 ?? Infinity; };
const 눈 = 첫('눈'), 풀 = 첫('고산 풀'), 질긴 = 첫('질긴 풀');
assert(눈 <= 2 && 눈 < 풀 && 풀 < 질긴, `첫 길 날 ${눈} < ${풀} < ${질긴}`);

// 같은 씨앗 = 같은 땅
const p1 = 새공원({ 씨: 7 }), p2 = 새공원({ 씨: 7 });
날들(p1, 5); 날들(p2, 5);
assert.deepEqual(Array.from(p1.땅.G.slice(0, 500)), Array.from(p2.땅.G.slice(0, 500)));

// 서문(0,18) → 남문(14,35) 대각선에 포장을 그리면 사람이 그 위를 걸음
const q = 새공원();
for (let t = 0; t <= 40; t++) 포장칠(q, Math.round(14 * t / 40), Math.round(18 + 17 * t / 40));
길새로(q);
const r = 날들(q, 3);
assert(r.포장몫 > 0.03, `포장 없으면 0 · 서↔남 쌍(전체 2/12)만 쓰는 대각선 ` + `포장 몫 ${r.포장몫.toFixed(2)}`);
console.log('OK park', { 곧: a.길칸, 끌: b.길칸, 돌아감: +b.돌아감.toFixed(3), 첫: [눈, 풀, 질긴], 포장몫: +r.포장몫.toFixed(2) });
