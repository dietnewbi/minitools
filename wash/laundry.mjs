// 빨래 섞음 — 상의 · 하의 · 양말을 정량 랜덤으로 통돌이에 넣고 돌려 투명 통 속 배치를 본다.
// 사용자 12-18 «재질보단 상의 하의 양말(여기선 이게포인트) 빨래 정량을 랜덤으로 놓고 돌려서 투명한 세탁기에 빨래들이 어떻게 랜덤배치된느지» · «수영복 같이 통돌이만 쓰는경우».
// 근거 = trunk_wash.md §12(TFT 4차): 1회 빨래 ≈ 3.4 kg [C 유럽 · 일본 3.3 · NZ 3.39] · 마른 무게 티 125–250 g · 청바지 0.5–0.6 kg · 양말 한 켤레 27–65 g [C-weak].
// 구성 비율(상의 : 하의 : 양말)은 공개 조사 없음 [G] → «하루 한 벌» 을 무게가 찰 때까지 쌓는 틀 [I · §12].
// 2D 옆 단면이라 통 속 전부가 아니라 한 단면에 걸린 몫만 그림(단면몫) — 그림용. 1번: gh 검색 0건 → cloth.mjs(holocloth MIT 꼴) 위에 지음.
import { 천, 걸음, 장면, 통, 옮기기 } from './cloth.mjs';

