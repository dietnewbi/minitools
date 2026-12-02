// engine.mjs — 글자 꺼내기의 순수 부분 (2026-11-01)
// 사용자 원문 *"제 2 제3의 서비스도 uiux 처럼 만들도록하자 되도록 디테일하게"* — 화면 없이 도는 몫만 여기 둔다.
// 화면(app.js)과 검사(engine.test.mjs · 검증단)가 같은 파일을 읽는다. DOM · 망 · 저장소를 만지지 않는다.

/** 언어 고르기 — 화면 값('ko' · 'en' · 'both') → tesseract 언어 열. 모르는 값은 둘 다. */
export function langsFor(choice) {
  if (choice === 'ko') return 'kor';
  if (choice === 'en') return 'eng';
  return 'kor+eng';
}

/** 처음 고를 언어 — 브라우저 언어가 ko 로 시작하면 둘 다(한글 문서에 영어가 섞인다), 아니면 영어. */
export function defaultChoice(navLang) {
  return /^ko\b/i.test(String(navLang || '')) ? 'both' : 'en';
}

/** 실을 언어 파일 이름들 — 'kor+eng' → ['kor', 'eng'] */
export function langFiles(langs) {
  return String(langs).split('+').filter(Boolean).map((l) => l + '.traineddata.gz');
}

const HANGUL = /[가-힣]/;
const isHangulSyl = (t) => /^[가-힣]$/.test(t);

/** 한 줄 안 낱자 띄어짐 고치기 — «가 나 다 라 마» 처럼 한 음절씩 띄운 줄(엔진이 가끔 낸다)을 붙인다.
 *  토큰 넷 이상 · 한 음절 한글 토큰이 70% 이상일 때만. 영어 줄은 안 건드린다. */
export function fixSpacedHangul(line) {
  const toks = line.trim().split(/ +/);
  if (toks.length < 4) return line;
  const single = toks.filter(isHangulSyl).length;
  if (single / toks.length < 0.7) return line;
  let out = '';
  toks.forEach((t, i) => {
    if (i && !(isHangulSyl(t) && isHangulSyl(toks[i - 1]))) out += ' ';
    out += t;
  });
  return out;
}

/** 결과 글 다듬기.
 *  - 줄끝 CRLF → LF · 줄 끝 빈칸 지움 · 글 앞뒤 빈 줄 지움
 *  - 빈 줄 여럿 → 하나 (문단 경계는 남긴다)
 *  - join: 문단 안 줄바꿈을 합친다. 영어 줄끝 «-» 로 끊긴 낱말은 붙이고, 나머지는 빈칸 하나로.
 *  - 낱자 띄어짐 고치기(fixSpacedHangul)는 늘 한다. */
export function tidy(text, { join = false } = {}) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map((l) => fixSpacedHangul(l.replace(/[ \t ]+$/g, '').replace(/^[ \t ]+/, '')));
  const paras = [];
  let cur = [];
  for (const l of lines) {
    if (l === '') { if (cur.length) { paras.push(cur); cur = []; } }
    else cur.push(l);
  }
  if (cur.length) paras.push(cur);
  const joinPara = (ls) => {
    if (!join) return ls.join('\n');
    let s = ls[0];
    for (let i = 1; i < ls.length; i++) {
      const next = ls[i];
      if (/[A-Za-z]-$/.test(s) && /^[a-z]/.test(next)) s = s.slice(0, -1) + next;
      else s += ' ' + next;
    }
    return s;
  };
  return paras.map(joinPara).join('\n\n');
}

/** 받기 파일 이름 — «계약서.png» → «계약서-text.txt». 이름 없는 것(붙여넣기)은 날짜로. 파일 이름에 못 쓰는 글자는 «_». */
export function outName(srcName, now = new Date()) {
  const base = String(srcName || '').replace(/\.[^.\\/]*$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 80);
  if (base && !/^(image|clipboard)$/i.test(base)) return base + '-text.txt';
  const p = (n) => String(n).padStart(2, '0');
  return `text-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.txt`;
}

