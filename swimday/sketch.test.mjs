// 한 달 2D 스케치 시험 — 화면 숫자 = 원래 계산 값 · 화면 글 영어 · 북미 단위 · 달러 없음
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { 한달, 수영날배 } from './swimday.mjs';
import { 수명, 현실배율 } from '../sock/life.mjs';
import { 수영복힘, 수모힘, 수영복끝 } from '../wash/wash.mjs';
import { 받아적기, 숫자, 퍼센트, 남은날, 수영날, 날수 } from './sketch.mjs';

const o = 받아적기(), 참 = Object.fromEntries(한달().map((x) => [x.이름, x]));
const 양 = 수명('보통', 1500, 1500, 현실배율('보통') * (1 + 3 / 7 * (수영날배 - 1))).발가락;
assert.equal(양.날, 참.양말.날, '같은 배로 부름: 구멍 날이 한달() 과 같음');
for (let d = 0; d <= 날수; d++) assert.equal(o.양말[d], 양.곡선[d][1], `양말 ${d} 일`);
const 번 = Array.from({ length: 날수 }, (_, i) => i + 1).filter(수영날).length;
assert.equal(번, 13); assert.equal(o.번[날수], 번);
assert.equal(o.수영복[날수], (1 - 수영복힘(번)) / 수영복끝); assert.equal(o.수모[날수], (1 - 수모힘(번)) / 수영복끝);
for (const [힘, k] of [[수영복힘, '수영복'], [수모힘, '수모']]) { const n = 참[k].번; assert((1 - 힘(n)) / 수영복끝 >= 1 && (1 - 힘(n - 1)) / 수영복끝 < 1, `${k} 는 한달() 의 ${n} 번에 100 %`); }
for (const k of ['양말', '수영복', '수모']) { assert.equal(남은날(o, k), 참[k].날 - 날수); for (let d = 1; d <= 날수; d++) assert(o[k][d] >= o[k][d - 1], `${k} 는 되돌아가지 않음`); }
for (let d = 1; d <= 날수; d++) if (!수영날(d)) assert.equal(o.수영복[d], o.수영복[d - 1], '수영 안 한 날 수영복은 그대로');
assert.deepStrictEqual([0, 1, 2, 3, 4].map((i) => 숫자(o, i)[0]), ['7.8 miles', `${번} swims`, 퍼센트(양.곡선[날수][1]), `${(o.양말[날수] / o.뒤[날수]).toFixed(1)}x`, `${한달()[0].날 - 날수} days`]);
assert.equal(한달()[0].이름, '양말', '먼저 사는 것 = 양말');
for (let i = 0; i < 5; i++) assert(!/[가-힣]|NaN|undefined|°C|\d (kg|km|cm|m|L)\b/.test(숫자(o, i).join(' ')), 숫자(o, i).join(' '));
const 글 = readFileSync(new URL('./sketch.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
assert(!/[가-힣]/.test(글.replace(/<script[\s\S]*?<\/script>/g, '')), '화면 글 영어만');
assert(!/[가-힣]/.test((글.match(/const LINES = \[[\s\S]*?\];/) || ['없음'])[0]), '장면 글 영어만');
assert(!/\$\d/.test(글), '달러 값 없음(swimday.mjs 에 없음)');
console.log('OK 한 달 스케치', [0, 1, 2, 3, 4].map((i) => 숫자(o, i)[0]).join(' · '), '| 수영복', 퍼센트(o.수영복[날수]), '수모', 퍼센트(o.수모[날수]));