/** 같은 씨앗 → 같은 짐(mulberry32). */
export function 난수(씨) { let a = 씨 >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 꼴(단위 정사각 안) — 바지: 허리 + 두 다리 · 양말: 발목 + 발(L 자) · 수영복: 몸판 + 가랑이로 좁아짐
const 바지 = (u, v) => (v < 0.3 && u > 0.12 && u < 0.88) || (v >= 0.3 && ((u > 0.12 && u < 0.46) || (u > 0.54 && u < 0.88)));
const 허리 = (u, v) => v < 0.08 && u > 0.12 && u < 0.88;
const 양말 = (u, v) => (u > 0.25 && u < 0.6 && v < 0.75) || (v >= 0.55 && v < 0.95 && u > 0.25);
const 발목 = (u, v) => v < 0.12 && u > 0.25 && u < 0.6;
const 폭 = (v) => (v < 0.7 ? 0.32 : 0.32 - (v - 0.7) * 0.8);
const 수영복 = (u, v) => Math.abs(u - 0.5) < 폭(v) && v > 0.05;
const 다리구멍 = (u, v) => v > 0.62 && Math.abs(Math.abs(u - 0.5) - 폭(v)) < 0.08;

/** 품목 — 마른 무게 범위(kg) · 그림 크기(단위 · 1 단위 ≈ 0.33 m, 젖어 접힌 꼴) · 꼴 · 늘음 재는 띠 · 격자 · 색. */
export const 품목 = {
  상의: { kg: [0.125, 0.25], 크기: 0.75, 격자: [13, 15], 색: 'rgba(205,215,232,0.92)' }, // 티 [C-weak · §10 125 g] · 꼴 = 면티 기본
  하의: { kg: [0.5, 0.6], 크기: 0.85, 꼴: 바지, 띠: 허리, 격자: [10, 20], 색: 'rgba(120,145,190,0.92)' }, // 청바지 [C-weak]
  양말: { kg: [0.027 / 2, 0.065 / 2], 크기: 0.32, 꼴: 양말, 띠: 발목, 격자: [7, 10], 색: 'rgba(235,190,90,0.97)' }, // 한 짝 = 한 켤레 ÷ 2 [C-weak]
  수영복: { kg: [0.1, 0.15], 크기: 0.6, 꼴: 수영복, 띠: 다리구멍, 격자: [11, 14], 색: 'rgba(40,120,150,0.92)' }, // 무게 [G]
};

/** 짐 만들기 — 모드 '섞음'(하루 한 벌을 목표 무게까지) · '수영복'(수영복 한 벌만). **순수.** */
export function 짐(씨 = 1, 모드 = '섞음', 목표kg = 3.4) {
  const r = 난수(씨), 고름 = (k) => { const [a, b] = 품목[k].kg; return +(a + (b - a) * r()).toFixed(3); }, 목록 = [];
  if (모드 === '수영복') { const w = 고름('수영복'); return { 목록: [{ 종류: '수영복', kg: w }], kg: w }; }
  let kg = 0;
  while (kg < 목표kg) { // 하루 한 벌 — 상의 1 · 하의는 이틀에 한 번(청바지는 여러 번 입고 빪 [I]) · 양말 한 켤레(두 짝)
    for (const k of ['상의', ...(r() < 0.5 ? ['하의'] : []), '양말', '양말']) { const w = 고름(k); 목록.push({ 종류: k, kg: w }); kg += w; }
  }
  return { 목록, kg: +kg.toFixed(2) };
}

/** 단면에 넣을 몫 — 2D 한 단면에 다 넣으면 통이 넘침 · 품목마다 개수 × 몫(반올림 · 적어도 1)만 랜덤으로 고름 → 비율 유지. **순수.** */
export function 단면(목록, 몫 = 0.35, 씨 = 7) {
  const r = 난수(씨), 종류별 = {}; 목록.forEach((i) => (종류별[i.종류] ||= []).push(i));
  return Object.values(종류별).flatMap((l) => l.map((i) => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(1, Math.round(l.length * 몫))).map((x) => x[1]));
}

/** 짐을 천들로 — 통 안 아무 데나 뿌림(겹침은 밀어내기가 풂). */
export function 넣기(목록, 씨 = 3) {
  const r = 난수(씨), 천들 = [];
  for (const it of 목록) {
    const p = 품목[it.종류], c = 천(p.크기, p.꼴, p.띠, p.격자);
    옮기기(c, 통[0] + 0.05 + r() * (통[2] - 통[0] - p.크기 - 0.1), 통[1] + 0.05 + r() * (통[3] - 통[1] - p.크기 - 0.1));
    c.종류 = it.종류; c.kg = it.kg; 천들.push(c);
  }
  return 천들;
}

/** 모든 천끼리 밀어내기 — 칸 해시(칸 = r). 돌려줌: 닿은 점 쌍 수. 같은 천 안은 안 밂(제약이 맡음). */
export function 모두밀기(천들, r = 0.03) {
  const 칸 = new Map(), 키 = (gx, gy) => gx * 73856093 ^ gy * 19349663;
  천들.forEach((c, k) => { for (let i = 0; i < c.n; i++) { const h = 키(Math.floor(c.p[2 * i] / r), Math.floor(c.p[2 * i + 1] / r)); let l = 칸.get(h); if (!l) 칸.set(h, (l = [])); l.push(k, i); } });
  let 닿음 = 0; const r2 = r * r;
  천들.forEach((c, k) => {
    for (let i = 0; i < c.n; i++) {
      const gx = Math.floor(c.p[2 * i] / r), gy = Math.floor(c.p[2 * i + 1] / r);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const l = 칸.get(키(gx + dx, gy + dy)); if (!l) continue;
        for (let m = 0; m < l.length; m += 2) {
          const k2 = l[m], j = l[m + 1]; if (k2 <= k) continue; const d = 천들[k2];
          const ex = d.p[2 * j] - c.p[2 * i], ey = d.p[2 * j + 1] - c.p[2 * i + 1], d2 = ex * ex + ey * ey;
          if (d2 >= r2 || d2 < 1e-12) continue;
          const s = Math.sqrt(d2), q = (r - s) / s / 2; 닿음++;
          c.p[2 * i] -= ex * q; c.p[2 * i + 1] -= ey * q; d.p[2 * j] += ex * q; d.p[2 * j + 1] += ey * q;
        }
      }
    }
  });
  return 닿음;
}

/** 한 걸음 — 밀고 나서 각자 물살 걸음(천 제약이 밀린 자리를 다시 고름 · 만든길 9). */
export function 돌림(천들, t) {
  const 닿음 = 모두밀기(천들), sc = 장면.세탁;
  for (const c of 천들) 걸음(c, sc.힘, t, { 강성: sc.강성, 벽: sc.벽 });
  return 닿음;
}

