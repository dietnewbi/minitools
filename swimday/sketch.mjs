// 한 달 2D 스케치의 숫자 — 한달() · 수명() · 수영복힘() · 수모힘() 을 날마다 불러 받아 적기만 함. 새 물리 없음.
// 화면 = sketch.html · 시험 = sketch.test.mjs
import { 한달, 수영날배, 젖은걷기분, 기본 } from './swimday.mjs';
import { 수명, 현실배율, 하루, 분당걸음 } from '../sock/life.mjs';
import { 보폭 } from '../sock/gait.mjs';
import { 수영복힘, 수모힘, 수영복끝 } from '../wash/wash.mjs';

export const 날수 = 30; // 월요일에 시작하는 30 일
const 요일 = [0, 2, 4]; // 주 3 회 = 월 · 수 · 금 [I]
export const 수영날 = (d) => 요일.includes((d - 1) % 7); // d = 1 ~ 30
const 분 = (일) => 하루.filter((x) => x.일 === 일).reduce((s, x) => s + x.분, 0);

/** 30 일을 날마다 받아 적음. 몫 1 = 새로 살 때(양말 첫 구멍 · 수영복과 수모는 힘 40 % 잃음). **순수.** */
export function 받아적기() {
  const 줄 = Object.fromEntries(한달().map((x) => [x.이름, x]));
  const 배 = 현실배율('보통') * (1 + (기본.주수영 / 7) * (수영날배 - 1)); // 한달() 과 같은 배
  const 양 = 수명('보통', 날수, 날수, 배), 곡 = (k) => 양[k].곡선.map((x) => x[1]);
  const 번 = [0]; for (let d = 1; d <= 날수; d++) 번.push(번[d - 1] + (수영날(d) ? 1 : 0));
  const 잃음 = (힘) => 번.map((n) => (n ? (1 - 힘(n)) / 수영복끝 : 0));
  return {
    번, 양말: 곡('발가락'), 앞: 곡('발바닥앞'), 뒤: 곡('뒤꿈치'), 수영복: 잃음((n) => 수영복힘(n, 기본.수영복)), 수모: 잃음((n) => 수모힘(n, 기본.수모)),
    끝날: { 양말: 줄.양말.날, 수영복: 줄.수영복.날, 수모: 줄.수모.날 },
    걷기분: 분('걷기'), 세탁분: 분('세탁'), 젖은분: 젖은걷기분, 마일: (분('걷기') * 분당걸음 / 2 * 보폭) / 1609.344, 물F: 기본.물.온도 * 9 / 5 + 32,
  };
}

export const 퍼센트 = (v) => `${Math.round(v * 100)}%`;
export const 남은날 = (o, k) => o.끝날[k] - 날수;

/** 화면에 뜨는 숫자 — 장면(0~4)마다 [숫자, 뜻]. d = 지금 날(장면 1 · 2 만 씀). */
export function 숫자(o, 장면, d = 날수) {
  return [
    () => [`${o.마일.toFixed(1)} miles`, 'walked in the day'],
    () => [`${o.번[d]} ${o.번[d] === 1 ? 'swim' : 'swims'}`, `by day ${d}`],
    () => [퍼센트(o.양말[d]), `of the way to a hole in the sock toe, day ${d}`],
    () => [`${(o.양말[날수] / o.뒤[날수]).toFixed(1)}x`, 'toe wear compared with the heel of the same sock'],
    () => [`${남은날(o, '양말')} days`, 'left in the socks after this month'],
  ][장면]();
}
