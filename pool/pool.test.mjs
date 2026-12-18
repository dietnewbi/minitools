// pool.mjs 시험 — 기준 물 = 세탁 쪽 수영복 수명 그대로 · 염소 진할수록 · 따뜻할수록 짧음 · PBT 는 어느 물에서나 나일론보다 오래.
import assert from 'node:assert';
import { 기준물, 염소배, 물수명 } from './pool.mjs';
import { 수영복수명 } from '../wash/wash.mjs';

assert.equal(염소배(기준물), 1);
assert.equal(물수명(), 수영복수명(), '기준 물 = wash 수영복 수명');
assert(물수명({ ppm: 3, 온도: 27 }) < 물수명(), '염소 두 배면 짧음');
assert(물수명({ ppm: 1.5, 온도: 32 }) < 물수명(), '따뜻하면 짧음');
assert(물수명({ ppm: 1, 온도: 25 }) > 물수명(), '옅고 찬 물이면 김');
for (const 물 of [{ ppm: 1, 온도: 25 }, 기준물, { ppm: 3, 온도: 28 }])
  assert(물수명(물, 'PBT 폴리') > 5 * 물수명(물), 'PBT > 5 × 나일론');
console.log('OK pool', { 기준: 물수명(), 진함3: 물수명({ ppm: 3, 온도: 27 }), 옅음1_25: 물수명({ ppm: 1, 온도: 25 }) });
// 빌드업 10: 수모도 같은 물 배
import { 수모물수명 } from './pool.mjs';
import { 수모수명 } from '../wash/wash.mjs';
assert.equal(수모물수명(), 수모수명(), '기준 물 = wash 수모 수명');
assert(수모물수명({ ppm: 3, 온도: 27 }) < 수모물수명() && 수모물수명({ ppm: 1, 온도: 25 }) > 수모물수명());
console.log('OK pool 수모', 수모물수명(), 수모물수명({ ppm: 3, 온도: 27 }));
// 2편: 레인 정원 — 느릴수록 한 레인에 더 들어감 · 8 레인 × 정원 넘으면 붐빔 > 1
import { 레인정원, 붐빔 } from './pool.mjs';
assert.equal(레인정원(120), 12, '100 m 2 분 · 25 m 왕복 60 초 ÷ 5 초');
assert(레인정원(180) > 레인정원(90));
assert(붐빔(97, 120) > 1 && 붐빔(96, 120) <= 1);
console.log('OK pool 정원', 레인정원(90), 레인정원(120), 레인정원(180));
