# vendor — 밖에서 들인 코드와 이용권

이 폴더의 파일은 우리 사이트(`burbielab.com/clean/vendor/`)에서 같이 실린다. 실행 중 밖 요청은 없다(CDN 안 씀).

## pdf-lib.esm.min.js

- 무엇: pdf-lib **1.17.1** — npm `pdf-lib@1.17.1` 묶음의 `dist/pdf-lib.esm.min.js` 를 바꾸지 않고 그대로 옮김(받은 날 2026-11-01 · `npm pack pdf-lib@1.17.1`)
- 크기 523,417 B (gzip 206,274 B) · sha256 `72c052d97b4d5d9fa6cdbdcb7ad709f03d4ddb1122390cb3afeba4d88651d969`
- 출처: https://github.com/Hopding/pdf-lib · https://www.npmjs.com/package/pdf-lib
- 쓰는 곳: PDF 의 정보 사전(Info) · XMP 메타데이터 스트림을 지우고 다시 저장할 때만(PDF 를 넣었을 때만 싣는다)
- 끝줄의 `//# sourceMappingURL=pdf-lib.esm.min.js.map` 은 개발자 도구를 열 때만 같은 자리(우리 사이트)에서 찾는다. 지도 파일은 싣지 않는다

이용권 — **MIT**

```
MIT License

Copyright (c) 2019 Andrew Dillon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### 묶음 안에 같이 든 것 (pdf-lib 1.17.1 의 의존 · yarn.lock 판)

| 꾸러미 | 판 | 이용권 |
|---|---|---|
| pako | 1.0.11 | MIT AND Zlib (© 2014-2017 Vitaly Puzrin, Andrey Tupitsin) |
| @pdf-lib/standard-fonts | 1.0.0 | MIT (© 2019 Andrew Dillon) — 표준 14 글꼴 너비 표(Adobe AFM 자료 · 그 자료의 이용 조건은 꾸러미 안 알림 그대로) |
| @pdf-lib/upng | 1.0.1 | MIT (© 2017 Photopea) |
| tslib | 1.11.1 | Apache-2.0 (© Microsoft Corporation) — 묶음 맨 위 알림 글이 그대로 남아 있다 |
