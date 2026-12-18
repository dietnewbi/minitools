// 흔들어 정렬 — 그래놀라 첫 그릇은 큰 덩어리만 (gal-gqb7w · 근거 game/data/game/tft/trunk_흔들어정렬.md)
// 한 번 흔듦 = Rosato 1987 몬테카를로 꼴: 더미를 위로 벌림(틈) → 아래 것부터 «아래로만» 무작위 자리 시도 · 안 겹치면 받음(체 거름).
// 벽 마찰(Knight 1993): 벽에서 띠 b 안에 중심이 든 알은 덜 들림 → 벽 따라 내려가는 흐름 · 큰 알은 띠보다 커서 못 듦 → 위에 갇힘.
// 벌어진 벽: 띠의 들림이 거꾸로(더 들림) → 가운데로 내려가는 흐름 → 큰 알이 아래로 [C-weak 위키 · 원 논문 안 봄].
// Γ = Aω²/g ≤ 1 이면 더미가 통째로 같이 움직임 → 아무 일 없음 [C 위키].
// 공기 있음: 무거운 큰 알이 더 들려 빨리 오름 · 가벼운 큰 알은 늦음(Shinbrot 1998) · 공기 빼면 무게 차이 사라짐(Möbius 2001).
// 길쭉 알: 세로로 설수록 들림(Gajjar 2021) · 흔들 때마다 기울기가 흔들림 · 가라앉을 땐 눕는 쪽.
// [G] 짐작: 벌림 ε · 띠 폭 · 띠 들림 비 · 무게 들림 κ · 시도 수 · 걸음 크기 — 시험이 지키는 것은 방향(오름 · 내림 · 그대로)뿐.

export const 값 = {
  폭: 300, // 그릇 바닥 폭(px)
  작은r: 6, 큰r: 14, 길r: 7, 길간: 8, // 길쭉 알 = 반지름 7 원 셋 · 중심 사이 8
  작은수: 190, 큰수: 6,
  ε: 0.3, // 한 번 흔들 때 더미 벌림(높이 비) [G]
  띠: 13, // 벽 마찰 띠 폭(px) — 작은 알 지름보다 조금 큼 · 큰 알 반지름보다 작음 [G]
  띠들림: 0.15, // 곧은 벽: 띠 안 알의 벌림 비 · 벌어진 벽: 1 / 이 값 [G]
  κ: 0.9, // 공기 있을 때 무게 → 들림 [G]
  벌어짐: 0.45, // 벌어진 벽 기울기 tanφ [G]
  벌린띠: 3, // 벌어진 벽: 오르는 벽 띠는 넓음(가운데로 내려가는 흐름이 큰 알보다 넓음) [G]
  시도: 6, 훑기: 3, 걸음: 6,
  대류: 4, // 한 번 흔들 때 흐름 걸음(px) — 곧은 벽: 가운데 오름 · 벽 띠 내림 · 위는 벽 쪽 · 바닥은 가운데 쪽 / 벌린 벽: 모두 거꾸로 [G]
};

