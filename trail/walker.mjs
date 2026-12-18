// 걷는 사람 — 어디로 걷나 (Helbing 외 1997 PRE 식 (17) · (19) · (20))
// U = −|d − r|  (목적지 퍼텐셜 · ∇U = 목적지 쪽 단위벡터)
// V_tr(r) = ∫ exp(−|r' − r|/σ) G(r') d²r'  (보이는 길 · σ = 보이는 거리)
// e = ∇(U + V_tr) / |∇(U + V_tr)|   — 길 기울기는 따로 단위로 만들지 않고 더한 뒤 정규화 [C 원문]
// 여기: V 를 커널 합으로 나눠 0~1 평균 V̄ 로 두고 ∇V_tr ≈ A·σ·∇V̄ — A 하나로 원식 크기를 묶음 [I]
import { 편함 } from './ground.mjs';

export const 보통 = { σ: 8, A: 8, 빠르기: 1.3, 흔들림: 0.15 }; // σ [G → I 보이는 거리 8 m] · A [I 맞춤: 끌림 0 대비 길 칸 −22 % · 돌아감 +4 %] · 빠르기 1.3 m/s [C 보행 평균] · 흔들림 [I]

// V̄ 지도 — 반지름 2σ 에서 자름
export function 길지도(m, σ = 보통.σ) {
  const { w, h } = m, R = Math.ceil(2 * σ), V = new Float32Array(w * h);
  const 커널 = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d = Math.hypot(dx, dy);
    if (d <= R) 커널.push(dx, dy, Math.exp(-d / σ));
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, wsum = 0;
    for (let j = 0; j < 커널.length; j += 3) {
      const xx = x + 커널[j], yy = y + 커널[j + 1];
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      s += 커널[j + 2] * 편함(m, yy * w + xx); wsum += 커널[j + 2];
    }
    V[y * w + x] = s / wsum;
  }
  return V;
}

// V̄ 기울기 (중심 차분 · 칸 = 1 m)
export function 기울기(V, w, h, x, y) {
  const xi = Math.min(w - 2, Math.max(1, Math.round(x))), yi = Math.min(h - 2, Math.max(1, Math.round(y)));
  return [(V[yi * w + xi + 1] - V[yi * w + xi - 1]) / 2, (V[(yi + 1) * w + xi] - V[(yi - 1) * w + xi]) / 2];
}

// 걷는 방향 — 끌림 끄면(A = 0) 곧은 선
export function 방향(p, 목적, V, w, h, o = 보통) {
  let ex = 목적[0] - p[0], ey = 목적[1] - p[1];
  const d = Math.hypot(ex, ey) || 1;
  ex /= d; ey /= d;
  if (V && o.A) {
    const [gx, gy] = 기울기(V, w, h, p[0], p[1]);
    let fx = o.A * o.σ * gx, fy = o.A * o.σ * gy;
    const f = Math.hypot(fx, fy), 상한 = o.상한 ?? 0.8; // 끌림 < 1 → 목적지 쪽 성분 ≥ 1 − 상한 > 0 · 국소 최대에 안 갇힘 [I]
    if (f > 상한) { fx *= 상한 / f; fy *= 상한 / f; }
    ex += fx; ey += fy;
  }
  const n = Math.hypot(ex, ey) || 1;
  return [ex / n, ey / n];
}
