// engine.mjs — CSV 열어 보기 엔진의 순수 부분 (2026-11-01)
// 바이트 → 글(인코딩 판별) → 칸(구분자 판별 · 따옴표) → 열 이름 · 꼴(숫자 · 글) → SQL 문. 화면(app.js) · 검증단(control_run.mjs) · 시험이 같은 것을 부른다.
// 망 · 저장 · DOM 을 쓰지 않는다. 브라우저와 Node 24 둘 다에서 돈다(TextDecoder 'euc-kr' = WHATWG 의 windows-949 · CP949).

export const MAX_BYTES = 200 * 1024 * 1024;   // 넣는 파일 하나 상한 — 탭 메모리
export const DELIMS = [',', '\t', ';', '|'];
export const SHOW_ROWS = 200;                  // 결과 표에 보이는 줄(받기에는 전부)

/** 바이트 → { text, enc }. BOM(UTF-8 · UTF-16) → 엄격한 UTF-8 → CP949(한국 엑셀 기본 «CSV(쉼표로 분리)») 차례. */
export function decode(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return { text: new TextDecoder('utf-8').decode(b.subarray(3)), enc: 'utf-8-bom' };
  if (b[0] === 0xff && b[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), enc: 'utf-16le' };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), enc: 'utf-16be' };
  // BOM 없는 UTF-16LE — 앞 바이트의 홀수 자리가 거의 0 이면
  const n = Math.min(b.length, 4000);
  if (n >= 8) {
    let z = 0; for (let i = 1; i < n; i += 2) if (b[i] === 0) z++;
    if (z / (n / 2) > 0.6) return { text: new TextDecoder('utf-16le').decode(b), enc: 'utf-16le' };
  }
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(b), enc: 'utf-8' }; } catch { /* UTF-8 이 아니다 */ }
  // BOM 없는 UTF-16LE 인데 한글이 대부분이라 홀수 자리 0 이 적은 판(2026-11-01 game probe_svc_csv 공격 «UTF-16LE BOM 없음 · 한글이 대부분» 이 뚫음 —
  //   위 0 비율 길을 못 넘어 «인코딩 모름» 으로 깨졌다). 줄바꿈 · 탭 · 쉼표 바로 뒤에 0 바이트가 붙는 짝 자리가 둘 이상이면 UTF-16LE 로 본다.
  //   UTF-8 · CP949 글에는 0 바이트가 없어 이 꼴이 안 나온다.
  if (b.length % 2 === 0 && n >= 8) {
    let k = 0; for (let i = 0; i + 1 < n; i += 2) if ((b[i] === 0x0a || b[i] === 0x09 || b[i] === 0x2c) && b[i + 1] === 0) k++;
    if (k >= 2) try { return { text: new TextDecoder('utf-16le', { fatal: true }).decode(b), enc: 'utf-16le' }; } catch { /* UTF-16LE 도 아니다 */ }
  }
  try { return { text: new TextDecoder('euc-kr', { fatal: true }).decode(b), enc: 'cp949' }; } catch { /* CP949 도 아니다 */ }
  return { text: new TextDecoder('utf-8').decode(b), enc: 'utf-8?' };
}

/** 따옴표를 지키며 글을 칸으로 나눈다(RFC 4180 · "" 는 따옴표 하나 · 따옴표 안 줄바꿈 · CRLF · LF · CR). 빈 줄은 뺀다. limit 줄에서 멈춘다. */
export function parse(text, delim = ',', limit = Infinity) {
  const rows = [];
  let row = [], cell = '', q = false, i = 0, quoted = false;
  const s = String(text);
  const end = () => { row.push(cell); cell = ''; quoted = false; };
  const line = () => { end(); if (!(row.length === 1 && row[0] === '' )) rows.push(row); row = []; };
  while (i < s.length && rows.length < limit) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i += 2; continue; } q = false; i++; continue; }
      cell += c; i++; continue;
    }
    if (c === '"' && cell === '' && !quoted) { q = true; quoted = true; i++; continue; }
    if (c === delim) { end(); i++; continue; }
    if (c === '\r') { line(); i += s[i + 1] === '\n' ? 2 : 1; continue; }
    if (c === '\n') { line(); i++; continue; }
    cell += c; i++;
  }
  if (rows.length < limit && (cell !== '' || row.length || quoted)) line();
  return rows;
}