/** 상자 자르기 — 화면에 그린 상자(보이는 크기 기준) → 원본 그림 화소 상자.
 *  box = {x, y, w, h} (끈 방향이 거꾸로면 음수 폭도 받는다) · shown = {w, h} · natural = {w, h}
 *  너무 작은 상자(원본 기준 한 변 < min)는 null — 화면은 그때 전체를 쓴다. */
export function cropRect(box, shown, natural, min = 8) {
  if (!box || !shown || !natural || !(shown.w > 0) || !(shown.h > 0)) return null;
  const sx = natural.w / shown.w, sy = natural.h / shown.h;
  let x0 = Math.min(box.x, box.x + box.w), x1 = Math.max(box.x, box.x + box.w);
  let y0 = Math.min(box.y, box.y + box.h), y1 = Math.max(box.y, box.y + box.h);
  x0 = Math.max(0, Math.floor(x0 * sx)); y0 = Math.max(0, Math.floor(y0 * sy));
  x1 = Math.min(natural.w, Math.ceil(x1 * sx)); y1 = Math.min(natural.h, Math.ceil(y1 * sy));
  const w = x1 - x0, h = y1 - y0;
  if (w < min || h < min) return null;
  return { x: x0, y: y0, w, h };
}

/** 엔진에 넘길 배율 — 작은 그림은 키운다(글자 높이가 작으면 엔진이 놓친다) · 너무 큰 그림은 줄인다(메모리).
 *  긴 변 1600 미만이면 1600 까지(최대 3배) · 화소 수 1,600만 넘으면 그 아래로. */
export function scaleFor(w, h, { target = 1600, maxUp = 3, maxPx = 16e6 } = {}) {
  if (!(w > 0) || !(h > 0)) return 1;
  let s = 1;
  const long = Math.max(w, h);
  if (long < target) s = Math.min(maxUp, target / long);
  if (w * h * s * s > maxPx) s = Math.sqrt(maxPx / (w * h));
  return Math.round(s * 1000) / 1000;
}

/** PDF 쪽에 글자 층이 있나 — 글자 층 글자(빈칸 뺌)가 문턱 이상이면 그 글을 그대로 쓴다(그림으로 읽는 것보다 정확). */
export function pdfHasText(str, min = 20) {
  return String(str || '').replace(/\s+/g, '').length >= min;
}

/** PDF 에서 읽을 쪽 — 앞에서부터 최대 max 쪽(메모리 · 시간). */
export function pdfPages(count, max = 20) {
  const n = Math.max(0, Math.min(Number(count) || 0, max));
  return Array.from({ length: n }, (_, i) => i + 1);
}

/** 넣은 파일의 갈래 — 'pdf' · 'image' · null(못 받음) */
export function kindOf(name, type) {
  if (type === 'application/pdf' || /\.pdf$/i.test(name || '')) return 'pdf';
  if (/^image\/(png|jpeg|webp|gif|bmp)$/.test(type || '') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(name || '')) return 'image';
  return null;
}

// ---- 재기 (검증단 · 화면 기대치) ----

/** 편집 거리 */
export function editDistance(a, b) {
  a = [...a]; b = [...b];
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** 글자 맞음(%) — 빈칸을 뺀 글자로 1 − 편집거리/정답길이 (0 아래는 0). */
export function charAccuracy(expected, got) {
  const e = String(expected || '').replace(/\s+/g, ''), g = String(got || '').replace(/\s+/g, '');
  if (!e.length) return g.length ? 0 : 100;
  return Math.max(0, Math.round((1 - editDistance(e, g) / e.length) * 1000) / 10);
}

/** 낱말 찾음(%) — 정답 낱말(빈칸으로 가른 것) 중 결과에 그대로 나온 비율. 빈칸 차이는 무시하고 찾는다. */
export function wordsFound(expected, got) {
  const words = String(expected || '').split(/\s+/).map((w) => w.replace(/[.,:;!?()'"“”‘’]/g, '')).filter((w) => w.length >= 2);
  if (!words.length) return 100;
  const hay = String(got || '').replace(/\s+/g, '');
  const n = words.filter((w) => hay.includes(w)).length;
  return Math.round((n / words.length) * 1000) / 10;
}

export const hasHangul = (s) => HANGUL.test(String(s || ''));
