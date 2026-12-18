// 면티 천 — 2D Verlet(위치 기반) · 장면 셋(세탁 · 탈수 · 널기)에서 목 립이 얼마나 늘어나나 그림으로.
// 풀이 꼴은 dmitrykurash/holocloth src/cloth.ts(MIT) 를 2D 로 줄여 씀: 구조 1.0 · 전단 0.85 · 굽힘 0.35 제약 · 감쇠 Verlet · 반복 이완.
// 사용자 12-17 «레퍼런스 참조해가지고 이전에 양말 시뮬레이션 했던 것처럼» · «왜 목이 늘어나?» · «항상 똑같은 포지션».
// 늘음 % 는 그림용(PBD 강성은 실제 탄성계수가 아님) — 장면끼리 비교만 한다. 힘 방향 근거 = tshirt.mjs · trunk_wash.md §10.

const 열기본 = 25, 행기본 = 30;
/** 면티 앞판 꼴(단위 정사각 안) — 몸판 · 소매 · 목 구멍. */
export function 안(u, v) {
  const 목 = Math.hypot(u - 0.5, v - 0.06) < 0.13;
  const 몸 = u >= 0.27 && u <= 0.73 && v >= 0.1;
  const 소매 = v >= 0.1 && v <= 0.36 + 0.25 * Math.abs(u - 0.5) - 0.06 && u >= 0.04 && u <= 0.96 && v <= 0.1 + 0.9 * (0.5 - Math.abs(u - 0.5)) + 0.12;
  return !목 && (몸 || 소매);
}
const 목립 = (u, v) => Math.abs(Math.hypot(u - 0.5, v - 0.06) - 0.13) < 0.055 && v < 0.25;

/** 천 만들기 — 점 · 제약 · 목 립 제약 번호. */
/** 꼴 = (u, v) → 천 안인가 · 립꼴 = 늘음을 재는 띠(없으면 빈 띠) · 격자 = [열, 행]. 기본은 면티(목 립). */
export function 천(크기 = 1, 꼴 = 안, 립꼴 = 목립, [열, 행] = [열기본, 행기본]) {
  const 번 = new Map(), 점 = [], 고정 = [];
  for (let y = 0; y < 행; y++) for (let x = 0; x < 열; x++) {
    const u = x / (열 - 1), v = y / (행 - 1);
    if (!꼴(u, v)) continue;
    번.set(y * 열 + x, 점.length / 2); 점.push(u * 크기, v * 크기); 고정.push(0);
  }
  const a = [], b = [], 배 = [], 립 = [];
  const 잇 = (x1, y1, x2, y2, m) => {
    if (x2 >= 열 || y2 >= 행) return;
    const i = 번.get(y1 * 열 + x1), j = 번.get(y2 * 열 + x2);
    if (i === undefined || j === undefined) return;
    if (m === 1 && 립꼴(x1 / (열 - 1), y1 / (행 - 1)) && 립꼴(x2 / (열 - 1), y2 / (행 - 1))) 립.push(a.length);
    a.push(i); b.push(j); 배.push(m);
  };
  for (let y = 0; y < 행; y++) for (let x = 0; x < 열; x++) {
    잇(x, y, x + 1, y, 1); 잇(x, y, x, y + 1, 1); 잇(x, y, x + 1, y + 1, 0.85); 잇(x + 1, y, x, y + 1, 0.85); 잇(x, y, x + 2, y, 0.35); 잇(x, y, x, y + 2, 0.35);
  }
  const 칸 = []; // 칠할 네모(왼위 · 오른위 · 오른아래 · 왼아래)
  for (let y = 0; y + 1 < 행; y++) for (let x = 0; x + 1 < 열; x++) {
    const q = [번.get(y * 열 + x), 번.get(y * 열 + x + 1), 번.get((y + 1) * 열 + x + 1), 번.get((y + 1) * 열 + x)];
    if (q.every((v) => v !== undefined)) 칸.push(q);
  }
  const p = Float64Array.from(점);
  const 쉼 = a.map((i, k) => Math.hypot(p[2 * b[k]] - p[2 * i], p[2 * b[k] + 1] - p[2 * i + 1]));
  return { p, q: Float64Array.from(점), 고정: Uint8Array.from(고정), a, b, 배, 쉼, 립, 칸, n: p.length / 2, 크기 };
}

