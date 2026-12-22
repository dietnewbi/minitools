// 2D 스케치 시험 — 화면 숫자가 laundry.mjs 양말자리 반환 값과 같은지 · 화면 글 영어 · 북미 단위
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { 짐, 양말자리 } from './laundry.mjs';
import { 받아적기, 입히기, 숫자, 걸음수 } from './sketch.mjs';
for (const 씨 of [1, 4, 12]) {
  const o = 받아적기(씨), 참 = 양말자리(씨), 끝 = o.자리[걸음수];
  참.양말.forEach((x, i) => {
    assert.equal(+o.쌓임[i][걸음수].toFixed(3), x.마찰, `씨 ${씨} 짝 ${x.짝} 걸음마다 센 문지름의 끝 = 반환 값`);
    assert.equal(o.양말[i].자리배, x.자리배);
  });
  참.천들.forEach((c, k) => assert.deepStrictEqual(끝[k], Float32Array.from(c.p), `씨 ${씨} 천 ${k} 끝 자리가 같음`));
  o.꼴.forEach((f, k) => { const 옮 = 입히기(f.uv, 끝[k]); assert.equal(f.uv.length * 2, 끝[k].length); // 고운 윤곽도 계산 자리에서 안 벗어남
    f.uv.forEach((a, i) => { const [x, y] = 옮(a); assert(Math.hypot(x - 끝[k][2 * i], y - 끝[k][2 * i + 1]) < 0.05, `씨 ${씨} 천 ${k} 점 ${i} 윤곽이 천에서 벗어남`); }); });
  const 센 = 참.양말.reduce((a, x) => (x.마찰 > a.마찰 ? x : a));
  assert.equal(숫자(o, 0)[0], `${(짐(씨).kg * 2.20462).toFixed(1)} lb`);
  assert.equal(숫자(o, 2)[0], 센.마찰.toFixed(2)); assert.equal(숫자(o, 3)[0], `${센.자리배.toFixed(2)}x`);
  const 발 = o.양말.map((x) => x.발가락), 다 = o.양말.map((x) => x.다리);
  assert(Math.max(...발) - Math.min(...발) <= 2 && Math.max(...다) - Math.min(...다) > 50, `발가락은 거의 같고 다리만 갈림 ${발} / ${다}`);
  assert.equal(숫자(o, 4)[0], `${Math.max(...다) - Math.min(...다)} wears`);
  for (let i = 0; i < 5; i++) assert(!/[가-힣]|NaN|undefined|°C|\d (kg|km|cm|m|L)\b/.test(숫자(o, i).join(' ')), 숫자(o, i).join(' '));
  console.log('OK 스케치 숫자', 씨, [0, 1, 2, 3, 4].map((i) => 숫자(o, i)[0]).join(' · '));
}
const 글 = readFileSync(new URL('./sketch.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
assert(!/[가-힣]/.test(글.replace(/<script[\s\S]*?<\/script>/g, '')), '화면 글 영어만');
assert(!/[가-힣]/.test((글.match(/const LINES = \[[\s\S]*?\];/) || ['없음'])[0]), '장면 글 영어만');
