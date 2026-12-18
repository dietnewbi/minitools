// ground.mjs 시험 — 밟힘 수 대 덮개(Cole 1995 · 2 차 꼴) · 회복 e^(−t/T) · 포장 안 바뀜 · 땅마다 버팀 순서.
import assert from 'node:assert';
import { 땅, 새땅, 밟기, 쉬기, 덮개, 덮개뒤 } from './ground.mjs';

assert(Math.abs(덮개뒤(445, '고산 풀') - 0.5) < 1e-9, '고산 풀 445 번 = 덮개 50 % [C 440~450]');
assert(Math.abs(덮개뒤(1600, '질긴 풀') - 0.5) < 1e-9);
// 한 번당 효과는 줄어듦(밟을수록 덜 깎임)
const d1 = 1 - 덮개뒤(100), d2 = 덮개뒤(100) - 덮개뒤(200);
assert(d2 < d1, '두 번째 100 번이 덜 깎음');

const m = 새땅(3, 1, '고산 풀');
for (let n = 0; n < 445; n++) 밟기(m, 1, 0);
assert(Math.abs(덮개(m, 1) - 0.5) < 1e-4, '격자 밟기도 같은 식');
assert.equal(m.밟힘[1], 445);
쉬기(m, 120);
assert(Math.abs(m.G[1] - 0.5 * Math.exp(-1)) < 1e-4, 'T 일 쉬면 e^-1 남음');

m.포장[0] = 1; 밟기(m, 0, 0);
assert.equal(덮개(m, 0), 0); assert.equal(m.밟힘[0], 0, '포장은 밟혀도 그대로');

const c = 새땅(1, 1, '카펫'); 밟기(c, 0, 0); const g = c.G[0]; 쉬기(c, 1000);
assert.equal(c.G[0], g, '카펫은 회복 없음');

// 버팀 순서: 눈 < 고산 풀 < 질긴 풀 < 카펫 · 회복 빠르기: 눈 > 풀 > 카펫
assert(땅['눈'].n50 < 땅['고산 풀'].n50 && 땅['고산 풀'].n50 < 땅['질긴 풀'].n50 && 땅['질긴 풀'].n50 < 땅['카펫'].n50);
assert(땅['눈'].T < 땅['고산 풀'].T && !isFinite(땅['카펫'].T));
console.log('OK ground');
