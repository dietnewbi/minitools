// node life.test.mjs — 하루 사이클 · 땀 · 세탁 · 부위별 수명 척도.
import assert from 'node:assert';
import { 사이클, 하루닳음, 수명, 하루, 분당걸음 } from './life.mjs';

const c = 사이클('보통');
assert.deepEqual(c.map((g) => g.일), ['걷기', '쉼', '걷기', '쉼', '걷기', '쉼', '걷기', '세탁'], '원문 순서: 1h 걷기 · 쉼 · 1h · 쉼 · 30분 · 쉼 · 30분 · 세탁');
assert.equal(c.reduce((a, g) => a + g.걸음, 0), 180 * 분당걸음, '걷기 합 3시간');
assert(c[2].젖음[1] > c[0].젖음[1] && c[7].젖음[1] === 0, '걸을수록 젖고 세탁 뒤 마름');
assert(사이클('많음')[2].젖음[1] >= c[2].젖음[1], '땀 많으면 더 젖음');
const 보 = 수명('보통'), 많 = 수명('많음');
for (const k of Object.keys(보)) assert(많[k].날 < 보[k].날, k + ' 땀 많으면 수명 짧음');
assert(보.발가락.날 < 보.다리.날 && 보.뒤꿈치.날 < 보.고무단.날, '바닥 쪽이 먼저 닳음');
const h = 하루닳음('보통');
assert(h.고무단.세탁 > h.뒤꿈치.세탁, '마찰 작은 고무단은 세탁 몫이 큼');
for (const v of Object.values(h)) assert(Math.abs(v.걷기 + v.땀 + v.세탁 - 1) < 1e-9, '원인 몫 합 1');
console.log('OK 보통', Object.fromEntries(Object.entries(보).map(([k, v]) => [k, v.날])), '· 많음', Object.fromEntries(Object.entries(많).map(([k, v]) => [k, v.날])), '· 하루 조각', 하루.length);
