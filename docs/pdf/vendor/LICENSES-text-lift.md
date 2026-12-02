# 같이 싣는 남의 코드 · 자료 — 이용권과 출처 (2026-11-01)

이 폴더의 파일은 아래 공식 배포에서 받은 그대로다(고치지 않음). 이용권 원문은 `licenses/` 에 있다. 판 · 지문(sha256)은 저장소 `STACK.md` 3절.

| 파일 | 무엇 | 판 | 이용권 | 출처 |
|---|---|---|---|---|
| `tesseract.esm.min.js` · `worker.min.js` | tesseract.js — 브라우저 OCR 감싸개 | 7.0.0 | Apache-2.0 (`licenses/tesseract.js-LICENSE.md` · 묶음 안 고지 `licenses/tesseract.js-bundle-notices.txt` · `licenses/tesseract.js-worker-notices.txt`) | npm `tesseract.js@7.0.0` `dist/` |
| `tesseract-core-lstm.wasm.js` · `tesseract-core-simd-lstm.wasm.js` · `tesseract-core-relaxedsimd-lstm.wasm.js` | tesseract.js-core — Tesseract OCR 엔진(WebAssembly) · LSTM 전용 셋(기기 지원에 따라 하나만 받는다) | 7.0.0 | Apache-2.0 (`licenses/tesseract.js-core-LICENSE`) | npm `tesseract.js-core@7.0.0` |
| `kor.traineddata.gz` · `eng.traineddata.gz` | Tesseract 학습 자료 tessdata_fast 한국어 · 영어(우리가 gzip -9 로만 묶음) | 커밋 `87416418657359cb625c412a48b6e1d6d41c29bd` (2024-08-01) | Apache-2.0 (`licenses/tessdata_fast-LICENSE`) | github.com/tesseract-ocr/tessdata_fast |
| `pdf.min.mjs` · `pdf.worker.min.mjs` | PDF.js — PDF 쪽 그리기 · 글자 층 읽기 | 6.4.299 | Apache-2.0 (`licenses/pdfjs-dist-LICENSE`) | npm `pdfjs-dist@6.4.299` `build/` |

- 실행 중에는 이 사이트 밖으로 요청하지 않는다 — 엔진 · 언어 파일 · 워커를 모두 이 폴더에서 부른다(`app.js` 의 `V` · `tools/legal_lint.mjs` L8 이 본다).
- 묶음 파일 끝의 `sourceMappingURL` 줄은 받은 그대로 두었다. 지도 파일(.map)은 싣지 않는다 — 개발자 도구를 열 때만 찾는다.
