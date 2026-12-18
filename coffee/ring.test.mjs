import test from 'node:test';
import assert from 'node:assert/strict';
import { λ, 마르기, 테두리몫, 첫각, 속도표 } from './ring.mjs';

test('λ: 납작 0.5 · 90° 0 (arXiv cond-mat/0505651)', () => {
  assert.ok(Math.abs(λ(0) - 0.5) < 1e-9);
  assert.ok(Math.abs(λ(Math.PI / 2)) < 1e-9);
});
test('흐름은 바깥으로', () => {
  const { 표 } = 속도표(1, 첫각(60));
  assert.ok(표.slice(1).every((v) => v > 0));
});
test('둥근 알갱이 · 유리 → 테두리 몫 높음 (Deegan ~90 %)', () => {
  const m = 테두리몫(마르기({}));
  assert.ok(m > 0.7, `몫 ${m}`);
});
test('바닥 붙음 → 테두리 몫 약 90 % · 0 이면 옛 0.97 (만든길 칸 4)', () => {
  const m = 테두리몫(마르기({})), 옛 = 테두리몫(마르기({ 붙음: 0 }));
  assert.ok(m > 0.85 && m < 0.95, `몫 ${m}`);
  assert.ok(옛 > 0.95, `옛 ${옛}`);
});
test('길쭉 알갱이 → 고르게 (Yunker 2011)', () => {
  const m = 테두리몫(마르기({ 길쭉: true }));
  assert.ok(m < 0.4, `몫 ${m}`);
});
test('붙었다 미끄러짐 → 고리 둘 이상', () => {
  assert.ok(마르기({ 미끄럼: true }).고리.length >= 2);
});
test('생나무 → 결 방향 타원', () => {
  const r = 마르기({ 바닥키: 'raw', n: 800 });
  const 가로 = Math.max(...r.자리.map((p) => Math.abs(p.x))), 세로 = Math.max(...r.자리.map((p) => Math.abs(p.y)));
  assert.ok(가로 / 세로 > 1.3);
});
test('같은 씨 → 같은 결과', () => {
  assert.deepEqual(마르기({ n: 200 }).자리, 마르기({ n: 200 }).자리);
});