/** 한 걸음 — 힘 f(i, x, y, t) → [ax, ay] · 감쇠 · 강성(젖으면 낮음) · 반복. */
export function 걸음(c, f, t, { dt = 1 / 60, 감쇠 = 0.04, 강성 = 0.9, 반복 = 12, 벽 = null } = {}) {
  const { p, q } = c, k = 1 - 감쇠;
  for (let i = 0; i < c.n; i++) {
    if (c.고정[i]) continue;
    const x = p[2 * i], y = p[2 * i + 1], [ax, ay] = f(i, x, y, t, (x - q[2 * i]) / dt, (y - q[2 * i + 1]) / dt); // 힘에 천 속도도 넘김(물살 항력용)
    const vx = (x - q[2 * i]) * k, vy = (y - q[2 * i + 1]) * k;
    q[2 * i] = x; q[2 * i + 1] = y;
    p[2 * i] = x + vx + ax * dt * dt; p[2 * i + 1] = y + vy + ay * dt * dt;
  }
  for (let it = 0; it < 반복; it++) for (let s = 0; s < c.a.length; s++) {
    const i = c.a[s], j = c.b[s], dx = p[2 * j] - p[2 * i], dy = p[2 * j + 1] - p[2 * i + 1], d = Math.hypot(dx, dy);
    if (d < 1e-9) continue;
    const fi = c.고정[i], fj = c.고정[j]; if (fi && fj) continue;
    const m = ((d - c.쉼[s]) / d) * 강성 * c.배[s], wi = fi ? 0 : fj ? 1 : 0.5, wj = fj ? 0 : fi ? 1 : 0.5;
    p[2 * i] += dx * m * wi; p[2 * i + 1] += dy * m * wi; p[2 * j] -= dx * m * wj; p[2 * j + 1] -= dy * m * wj;
  }
  if (벽) for (let i = 0; i < c.n; i++) { // 통 벽 — 상자 안에 가둠
    p[2 * i] = Math.min(벽[2], Math.max(벽[0], p[2 * i])); p[2 * i + 1] = Math.min(벽[3], Math.max(벽[1], p[2 * i + 1]));
  }
}

/** 다른 옷 — 천을 (dx, dy) 만큼 옮김(놓기). */
export function 옮기기(c, dx, dy) { for (let i = 0; i < c.n; i++) { c.p[2 * i] += dx; c.q[2 * i] += dx; c.p[2 * i + 1] += dy; c.q[2 * i + 1] += dy; } return c; }

/** 두 옷이 서로 파고들지 않게 — 거리 r 안의 점 쌍을 반씩 밀어냄. 닿은 점 쌍 수를 돌려줌(엉킴 정도). 2D 라 «겹쳐 감김» 은 못 함 — 부딪혀 눌림 · 서로 끌림만 [I]. */
export function 밀어내기(c1, c2, r = 0.03) {
  let 닿음 = 0; const p = c1.p, s = c2.p, r2 = r * r;
  for (let i = 0; i < c1.n; i++) {
    const x = p[2 * i], y = p[2 * i + 1];
    for (let j = 0; j < c2.n; j++) {
      const dx = s[2 * j] - x, dy = s[2 * j + 1] - y; if (dx > r || dx < -r || dy > r || dy < -r) continue;
      const d2 = dx * dx + dy * dy; if (d2 >= r2 || d2 < 1e-12) continue;
      const d = Math.sqrt(d2), m = (r - d) / d / 2; 닿음++;
      if (!c1.고정[i]) { p[2 * i] -= dx * m; p[2 * i + 1] -= dy * m; }
      if (!c2.고정[j]) { s[2 * j] += dx * m; s[2 * j + 1] += dy * m; }
    }
  }
  return 닿음;
}

/** 날개 정역 — 3 초 주기: 1 초 돎 · 0.5 초 쉼 · 반대로 1 초 · 0.5 초 쉼 [C LG KR20140018920A 실시예 170 rpm 1 s 온 / 0.5 s 오프 · 단 헹굼 중 배수 · 급수 단계 값, 세탁 단계 초 값은 못 찾음 G · TFT §11]. **순수.** */
export const 날개 = (t) => { const r = ((t % 3) + 3) % 3; return r < 1 ? 1 : r < 1.5 ? 0 : r < 2.5 ? -1 : 0; };
/** 위에서 본 날개 방향 — 쉬는 동안은 앞 방향(+1 / −1). */
export const 날개방향 = (t) => 날개(t) || (((t % 3) + 3) % 3 < 1.5 ? 1 : -1);

/** 목 립 평균 늘음(쉼 길이 대비 · 당겨진 것만). */
export function 립늘음(c) {
  let s = 0;
  for (const k of c.립) { const i = c.a[k], j = c.b[k]; s += Math.max(0, Math.hypot(c.p[2 * j] - c.p[2 * i], c.p[2 * j + 1] - c.p[2 * i + 1]) / c.쉼[k] - 1); } // 당김만 — 구겨짐(음수)은 0
  return c.립.length ? s / c.립.length : 0;
}

/** 통돌이 물 속도(단위/초) — 통 상자 [-0.25, -0.3, 1.25, 1.3](y 아래로 +) 안 두 소용돌이. 1 단위 ≈ 0.33 m(통 안지름 ≈ 0.5 m [C §8 15 kg 통]).
 *  바닥 바깥 흐름 최대 ≈ 0.5 m/s ≈ 1.5 단위/s [I · 날개 끝 2.3–3.1 m/s × 0.18 · 실측 못 찾음 G · TFT §11] · 날개 쉴 때 물은 관성으로 절반쯤 이어 돎 [I]. **순수.** */
