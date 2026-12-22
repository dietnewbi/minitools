// 양말 세탁 2D 스케치의 숫자 — laundry.mjs 양말자리(씨) 와 똑같은 짐 · 똑같은 걸음을 돌리며 걸음마다 자리만 받아 적음. 새 물리 없음.
// 화면 = sketch.html · 시험 = sketch.test.mjs(끝 값이 양말자리 반환 값과 같은지).
import { 짐, 단면, 넣기, 돌림, 양말자리, 품목 } from './laundry.mjs';
import { 통, 날개, 안 } from './cloth.mjs';
import { 수명 } from '../sock/life.mjs';

export const 걸음수 = 600, 데움 = 120; // 양말자리 기본값과 같음
const 파운드 = 2.20462, 피트 = 0.33 / 0.3048; // 1 단위 ≈ 0.33 m(cloth.mjs 통)

/** 천 점마다 펴 놓았을 때 자리 (u, v) — cloth.mjs 천() 과 같은 차례. */
function 편자리(종류) {
  const p = 품목[종류], 꼴 = p.꼴 || 안, [열, 행] = p.격자, o = [];
  for (let y = 0; y < 행; y++) for (let x = 0; x < 열; x++) if (꼴(x / (열 - 1), y / (행 - 1))) o.push([x / (열 - 1), y / (행 - 1)]);
  return o;
}

/** 편 그림의 점들을 지금 천 자리로 옮김 — 천 점 전체에 맞춘 기울임(최소제곱) + 가까운 점의 남은 구겨짐. 자리는 계산이 정하고 윤곽만 고움. **순수.** */
export function 입히기(uv, p) {
  const n = uv.length; let mu = 0, mv = 0, mx = 0, my = 0, uu = 0, u_v = 0, vv = 0, ux = 0, vx = 0, uy = 0, vy = 0;
  uv.forEach(([u, v], i) => { mu += u / n; mv += v / n; mx += p[2 * i] / n; my += p[2 * i + 1] / n; });
  uv.forEach(([u, v], i) => { const a = u - mu, b = v - mv, x = p[2 * i] - mx, y = p[2 * i + 1] - my; uu += a * a; u_v += a * b; vv += b * b; ux += a * x; vx += b * x; uy += a * y; vy += b * y; });
  const d = uu * vv - u_v * u_v, A = (vv * ux - u_v * vx) / d, B = (uu * vx - u_v * ux) / d, C = (vv * uy - u_v * vy) / d, E = (uu * vy - u_v * uy) / d;
  const 곧 = (u, v) => [mx + A * (u - mu) + B * (v - mv), my + C * (u - mu) + E * (v - mv)], 남 = uv.map(([u, v], i) => { const q = 곧(u, v); return [p[2 * i] - q[0], p[2 * i + 1] - q[1]]; });
  return ([u, v]) => { const q = 곧(u, v); let w = 0, x = 0, y = 0; uv.forEach(([a, b], i) => { const k = 1 / ((u - a) ** 2 + (v - b) ** 2 + 0.004) ** 2; w += k; x += k * 남[i][0]; y += k * 남[i][1]; }); return [q[0] + x / w, q[1] + y / w]; };
}

