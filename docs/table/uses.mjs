// uses.mjs — 첫자리 검사 판 원본 다리 (mix-kit 이 떠 옴 · 2026-11-02)
// item.js 는 window.GAME_USES['ledger_benford.js']() 로 판 원본을 받는다(game product/tools/build_game.py 의 꼴 — 부를 때마다 새 판).
// 넘기는 여섯(의심문턱 · 최소수 · 기대 · 첫자리들 · 카이제곱 · 상태of)은 전부 원본을 경로로 불러 그대로 넘긴다(./eng/benford.mjs = game/ledger_benford.js) — 판정은 한 줄도 다시 쓰지 않는다.
// 기대는 원래 export 가 아니라 한 줄을 떠 왔다 — 2026-11-02 game 7efb442 가 export 해 떠 온 줄이 사라졌다(작업 PC NOTE 6).
import * as B from './eng/benford.mjs';
(window.GAME_USES = window.GAME_USES || {})['ledger_benford.js'] = () => ({ 의심문턱: B.의심문턱, 최소수: B.최소수, 기대: B.기대, 첫자리들: B.첫자리들, 카이제곱: B.카이제곱, 상태of: B.상태of });