export const 통 = [-0.25, -0.3, 1.25, 1.3], 바닥물살 = 1.5;
export function 물살(x, y, t) {
  const ξ = Math.min(1, Math.max(0, (x - 통[0]) / (통[2] - 통[0]))), η = Math.min(1, Math.max(0, (y - 통[1]) / (통[3] - 통[1])));
  const 세기 = 바닥물살 * (날개(t) ? 1 : 0.5) * (0.4 + 0.6 * η);
  return [세기 * Math.sin(2 * Math.PI * ξ) * Math.cos(Math.PI * η), -세기 * Math.cos(2 * Math.PI * ξ) * Math.sin(Math.PI * η)];
}
/** 물살 항력 — a = k · |u − v| (u − v) [C 꼴 · Cd 수직 1.2–2.0 · TFT §11] · k 는 그림용 · 젖은 옷 무게는 물과 거의 같아 작게(0.6) [I]. */
export const 항력 = 40;
export function 물힘(x, y, t, vx, vy) {
  const [ux, uy] = 물살(x, y, t), dx = ux - vx, dy = uy - vy, m = Math.hypot(dx, dy), g = 항력 * m / (1 + 항력 * m / 60); // 반암시(÷(1 + k|Δ|dt)) — 한 걸음에 물 속도를 넘어 튀지 않게
  return [g * dx, g * dy + 0.6];
}

/** 옛 물살(칸 7 · f67a8bf) — 틀린 판을 지우지 않고 남김(롱폼 전/후 · `tshirt.html?cmp=1`). 옆으로 ±14y² + 늘 아래로 2 → 바닥 한쪽 구석에 뭉침(칸 8 «원인»). **순수.** */
export const 옛물살 = (i, x, y, t) => [(Math.sign(Math.sin(t * 2.2)) || 1) * 14 * y * y, 2];

/** 장면 — 화면 글(영어) · 고정점 준비 · 힘 · 강성. 힘 크기는 그림용 단위. */
export const 장면 = {
  세탁: {
    en: 'Wash: the pulsator turns 1 s, rests 0.5 s, turns back 1 s. Water is thrown outward along the bottom, climbs the wall and sinks in the middle; the shirt is dragged round one loop in about 4–5 s',
    강성: 0.6, 준비: () => {}, 벽: 통,
    // 심장 꼴 흐름 — 아래가 세고 위가 약함 [C 특허 US 5865047] · 몇 바퀴마다 방향 바뀜 [C]
    // 옆에서 본 두 소용돌이(흐름 함수 ψ = sin 2πξ · sin πη): 바닥에서 날개가 물을 바깥으로 → 벽 타고 올라감 → 위에서 가운데로 → 가운데로 가라앉음 [I · 위 특허의 흐름 그림 꼴]
    // 옷은 물 속도를 항력으로 따라감(물힘) · 날개 1 초 돎 · 0.5 초 쉼 정역 · 바닥 쪽 셈
    힘: (i, x, y, t, vx, vy) => 물힘(x, y, t, vx, vy),
  },
  탈수: {
    en: 'Spin: pressed to the tub wall, one sleeve catches first; the tub drags the rest sideways while water drains down',
    강성: 0.6,
    // 먼저 벽에 붙은 소매 끝 하나가 버팀(마찰) [I] — 나머지는 옆(뒤처짐) + 아래(물 빠짐)로 [I]
    준비: (c) => { let best = -1, bx = 9; for (let i = 0; i < c.n; i++) { const x = c.p[2 * i], y = c.p[2 * i + 1]; if (y < 0.3 * c.크기 && x < bx) { bx = x; best = i; } } c.고정[best] = 1; },
    힘: () => [9, 7],
  },
  널기: {
    en: 'Hanging to dry: the wet shirt (about 1.6× its dry weight) hangs from the shoulders',
    강성: 0.6,
    // 옷걸이 = 어깨 줄 [I] · 젖은 무게 1.5~1.7 배 [I §10]
    준비: (c) => { for (let i = 0; i < c.n; i++) { const u = c.p[2 * i] / c.크기, v = c.p[2 * i + 1] / c.크기; if (v < 0.16 && u > 0.2 && u < 0.8) c.고정[i] = 1; } },
    힘: () => [0, 9.81 * 1.6],
  },
};

/** 장면을 n 걸음 돌리고 목 립 늘음 최대 · 끝을 돌려줌. **순수**(같은 입력 → 같은 출력). */
export function 돌리기(이름, n = 240, 강성 = 장면[이름].강성) {
  const c = 천(), sc = 장면[이름]; sc.준비(c);
  let 최대 = 0;
  for (let s = 0; s < n; s++) { 걸음(c, sc.힘, s / 60, { 강성, 벽: sc.벽 || null }); 최대 = Math.max(최대, 립늘음(c)); }
  return { c, 최대, 끝: 립늘음(c) };
}
