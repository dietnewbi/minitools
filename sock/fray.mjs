// 실 한 올이 닳아 끊기는 과정 — 날마다 섬유 상태(yarn.mjs 올) · 털 · 보풀(stitch.mjs 코)을 훑어 «언제 무엇이» 를 표로. 그림은 fray.html.
// TFT §13(trunk_sock): 끊긴 끝은 솔처럼 풀림(고리로 말리지 않음 · mm 꼬리) [I] · 되튐 거리 면 ≈ 0.3 mm · 나일론 ≈ 1 mm · 시간 ≈ 2 µs [I] → 화면은 슬로모션 표시.
// 면 보풀은 떨어지고 나일론 보풀은 남음 [C] · 보풀 지름 면 ≈ 0.4 mm · 나일론 ≈ 0.6 mm [I on C].
import { 올 } from './yarn.mjs';
import { 코, 줄표, 스트레스 } from './stitch.mjs';
import { 바늘 } from './design.mjs';

/** 기본 코 = 발가락 구역에서 가장 센 코(발톱 자리). 바늘 수가 바뀌어도 맞게 셈. **순수.** */
export function 기본코(표 = 줄표()) {
  let 최 = [-1, 0, 0];
  for (let r = 0; r < 표.length; r++) if (표[r].구역 === '발가락') for (let c = 0; c < 바늘; c++) { const s = 스트레스(r, c, 표); if (s > 최[0]) 최 = [s, r, c]; }
  return [최[1], 최[2]];
}

export const 되튐mm = { 면: 0.3, 나일론: 1.0, 스판: 1.0 };
export const 보풀mm = { 면: 0.4, 나일론: 0.6 };
export const 되튐초 = 2e-6;

/** 코 (r, c) 를 0일부터 구멍(+20일)까지 훑어: 섬유 이름 · 섬유마다 끊긴 날 · 끊긴 방식 · 날마다 털/공/떨어진/남은 수. **순수.** */
export function 과정(r, c, 표 = 줄표(), 끝 = 3000) {
  const 첫 = 올(r, c, 0, 표), N = 첫.올들.length, 끊긴날 = Array(N).fill(null), 방식 = Array(N).fill(null), 날들 = [];
  let 구멍날 = null;
  for (let d = 0; d <= 끝; d++) {
    const y = 올(r, c, d, 표), k = 코(r, c, d, 표);
    y.올들.forEach((x, i) => { if (끊긴날[i] === null && ['닳아끊김', '당겨끊김', '빠짐'].includes(x.상태)) { 끊긴날[i] = d; 방식[i] = x.상태; } });
    날들.push({ 날: d, 털: k.털, 공: k.공, 떨어진: k.떨어진, 남은: 끊긴날.filter((b) => b === null).length, 늘음: y.ε });
    if (구멍날 === null && (y.구멍 || k.구멍)) 구멍날 = d;
    if (구멍날 !== null && d >= 구멍날 + 20) break;
  }
  return { 섬유: 첫.올들.map((x) => x.섬유), 끊긴날, 방식, 날들, 구멍날 };
}