/** 한 짐을 돌리며 걸음마다 받아 적음. **순수**(같은 씨 → 같은 결과). */
export function 받아적기(씨 = 1) {
  const 전체 = 짐(씨), 천들 = 넣기(단면(전체.목록, 0.35, 씨 + 6), 씨 + 2), 값 = 양말자리(씨).양말;
  const 양 = 천들.filter((c) => c.종류 === '양말'), 자리 = [천들.map((c) => Float32Array.from(c.p))], 쌓임 = 양.map(() => new Float64Array(걸음수 + 1));
  const 주인 = 값.reduce((a, x, i) => (x.마찰 > 값[a].마찰 ? i : a), 0), 주 = 천들.indexOf(양[주인]), 닿은점 = [[]], 상대 = [new Map()]; // 상대 = 걸음마다 우리 양말이 닿은 천 번호(날개 = -1) → 점 수. 벽은 문지름 셈에 없어서 안 적음
  for (let s = 0; s < 걸음수; s++) {
    const h = 천들[주], 점 = [], 누구 = new Map(), r2 = 0.03 ** 2; // 문지름 표시 자리(그림용): 밀기 전 다른 천 점이 0.03 안 — 숫자는 아래 c.닿음 이 셈
    const 가까움 = (x, y) => 천들.filter((d, m) => { if (d !== h) for (let j = 0; j < d.n; j++) if ((d.p[2 * j] - x) ** 2 + (d.p[2 * j + 1] - y) ** 2 < r2) { 누구.set(m, (누구.get(m) || 0) + 1); return true; } return false; }).length > 0;
    for (let i = 0; i < h.n; i++) if (가까움(h.p[2 * i], h.p[2 * i + 1])) 점.push(i);
    const 앞 = 양.map((c) => c.닿음 || 0);
    돌림(천들, s / 60);
    양.forEach((c, k) => {
      let n = 0;
      if (s >= 데움) {
        n = (c.닿음 || 0) - 앞[k];
        if (날개(s / 60)) for (let i = 0; i < c.n; i++) if (c.p[2 * i + 1] > 통[3] - 0.03) { n++; if (k === 주인) { 누구.set(-1, (누구.get(-1) || 0) + 1); if (!점.includes(i)) 점.push(i); } }
      }
      쌓임[k][s + 1] = 쌓임[k][s] + n;
    });
    닿은점.push(점); 상대.push(누구); 자리.push(천들.map((c) => Float32Array.from(c.p)));
  }
  쌓임.forEach((l, k) => l.forEach((v, s) => (l[s] = v / (양[k].n * (걸음수 - 데움)))));
  const 가운데 = (s, k) => { const p = 자리[s][k]; let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } return [2 * x / p.length, 2 * y / p.length]; };
  const 길 = [가운데(0, 주)], 간길 = [0];
  for (let s = 1; s <= 걸음수; s++) { 길.push(가운데(s, 주)); 간길.push(간길[s - 1] + Math.hypot(길[s][0] - 길[s - 1][0], 길[s][1] - 길[s - 1][1]) * 피트); }
  let 절정 = 데움 + 30; for (let s = 절정; s < 걸음수 - 30; s++) if (닿은점[s].length > 닿은점[절정].length) 절정 = s;
  const 양말 = 값.map((x) => { const m = 수명('보통', 1500, 50, 1, undefined, undefined, undefined, undefined, undefined, x.자리배); return { ...x, 발가락: m.발가락.날, 다리: m.다리.날 }; });
  return { 씨, 파운드: 전체.kg * 파운드, 전체수: 전체.목록.length, 양말, 주인, 주, 자리, 쌓임, 닿은점, 상대, 길, 간길, 절정, 꼴: 천들.map((c) => ({ 종류: c.종류, uv: 편자리(c.종류) })) };
}

/** 짐에서 가장 덜 문질린 짝. */
export const 약한짝 = (o) => o.양말.reduce((a, x) => (x.자리배 < a.자리배 ? x : a));

/** 화면에 뜨는 숫자 — 장면(0~4)마다 [숫자, 뜻]. s = 지금 걸음(장면 1 · 2 만 씀). */
export function 숫자(o, 장면, s = 걸음수) {
  const 센 = o.양말[o.주인], 약 = 약한짝(o);
  return [
    () => [`${o.파운드.toFixed(1)} lb`, `in this load, ${o.꼴.length} of ${o.전체수} pieces drawn`],
    () => [`${o.간길[s].toFixed(1)} ft`, `our sock traveled in ${(s / 60).toFixed(1)} seconds`],
    () => [(s === 걸음수 ? 센.마찰 : o.쌓임[o.주인][s]).toFixed(2), 'rub score (touches per spot, per step)'],
    () => [`${센.자리배.toFixed(2)}x`, 'the rub of an average sock in this load'],
    () => [`${(약.다리 - 센.다리).toLocaleString('en-US')} wears`, 'between the two leg holes'],
  ][장면]();
}
