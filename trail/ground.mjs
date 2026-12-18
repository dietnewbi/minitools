// 땅 — 밟히면 바뀌고 쉬면 돌아온다 (Helbing · Schweitzer · Keltsch · Molnár 1997 PRE 56:2527 식 (1) · (15))
// dG/dt = (G0 − G)/T + I·(1 − G/Gmax)·Σδ(r − r_α)
// 여기서 G 는 0(풀 그대로) ~ 1(Gmax · 맨흙)로 잼 · G0 = 0 · 덮개 = 1 − G.
// 한 번 밟힘(한 칸에 한 사람 들어옴) = G += i·(1 − G) → 밟힘 n 번 뒤 덮개 = (1 − i)^n.

// 50 % 덮개 잃는 밟힘 수 → 한 번 세기 i
export const 세기 = n50 => 1 - Math.pow(0.5, 1 / n50);

// 땅 종류 — 값은 여기 한 곳(한 값). 출처 표시는 고증.md 와 같음.
export const 땅 = {
  '고산 풀': { en: 'Alpine grass', n50: 445, T: 120, 색: [[86, 150, 70], [150, 118, 78]] },   // n50 [C Cole 1995 · 호주 440~450] · T [I 1년 뒤 흔적 → e^-3]
  '질긴 풀': { en: 'Tough grass', n50: 1600, T: 120, 색: [[70, 140, 60], [150, 118, 78]] },   // n50 [C-weak 몬태나 1,600 감소 없음 → 하한] · T [I]
  '눈': { en: 'Snow', n50: 10, T: 2, 색: [[244, 246, 250], [170, 178, 196]] },                 // n50 · T [G → I 몇십 번에 다져짐 · 이틀이면 새 눈]
  '카펫': { en: 'Office carpet', n50: 5000, T: Infinity, 색: [[96, 112, 150], [150, 146, 136]] }, // n50 [G] · T 무한(회복 없음) [I]
};
export const 기본땅 = '고산 풀';

export function 새땅(w, h, 종류 = 기본땅) {
  const g = 땅[종류];
  return { w, h, 종류, i: 세기(g.n50), T: g.T, G: new Float32Array(w * h), 포장: new Uint8Array(w * h), 밟힘: new Uint32Array(w * h) };
}

// 칸 (x, y) 에 한 사람 — 포장 칸은 안 바뀜
export function 밟기(m, x, y) {
  const k = y * m.w + x;
  if (m.포장[k]) return;
  m.G[k] += m.i * (1 - m.G[k]);
  m.밟힘[k]++;
}

// dt 일 쉬면 G0(=0) 쪽으로 — 정확해: G·e^(−dt/T)
export function 쉬기(m, dt) {
  if (!isFinite(m.T)) return;
  const f = Math.exp(-dt / m.T);
  for (let k = 0; k < m.G.length; k++) if (!m.포장[k]) m.G[k] *= f;
}

export const 덮개 = (m, k) => (m.포장[k] ? 0 : 1 - m.G[k]);
// 길 «편함» (끌림 계산에 쓰는 G) — 포장은 Gmax
export const 편함 = (m, k) => (m.포장[k] ? 1 : m.G[k]);

// 밟힘만 n 번(회복 없음) 뒤 덮개
export const 덮개뒤 = (n, 종류 = 기본땅) => Math.pow(1 - 세기(땅[종류].n50), n);
