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
