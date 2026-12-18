import test from 'node:test';
import assert from 'node:assert/strict';
import { 값, Kc, 만들기, 맞춤, 돌리기 } from './clap.mjs';

const 평균 = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('r: 다 같은 위상 1 · 고르게 흩으면 0 근처', () => {
  const s = 만들기({ N: 100 });
  s.사람.forEach((p) => (p.θ = 1));
  assert.ok(Math.abs(맞춤(s).r - 1) < 1e-9);
  s.사람.forEach((p, i) => (p.θ = (2 * Math.PI * i) / 100));
  assert.ok(맞춤(s).r < 1e-9);
});
test('문턱: 1 모드 흩어짐은 K 위 · 2 모드 흩어짐은 K 아래 (K_c = σ√(8/π))', () => {
  assert.ok(Kc(값.σ1) > 값.K && Kc(값.σ2) < 값.K);
});
const 기본 = 돌리기({}, 30);
test('처음엔 와르르(r 낮음) → 박을 두 배로 늦춘 뒤 혼자 맞춰짐(r > 0.8)', () => {
  assert.ok(평균(기본.기록.filter((x) => x.t > 1 && x.t < 5).map((x) => x.r)) < 0.25);
  assert.ok(기본.기록.some((x) => x.모드 === 2 && x.r > 0.8));
});
test('맞춘 뒤 박 간격 약 2배 (Néda 2000)', () => {
  const 비 = 기본.간격[2] / 기본.간격[1];
  assert.ok(비 > 1.7 && 비 < 2.2, `비 ${비}`);
  assert.ok(Math.abs(기본.간격[1] - 1 / 값.빠르기1) < 0.02);
});
test('맞추면 평균 소리 세기가 내려감 (Néda 그림 1d·e)', () => {
  const 앞 = 평균(기본.기록.filter((x) => x.모드 === 1).map((x) => x.세기));
  const 맞음 = 평균(기본.기록.filter((x) => x.모드 === 2 && x.r > 0.7).map((x) => x.세기));
  assert.ok(맞음 < 앞 * 0.7, `${맞음} / ${앞}`);
});
test('«더 크게!» 를 누르면 맞춤이 일찍 무너짐', () => {
  const 무너짐 = (R) => R.바뀜.find((b) => b.모드 === 1)?.t ?? Infinity;
  assert.ok(무너짐(돌리기({}, 40, { 더크게때: [10, 10.5, 11] })) < 무너짐(돌리기({}, 40)) - 5);
});
test('고집쟁이 절반 넘으면 못 맞춤', () => {
  const R = 돌리기({ 고집: 120 }, 30);
  assert.ok(Math.max(...R.기록.map((x) => x.r)) < 0.5);
});
test('같은 씨 → 같은 결과', () => {
  assert.deepEqual(돌리기({ N: 50 }, 8).기록, 돌리기({ N: 50 }, 8).기록);
});
test('틀린 판 1a — 한 모드만이면 30 초 내내 못 맞춤(r 최대 < 0.3) · 두 모드면 맞춤', () => {
  const 한 = 돌리기({ 한모드: true }, 30);
  const 최대 = Math.max(...한.기록.map((x) => x.r)), 둘최대 = Math.max(...기본.기록.map((x) => x.r));
  console.log('OK 한 모드만', { 한모드r최대: +최대.toFixed(2), 두모드r최대: +둘최대.toFixed(2), 바뀜: 한.바뀜.length });
  assert.ok(최대 < 0.3 && 한.바뀜.length === 0 && 둘최대 > 0.8);
});
test('듣는거리: 0 은 평균장 그대로 · 이웃만 들으면(1 칸) 전체가 덜 맞고 · 넓힐수록(3 칸) 평균장 쪽', () => {
  const 최대 = (R) => Math.max(...R.기록.map((x) => x.r));
  assert.deepEqual(돌리기({ 듣는거리: 0 }, 30).기록, 기본.기록);
  const r1 = 최대(돌리기({ 듣는거리: 1 }, 30)), r3 = 최대(돌리기({ 듣는거리: 3 }, 30)), r0 = 최대(기본);
  assert.ok(r1 < 0.5 && r1 < r3 && r3 > 0.7 && r3 <= r0 + 0.05, `${r1} ${r3} ${r0}`);
});
test('듣는거리 1: 이웃 무리 안은 전체보다 잘 맞음 (가까운 사람끼리 먼저)', () => {
  const R = 돌리기({ 듣는거리: 1 }, 12), s = R.s;
  let 무리 = 0;
  for (const [i, a] of s.이웃.entries()) {
    let c = Math.cos(s.사람[i].θ), d = Math.sin(s.사람[i].θ);
    for (const j of a) { c += Math.cos(s.사람[j].θ); d += Math.sin(s.사람[j].θ); }
    무리 += Math.hypot(c, d) / (a.length + 1);
  }
  무리 /= s.사람.length;
  assert.ok(무리 > 맞춤(s).r + 0.2, `무리 ${무리} 전체 ${맞춤(s).r}`);
});
