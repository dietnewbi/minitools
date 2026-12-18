// 박수가 하나로 — Kuramoto 평균장 위상 모형 (gal-ie6v7 · 근거 game/data/game/tft/trunk_박수동기화.md)
// dθᵢ/dt = ωᵢ + K·r·sin(ψ − θᵢ)   (Kuramoto 표준 꼴 · Strogatz 2000)
// 문턱 K_c = 2/(π g(0)) · 정규 분포면 K_c = σ·√(8/π)
// 1 모드 약 4 번/초 · 2 모드 약 2 번/초 (Néda PRE 61:6987 — 본문은 «약 두 배» 만 · 4 · 2 는 그림 3 축 읽기 [C-weak]) · 2 모드 흩어짐 D 가 1/2.5 (식 6) · 고증.md
// [G] 짐작: 흩어짐 σ1 · σ2 · 끌림 K · 두 배로 바꾸는 때(흩어진 채 5 초) · «더 크게» 당김 빠르기 · 무너짐 판정(r<0.3 1.5 초)

const 둘π = 2 * Math.PI;
export const 값 = {
  빠르기1: 4, // 번/초 · 1 모드
  σ1: 3.0, // rad/s [G]
  σ2: 1.2, // rad/s · σ1 ÷ 2.5 [C 비 · Néda PRE 61:6987 식 (6) D_I/D_II ≈ 2.5 · rad/s 를 ω 로 나눈 비 1.26 도 식 (7) 1.3 과 맞음] · 고증.md
  K: 3.0, // rad/s [G] · σ1 문턱 4.8 보다 작고 σ2 문턱 1.9 보다 큼 · 12-19 2.0 → 3.0(σ2 를 원문 비로 고친 뒤 2.0 이면 r 최대 0.31)
  기다림: 5, // 초 · 흩어진 채 이만큼이면 박을 두 배로 [G]
  절로당김: 0.015, // 1/초 · 맞춘 뒤 «더 크게» 욕심 [G]
  단추당김: 0.12, // «더 크게!» 한 번 [G]
  무너짐r: 0.3,
  무너짐초: 1.5,
};

export const Kc = (σ) => σ * Math.sqrt(8 / Math.PI);

function 씨앗(s) {
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function 정규(rnd) {
  return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(둘π * rnd());
}

// 한모드 = 틀린 판(만든길 칸 1a): 박을 두 배로 늦추는 길을 막음 → σ1 문턱 4.8 > K 2.0 이라 영영 못 맞춤
// 듣는거리 d > 0 : 자리(열 칸 줄 세움) 둘레 d 칸 안 이웃 박만 들음(체비쇼프 거리 · 자기 뺌) · 0 = 객석 전체 평균장 [G]
export function 만들기({ N = 200, 고집 = 0, 씨 = 1, 한모드 = false, 열 = 20, 듣는거리 = 0 } = {}) {
  const rnd = 씨앗(씨);
  const 사람 = Array.from({ length: N }, (_, i) => ({
    θ: 둘π * rnd(),
    z: 정규(rnd), // 제 빠르기 치우침
    고집: i < 고집, // 박 안 맞추는 사람 · 늘 1 모드 · 안 들음
    짝: -1, // 마지막 박 때
    박수: 0, 간격합: [0, 0, 0], 간격수: [0, 0, 0],
  }));
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [사람[i], 사람[j]] = [사람[j], 사람[i]]; }
  const 이웃 = 듣는거리 > 0 ? 사람.map((_, i) => {
    const a = [], ri = Math.floor(i / 열), ci = i % 열;
    for (let j = 0; j < N; j++) if (j !== i && Math.max(Math.abs(Math.floor(j / 열) - ri), Math.abs((j % 열) - ci)) <= 듣는거리) a.push(j);
    return a;
  }) : null;
  return { 사람, 한모드, 이웃, t: 0, 모드: 1, 흩어진때: 0, 낮은때: 0, 당김: 0, 박수수: 0, 바뀜: [] };
}

export function 맞춤(s) {
  let c = 0, d = 0;
  for (const p of s.사람) { c += Math.cos(p.θ); d += Math.sin(p.θ); }
  return { r: Math.hypot(c, d) / s.사람.length, ψ: Math.atan2(d, c) };
}