function 씨앗(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const 모양 = {
  작은: () => ({ r: 값.작은r, 조각: [[0, 0]] }),
  큰: () => ({ r: 값.큰r, 조각: [[0, 0]] }),
  길쭉: () => ({ r: 값.길r, 조각: [[-값.길간, 0], [0, 0], [값.길간, 0]] }),
};

/** 그릇 반폭(높이 y) */
export const 반폭 = (s, y) => 값.폭 / 2 + (s.벌린벽 ? y * 값.벌어짐 : 0);

export function 조각들(a, x = a.x, y = a.y, θ = a.θ) {
  const c = Math.cos(θ), d = Math.sin(θ);
  return a.조각.map(([ox, oy]) => [x + ox * c - oy * d, y + ox * d + oy * c]);
}
function 벽안(s, a, x, y, θ) {
  for (const [px, py] of 조각들(a, x, y, θ)) if (py < a.r || Math.abs(px) > 반폭(s, py) - a.r) return false;
  return true;
}
function 겹침(s, i, x, y, θ) {
  const a = s.알[i], 내 = 조각들(a, x, y, θ), 끝 = a.끝;
  for (let j = 0; j < s.알.length; j++) {
    if (j === i) continue;
    const b = s.알[j];
    if (Math.abs(b.y - y) > 끝 + b.끝 || Math.abs(b.x - x) > 끝 + b.끝) continue;
    const 합 = a.r + b.r - 0.01;
    for (const [bx, by] of 조각들(b)) for (const [px, py] of 내) if ((px - bx) ** 2 + (py - by) ** 2 < 합 * 합) return true;
  }
  return false;
}
const 됨 = (s, i, x, y, θ) => 벽안(s, s.알[i], x, y, θ) && !겹침(s, i, x, y, θ);

/** 아래 것부터 «아래로만» 자리 시도(Rosato). 길쭉 알은 돌기도 시도. */
function 가라앉힘(s, 훑기 = 값.훑기, 시도 = 값.시도) {
  const rnd = s.rnd;
  for (let h = 0; h < 훑기; h++) {
    const 차례 = s.알.map((_, i) => i).sort((i, j) => s.알[i].y - s.알[j].y);
    for (const i of 차례) {
      const a = s.알[i];
      while (됨(s, i, a.x, a.y - 2, a.θ)) a.y -= 2; // 곧게 떨어짐 — 닿을 때까지
      for (let k = 0; k < 시도; k++) {
        const x = a.x + (rnd() * 2 - 1) * 값.걸음, y = a.y - rnd() * 값.걸음;
        const θ = a.조각.length > 1 && !s.눕힘 ? a.θ + (rnd() * 2 - 1) * 0.12 : a.θ;
        // 길쭉 알: 가라앉을 땐 눕는 쪽 돌림만 받음(무게중심) — 서는 것은 흔들림(흔들기)에서만
        if (θ !== a.θ && Math.abs(Math.sin(θ)) > Math.abs(Math.sin(a.θ))) continue;
        if (됨(s, i, x, y, θ)) { a.x = x; a.y = y; a.θ = θ; }
      }
    }
  }
}

/** 담기: 섞어서 위에서 떨굼. 큰 알 · 길쭉 알은 처음 30 % 안(바닥 쪽)에 섞음 — 오름이 보이게. */
export function 만들기({ 눕힘 = false, 씨 = 1, 벌린벽 = false, 공기 = true, 큰무게 = null, 작은수 = 값.작은수, 큰수 = 값.큰수, 길쭉 = true } = {}) {
  const rnd = 씨앗(씨);
  const s = { rnd, 알: [], 벌린벽, 공기, 눕힘, 흔든수: 0 };
  const 종류 = [...Array(작은수)].map(() => '작은');
  const 앞 = [...Array(큰수)].map(() => '큰'); if (길쭉) 앞.push('길쭉');
  const 앞몫 = Math.floor(작은수 * 0.3);
  앞.forEach((k) => 종류.splice(Math.floor(rnd() * 앞몫), 0, k));
  let 큰번 = 0;
  for (const k of 종류) {
    const m = 모양[k](), 끝 = m.r + (m.조각.length > 1 ? 값.길간 * 1.01 : 0);
    const ρ = k === '큰' && 큰무게 ? 큰무게[큰번++ % 큰무게.length] : 1;
    const a = { 종류: k, ...m, 끝, ρ, θ: 0, x: 0, y: 0 };
    s.알.push(a);
    const i = s.알.length - 1, 높이 = Math.max(0, ...s.알.slice(0, -1).map((b) => b.y + b.끝)) + 끝 + 2;
    for (let t = 0; t < 200; t++) {
      const x = (rnd() * 2 - 1) * (반폭(s, 높이) - 끝 - 1);
      if (!됨(s, i, x, 높이, 0)) continue;
      let y = 높이; while (됨(s, i, x, y - 1, 0)) y -= 1;
      a.x = x; a.y = y; break;
    }
    if (!a.y) { a.y = 높이; a.x = 0; }
  }
  가라앉힘(s, 6);
  return s;
}

/** dx · dy 로 옮김 — 안 들어가면 반 · 반으로 줄여 4 번까지. */
function 옮김(s, i, dx, dy) {
  const a = s.알[i];
  for (let n = 0; n < 4 && Math.hypot(dx, dy) > 0.3; n++, dx /= 2, dy /= 2) if (됨(s, i, a.x + dx, a.y + dy, a.θ)) { a.x += dx; a.y += dy; return; }
}

/** 한 번 흔듦. Γ ≤ 1 이면 그대로. */
export function 흔들기(s, Γ = 2) {
  if (!(Γ > 1)) return s;
  const 세기 = Math.min(1, Γ - 1), rnd = s.rnd;
  // 고르게 벌림 — 높이에 같은 비를 곱하면 겹침이 안 생김
  const 원 = s.알.map((a) => a.y);
  for (const a of s.알) a.y *= 1 + 값.ε * 세기;
  // 대류 — 흐름 칸대로 «들어가면 받는» 시도
  const 위 = Math.max(...s.알.map((a) => a.y));
  for (const i of s.알.map((_, i) => i).sort((i, j) => s.알[j].y - s.알[i].y)) {
    const a = s.알[i], 띠 = 반폭(s, a.y) - Math.abs(a.x) < 값.띠 * (s.벌린벽 ? 값.벌린띠 : 1), 쪽 = s.벌린벽 ? -1 : 1, c = 값.대류 * 세기;
    let dy = (띠 ? -3 : 1) * c * 쪽, dx = 0;
    if (s.벌린벽) dy = 띠 ? 3 * c : -c;
    if (a.y > 위 - 2 * 값.큰r) dx = Math.sign(a.x) * c * 쪽; else if (a.y < 3 * 값.작은r) dx = -Math.sign(a.x) * c * 쪽;
    if (a.조각.length > 1 && dy > 0) dy *= Math.abs(Math.sin(a.θ)); // 길쭉 알은 서야 흐름 따라 오름(Gajjar 2021)
    옮김(s, i, dx, dy);
  }
  // 차이 몫(벽 띠 · 무게 · 길쭉 알)은 «들어가면 받는» 시도 — 반 · 반으로 줄여 가며
  const 차례 = s.알.map((_, i) => i).sort((i, j) => s.알[j].y - s.알[i].y);
  for (const i of 차례) {
    const a = s.알[i], 벽거리 = 반폭(s, a.y) - Math.abs(a.x);
    let f = 1;
    if (벽거리 < 값.띠 * (s.벌린벽 ? 값.벌린띠 : 1)) f = s.벌린벽 ? 1 / 값.띠들림 : 값.띠들림; // 벽 띠 — 중심이 띠 안에 드는 알만(곧은 벽: 큰 알은 반지름이 띠보다 커 못 듦)
    if (s.공기 && a.ρ !== 1) f *= 1 + 값.κ * (a.ρ - 1);
    if (a.조각.length > 1) {
      f *= Math.abs(Math.sin(a.θ));
      const θ = a.θ + (rnd() * 2 - 1) * 1.2 * 세기;
      if (!s.눕힘 && 됨(s, i, a.x, a.y, θ)) a.θ = θ;
    }
    옮김(s, i, 0, 원[i] * 값.ε * 세기 * (Math.max(0, f) - 1));
  }
  가라앉힘(s);
  s.흔든수++;
  return s;
}

/** 분리 지수 = 큰 알 평균 높이 ÷ 전체 평균 높이 (1 = 고루 · > 1 큰 알 위) */
export function 분리(s, 종류 = '큰', 거름 = () => true) {
  const 평 = (L) => L.reduce((x, a) => x + a.y, 0) / L.length, 큰 = s.알.filter((a) => a.종류 === 종류 && 거름(a));
  return 큰.length ? 평(큰) / 평(s.알) : NaN;
}
/** 길쭉 알 기울기(0 누움 · 1 섬) */
export const 섬 = (s) => { const a = s.알.find((x) => x.종류 === '길쭉'); return a ? Math.abs(Math.sin(a.θ)) : NaN; };

/** 붓기: 위에서부터 그릇 n 개로 덜어 그릇마다 종류 셈 */
export function 붓기(s, n = 5) {
  const 차례 = [...s.알].sort((a, b) => b.y - a.y), 한 = Math.ceil(차례.length / n);
  return [...Array(n)].map((_, k) => {
    const 셈 = { 작은: 0, 큰: 0, 길쭉: 0 };
    차례.slice(k * 한, (k + 1) * 한).forEach((a) => 셈[a.종류]++);
    return 셈;
  });
}

/** 여러 번 흔들고 10 번마다 기록 */
export function 돌리기(옵, 번 = 150, Γ = 2) {
  const s = 만들기(옵), 기록 = [{ 번: 0, 분리: 분리(s), 섬: 섬(s) }];
  for (let k = 1; k <= 번; k++) { 흔들기(s, Γ); if (k % 10 === 0) 기록.push({ 번: k, 분리: 분리(s), 섬: 섬(s) }); }
  return { s, 기록 };
}
