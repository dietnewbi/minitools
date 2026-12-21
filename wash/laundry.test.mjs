// 빨래 섞음 시험 — 짐 정량 · 같은 씨앗 같은 짐 · 수영복 모드 · 돌려도 통 안 · 모두 밀기로 서로 덜 파고듦
import assert from 'node:assert';
import { 짐, 단면, 넣기, 돌림, 배치, 모두밀기 } from './laundry.mjs';
import { 통 } from './cloth.mjs';
const z = 짐(1); assert(z.kg >= 3.4 && z.kg < 4.3, `짐 ≈ 3.4 kg(§12) ${z.kg}`);
const 셈 = {}; z.목록.forEach((i) => (셈[i.종류] = (셈[i.종류] || 0) + 1));
assert(셈.양말 > 셈.상의 && 셈.양말 > (셈.하의 || 0), '양말이 개수로 가장 많음');
const 양kg = z.목록.filter((i) => i.종류 === '양말').reduce((a, i) => a + i.kg, 0) / z.kg;
assert(양kg > 0.03 && 양kg < 0.12, `양말 무게 몫 ${(양kg * 100).toFixed(1)} %(§12 5–8 % 어림)`);
assert.deepStrictEqual(짐(5), 짐(5), '같은 씨앗 같은 짐'); assert.notDeepStrictEqual(짐(5), 짐(6), '씨앗 바꾸면 다른 짐');
assert(짐(1, '수영복').목록.length === 1, '수영복 모드 = 한 벌');
const cs = 넣기(단면(z.목록)); let 첫 = 0, 끝 = 0;
for (let s = 0; s < 600; s++) { const k = 돌림(cs, s / 60); if (s === 0) 첫 = k; 끝 = k; }
for (const c of cs) for (let i = 0; i < c.n; i++) assert(c.p[2 * i] >= 통[0] - 1e-9 && c.p[2 * i] <= 통[2] + 1e-9 && c.p[2 * i + 1] >= 통[1] - 1e-9 && c.p[2 * i + 1] <= 통[3] + 1e-9, '통 안');
const 뒤 = 모두밀기(cs), 또 = 모두밀기(cs); assert(또 <= 뒤, `밀고 나면 닿음 안 늘어남 ${뒤} → ${또}`);
console.log('OK 빨래 섞음', z.kg, 'kg', JSON.stringify(셈), JSON.stringify(배치(cs)));
{ const 섞 = 단면(짐(9).목록), 셈2 = {}; 섞.forEach((i) => (셈2[i.종류] = (셈2[i.종류] || 0) + 1)); assert(셈2.상의 >= 1 && 셈2.양말 >= 1, '단면에 종류마다 적어도 하나'); }
// 탈수 틈 끼임(빌드업 2) — 양말이 가장 잘 뜸 · 12 짐에서 양말만 낌(청바지 · 티 0)
import { 뜸, 틈끼임 } from './laundry.mjs';
{ assert(뜸.양말 === 1 && 뜸.하의 < 뜸.상의 && 뜸.상의 < 1, `뜸 ${JSON.stringify(뜸)}`);
  const t = {}; for (let s = 1; s <= 12; s++) { const o = 틈끼임(s); for (const k in o) { t[k] ||= { 수: 0, 끼임: 0 }; t[k].수 += o[k].수; t[k].끼임 += o[k].끼임; } }
  assert(t.양말.끼임 >= 1 && t.양말.끼임 <= 0.2 * t.양말.수 && t.상의.끼임 === 0 && t.하의.끼임 === 0, `끼임 ${JSON.stringify(t)}`);
  console.log('OK 탈수 틈 끼임', JSON.stringify(t)); }
// 세계 합침(gal-cse6z) — 양말 자리 → 세탁 몫 → 양말 수명. 평균 1 · 짝끼리 갈림 · 같은 씨 같은 값 · 발가락은 거의 그대로 · 다리는 자리배 큰 짝이 먼저
import { 양말자리 } from './laundry.mjs';
import { 수명 } from '../sock/life.mjs';
{ const o = 양말자리(1), b = o.양말.map((x) => x.자리배), 평 = b.reduce((a, x) => a + x, 0) / b.length;
  assert(Math.abs(평 - 1) < 0.02 && Math.max(...b) > 1.3 && Math.min(...b) < 0.8, `자리배 평균 1 · 갈림 ${b}`);
  assert.deepStrictEqual(양말자리(1).양말, o.양말, '같은 씨 같은 자리');
  const 날 = (x) => 수명('보통', 1500, 50, 1, undefined, undefined, undefined, undefined, undefined, x), 약 = 날(Math.min(...b)), 셈 = 날(Math.max(...b)), 기 = 날(1), 그냥 = 수명();
  assert.deepStrictEqual(Object.fromEntries(Object.entries(기).map(([k, v]) => [k, v.날])), Object.fromEntries(Object.entries(그냥).map(([k, v]) => [k, v.날])), '자리배 1 = 전과 같음');
  assert(Math.abs(약.발가락.날 - 셈.발가락.날) <= 2 && 셈.다리.날 < 약.다리.날, `발가락 ${약.발가락.날}/${셈.발가락.날} · 다리 ${약.다리.날}/${셈.다리.날}`);
  console.log('OK 세계 합침', JSON.stringify(b), '다리', 약.다리.날, '→', 셈.다리.날); }