function ω(p, 모드, 당김) {
  const w1 = 둘π * 값.빠르기1;
  if (p.고집 || 모드 === 1) return w1 + 값.σ1 * p.z;
  const f = Math.min(1, 당김); // 0 → 2 모드 · 1 → 1 모드 빠르기로 되돌아감
  return (w1 / 2) * (1 + f) + (값.σ2 + (값.σ1 - 값.σ2) * f) * p.z;
}

export function 걸음(s, dt = 0.005, { 더크게 = false } = {}) {
  const { r, ψ } = 맞춤(s);
  if (더크게 && s.모드 === 2) s.당김 += 값.단추당김;
  const 들음 = s.이웃 && s.이웃.map((a) => { // 이웃 평균장 (rᵢ, ψᵢ) — 걸음 앞 위상으로 한꺼번에
    let c = 0, d = 0;
    for (const j of a) { c += Math.cos(s.사람[j].θ); d += Math.sin(s.사람[j].θ); }
    return a.length ? { r: Math.hypot(c, d) / a.length, ψ: Math.atan2(d, c) } : { r: 0, ψ: 0 };
  });
  for (const [i, p] of s.사람.entries()) {
    const f = 들음 ? 들음[i] : { r, ψ };
    const 끌림 = p.고집 ? 0 : 값.K * f.r * Math.sin(f.ψ - p.θ);
    p.θ += (ω(p, s.모드, s.당김) + 끌림) * dt;
    if (p.θ >= 둘π) {
      p.θ -= 둘π;
      const 칸 = s.모드 === 2 && s.당김 >= 0.1 ? 0 : s.모드; // 2 = 맞춘 바로 뒤(당김 0.1 전)
      if (p.짝 >= 0) { p.간격합[칸] += s.t - p.짝; p.간격수[칸]++; }
      p.짝 = s.t; p.박수++; s.박수수++;
    }
  }
  s.t += dt;
  if (s.모드 === 1) {
    s.흩어진때 = r < 0.5 ? s.흩어진때 + dt : 0;
    if (!s.한모드 && s.흩어진때 >= 값.기다림) { s.모드 = 2; s.당김 = 0; s.흩어진때 = 0; s.바뀜.push({ t: s.t, 모드: 2 }); }
  } else {
    s.당김 += 값.절로당김 * dt;
    s.낮은때 = r < 값.무너짐r && s.t - s.바뀜.at(-1).t > 3 ? s.낮은때 + dt : 0;
    if (s.낮은때 >= 값.무너짐초) { s.모드 = 1; s.낮은때 = 0; s.당김 = 0; s.바뀜.push({ t: s.t, 모드: 1 }); }
  }
  return r;
}

// 초 만큼 돌리고 0.25 초마다 r · 소리 세기(한 사람이 1 초에 치는 수) 기록
export function 돌리기(opt = {}, 초 = 40, { 더크게때 = [] } = {}) {
  const s = 만들기(opt), dt = 0.005, 칸 = 0.25, 기록 = [];
  let 다음 = 칸, 앞박 = 0, rs = 0, n = 0;
  const 누름 = new Set(더크게때.map((t) => Math.round(t / dt)));
  for (let k = 0; s.t < 초; k++) {
    rs += 걸음(s, dt, { 더크게: 누름.has(k) }); n++;
    if (s.t >= 다음 - 1e-9) {
      기록.push({ t: +s.t.toFixed(2), r: rs / n, 세기: (s.박수수 - 앞박) / 칸 / s.사람.length, 모드: s.모드 });
      앞박 = s.박수수; rs = 0; n = 0; 다음 += 칸;
    }
  }
  const 평균간격 = (m) => {
    let a = 0, b = 0;
    for (const p of s.사람) if (!p.고집) { a += p.간격합[m]; b += p.간격수[m]; }
    return b ? a / b : NaN;
  };
  return { s, 기록, 간격: { 1: 평균간격(1), 2: 평균간격(2) }, 바뀜: s.바뀜 };
}
