# vendor — 밖에서 들인 코드 · 글꼴과 이용권 (2026-11-01)

이 폴더의 파일은 우리 사이트(`burbielab.com/redact/vendor/`)에서 같이 실린다. 실행 중 밖 요청은 없다(CDN 안 씀).
모두 공식 npm 배포에서 받은 바이트 그대로다(고치지 않음 · 줄끝도 안 바꿈 — 저장소 `.gitattributes` 가 `-text`). 이용권 원문은 `licenses/`.
받은 법: 저장소 밖 임시 자리에서 `npm pack pdf-lib@1.17.1 pdfjs-dist@6.4.299` (2026-11-01) → 풀어서 아래 파일만 옮김.

| 파일 | 무엇 | 판 | 이용권 | 출처 | sha256 |
|---|---|---|---|---|---|
| `pdf.min.mjs` | PDF.js — 쪽 그리기 · 글 조각 읽기(찾기 · 다시 읽기) | pdfjs-dist 6.4.299 `build/` | Apache-2.0 (`licenses/pdfjs-dist-LICENSE`) | github.com/mozilla/pdf.js | `57456c8e0c81e46be31174b499ef77f2b9f5ee46d04412ba627320a36755d4c2` |
| `pdf.worker.min.mjs` | PDF.js 워커 | pdfjs-dist 6.4.299 `build/` | Apache-2.0 | 같음 | `9536359f1b8367850d485731ca1d5e45c159a7b7a0912325e539937aa21ceb18` |
| `standard_fonts/Foxit*.pfb` (10) | PDF 에 안 담긴 표준 글꼴(Times · Courier · Symbol · Dingbats)을 그릴 때 쓰는 글꼴 자료 | pdfjs-dist 6.4.299 `standard_fonts/` | BSD-3-Clause 꼴(PDFium Authors · `licenses/pdfjs-standard_fonts-LICENSE_FOXIT`) | 같음 | `STACK.md` 4절 |
| `standard_fonts/LiberationSans-*.ttf` (4) | 같은 까닭(Helvetica · Arial 대신) | 같음 | GPL-2.0 + 글꼴 예외(Red Hat · `licenses/pdfjs-standard_fonts-LICENSE_LIBERATION`) — 바꾸지 않은 글꼴 파일 그대로 · 글꼴 예외로 그 글꼴을 쓴 문서는 GPL 에 묶이지 않는다 | 같음 | `STACK.md` 4절 |
| `pdf-lib.esm.min.js` | pdf-lib — 새 PDF 짓기 · 쪽 옮기기 · 내용 흐름 풀기 | 1.17.1 `dist/` | MIT (`licenses/pdf-lib-LICENSE.md`) | github.com/Hopding/pdf-lib | `72c052d97b4d5d9fa6cdbdcb7ad709f03d4ddb1122390cb3afeba4d88651d969` |

### pdf-lib 묶음 안에 같이 든 것 (pdf-lib 1.17.1 의존)

| 꾸러미 | 이용권 |
|---|---|
| pako 1.0.x | MIT AND Zlib |
| @pdf-lib/standard-fonts 1.0.0 | MIT — 표준 14 글꼴 너비 표(Adobe AFM 자료) |
| @pdf-lib/upng 1.0.1 | MIT |
| tslib 1.x | Apache-2.0 (묶음 맨 위 알림 그대로) |

- 묶음 끝 `sourceMappingURL` 줄은 받은 그대로 두었다. 지도 파일(.map)은 싣지 않는다 — 개발자 도구를 열 때만 같은 자리(우리 사이트)에서 찾는다.
- PDF.js 의 `cmaps/` · `wasm/`(JPX · JBIG2 풀이)은 싣지 않았다 — 글꼴이 안 담긴 한글 PDF · JPEG2000 그림은 쪽 그림에서 빠질 수 있다(가리기 약속과는 별개 · 화면 «범위 밖» 줄).
