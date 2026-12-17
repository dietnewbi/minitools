// tshirt.mjs 시험 — 물리 꼴(넓이 · 끌림 · 원심)과 단계 순서가 맞나.
import assert from 'node:assert';
import { 티, 넓이, 단계 } from './tshirt.mjs';
assert(Math.abs(Object.values(티.부위).reduce((a, b) => a + b, 0) - 1) < 1e-9, '부위 몫 합 1');
assert(Math.abs(넓이('몸판') - 0.125 * 0.72 / 0.165) < 1e-12);
const s = 단계(740), 하 = Object.fromEntries(s.map((x) => [x.이름, x.하중]));
assert.deepEqual(s.map((x) => x.이름), ['세탁', '헹굼', '탈수', '널기']);
assert(하.널기 < 하.탈수 && 하.널기 < 하.세탁, '널기는 하중이 가장 작고 시간이 가장 긺');
assert(s[3].분 > s[0].분 + s[1].분 + s[2].분);
assert(단계(950)[2].하중 / 단계(740)[2].하중 - (950 / 740) ** 2 < 1e-9, '탈수 하중 ∝ rpm²');
assert(하.널기 > 0.9 && 하.널기 < 1.1, `널기 ≈ 0.2 kg × g × 0.5 = ${하.널기}`);
console.log('OK', s.map((x) => `${x.이름} ${x.하중.toFixed(1)} N · ${x.분}분`).join(' | '));
import { 목몫 } from './tshirt.mjs';
const m = 목몫(740);
assert(Math.abs(m.reduce((a, x) => a + x.몫, 0) - 1) < 1e-9, '몫 합 1');
assert.equal(m.filter((x) => x.굳힘).map((x) => x.이름).join(), '널기', '굳히는 단계는 널기 하나');
assert(목몫(950)[2].몫 > 목몫(400)[2].몫, '탈수 rpm 올리면 탈수 몫 커짐');
console.log('OK 목몫', m.map((x) => `${x.이름} ${(x.몫 * 100).toFixed(0)}%`).join(' · '));
