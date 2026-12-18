// design.mjs 시험 — 순서 · 오가며 짜기 모양 · 합이 맞나, 틀린 값을 통과시키지 않나.
import assert from 'node:assert';
import { 구역, 실, 바늘, 줄별바늘, 합 } from './design.mjs';

assert.deepEqual(구역.map((z) => z.이름), ['고무단', '다리', '뒤꿈치', '발', '발가락', '발가락 잇기']);
for (const z of 구역) for (const s of z.실) assert(s in 실, `${z.이름} 의 실 ${s} 가 실 표에 없음`);
for (const v of Object.values(실)) assert.equal(Object.values(v.섞음).reduce((a, b) => a + b, 0), 100);

const 뒤 = 줄별바늘(구역[2]);
assert.equal(뒤.length, 56);
assert.equal(Math.min(...뒤), 바늘 / 6);            // 가장 좁을 때
assert.equal(뒤.at(-1), 바늘 / 2);                  // 다시 반 둘레로
assert(뒤.slice(0, 28).every((x, i, a) => i === 0 || x <= a[i - 1]), '앞 28줄은 좁아짐');
assert(뒤.slice(28).every((x, i, a) => i === 0 || x >= a[i - 1]), '뒤 28줄은 넓어짐');
assert.deepEqual(줄별바늘(구역[1]), Array(120).fill(바늘));
assert.equal(줄별바늘(구역[5]).length, 0);

// 거짓 양성: 틀린 구역은 합이 달라야 한다
const t = 합();
assert.equal(t.줄, 40 + 120 + 56 + 100 + 56);
assert.notEqual(합([{ ...구역[1], 줄: 119 }]).코, 합([구역[1]]).코);
console.log('OK', t);

// 기준 양말 코 밀도(TFT §14 [C]): 줄 ÷ 8 코스/cm — 크루 양말 길이 범위 안인지
import { 구역 as 구, 길이cm, 웨일cm, 코스cm, 두께mm, 바늘 as 바 } from './design.mjs';
const 길 = Object.fromEntries(구.filter((z) => z.줄).map((z) => [z.이름, 길이cm(z)]));
assert(바 / 웨일cm === 18 && 코스cm === 8 && 두께mm === 0.84, '기준 양말 108 ÷ 6 = 18 cm · 8 코스 · 0.84 mm');
assert(길.고무단 === 5 && 길.다리 === 15, `고무단 5 cm · 다리 15 cm — 크루 양말 목(발목 위 약 20 cm) · ${JSON.stringify(길)}`);
const 발길이 = 길.뒤꿈치 + 길.발 + 길.발가락;
assert(발길이 > 18 && 발길이 < 27, `안 신은 발 길이 ${발길이} cm — 발 27 cm 보다 짧고 늘어나 신김`);
console.log('OK 길이 cm', 길, '발', 발길이);