/** 구분자 고르기 — 앞 30줄을 후보마다 나눠 «칸 수가 고르고 2 이상» 인 것. 다 1칸이면 쉼표. */
export function sniffDelim(text) {
  const head = String(text).slice(0, 64 * 1024);
  let best = ',', bestScore = 0;
  for (const d of DELIMS) {
    const rows = parse(head, d, 30);
    if (rows.length > 1 && head.length >= 64 * 1024) rows.pop();   // 잘린 끝 줄은 안 센다
    if (!rows.length) continue;
    const w = rows[0].length;
    if (w < 2) continue;
    const same = rows.filter((r) => r.length === w).length / rows.length;
    const score = same * 10 + Math.min(w, 50) / 50;
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}

/** 머리 줄 → 겹치지 않는 열 이름(빈 이름은 열1 · 열2 … · 같은 이름은 _2 · _3) */
export function headerNames(row, width = row.length) {
  const out = [], seen = new Set();
  for (let i = 0; i < width; i++) {
    let n = String(row[i] ?? '').replace(/\s+/g, ' ').trim() || `col${i + 1}`;
    const base = n; let k = 2;
    while (seen.has(n.toLowerCase())) n = `${base}_${k++}`;
    seen.add(n.toLowerCase()); out.push(n);
  }
  return out;
}

const NUM = /^[+-]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;
/** 숫자 꼴이면 수, 아니면 null. «1,234» · «-1,200.50» 은 수 · «01234»(우편번호 · 번호)는 글로 둔다 · «1e5» · «12%» · «₩» 는 글 */
export function toNum(s) {
  const t = String(s ?? '').trim();
  if (!t || !NUM.test(t)) return null;
  const digits = t.replace(/^[+-]/, '');
  if (/^0\d/.test(digits)) return null;
  // 정수 자리 16 이상(카드 · 주문 · 송장 · 계좌 번호)은 글 — 수로 바꾸면 2^53 을 넘는 자리가 반올림돼 번호가 조용히 바뀐다
  //   (2026-11-01 game probe_svc_csv «주문번호 17자리» 가 뚫음: 12345678901234567 → 12345678901234568). 스프레드시트도 15자리까지만 지킨다.
  if (digits.split('.')[0].replace(/,/g, '').length > 15) return null;
  const v = Number(t.replace(/,/g, ''));
  return Number.isFinite(v) ? v : null;
}

/** 열 하나의 꼴 — 빈 칸을 뺀 값이 전부 수면 INTEGER · REAL, 하나라도 글이면 TEXT */
export function colType(values) {
  let seen = 0, real = false;
  for (const v of values) {
    if (v === '' || v == null) continue;
    const x = toNum(v);
    if (x === null) return 'TEXT';
    seen++;
    if (!Number.isSafeInteger(x)) real = true;
  }
  return seen ? (real ? 'REAL' : 'INTEGER') : 'TEXT';
}

/** 칸 → SQL 값. 빈 칸은 NULL(셈 · 평균에서 빠진다 — 엑셀 AVERAGE 와 같은 뜻) */
export function cellValue(s, type) {
  if (s === '' || s == null) return null;
  if (type === 'INTEGER' || type === 'REAL') return toNum(s);
  return String(s);
}

/** 파일 이름 → 표 이름(한글 · 영문 · 숫자 · _ 만 · 숫자로 시작하면 t_ · 겹치면 _2) */
export function tableName(fileName, taken = []) {
  let n = String(fileName || '').replace(/\.[^.]*$/, '').normalize('NFC').replace(/[^0-9A-Za-z_가-힣]+/g, '_').replace(/^_+|_+$/g, '');
  if (!n) n = 't';
  if (/^\d/.test(n)) n = 't_' + n;
  const lower = new Set(taken.map((x) => String(x).toLowerCase()));
  const base = n; let k = 2;
  while (lower.has(n.toLowerCase())) n = `${base}_${k++}`;
  return n;
}

export const quoteIdent = (name) => '"' + String(name).replace(/"/g, '""') + '"';

export const createSQL = (table, names, types) => `CREATE TABLE ${quoteIdent(table)} (${names.map((n, i) => `${quoteIdent(n)} ${types[i] || 'TEXT'}`).join(', ')});`;
export const insertSQL = (table, n) => `INSERT INTO ${quoteIdent(table)} VALUES (${Array(n).fill('?').join(', ')});`;
export const firstQuery = (table) => `SELECT * FROM ${quoteIdent(table)} LIMIT 100;`;

/** 칸 → 표 { names, types, data(SQL 값 줄) }. 머리보다 긴 줄은 열을 늘리고 짧은 줄은 NULL 로 채운다. */
export function shape(rows) {
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const names = headerNames(rows[0] || [], width);
  const body = rows.slice(1);
  const types = names.map((_, j) => colType(body.map((r) => r[j])));
  const data = body.map((r) => names.map((_, j) => cellValue(r[j] ?? '', types[j])));
  return { names, types, data };
}

/** 바이트 하나를 표 하나로 → { name, enc, delim, rows(칸 그대로), names, types, data } */
export function readTable(bytes, fileName = '', taken = []) {
  const { text, enc } = decode(bytes);
  const delim = sniffDelim(text);
  const rows = parse(text, delim);
  return { name: tableName(fileName, taken), enc, delim, rows, ...shape(rows) };
}

/** 수식 주입 막기 — 받은 CSV · 복사한 표를 스프레드시트가 열 때 = + - @ 탭 CR 로 시작하는 글 칸은 수식으로 돈다(OWASP «CSV Injection»).
 *  그런 글 칸 앞에 ' 를 붙인다. 수(number)와 수 꼴 글(-1,200 · +5% · «-» 혼자)은 그대로 둔다 — 자료를 안 바꾼다.
 *  (2026-11-01 game probe_svc_csv «수식주입» 갈래가 받기 · 복사 둘 다 뚫음 — 11/12) */
export const safeCell = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) && !/^[+-]?[\d,.\s%]*$/.test(v) ? "'" + v : v);
const csvCell = (v) => {
  if (v == null) return '';
  const s = String(safeCell(v));
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
/** 결과 → CSV 글(UTF-8 BOM · CRLF — 한국 엑셀이 두 번 눌러 열어도 한글이 안 깨진다) */
export const toCSV = (cols, rows) => '﻿' + [cols, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
/** 결과 → 탭 글(엑셀 · 시트에 붙여넣기) */
export const toTSV = (cols, rows) => [cols, ...rows].map((r) => r.map((v) => (v == null ? '' : String(safeCell(v)).replace(/[\t\r\n]+/g, ' '))).join('\t')).join('\n');

/** 받을 이름 — «원본-query.csv» · 원본이 없으면 «query-YYYYMMDD-HHMM.csv» */
export function outName(fileName, now = new Date()) {
  const stem = String(fileName || '').replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|]+/g, '_').trim();
  if (stem) return `${stem}-query.csv`;
  const p = (x) => String(x).padStart(2, '0');
  return `query-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.csv`;
}

