// node gift/gift.test.mjs — 합격선 = game/data/game/tft/답/9a76f734.md 2 · 3 · 4번
import assert from 'node:assert/strict';
import * as G from './gift.mjs';
const 가깝 = (이름, 값, 목표, 몫) => { assert.ok(Math.abs(값 / 목표 - 1) <= 몫, `${이름} ${값} ≠ ${목표}`); console.log(`ok ${이름} ${+값.toPrecision(5)}`); };

가깝('초당 집', G.초당집, 822.6, 0.001);
가깝('초당 선물', G.초당선물, 3387, 0.001);
가깝('집 간격 m', G.집간격, 1276, 0.01);
가깝('떨군 선물 끝 속도 m/s', G.끝속도, 19.5, 0.02);
가깝('300 m 낙하 적분', G.낙하속도(300), G.끝속도, 0.02);
가깝('던진 선물 TNT t', G.선물TNT, 132, 0.02);
가깝('5 psi 반지름 m', G.무너짐m, 200, 0.02);
가깝('썰매 1 m TNT t', G.썰매TNT, 646, 0.02);
가깝('공기 데움 °C', G.데움(), 61, 0.02);
가깝('달까지 분', G.달까지분, 6.1, 0.02);
가깝('99 % 뺀 속도 km/s', G.빼기(0.01).속도 / 1000, 105, 0.02);
가깝('99 % 뺀 데움 °C', G.빼기(0.01).데움, 0.061, 0.02);
assert.ok(G.음속집 >= 9 && G.음속집 <= 11, `음속 아래 집 ${G.음속집}`);
assert.ok(G.빼기(1e-7).음속배 < 1, '막대 끝은 소리보다 느림');

// 폭풍: 계속 커지고, 이음매에서 안 튐, 음속보다 안 느림
for (let t = 0.001, 앞 = 0; t < 1; t += 0.001) { const r = G.폭풍m(t); assert.ok(r > 앞 && (t < 0.002 || (r - 앞) / 0.001 > 330), `폭풍 ${t}`); 앞 = r; }
가깝('원통 폭풍 — 4배 시간에 2배', G.길폭풍m(0.04) / G.길폭풍m(0.01), 2, 1e-9);

// 쏟기: 개수 보존 · 땅 아래로 안 뚫음 · 한 자리 하나 · 같은 씨 같은 판 · 지붕에서 굴러 내림
const a = G.쏟기(), b = G.쏟기();
assert.equal(a.들.length, 3387); assert.deepEqual(a.들[1234], b.들[1234]);
const 찬 = new Set();
for (const x of a.들) {
  assert.ok(x.y1 <= G.동네.땅(x.r) + 1e-6 && x.x1 > -2 && x.x1 < 322);
  const k = `${x.r}:${x.c}:${x.y1.toFixed(2)}`; assert.ok(!찬.has(k), '두 상자가 한 자리'); 찬.add(k);
  const 끝 = G.자리(x, 99); assert.ok(Math.abs(끝[1] - x.y1) < 1e-6 && Math.abs(끝[0] - x.x1) < 1e-6);
}
const 떠 = Math.max(...Array.from({ length: 60 }, (_, i) => a.들.filter((x) => x.t0 <= i / 15 && i / 15 < x.닿).length));
const 구름 = a.들.filter((x) => x.구름 > 0.1).length;
assert.ok(a.들.some((x) => x.t0 < 0 && x.닿 > 0), '첫 장면에 이미 떨어지는 상자'); assert.ok(구름 > 100);
console.log(`ok 쏟기 3387 · 한때 떠 있음 ${떠} · 구른 상자 ${구름} · 다 멈춤 ${a.끝.toFixed(2)} s · 은하 밖 ${(G.은하밖년 / 1e6).toFixed(1)}백만 년`);
