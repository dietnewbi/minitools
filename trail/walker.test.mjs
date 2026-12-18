// walker.mjs 시험 — 길 없으면 곧장 · 옆 길이 끌어당김 · 끌림 상한으로 목적지 쪽은 늘 앞으로 · 보이는 거리 밖은 안 끌림.
import assert from 'node:assert';
import { 새땅 } from './ground.mjs';
import { 길지도, 방향, 보통 } from './walker.mjs';

const w = 40, h = 30, m = 새땅(w, h);
let V = 길지도(m);
let e = 방향([5, 15], [35, 15], V, w, h);
assert(Math.abs(e[0] - 1) < 1e-9 && Math.abs(e[1]) < 1e-9, '빈 땅 = 목적지 쪽 곧장');

// y = 19 에 길 한 줄(G = 1)
for (let x = 0; x < w; x++) m.G[19 * w + x] = 1;
V = 길지도(m);
e = 방향([10, 15], [35, 15], V, w, h);
assert(e[1] > 0.05, '4 m 옆 길 쪽(y+)으로 휨');
assert(e[0] > 0, '그래도 목적지 쪽으로 감');
e = 방향([10, 15], [35, 15], V, w, h, { ...보통, A: 0 });
assert(Math.abs(e[1]) < 1e-9, '끌림 끄면 곧은 선');

// 끌림 아주 세도 목적지 쪽 성분 ≥ 1 − 상한 (정규화 전) → 정규화 뒤에도 양수
e = 방향([10, 15], [35, 15], V, w, h, { ...보통, A: 1e4 });
assert(e[0] > 0, '국소 최대에 안 갇힘');

// 보이는 거리 2σ 밖 길은 기울기 0
const far = 새땅(60, 30); for (let x = 0; x < 60; x++) far.G[29 * 60 + x] = 1;
const Vf = 길지도(far, 4);
e = 방향([10, 5], [50, 5], Vf, 60, 30, { ...보통, σ: 4 });
assert(Math.abs(e[1]) < 1e-9, '24 m 밖 길은 안 보임');
console.log('OK walker');
