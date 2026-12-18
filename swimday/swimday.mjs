// 수영하기 한 달 — 빌드업 8(trunk_buildup.md §3 «한 사람의 한 달 — 수영 주 3 회 · 걷기 매일 · 세탁»).
// 한 편 = 한 물음: «수영 다니는 사람은 양말 · 수영복 · 수모 가운데 뭘 먼저 새로 사나?»
// 새 식 없음 — 이미 있는 수명(번 · 날)을 «주 몇 번» 달력 날로만 바꿈.
import { 수명 as 양말수명, 현실배율, 하루, 젖은마찰 } from '../sock/life.mjs';

// 빌드업 9: 수영 날 = 샤워 뒤 젖은 발로 집까지 걷는 분 [I] — 그 몫만 마찰 ×(1 + 젖은마찰)
export const 젖은걷기분 = 15;
const 걷기합 = 하루.filter((x) => x.일 === '걷기').reduce((s, x) => s + x.분, 0);
export const 수영날배 = 1 + 젖은마찰 * (젖은걷기분 / 걷기합);
import { 물수명, 수모물수명, 기준물 } from '../pool/pool.mjs';
import { 수영복기본 } from '../wash/wash.mjs';

export const 기본 = { 주수영: 3, 물: 기준물, 수영복: '나일론 스판', 수모: '실리콘', 세탁: '섬세', 주세탁: null }; // 주세탁 null = 수영마다 · 나머지 날은 헹굼만 [I]
// 수영복 세탁 방식 — 빌드업 11. 섬세 = 제조사 권장(찬물 · 울 코스 · 자연 건조) · 막빨기 = 40 °C 표준 코스 + 고온 건조기
export const 세탁법 = { 섬세: 수영복기본, 막빨기: { 온도: 40, 코스: '표준', rpm: 800, 건조: '건조기 고온' } };

const 번을날 = (번, 주) => (주 > 0 ? Math.round((번 / 주) * 7) : Infinity);

export function 한달(o = {}) {
  const c = { ...기본, ...o };
  const 평균배 = 1 + (Math.min(7, c.주수영) / 7) * (수영날배 - 1);
  const 양말 = 양말수명('보통', 1500, 50, 현실배율('보통') * 평균배);
  const [첫구역, 첫] = Object.entries(양말).sort((a, b) => a[1].날 - b[1].날)[0];
  const 몫 = c.주세탁 == null || c.주수영 <= 0 ? 1 : Math.min(1, c.주세탁 / c.주수영);
  const 복번 = 물수명(c.물, c.수영복, 세탁법[c.세탁], 몫), 모번 = 수모물수명(c.물, c.수모);
  const 줄 = [
    { 이름: '양말', en: 'Socks (cotton, walked daily)', 날: 첫.날, 까닭: `${첫구역} 첫 구멍 · 매일 걷기 · 세탁 [sock/life.mjs]` },
    { 이름: '수영복', en: `Swimsuit (${c.수영복 === '나일론 스판' ? 'nylon/elastane' : 'PBT/polyester'})`, 날: 번을날(복번, c.주수영), 번: 복번, 까닭: `${복번} 번 · 염소 ${c.물.ppm} ppm ${c.물.온도} °C [pool/pool.mjs]` },
    { 이름: '수모', en: `Cap (${c.수모 === '실리콘' ? 'silicone' : 'latex'})`, 날: 번을날(모번, c.주수영), 번: 모번, 까닭: `${모번} 번 · 같은 물 [pool/pool.mjs 수모물수명]` },
  ];
  return 줄.sort((a, b) => a.날 - b.날);
}