/** 이 파일을 받나 — CSV · TSV · TXT 이름이거나 text/* · 그 밖(엑셀 · 그림)은 아니다 */
export function kindOf(name, type = '') {
  const n = String(name || '').toLowerCase();
  if (/\.(xlsx|xls|xlsm|ods|numbers)$/.test(n)) return 'sheet';
  if (/\.(csv|tsv|tab|txt|psv)$/.test(n) || /^text\/(csv|plain|tab-separated-values)/.test(type)) return 'csv';
  return null;
}

/** 칸 맞음(%) — 같은 자리 칸이 같은 비율. 분모는 자리마다 긴 쪽(빠진 칸 · 덧붙은 칸 · 줄 모두 틀림으로 센다). 검증단이 쓴다. */
export function cellAccuracy(truth, got) {
  let tot = 0, ok = 0;
  const n = Math.max(truth.length, got.length);
  for (let i = 0; i < n; i++) {
    const a = truth[i] || [], b = got[i] || [];
    const w = Math.max(a.length, b.length);
    tot += w;
    for (let j = 0; j < w; j++) if (a[j] !== undefined && b[j] !== undefined && String(a[j]) === String(b[j] ?? '')) ok++;
  }
  return tot ? Math.round((ok / tot) * 1000) / 10 : 100;
}

/** 질의 답 비교 — 수는 1e-6 안 · 글은 그대로 · null 은 null 끼리 */
export function sameAnswer(want, got) {
  if (want === null || want === undefined) return got === null || got === undefined;
  if (typeof want === 'number') return typeof got === 'number' && Math.abs(want - got) <= 1e-6 * Math.max(1, Math.abs(want));
  return String(want) === String(got);
}

/** 구분자 이름표 */
export const delimName = (d) => ({ ',': 'comma', '\t': 'tab', ';': 'semicolon', '|': 'pipe' })[d] || 'comma';
