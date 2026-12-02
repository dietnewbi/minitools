// fb.mjs — 피드백 장치 **꼴만 · 꺼 둠** (2026-11-02 · 요청서 261102-mix-pdf «fb.mjs(꺼 둠: ENDPOINT '' · START 2099)»)
// 받은 순간 👍 · 👎 와 «단계까지 걸린 초»만 보낼 자리다. 글 · 파일 · 찾은 낱말 · 파일 이름은 절대 안 싣는다.
// **꺼 둔 까닭**: 공용 피드백 서버 schema 의 svc 목록에 이 묶음(pdf)이 없다 · 처리방침 고지 전이다.
//   그래서 받는 곳을 비웠고 START 를 2099 로 밀었다 — enabled() · on() 은 늘 거짓이고 보내는 길(fetch)이 아예 없다.
//   app.json connect 도 비었다(둘은 짝 · 세 앱 legal_lint 의 L9 · 1).
//   이름이 둘인 까닭: text-lift · pdf-redact 자는 ENDPOINT 줄을, meta-clean 자는 FB_URL 줄을 읽는다 — 같은 빈 값이다.
//   켜는 법: schema 에 svc 'pdf' 와 단계를 더해 서버를 다시 올린 뒤 → 받는 곳 · connect 를 같이 채우고 START 를 고지 7일 뒤로, 보내는 길은 그때 짓는다.
export const ENDPOINT = '';
export const FB_URL = '';
export const START = '2099-01-01T00:00:00+09:00';
export const SVC = 'pdf';
export const STEPS = ['in', 'text', 'clean', 'redact', 'fail'];   // 넣기 · 글자 받기 · 지운 사본 받기 · 가린 사본 받기 · 실패

/** 켜졌나 — 받는 곳이 있고 지금이 START 이후일 때만. now 는 시험에서 주입한다. 지금은 늘 거짓. */
export const enabled = (now = Date.now()) => !!ENDPOINT && now >= Date.parse(START);
export const on = enabled;
const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
const marks = {};

/** 단계에 처음 닿은 때(쪽을 연 뒤 초)를 적는다. 같은 단계는 처음 한 번만 · 이 탭 안에만. */
export function mark(step, now = (typeof performance !== 'undefined' ? performance.now() : 0)) {
  if (STEPS.includes(step) && !(step in marks)) marks[step] = Math.round((now - t0) / 1000);
  return { ...marks };
}

/** 보내기 — 꺼져 있으니 아무것도 안 하고 false. */
export function send() { return false; }
