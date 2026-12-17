// wear.mjs 시험 — 닳는 순서 · 나일론 효과 · 고무단 처짐 방향이 맞나.
import assert from 'node:assert';
import { 버팀, 닳는구역, 닳음, 고무단힘, 날, 구멍날 } from './wear.mjs';

assert(버팀(['몸실', '보강실']) > 버팀(['몸실']), '보강실 겹치면 더 버팀');
assert(Math.abs(버팀(['보강실']) - 1) < 1e-9);
const 이름 = 닳는구역().map((z) => z.이름);
assert(이름.includes('발바닥앞') && !이름.includes('발가락 잇기'));

const z = 닳는구역()[0];
assert.equal(닳음(z, 0), 0);
assert(닳음(z, 1e6) < 닳음(z, 2e6));
assert(닳음(z, 1e12) === 1, '구멍에서 멈춤');

const 날수 = 구멍날();
const 순 = Object.entries(날수).sort((a, b) => a[1] - b[1]).map(([k]) => k);
assert(['뒤꿈치', '발가락', '발바닥앞'].includes(순[0]), `먼저 헤지는 곳이 ${순[0]}`);
assert(날수.다리 > 날수.뒤꿈치 && 날수.고무단 > 날수.뒤꿈치, '다리 · 고무단은 뒤꿈치보다 오래');

assert.equal(고무단힘(0), 1);
assert(고무단힘(30) < 고무단힘(1) && 고무단힘(365) < 고무단힘(30));
assert(고무단힘(100, 1) === 1, '안 늘어나면 안 처짐');
assert.equal(날(10).구역.length, 이름.length);
console.log('OK 구멍까지 날', 날수, '고무단 1년', +고무단힘(365).toFixed(2));
