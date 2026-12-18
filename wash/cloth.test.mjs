// cloth.mjs 시험 — 천 꼴 · 세 장면이 터지지 않고 · 목 립이 늘고 · 탈수 자세가 대각선인가.
import assert from 'node:assert';
import { 천, 돌리기, 안 } from './cloth.mjs';
const c = 천();
assert(!안(0.5, 0.05) && 안(0.5, 0.6) && 안(0.1, 0.15), '목 구멍 · 몸판 · 소매');
assert(c.립.length > 10, '목 립 제약 있음');
const 끝 = (r) => { const p = r.c.p; let L = [9, 0], R = [-9, 0]; for (let i = 0; i < r.c.n; i++) { if (p[2 * i] < L[0]) L = [p[2 * i], p[2 * i + 1]]; if (p[2 * i] > R[0]) R = [p[2 * i], p[2 * i + 1]]; } return { L, R }; };
const 결과 = {};
for (const k of ['세탁', '탈수', '널기']) {
  const r = 돌리기(k); 결과[k] = r;
  assert(r.c.p.every(Number.isFinite), `${k} 숫자 안 터짐`);
  assert(r.최대 > 0.01, `${k} 목 립이 늘어남`);
}
const w = 끝(결과.세탁); assert(w.L[0] >= -0.26 && w.R[0] <= 1.26, '세탁 — 통 안에 머묾');
const s = 끝(결과.탈수); assert(s.R[1] - s.L[1] > 0.1, '탈수 — 한쪽 소매 위 · 반대쪽 아래(대각선)');
assert(돌리기('널기', 240, 0.9).끝 < 결과.널기.끝, '덜 젖어 뻣뻣하면 덜 늘어남');
console.log('OK cloth', Object.entries(결과).map(([k, r]) => `${k} 최대 ${(r.최대 * 100).toFixed(1)}%`).join(' · '));

// 세탁 물살: 두 소용돌이(옆에서 본 토러스) — 옷이 소용돌이 하나를 따라 돎 · 한 바퀴 2.5–5 초(TFT §11 [I] 어림 목표)
import { 천 as 새천, 걸음 as 한걸음, 장면 as 장 } from './cloth.mjs';
{ const c = 새천(), sc = 장.세탁; let 누 = 0, 앞 = null, 쪽 = null;
  for (let s = 0; s < 60 * 30; s++) { 한걸음(c, sc.힘, s / 60, { 강성: sc.강성, 벽: sc.벽 }); let sx = 0, sy = 0; for (let i = 0; i < c.n; i++) { sx += c.p[2 * i]; sy += c.p[2 * i + 1]; }
    const x = sx / c.n, y = sy / c.n, cx = x < 0.5 ? 0.125 : 0.875, a = Math.atan2(y - 0.5, x - cx);
    if (앞 !== null && 쪽 === cx) { let d = a - 앞; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; 누 += Math.abs(d); } 앞 = a; 쪽 = cx; }
  const 초 = 30 / (누 / (2 * Math.PI));
  assert(초 >= 2.5 && 초 <= 5, `세탁 — 한 바퀴 ${초.toFixed(1)} 초(2.5–5)`);
  console.log('OK 세탁 돎 한 바퀴', 초.toFixed(1), '초'); }

// 다른 옷과 부딪힘: 두 천이 같은 물살에서 서로 밀어냄 — 닿은 점이 생기고, 밀어낸 뒤 거리 r 안 쌍이 줄어듦 · 날개 방향은 바뀜
import { 옮기기, 밀어내기, 날개방향, 날개, 립늘음 } from './cloth.mjs';
{ const a = 새천(), b = 옮기기(새천(0.6), 0.55, 0.5), sc = 장.세탁; let 합 = 0;
  let 립최 = 0;
  for (let s = 0; s < 900; s++) { 합 += 밀어내기(a, b); 한걸음(a, sc.힘, s / 60, { 강성: sc.강성, 벽: sc.벽 }); 한걸음(b, sc.힘, s / 60, { 강성: sc.강성, 벽: sc.벽 }); 립최 = Math.max(립최, 립늘음(a)); }
  assert(립최 < 0.3, `부딪혀도 목 립이 튀지 않음(혼자 23 % 안팎) ${(립최 * 100).toFixed(1)} %`);
  const 뒤 = 밀어내기(a, b), 또 = 밀어내기(a, b);
  assert(합 > 0, '세탁 — 두 옷이 부딪힘'); assert(또 <= 뒤, `밀어낸 뒤 닿음이 줄어듦 ${뒤} → ${또}`);
  const 방 = new Set(); for (let t = 0; t < 12; t += 0.25) 방.add(날개방향(t)); assert(방.size === 2, '날개 방향이 바뀜');
  assert(날개(0.5) === 1 && 날개(1.2) === 0 && 날개(2) === -1 && 날개(2.7) === 0, '날개 1 s 돎 · 0.5 s 쉼 · 반대 1 s · 0.5 s 쉼');
  console.log('OK 두 옷 부딪힘', 합, 뒤, '→', 또, '립최대', (립최 * 100).toFixed(1)); }

// 틀린 판 남김(칸 7 → 8 · 롱폼 전/후): 옛 물살은 바닥 구석에 뭉침 · 지금 물살은 통을 위아래로 돎
import { 옛물살 } from './cloth.mjs';
{ const 잼 = (f) => { const c = 새천(); const ys = []; for (let s = 0; s < 600; s++) { 한걸음(c, f, s / 60, { 강성: 0.6, 벽: 장.세탁.벽 }); if (s >= 120) { let sy = 0; for (let i = 0; i < c.n; i++) sy += c.p[2 * i + 1]; ys.push(sy / c.n); } }
    return { 폭: Math.max(...ys) - Math.min(...ys), 평균: ys.reduce((a, b) => a + b) / ys.length }; };
  const 옛 = 잼(옛물살), 새 = 잼(장.세탁.힘);
  assert(옛.폭 < 0.2 && 옛.평균 > 1.0, `옛 물살 — 바닥에 머묾(세로 폭 ${옛.폭.toFixed(2)} · 평균 ${옛.평균.toFixed(2)})`);
  assert(새.폭 > 0.5, `지금 물살 — 위아래로 돎(세로 폭 ${새.폭.toFixed(2)})`);
  console.log('OK 옛 물살 대 지금 — 세로 폭', 옛.폭.toFixed(2), '→', 새.폭.toFixed(2)); }
