# 같이 싣는 남의 코드 — 이용권과 출처 (2026-11-01)

이 폴더의 파일은 아래 공식 배포에서 받은 그대로다(고치지 않음). 이용권 원문은 `licenses/` 에 있다. 판 · 지문(sha256)은 저장소 `STACK.md` 3절.

| 파일 | 무엇 | 판 | 이용권 | 출처 |
|---|---|---|---|---|
| `sql-wasm.js` · `sql-wasm.wasm` | sql.js — SQLite 를 WebAssembly 로 옮긴 것(메모리 안 데이터베이스) | 1.14.2 (2026-08-14 배포) | MIT (`licenses/sql.js-LICENSE`) · 안에 든 SQLite 는 공개 저작물(public domain) | npm `sql.js@1.14.2` `dist/` |

- 실행 중에는 이 사이트 밖으로 요청하지 않는다 — 우리 워커(`../worker.js`)가 `importScripts('./vendor/sql-wasm.js')` 로 싣고 `locateFile` 로 같은 폴더의 `sql-wasm.wasm` 을 부른다(`tools/legal_lint.mjs` L8 이 본다).
- 검증단의 기준 갈래가 쓰는 Papa Parse 5.7.0(MIT)은 **싣지 않는다** — 저장소 `tools/control_vendor/` 에만 있다.
