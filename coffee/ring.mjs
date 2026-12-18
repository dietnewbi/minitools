// 커피 자국 동그라미 — 컵 들었더니 테두리 (gal-cu4w5 · 개념 넘김 3번)
// 근거: D:\workspace\game\data\game\tft\trunk_커피자국.md
//  §3 Deegan 1997: 끝 고정 + 끝 증발 → 안쪽 물이 끝으로 흐르며 알갱이를 실어 감 [C]
//  §3-2 J ∝ (R − r)^(−λ), λ = (π − 2θ)/(2π − 2θ) [C]
//  §3-3 붙었다 미끄러짐 → 겹 고리 [C] · 문턱 각 · 미끄러지는 폭 숫자는 [G]
//  §4 길쭉 알갱이 → 표면에서 엉겨 끝까지 못 감 [C] · 붙잡힐 확률 숫자는 [G]
//  §5 생나무 → 결 방향 타원 [C] · 타원비 숫자는 [G]

export const λ = (θ) => (Math.PI - 2 * θ) / (2 * Math.PI - 2 * θ); // θ 라디안

// 바닥 3종 — 하얀 고리 · 타원비 · 고정 세기는 어림 [G]
export const 바닥 = {
  glass: { 이름: 'Glass', 타원비: 1, 하얀고리: false, 스밈: false, 문턱: 0.45 },
  finished: { 이름: 'Finished wood', 타원비: 1, 하얀고리: true, 스밈: false, 문턱: 0.4 },
  raw: { 이름: 'Raw wood', 타원비: 1.4, 하얀고리: false, 스밈: true, 문턱: 0.35 },
};

// 습도 → 컵 겉 맺힘 물 → 방울 접촉각(납작함) [G]: 습할수록 물 많아 덜 납작
export const 첫각 = (습도) => (8 + 22 * Math.min(1, Math.max(0, (습도 - 30) / 60))) * Math.PI / 180;

function 씨앗(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// 얇은 방울 h(r) = h0 (1 − r²/R²) · 끝 고정 · 증발 J(r) = J0 (1 − r²/R²)^(−λ) (Deegan 꼴 · (R−r)^−λ 와 끝 차수 같음)
// 질량: ∂h/∂t + (1/r)∂(r h v)/∂r + J = 0 → r h v = −∫0^r (∂h/∂t + J) r' dr'
export function 속도표(R, θ, 칸 = 200) {
  const l = λ(θ), dr = R / 칸, J = [], 표 = new Float64Array(칸 + 1);
  let 전체 = 0;
  for (let i = 0; i < 칸; i++) { const r = (i + 0.5) * dr; J[i] = Math.pow(Math.max(1e-6, 1 - (r / R) ** 2), -l); 전체 += J[i] * r * dr; }
  // ∂h/∂t = ḣ0 (1 − r²/R²) · 총 증발 = 총 부피 감소 → ḣ0 ∫(1−r²/R²) r dr = −전체
  const ḣ0 = -전체 / (R * R / 4);
  let 누적 = 0;
  for (let i = 0; i < 칸; i++) {
    const r = (i + 0.5) * dr, 모양 = 1 - (r / R) ** 2;
    누적 += (ḣ0 * 모양 + J[i]) * r * dr;
    const re = (i + 1) * dr, he = Math.max(1e-3, 1 - (re / R) ** 2);
    표[i + 1] = -누적 / (re * he); // h0 로 나눈 속도 (ḣ0 단위) — 양수 = 바깥
  }
  for (let i = 0; i <= 칸; i++) 표[i] /= -ḣ0; // 마름 시간 1 · 첫 높이 1 단위 → 반지름/마름시간
  return { 표, dr };
}

// 둥근 알갱이 바닥 붙음 — 걸음(마름 시간 1/400)마다 확률 [G] · 테두리 몫을 Deegan 1997 «roughly 90 percent»(10 μm 공) 에 맞춘 값 · 0 이면 옛 모형(0.97)
export const 바닥붙음 = 0.0005;

// 한 번 마르기 — 알갱이 n 개 · 반환: 쌓인 자리 [{x,y}] · 고리 반지름들
export function 마르기({ R = 1, 습도 = 60, n = 3000, 미끄럼 = false, 길쭉 = false, 붙음 = 바닥붙음, 바닥키 = 'glass', 씨 = 7, 걸음 = 400, 까지 = 1 } = {}) {
  const 판 = 바닥[바닥키], 난 = 씨앗(씨);
  const 점 = [];
  for (let i = 0; i < n; i++) { const r = R * Math.sqrt(난()), a = 2 * Math.PI * 난(); 점.push({ r, a, 섬: false }); }
  let θ0 = 첫각(습도), Rn = R, 고리 = [R];
  let 표 = 속도표(Rn, θ0);
  const 쌓임 = [];
  for (let k = 0; k < 걸음 * 까지; k++) {
    const 남음 = 1 - k / 걸음, θ = θ0 * 남음; // 끝 고정이면 부피 ∝ 각 → 시간에 따라 곧게 줄어듦
    // 붙었다 미끄러짐: 각이 문턱(첫각 몫) 밑이면 끝이 안으로 툭 — 폭 15 % [G]
    if (미끄럼 && θ < θ0 * 판.문턱 * (고리.length) ** -0.2 && 고리.length < 4 && 남음 > 0.08) {
      Rn *= 0.85; 고리.push(Rn); θ0 = θ / 남음 * 1.6; 표 = 속도표(Rn, Math.max(0.02, θ));
      for (const p of 점) if (!p.섬 && p.r >= Rn * 0.98) { p.섬 = true; 쌓임.push(p); }
    }
    const dt = 1 / 걸음, 끝몫 = 1 / (남음 + 0.01); // h0 = 남음 → 마를수록 흐름 빨라짐 (Deegan 끝 가속)
    for (const p of 점) {
      if (p.섬) continue;
      if (길쭉 && 난() < 0.02) { p.섬 = true; 쌓임.push(p); continue; } // 표면에 엉겨 그 자리 [G]
      if (!길쭉 && 붙음 && 난() < 붙음) { p.섬 = true; 쌓임.push(p); continue; } // 둥근 공이 가라앉아 바닥에 붙음 — 걸음마다 같은 확률 [G · Deegan 약 90 % 에 맞춤]
      const i = Math.min(표.표.length - 1, Math.floor(p.r / 표.dr));
      p.r = Math.min(Rn, p.r + 표.표[i] * dt * 끝몫);
      if (p.r >= Rn * 0.995) { p.r = Rn * (0.985 + 0.012 * 난()); p.섬 = true; 쌓임.push(p); }
    }
  }
  for (const p of 점) if (!p.섬) { p.섬 = true; 쌓임.push(p); } // 다 마름(또는 까지에서 멈춤) — 남은 건 그 자리
  const 타 = 판.타원비;
  return { 자리: 쌓임.map((p) => ({ x: p.r * Math.cos(p.a) * Math.sqrt(타), y: p.r * Math.sin(p.a) / Math.sqrt(타), r: p.r })), 고리, R, 타원비: 타 };
}

// 볼 숫자: 테두리 몫 = 바깥 10 % 띠(첫 반지름 기준) 알갱이 ÷ 전체 · 고르게면 0.19
export const 테두리몫 = (결과) => 결과.자리.filter((p) => p.r >= 0.9 * 결과.R).length / 결과.자리.length;