/** 배치 — 종류별 무게중심 깊이(0 = 통 위 · 1 = 바닥) 평균 · 벽 가까이(통 폭 10 % 안) 몫. **순수(읽기만).** */
export function 배치(천들) {
  const 깊 = {}, 벽 = {}, 수 = {}, W = 통[2] - 통[0], H = 통[3] - 통[1];
  for (const c of 천들) {
    let sx = 0, sy = 0; for (let i = 0; i < c.n; i++) { sx += c.p[2 * i]; sy += c.p[2 * i + 1]; }
    const x = sx / c.n, y = sy / c.n, k = c.종류;
    깊[k] = (깊[k] || 0) + (y - 통[1]) / H; 벽[k] = (벽[k] || 0) + (Math.min(x - 통[0], 통[2] - x) < 0.1 * W ? 1 : 0); 수[k] = (수[k] || 0) + 1;
  }
  const o = {}; for (const k in 수) o[k] = { 수: 수[k], 깊이: +(깊[k] / 수[k]).toFixed(2), 벽몫: +(벽[k] / 수[k]).toFixed(2) };
  return o;
}

/** 탈수 시작 — 빌드업 2번(trunk_buildup.md). 통이 빨라지는 동안(τ = 0 → 1) 천이 벽으로 밀리고, 벽을 타고 오르는 물이 가벼운 천을 끌어 올림 →
 *  통 테두리를 넘으면 안통 · 바깥통 틈에 낌 [C LG: 가볍고 부피 큰 옷이 «float, be pushed over while the tub is spinning» · 양말은 넘어가면 꺼내기 어려움 · TFT §12].
 *  뜸 = (크기² / 무게)를 양말 = 1 로 — 무게에 비해 넓을수록 물에 잘 끌림 [I]. 오름 힘 ∝ 뜸 × ω²(τ²) × 남은 물(1 − τ) [I] · 바깥 힘 ∝ τ² · 거리 [C 꼴 ω²r]. 크기 계수는 그림용 [G]. */
export const 뜸 = Object.fromEntries(Object.entries(품목).map(([k, p]) => [k, (p.크기 ** 2 / ((p.kg[0] + p.kg[1]) / 2)) / (품목.양말.크기 ** 2 / ((품목.양말.kg[0] + 품목.양말.kg[1]) / 2))]));
export const 오름세기 = 14.2, 바깥세기 = 6, 틈폭 = 0.08;
/** 탈수 한 걸음 — τ(0~1) · 끼인 천은 그 자리에 멈춤. 돌려줌: 끼인 천 수. */
export function 탈수걸음(천들, τ) {
  모두밀기(천들);
  const 가운데 = (통[0] + 통[2]) / 2, R = (통[2] - 통[0]) / 2, 물 = Math.max(0, 1 - τ), 벽 = [통[0], 통[1] - 0.2, 통[2], 통[3]];
  for (const c of 천들) {
    if (c.끼임) continue;
    const f = 뜸[c.종류] || 1;
    걸음(c, (i, x, y) => {
      const d = (x - 가운데) / R, 벽쪽 = Math.abs(d) > 0.85;
      return [바깥세기 * τ * τ * d, 0.6 - (벽쪽 ? 오름세기 * f * τ * τ * 물 : 0)];
    }, τ, { 강성: 0.6, 벽 });
    let 넘음 = false;
    for (let i = 0; i < c.n; i++) { // 테두리 위는 벽 틈(폭 틈폭)만 — 가운데는 테두리에서 막힘
      const x = c.p[2 * i], y = c.p[2 * i + 1];
      if (y < 통[1]) { if (Math.min(x - 통[0], 통[2] - x) > 틈폭) c.p[2 * i + 1] = 통[1]; else if (y < 통[1] - 0.05) 넘음 = true; }
    }
    if (넘음) { c.끼임 = true; c.고정.fill(1); }
  }
  return 천들.filter((c) => c.끼임).length;
}
/** 짐 하나를 세탁 n 걸음 → 탈수 m 걸음 돌려 종류별 끼인 수. **순수**(같은 씨 → 같은 결과). */
export function 틈끼임(씨 = 1, 세탁걸음 = 300, 탈수걸음수 = 600) {
  const 전체 = 짐(씨), 천들 = 넣기(단면(전체.목록, 0.35, 씨 + 6), 씨 + 2);
  for (let s = 0; s < 세탁걸음; s++) 돌림(천들, s / 60);
  for (let s = 0; s < 탈수걸음수; s++) 탈수걸음(천들, s / 탈수걸음수);
  const o = {}; for (const c of 천들) { o[c.종류] ||= { 수: 0, 끼임: 0 }; o[c.종류].수++; if (c.끼임) o[c.종류].끼임++; }
  return o;
}
