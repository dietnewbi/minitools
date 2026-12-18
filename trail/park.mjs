// 공원 — 땅 + 걷는 사람을 합쳐 날을 돌림. 지표: 길 칸 · 돌아가는 몫 · 포장 몫 · 첫 길 날.
import { 새땅, 밟기, 쉬기, 덮개 } from './ground.mjs';
import { 길지도, 방향, 보통 } from './walker.mjs';
import { 난수 } from '../wash/laundry.mjs';

export const 크기 = { w: 48, h: 36 }; // 칸 = 1 m [I 작은 캠퍼스 잔디밭]
// 문 — 포장 둘레 위 네 곳(서 · 북동 · 동 · 남)
export const 기본문 = [[0, 18], [47, 0], [47, 26], [14, 35]];
export const 걷는초 = 600; // 하루 사람을 10 분에 몰아 걷게 함 — 밟힘 합은 같음 · 회복은 하루 단위 [I 화면용]

export function 새공원(o = {}) {
  const { w, h } = 크기;
  const 판 = {
    w, h, 문: o.문 || 기본문, 하루사람: o.하루사람 ?? 100, 걷기: { ...보통, A: o.A ?? 보통.A, ...(o.상한 !== undefined ? { 상한: o.상한 } : {}) }, // 상한 — 틀린 판 재현용(Infinity = 칸 1 의 상한 없던 판)
    땅: 새땅(w, h, o.종류), r: 난수(o.씨 ?? 1), 날: 0, 초: 0, 낸: 0, 사람: [], V: null,
    오늘: { 걸은: 0, 곧은: 0, 포장걸음: 0, 걸음: 0 }, 첫길날: null, 기록: [],
  };
  if (o.둘레) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++)
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) 판.땅.포장[y * w + x] = 1;
  판.V = 길지도(판.땅, 판.걷기.σ);
  return 판;
}

export function 포장칠(판, x, y, 켬 = 1) {
  if (x < 0 || y < 0 || x >= 판.w || y >= 판.h) return;
  판.땅.포장[y * 판.w + x] = 켬; if (!켬) 판.땅.G[y * 판.w + x] = 0;
}
export const 길새로 = 판 => { 판.V = 길지도(판.땅, 판.걷기.σ); };

function 내보내기(판) {
  const n = 판.문.length, a = Math.floor(판.r() * n);
  let b = Math.floor(판.r() * (n - 1)); if (b >= a) b++;
  const s = 판.문[a], d = 판.문[b];
  판.사람.push({ p: [s[0], s[1]], 목: d, 칸: -1, 걸은: 0, 곧은: Math.hypot(d[0] - s[0], d[1] - s[1]) });
}

// dt 초 — 반 걸음씩 나눠 칸 건너뛰기 없게
export function 걸음(판, dt = 1) {
  const 간격 = 걷는초 / 판.하루사람, o = 판.걷기, { w, h } = 판;
  for (let t = 0; t < dt; t++) {
    판.초++;
    while (판.낸 < 판.하루사람 && 판.낸 * 간격 <= 판.초) {
      내보내기(판); 판.낸++;
      if (판.낸 % Math.ceil(판.하루사람 / 4) === 0) 길새로(판);
    }
    for (let i = 판.사람.length - 1; i >= 0; i--) {
      const s = 판.사람[i];
      for (let 반 = 0; 반 < 2; 반++) {
        let [ex, ey] = 방향(s.p, s.목, 판.V, w, h, o);
        const 각 = (판.r() - 0.5) * 2 * o.흔들림, c = Math.cos(각), sn = Math.sin(각);
        [ex, ey] = [ex * c - ey * sn, ex * sn + ey * c];
        const L = o.빠르기 / 2;
        s.p[0] = Math.min(w - 1, Math.max(0, s.p[0] + ex * L));
        s.p[1] = Math.min(h - 1, Math.max(0, s.p[1] + ey * L));
        s.걸은 += L;
        const k = Math.round(s.p[1]) * w + Math.round(s.p[0]);
        if (k !== s.칸) { s.칸 = k; 밟기(판.땅, Math.round(s.p[0]), Math.round(s.p[1])); 판.오늘.걸음++; if (판.땅.포장[k]) 판.오늘.포장걸음++; }
      }
      if (Math.hypot(s.목[0] - s.p[0], s.목[1] - s.p[1]) < 1 || s.걸은 > 4 * s.곧은 + 20) {
        판.오늘.걸은 += s.걸은; 판.오늘.곧은 += s.곧은; 판.사람.splice(i, 1);
      }
    }
    if (판.낸 >= 판.하루사람 && !판.사람.length) { 날끝(판); return true; }
  }
  return false;
}

function 날끝(판) {
  쉬기(판.땅, 1);
  판.날++;
  const 지 = 지표(판);
  판.기록.push(지);
  if (판.첫길날 === null && 지.길칸 > 0) 판.첫길날 = 판.날;
  판.낸 = 0; 판.초 = 0; 판.오늘 = { 걸은: 0, 곧은: 0, 포장걸음: 0, 걸음: 0 };
  길새로(판);
}

// 하루 통째 (화면 없이)
export function 하루(판) { while (!걸음(판, 걷는초)); return 판.기록[판.기록.length - 1]; }
export function 날들(판, n) { for (let d = 0; d < n; d++) 하루(판); return 판.기록[판.기록.length - 1]; }

// 길칸 = 잔디 칸 가운데 덮개 50 % 아래 · 흙칸 = 10 % 아래
export function 지표(판) {
  let 길칸 = 0, 흙칸 = 0;
  for (let k = 0; k < 판.땅.G.length; k++) {
    if (판.땅.포장[k]) continue;
    const c = 덮개(판.땅, k);
    if (c < 0.5) 길칸++;
    if (c < 0.1) 흙칸++;
  }
  const o = 판.오늘;
  return { 날: 판.날, 길칸, 흙칸, 돌아감: o.곧은 ? o.걸은 / o.곧은 : 1, 포장몫: o.걸음 ? o.포장걸음 / o.걸음 : 0 };
}
