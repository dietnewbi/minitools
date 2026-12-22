// 선물 폭격 계산 — 가짜 전제 하나(31시간에 9,180만 집)만 참, 나머지는 진짜 물리. 화면 숫자는 전부 여기서 나온다. 출처 = 고증.md
import { 난수 } from '../wash/laundry.mjs';

export const 전제 = { 초: 31 * 3600, 집: 91.8e6, 아이: 378e6, 속도: 1.05e6, kg: 1, 상자: 0.2, 상자Cd: 1.05, 썰매넓이: 4, 썰매Cd: 1 };
export const 자연 = { g: 9.81, 공기: 1.225, 음속: 340, 대기kg: 5.15e18, 비열: 1005, TNT: 4.184e9, 달: 3.844e8, 광속: 2.998e8, 은하탈출: 5.5e5 };
const P = 전제, N = 자연;

export const 초당집 = P.집 / P.초;
export const 초당선물 = P.아이 / P.초;
export const 집간격 = P.속도 / 초당집; // m

// 1 떨굼: 무게 = 항력이 되는 속도
export const 끝속도 = Math.sqrt((2 * P.kg * N.g) / (N.공기 * P.상자Cd * P.상자 ** 2));
export const 낙하속도 = (h, dt = 0.001) => { let v = 0, y = 0; while (y < h) { v += N.g * (1 - (v / 끝속도) ** 2) * dt; y += v * dt; } return v; };

// 2 던짐: 썰매 속도 그대로인 선물 하나
export const 선물J = 0.5 * P.kg * P.속도 ** 2;
export const 선물TNT = 선물J / N.TNT;
export const 무너짐m = 3.93 * (선물TNT * 1000) ** (1 / 3); // 5 psi 반지름 · 세제곱근 축척
const K = (선물J / N.공기) ** 0.2, 꺾임t = ((0.4 * K) / N.음속) ** (1 / 0.6);
export const 폭풍m = (t) => (t <= 0 ? 0 : t < 꺾임t ? K * t ** 0.4 : K * 꺾임t ** 0.4 + N.음속 * (t - 꺾임t)); // Sedov–Taylor 뒤 음속

// 3 썰매: 지나간 길 1 m 마다 쏟는 힘
export const 썰매항력 = (v = P.속도) => 0.5 * N.공기 * P.썰매Cd * P.썰매넓이 * v * v; // N = J/m
export const 썰매TNT = 썰매항력() / N.TNT;
export const 길폭풍m = (t) => (t <= 0 ? 0 : (썰매항력() / N.공기) ** 0.25 * Math.sqrt(t)); // 줄 폭발(원통)

// 4 데움: 31시간 낸 열이 공기에 고르게, 안 빠짐
export const 데움 = (몫 = 1) => { const v = P.속도 * Math.sqrt(몫); return (썰매항력(v) * v * P.초) / (N.대기kg * N.비열); };

// 5 빗나감
export const 달까지분 = N.달 / P.속도 / 60;
export const 은하밖년 = (25000 * N.광속) / Math.sqrt(P.속도 ** 2 - N.은하탈출 ** 2); // 해에서 원반 끝까지 약 25,000 광년

// 6 우는 아이 빼기: 남은 몫 → 남은 집끼리 멀어짐 → 속도 ∝ √몫
export const 빼기 = (몫) => ({ 집: P.집 * 몫, 속도: P.속도 * Math.sqrt(몫), 음속배: (P.속도 * Math.sqrt(몫)) / N.음속, 데움: 데움(몫) });
export const 음속집 = P.집 * (N.음속 / P.속도) ** 2;

// 1초치 선물이 한 동네에 — 떨어지고, 지붕에서 구르고, 쌓임. 시각 t 의 자리를 식으로 돌려주므로 되감기 가능.
// 그림 칸: 320×240, 1칸 = 0.15 m(집 기준). 상자는 크게 그림(5.5칸) — 고증.md 에 적음.
export const 동네 = { 칸m: 0.15, 폭: 320, 줄: 10, s: 5.5, 층: 4, 땅: (r) => 198 + r * 4, 집들: [[72, 2, 1], [180, 4, 1.2], [256, 1, 0.9]] };
export function 쏟기(n = Math.round(초당선물), 씨 = 7) {
  const { 폭, 줄, s, 층, 땅, 집들, 칸m } = 동네, r01 = 난수(씨), 열 = Math.floor(폭 / s);
  const 높이 = Array.from({ length: 줄 }, () => new Float32Array(열)), 지붕 = Array.from({ length: 줄 }, () => new Uint8Array(열));
  for (const [hx, r, k] of 집들) for (let i = 0; i < 열; i++) { const d = Math.abs((i + 0.5) * s - hx) / k; if (d < 29) { 높이[r][i] = (51 - (26 * d) / 29) * k; 지붕[r][i] = 1; } }
  const v0 = 끝속도 / 칸m, 위 = -10;
  const 들 = Array.from({ length: n }, (_, i) => {
    const 앞 = i < 40, r = Math.floor(r01() * 줄), c = Math.floor(r01() * 열), v = v0 * (0.92 + 0.16 * r01());
    return { r, c, v, t0: 앞 ? -1.1 + 2 * r01() : 1 + r01(), 꼴: Math.floor(r01() * 8), 흔: r01() - 0.5 };
  });
  들.sort((a, b) => a.t0 + (땅(a.r) - 위) / a.v - (b.t0 + (땅(b.r) - 위) / b.v));
  for (const b of 들) {
    b.r0 = b.r; b.x0 = (b.c + 0.5) * s; b.y0 = 땅(b.r) - 높이[b.r][b.c]; b.닿 = b.t0 + (b.y0 - 위) / b.v;
    let { r, c } = b, 걸음 = 0;
    for (; 걸음 < 40; 걸음++) { // 더 낮은 옆 칸으로 구름
      let 나 = null, 낮 = 높이[r][c] - 층 * 1.05;
      for (const [R, C] of 지붕[r][c] ? [[r, c - 1], [r, c + 1]] : [[r, c - 1], [r, c + 1], [r + 1, c], [r - 1, c]]) if (R >= 0 && R < 줄 && C >= 0 && C < 열 && 높이[R][C] < 낮) { 낮 = 높이[R][C]; 나 = [R, C]; }
      if (!나) break;
      [r, c] = 나;
    }
    b.r = r; b.c = c; b.x1 = (c + 0.5) * s + b.흔 * 2; b.y1 = 땅(r) - 높이[r][c]; b.구름 = 0.08 + 걸음 * 0.05; 높이[r][c] += 층;
  }
  return { 들, 높이, 지붕, 끝: Math.max(...들.map((b) => b.닿 + b.구름)), 위 };
}
export function 자리(b, t, 위 = -10) { // 상자 바닥 가운데 · 아직이면 null
  if (t < b.t0) return null;
  if (t < b.닿) return [b.x0, 위 + b.v * (t - b.t0)];
  const u = Math.min(1, (t - b.닿) / b.구름);
  return [b.x0 + (b.x1 - b.x0) * u, b.y0 + (b.y1 - b.y0) * u * u - 5 * u * (1 - u)];
}
