import test from 'node:test';
import assert from 'node:assert/strict';
import { 만들기, 흔들기, 분리, 붓기, 돌리기, 조각들, 반폭 } from './shake.mjs';

const 평균 = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const 씨들 = [1, 2, 3, 4, 5, 6];

test('담기: 겹침 없음 · 그릇 안 · 큰 알은 처음에 아래쪽(분리 < 1)', () => {
  const s = 만들기({ 씨: 1 });
  const 조 = s.알.flatMap((a) => 조각들(a).map(([x, y]) => ({ x, y, r: a.r, a })));
  for (const p of 조) assert.ok(p.y >= p.r - 0.01 && Math.abs(p.x) <= 반폭(s, p.y) - p.r + 0.01);
  for (let i = 0; i < 조.length; i++) for (let j = i + 1; j < 조.length; j++) if (조[i].a !== 조[j].a) assert.ok(Math.hypot(조[i].x - 조[j].x, 조[i].y - 조[j].y) >= 조[i].r + 조[j].r - 0.02);
  assert.ok(분리(s) < 1);
});
test('Γ < 1 이면 아무 일 없음 (더미가 통째로 같이 움직임)', () => {
  const s = 만들기({ 씨: 1 }), 앞 = JSON.stringify(s.알.map((a) => [a.x, a.y, a.θ]));
  for (let k = 0; k < 30; k++) 흔들기(s, 0.8);
  assert.equal(JSON.stringify(s.알.map((a) => [a.x, a.y, a.θ])), 앞);
});
const 곧음 = 씨들.map((씨) => 돌리기({ 씨 }, 150));
test('Γ > 1 곧은 벽: 큰 알이 오름 — 씨 6 개 모두 분리 > 1.5', () => {
  for (const R of 곧음) assert.ok(R.기록.at(-1).분리 > 1.5, R.기록.at(-1).분리);
});
test('붓기: 첫 그릇에 큰 알이 몰림 · 마지막 그릇엔 없음', () => {
  for (const R of 곧음) { const b = 붓기(R.s); assert.ok(b[0].큰 >= 4 && b[4].큰 === 0, JSON.stringify(b)); }
});
test('벽 벌리면 뒤집힘: 큰 알이 아래로 (씨 6 개 모두 분리 < 1)', () => {
  for (const 씨 of 씨들) { const R = 돌리기({ 씨, 벌린벽: true }, 240); assert.ok(R.기록.at(-1).분리 < 1, R.기록.at(-1).분리); }
});
test('길쭉 알은 서야 오름: 눕혀 두면 평균이 낮음 (Gajjar 2021)', () => {
  const 섬 = 평균(곧음.map((R) => 분리(R.s, '길쭉'))), 눕 = 평균(씨들.map((씨) => 분리(돌리기({ 씨, 눕힘: true }, 150).s, '길쭉')));
  assert.ok(눕 < 섬 - 0.8, `눕 ${눕} 섬 ${섬}`);
});
test('공기 있음: 무거운 큰 알이 가벼운 것보다 일찍 오름 · 공기 빼면 무게 차이 없음', () => {
  const 서른번 = (o) => 평균(씨들.map((씨) => 돌리기({ ...o, 씨 }, 30).기록.at(-1).분리));
  assert.ok(서른번({ 큰무게: [2.5] }) > 서른번({ 큰무게: [0.4] }) + 0.2);
  assert.equal(서른번({ 큰무게: [2.5], 공기: false }), 서른번({ 큰무게: [0.4], 공기: false }));
});
test('같은 씨 → 같은 결과', () => {
  assert.deepEqual(돌리기({ 씨: 7 }, 20).기록, 돌리기({ 씨: 7 }, 20).기록);
});
