// swimday.mjs 시험 — 날 순서로 정렬 · 수영 자주 갈수록 수영복 · 수모만 빨리 · 양말은 그대로 · 염소 진하면 수영복만 당겨짐.
import assert from 'node:assert';
import { 한달 } from './swimday.mjs';

const 날 = (o, 이름) => 한달(o).find((x) => x.이름 === 이름).날;
const a = 한달();
assert.deepEqual(a.map((x) => x.날), [...a.map((x) => x.날)].sort((p, q) => p - q), '날 순서');
assert(날({ 주수영: 5 }, '수영복') < 날({}, '수영복') && 날({ 주수영: 5 }, '수모') < 날({}, '수모'));
assert.equal(날({ 주수영: 5 }, '양말'), 날({}, '양말'), '양말은 수영 횟수와 무관');
assert(날({ 물: { ppm: 3, 온도: 27 } }, '수영복') < 날({}, '수영복'));
assert.equal(날({ 물: { ppm: 3, 온도: 27 } }, '수모'), 날({}, '수모'), '수모는 아직 물 배 안 받음(남은 칸)');
assert.equal(날({ 주수영: 0 }, '수영복'), Infinity);
console.log('OK swimday', a.map((x) => `${x.이름} ${x.날}`).join(' < '));
