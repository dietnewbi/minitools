// engine.mjs — PDF 가리기 엔진 (2026-11-01) · 브라우저 · node 24 둘 다 · 순수 JS(남의 코드는 인자로 받는다: pdf-lib = L)
// 지붕이 /redact/engine.mjs 로 그대로 싣는다(release/open/app.json files).
//
// 약속: «겉만 검게 칠하지 않는다» — 가린 자리 아래 글자를 실제로 지운 PDF 를 낸다.
//   두 길:
//   burn    (처음 값 · 안전) — 상자가 있는 쪽을 그림으로 굽는다(상자는 그림 안에서 검게 칠한 뒤 굽는다). 그 쪽의 글자 층 · 글꼴 · 그림 원본이 결과에 없다.
//   precise (글자 남김)     — 쪽의 내용 흐름(content stream)을 읽어 상자에 닿는 글자(글리프)만 빼고 나머지 글자는 그대로 둔 뒤 검은 사각형을 얹는다.
//                            그림 · 서식(XObject) · 인라인 그림이 상자에 닿거나 · 너비를 모르는 글꼴 · 세로쓰기가 있으면 그 쪽은 굽기로 바꾼다(모르면 굽는다).
//   두 길 모두 새 문서를 짓는다(copyPages) — 목차 · 첨부 · 양식 · 자바스크립트 · XMP 는 옮기지 않는다. 가린 쪽의 메모(Annots) · 미리보기(Thumb)는 뺀다.
//   문서 정보(Info)는 clearMeta 면 비운다(처음 값) · 아니면 원본 값을 옮긴다.
//   낸 뒤 checkOut 이 결과를 다시 읽어 «가린 자리에서 글자 0» 을 센다 — 글리프 셈(이 엔진의 해석기) + 찾은 글이 결과 글에 남았나(pdf.js 글 꺼내기를 인자로).

// ---------------------------------------------------------------------------
// 1 내용 흐름 읽기(lexer) — 바이트 그대로 둔 채 연산자마다 [s, e) 자리를 적는다(고칠 때 그 자리만 갈아 끼운다)
const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const isReg = (c) => !WS.has(c) && !DELIM.has(c);

/** 표시 내용 사전(BDC 속성)에서 글로 남는 칸 — 대체 글 · 풀어쓴 말 · 설명. 글자 남김이 TJ 만 갈면 이 값이 그대로 남는다 */
export const ALT_KEYS = new Set(['ActualText', 'Alt', 'E']);

/** 내용 흐름 바이트 → { ops: [{ op, args, s, e }], inline: bool, bad: string|null, alt: bool(사전 안 ActualText · Alt · E), dstrs: [사전 안 글 바이트] } */
export function parseOps(b) {
  const ops = [];
  let i = 0, n = b.length, stack = [[]], argStart = -1, inline = false, bad = null, depth = 0, alt = false;
  const dstrs = [];
  const push = (v, s) => {
    if (argStart < 0 && stack.length === 1) argStart = s;
    if (depth > 0) { if (v && v.str) dstrs.push(v.str); if (v && v.name && ALT_KEYS.has(v.name)) alt = true; }
    stack[stack.length - 1].push(v);
  };
  while (i < n) {
    const c = b[i];
    if (WS.has(c)) { i++; continue; }
    if (c === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; continue; }   // % 주석
    const s = i;
    if (c === 40) {   // ( 글 )
      const out = []; let depth = 1; i++;
      while (i < n && depth > 0) {
        let x = b[i];
        if (x === 92) {   // 역빗금
          i++; x = b[i];
          if (x === 110) out.push(10); else if (x === 114) out.push(13); else if (x === 116) out.push(9); else if (x === 98) out.push(8); else if (x === 102) out.push(12);
          else if (x === 13) { if (b[i + 1] === 10) i++; }
          else if (x === 10) { /* 줄 이음 */ }
          else if (x >= 48 && x <= 55) {
            let v = x - 48, k = 1;
            while (k < 3 && b[i + 1] >= 48 && b[i + 1] <= 55) { i++; v = v * 8 + (b[i] - 48); k++; }
            out.push(v & 255);
          } else out.push(x);
          i++; continue;
        }
        if (x === 40) depth++;
        else if (x === 41) { depth--; if (depth === 0) { i++; break; } }
        out.push(x); i++;
      }
      push({ str: Uint8Array.from(out) }, s); continue;
    }
    if (c === 60) {
      if (b[i + 1] === 60) { i += 2; push({ dictStart: true }, s); stack.push([]); depth++; continue; }   // << 사전 (BDC 속성) — 값은 안 쓴다(대체 글 칸 · 글만 적어 둔다)
      i++; let hex = '';
      while (i < n && b[i] !== 62) { const x = b[i]; if (!WS.has(x)) hex += String.fromCharCode(x); i++; }
      i++;
      if (hex.length % 2) hex += '0';
      const out = new Uint8Array(hex.length / 2);
      for (let k = 0; k < out.length; k++) out[k] = parseInt(hex.substr(k * 2, 2), 16) || 0;
      push({ str: out, hex: true }, s); continue;
    }
    if (c === 62 && b[i + 1] === 62) { i += 2; if (depth > 0) depth--; if (stack.length > 1) { stack.pop(); stack[stack.length - 1].pop(); stack[stack.length - 1].push({ dict: true }); } continue; }
    if (c === 91) { i++; if (argStart < 0 && stack.length === 1) argStart = s; stack.push([]); continue; }
    if (c === 93) { i++; if (stack.length > 1) { const a = stack.pop(); stack[stack.length - 1].push(a); } continue; }
    if (c === 47) {   // /이름
      i++; let nm = '';
      while (i < n && isReg(b[i])) { nm += String.fromCharCode(b[i]); i++; }
      push({ name: nm.replace(/#([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) }, s); continue;
    }
    if (c === 123 || c === 125 || c === 41 || c === 62) { i++; continue; }
    // 낱말(수 · 연산자 · true · false · null)
    let w = '';
    while (i < n && isReg(b[i])) { w += String.fromCharCode(b[i]); i++; }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) { push(parseFloat(w), s); continue; }
    if (w === 'true' || w === 'false') { push(w === 'true', s); continue; }
    if (w === 'null') { push(null, s); continue; }
    if (stack.length > 1) { bad = bad || `배열 · 사전 안 연산자 ${w}`; stack = [[]]; depth = 0; }
    const args = stack[0];
    ops.push({ op: w, args, s: argStart >= 0 ? argStart : s, e: i });
    stack = [[]]; argStart = -1;
    if (w === 'BI') inline = true;
    if (w === 'ID') {   // 인라인 그림 바이트 — 빈칸 하나 뒤부터 «빈칸 EI 빈칸» 까지 건너뛴다
      inline = true; i++;
      while (i < n && !(WS.has(b[i - 1]) && b[i] === 69 && b[i + 1] === 73 && (i + 2 >= n || WS.has(b[i + 2]) || DELIM.has(b[i + 2])))) i++;
    }
  }
  return { ops, inline, bad, alt, dstrs };
}

// ---------------------------------------------------------------------------
// 2 행렬
export const I = [1, 0, 0, 1, 0, 0];
export const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
/** 네 귀퉁이를 옮긴 바깥 상자 [x0, y0, x1, y1] */
export function bboxOf(m, x0, y0, x1, y1) {
  const p = [apply(m, x0, y0), apply(m, x1, y0), apply(m, x1, y1), apply(m, x0, y1)];
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** 넓이가 있게 겹치나(맞닿기만 하면 아님) */
export const hit = (a, r) => a[0] < r[2] && a[2] > r[0] && a[1] < r[3] && a[3] > r[1];
export const norm = (r) => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])];

// ---------------------------------------------------------------------------
// 3 pdf-lib 사전 읽기 도우미 (L = pdf-lib 모듈)
function nm(L, x) { return x instanceof L.PDFName ? x.asString().replace(/^\//, '') : null; }
function num(L, x) { return x instanceof L.PDFNumber ? x.asNumber() : null; }
function look(L, dict, key) { if (!(dict instanceof L.PDFDict)) return undefined; return dict.lookup(L.PDFName.of(key)); }
function arr(L, x) { return x instanceof L.PDFArray ? x.asArray().map((v) => (v instanceof L.PDFRef ? x.context.lookup(v) : v)) : null; }

/** 글꼴 사전 → { ok, why, bpc(코드 바이트 수), width(code) 천분율, asc, desc } — 너비를 모르면 ok:false(그 쪽은 굽는다) */
export function fontInfo(L, fd) {
  if (!(fd instanceof L.PDFDict)) return { ok: false, why: '글꼴 없음' };
  const sub = nm(L, look(L, fd, 'Subtype'));
  let desc = look(L, fd, 'FontDescriptor');
  if (sub === 'Type0') {
    const enc = nm(L, look(L, fd, 'Encoding'));
    if (enc !== 'Identity-H') return { ok: false, why: `Type0 인코딩 ${enc || '흐름'}` };
    const ds = arr(L, look(L, fd, 'DescendantFonts'));
    const cf = ds && ds[0];
    if (!(cf instanceof L.PDFDict)) return { ok: false, why: 'CID 글꼴 없음' };
    desc = look(L, cf, 'FontDescriptor');
    const dw = num(L, look(L, cf, 'DW'));
    const W = new Map(); const wa = arr(L, look(L, cf, 'W')) || [];
    for (let k = 0; k < wa.length;) {
      const a = num(L, wa[k]);
      if (wa[k + 1] instanceof L.PDFArray) { const list = arr(L, wa[k + 1]); list.forEach((v, j) => W.set(a + j, num(L, v))); k += 2; }
      else { const b2 = num(L, wa[k + 1]), w = num(L, wa[k + 2]); if (a === null || b2 === null || w === null) break; for (let c = a; c <= b2 && c - a < 65536; c++) W.set(c, w); k += 3; }
    }
    const { asc, dsc } = ascDesc(L, desc);
    return { ok: true, bpc: 2, width: (c) => (W.has(c) ? W.get(c) : dw === null ? 1000 : dw), asc, desc: dsc };
  }
  if (sub === 'Type1' || sub === 'TrueType' || sub === 'MMType1') {
    const ws = arr(L, look(L, fd, 'Widths'));
    if (!ws) return { ok: false, why: `너비 표 없는 글꼴(${nm(L, look(L, fd, 'BaseFont')) || sub})` };
    const first = num(L, look(L, fd, 'FirstChar')) || 0;
    const miss = num(L, look(L, desc, 'MissingWidth')) || 0;
    const W = ws.map((v) => num(L, v));
    const { asc, dsc } = ascDesc(L, desc);
    return { ok: true, bpc: 1, width: (c) => { const v = W[c - first]; return typeof v === 'number' ? v : miss; }, asc, desc: dsc };
  }
  return { ok: false, why: `글꼴 꼴 ${sub}` };   // Type3 · 모름 — 굽는다
}
function ascDesc(L, desc) {
  const a = num(L, look(L, desc, 'Ascent')), d = num(L, look(L, desc, 'Descent'));
  // 글자 높이는 넉넉히 — 위아래로 모자라게 재면 덜 지운다(넘치면 더 지울 뿐)
  return { asc: Math.max(a === null ? 0 : a / 1000, 0.95), dsc: Math.min(d === null ? 0 : d / 1000, -0.3) };
}

// ---------------------------------------------------------------------------
// 4 해석기 — 글리프 · 그림 · 서식 자리를 쪽 좌표(사용자 공간)로 낸다
/**
 * walk(L, contentBytes, resources) → { ops, glyphs: [{ op, k, box, adj }], draws: [{ kind:'Image'|'Form'|'?', box }], shows: Map(opIndex → { bpc, codes:[...], prefix }), fonts: Set(why), bad }
 *   adj = 그 글리프를 빼면 TJ 에 넣을 자리 수(천분율 · 음수 = 앞으로) · 글꼴 크기 0 이면 null
 */
export function walk(L, bytes, resources, ctm0 = I) {
  const { ops, inline, bad, alt, dstrs } = parseOps(bytes);
  const fontsD = look(L, resources, 'Font'), xoD = look(L, resources, 'XObject');
  const cache = new Map();
  const font = (name) => { if (!cache.has(name)) cache.set(name, fontInfo(L, look(L, fontsD, name))); return cache.get(name); };
  let g = { ctm: ctm0, tc: 0, tw: 0, th: 1, tl: 0, tfs: 0, rise: 0, font: null, fname: null };
  const st = [];
  let tm = I, tlm = I;
  const glyphs = [], draws = [], shows = new Map(), unknown = new Set();
  const show = (opIndex, parts) => {
    const f = g.font;
    if (!f || !f.ok) { unknown.add(f ? f.why : '글꼴 없이 글'); return; }
    const codes = [];
    for (const p of parts) {
      if (typeof p === 'number') { tm = mul([1, 0, 0, 1, (-p / 1000) * g.tfs * g.th, 0], tm); codes.push({ n: p }); continue; }
      if (!p || !p.str) continue;
      const s = p.str;
      for (let k = 0; k + f.bpc <= s.length; k += f.bpc) {
        const code = f.bpc === 2 ? (s[k] << 8) | s[k + 1] : s[k];
        const w0 = f.width(code) / 1000;
        const sp = f.bpc === 1 && code === 32 ? g.tw : 0;
        const trm = mul([g.tfs * g.th, 0, 0, g.tfs, 0, g.rise], mul(tm, g.ctm));
        const box = bboxOf(trm, 0, f.desc, Math.max(w0, 0.05), f.asc);
        const tx = (w0 * g.tfs + g.tc + sp) * g.th;
        const adj = g.tfs ? -((w0 * g.tfs + g.tc + sp) * 1000) / g.tfs : null;
        glyphs.push({ op: opIndex, k: codes.length, box, adj });
        codes.push({ c: s.slice(k, k + f.bpc) });
        tm = mul([1, 0, 0, 1, tx, 0], tm);
      }
    }
    shows.set(opIndex, { bpc: f.bpc, codes });
  };
  ops.forEach((o, oi) => {
    const a = o.args;
    switch (o.op) {
      case 'q': st.push({ ...g }); break;
      case 'Q': if (st.length) g = st.pop(); break;
      case 'cm': if (a.length === 6 && a.every((x) => typeof x === 'number')) g.ctm = mul(a, g.ctm); break;
      case 'BT': tm = I; tlm = I; break;
      case 'ET': break;
      case 'Tc': g.tc = +a[0] || 0; break;
      case 'Tw': g.tw = +a[0] || 0; break;
      case 'Tz': g.th = (+a[0] || 0) / 100; break;
      case 'TL': g.tl = +a[0] || 0; break;
      case 'Ts': g.rise = +a[0] || 0; break;
      case 'Tf': g.fname = a[0] && a[0].name; g.font = g.fname ? font(g.fname) : null; g.tfs = +a[1] || 0; break;
      case 'Td': tlm = mul([1, 0, 0, 1, +a[0] || 0, +a[1] || 0], tlm); tm = tlm; break;
      case 'TD': g.tl = -(+a[1] || 0); tlm = mul([1, 0, 0, 1, +a[0] || 0, +a[1] || 0], tlm); tm = tlm; break;
      case 'Tm': if (a.length === 6) { tlm = a.map(Number); tm = tlm; } break;
      case 'T*': tlm = mul([1, 0, 0, 1, 0, -g.tl], tlm); tm = tlm; break;
      case 'Tj': show(oi, [a[0]]); break;
      case 'TJ': show(oi, Array.isArray(a[0]) ? a[0] : []); break;
      case "'": tlm = mul([1, 0, 0, 1, 0, -g.tl], tlm); tm = tlm; show(oi, [a[0]]); break;
      case '"': g.tw = +a[0] || 0; g.tc = +a[1] || 0; tlm = mul([1, 0, 0, 1, 0, -g.tl], tlm); tm = tlm; show(oi, [a[2]]); break;
      case 'Do': {
        const x = a[0] && a[0].name ? look(L, xoD, a[0].name) : null;
        const sub = x && x.dict ? nm(L, x.dict.lookup(L.PDFName.of('Subtype'))) : null;
        if (sub === 'Image') draws.push({ kind: 'Image', box: bboxOf(g.ctm, 0, 0, 1, 1) });
        else if (sub === 'Form') {
          const bb = arr(L, x.dict.lookup(L.PDFName.of('BBox'))), mt = arr(L, x.dict.lookup(L.PDFName.of('Matrix')));
          const m = mt && mt.length === 6 ? mt.map((v) => num(L, v)) : I;
          const box = bb && bb.length === 4 ? bboxOf(mul(m, g.ctm), ...bb.map((v) => num(L, v))) : null;
          draws.push({ kind: 'Form', box: box || [-1e9, -1e9, 1e9, 1e9] });
        } else draws.push({ kind: '?', box: [-1e9, -1e9, 1e9, 1e9] });
        break;
      }
      default: break;
    }
  });
  return { ops, glyphs, draws, shows, unknown, inline, bad, alt, dstrs };
}

/** 쪽의 내용 흐름을 한 바이트 열로 (Contents 가 흐름 하나 · 배열 둘 다) */
export function pageContent(L, page) {
  const c = page.node.Contents();
  const list = !c ? [] : c instanceof L.PDFArray ? c.asArray().map((r) => page.doc.context.lookup(r)) : [c];
  const parts = list.filter(Boolean).map((s) => (s instanceof L.PDFRawStream ? L.decodePDFRawStream(s).decode() : s.getContents ? s.getContents() : new Uint8Array(0)));
  const len = parts.reduce((s, p) => s + p.length + 1, 0), out = new Uint8Array(len);
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; out[o++] = 10; }
  return out;
}

// ---------------------------------------------------------------------------
// 5 글자 남김 — 상자에 닿는 글리프만 빼고 내용 흐름을 다시 쓴다
/** → { ok, why, bytes(새 내용 흐름), removed(뺀 글리프 수) } — ok:false 면 그 쪽은 굽는다 */
export function planPrecise(L, page, rects) {
  let content, w;
  try { content = pageContent(L, page); w = walk(L, content, page.node.Resources()); } catch (e) { return { ok: false, why: '내용 흐름을 못 읽음' }; }
  if (w.bad) return { ok: false, why: w.bad };
  if (w.inline) return { ok: false, why: '인라인 그림' };
  // 대체 글(ActualText · Alt · E)은 TJ 밖 사전에 산다 — 아래는 TJ 만 갈아 끼우므로 그 값이 그대로 남는다. 모르면 굽는다
  if (w.alt || propsAlt(L, page.node.Resources()).length) return { ok: false, why: '대체 글(ActualText · Alt · E)' };
  if (w.unknown.size) return { ok: false, why: [...w.unknown][0] };
  const over = w.draws.find((d) => rects.some((r) => hit(d.box, r)));
  if (over) return { ok: false, why: over.kind === 'Image' ? '상자 아래 그림' : over.kind === 'Form' ? '상자 아래 서식(XObject)' : '모르는 그림' };
  const del = new Map();   // op → Set(k)
  let removed = 0;
  for (const gl of w.glyphs) {
    if (!rects.some((r) => hit(gl.box, r))) continue;
    if (gl.adj === null) return { ok: false, why: '글꼴 크기 0' };
    if (!del.has(gl.op)) del.set(gl.op, new Map());
    del.get(gl.op).set(gl.k, gl.adj); removed++;
  }
  // 바꿀 연산자만 갈아 끼운다(나머지 바이트는 그대로)
  const enc = new TextEncoder();
  const chunks = []; let at = 0;
  const hex = (u8) => [...u8].map((x) => x.toString(16).padStart(2, '0')).join('');
  const fmt = (x) => String(Math.round(x * 1000) / 1000);
  for (const [oi, gone] of [...del.entries()].sort((a, b) => w.ops[a[0]].s - w.ops[b[0]].s)) {
    const o = w.ops[oi], sh = w.shows.get(oi);
    const parts = []; let run = [];
    const flush = () => { if (run.length) { parts.push('<' + hex(Uint8Array.from(run.flat())) + '>'); run = []; } };
    sh.codes.forEach((x, k) => {
      if (x.n !== undefined) { flush(); parts.push(fmt(x.n)); return; }
      if (gone.has(k)) { flush(); const v = gone.get(k); if (typeof parts[parts.length - 1] === 'string' && /^-?[\d.]+$/.test(parts[parts.length - 1])) parts[parts.length - 1] = fmt(+parts[parts.length - 1] + v); else parts.push(fmt(v)); return; }
      run.push([...x.c]);
    });
    flush();
    let pre = '';
    if (o.op === "'") pre = 'T* ';
    if (o.op === '"') pre = `${fmt(+o.args[0] || 0)} Tw ${fmt(+o.args[1] || 0)} Tc T* `;
    chunks.push(content.slice(at, o.s), enc.encode(`${pre}[${parts.join(' ')}] TJ`));
    at = o.e;
  }
  chunks.push(content.slice(at));
  const total = chunks.reduce((s, c) => s + c.length, 0), out = new Uint8Array(total);
  let p = 0; for (const c of chunks) { out.set(c, p); p += c.length; }
  return { ok: true, bytes: out, removed };
}

/** 쪽 안 글리프 중 상자에 닿는 것 수(rects 가 null 이면 쪽 전체 글리프) · 너비 모르는 글꼴 글은 unknown 으로 센다 */
export function glyphsIn(L, page, rects) {
  const w = walk(L, pageContent(L, page), page.node.Resources());
  const n = w.glyphs.filter((gl) => !rects || rects.some((r) => hit(gl.box, r))).length;
  return { n, unknown: w.unknown.size, all: w.glyphs.length };
}

// ---------------------------------------------------------------------------
// 6 찾기 — 주민번호 · 전화 · 메일 꼴 · 직접 낱말 (pdf.js 글 조각을 받아 상자를 짓는다)
export const RULES = {
  rrn: /(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)/g,
  phone: /(?<![\d-])(?:01[016789]|0[2-6]\d?|070)[-. ]?\d{3,4}[-. ]?\d{4}(?![\d-])/g,
  email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
};
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 글자 폭 어림(상대값) — 위치를 글자 수로 나누면 한글 · 숫자가 섞인 줄에서 어긋난다. 모자라면 아래 덧댐 · 다시 읽기 고리가 잡는다 */
export function charW(ch) {
  const c = ch.codePointAt(0);
  if (c >= 0x1100 && (c <= 0x115f || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xff60))) return 1;
  if (ch === ' ') return 0.28;
  if (/[0-9]/.test(ch)) return 0.56;
  if (/[A-Z@&%#mwMW]/.test(ch)) return 0.68;
  if (/[il.,:;'|!]/.test(ch)) return 0.26;
  return 0.52;
}

/**
 * pages: [{ items: [{ str, transform, width, height, hasEOL }] }] (pdf.js getTextContent 그대로)
 * pick: { rrn, phone, email: bool, words: [낱말] } → [{ p, rule, text, rects: [[x0,y0,x1,y1]], wide: [...] }]
 *   rects = 맞은 글자 자리(앞뒤로 글자 높이 0.35 만큼 덧댐) · wide = 맞은 글이 든 조각 통째(다시 읽어 남았으면 넓힌다)
 */
export function findHits(pages, pick) {
  const hits = [];
  const rules = [];
  for (const k of ['rrn', 'phone', 'email']) if (pick && pick[k]) rules.push([k, new RegExp(RULES[k].source, 'g')]);
  for (const wd of (pick && pick.words) || []) { const t = String(wd).trim(); if (t.length >= 1) rules.push(['word', new RegExp(escRe(t).replace(/\s+/g, '\\s*'), 'gi')]); }
  pages.forEach((pg, p) => {
    let text = ''; const at = [];   // at[i] = [item, offset]
    pg.items.forEach((it, ii) => {
      const s = it.str || '';
      for (let k = 0; k < s.length; k++) { at.push([ii, k]); text += s[k]; }
      if (it.hasEOL) { at.push([-1, 0]); text += '\n'; }
    });
    // 두 번 찾는다: 글 그대로 · 빈칸을 뺀 글(자간을 벌린 PDF 는 «0 1 0 - 1 2 …» 처럼 글자마다 빈칸이 끼어 나온다) — 같은 자리는 한 번만
    let sq = ''; const sat = [];
    // 줄바꿈은 남긴다 — 다 지우면 메일 꼴이 앞뒤 줄을 삼켜 다섯 줄을 건너 맞았다(넘친 가림 · 2026-11-01 공방 자)
    for (let i = 0; i < text.length; i++) if (text[i] === '\n' || !/\s/.test(text[i])) { sq += text[i]; sat.push(at[i]); }
    const seen = new Set(), cov = new Set();   // cov = 글 그대로 찾기에서 이미 맞은 글자 자리(규칙마다)
    for (const [rule, re0] of rules) for (const [T, A] of [[text, at], [sq, sat]]) {
      const re = new RegExp(re0.source, re0.flags); let m;
      while ((m = re.exec(T))) {
        if (!m[0].length) { re.lastIndex++; continue; }
        const key = `${rule}:${A[m.index].join(',')}`;
        if (seen.has(key)) continue; seen.add(key);
        const pos = []; for (let i = m.index; i < m.index + m[0].length; i++) pos.push(`${rule}:${A[i].join(',')}`);
        // 빈칸 뺀 찾기는 글 그대로 찾기가 못 잡은 자리만 — 겹치면 앞 낱말을 붙여 삼킨 것(«Mail fake@…» → «Mailfake@…»)
        if (T === sq && pos.some((k) => cov.has(k))) continue;
        if (T === text) for (const k of pos) cov.add(k);
        const span = new Map();   // item → [k0, k1]
        for (let i = m.index; i < m.index + m[0].length; i++) {
          const [ii, k] = A[i]; if (ii < 0) continue;
          const v = span.get(ii); if (!v) span.set(ii, [k, k]); else v[1] = k;
        }
        const rects = [], wide = [];
        for (const [ii, [k0, k1]] of span) {
          const it = pg.items[ii];
          rects.push(itemRect(it, k0, k1, 0.35)); wide.push(itemRect(it, 0, it.str.length - 1, 0.35));
        }
        hits.push({ p, rule, text: m[0], rects, wide });
      }
    }
  });
  return hits;
}

/** pdf.js 글 조각 안 [k0, k1] 글자의 쪽 좌표 상자 — 기준선 방향을 따라(돌린 글도) · pad = 글자 높이 배수 */
export function itemRect(it, k0, k1, pad = 0.35) {
  const [a, b, c, d, e, f] = it.transform;
  const s = it.str || ' ';
  const ws = [...s].map(charW); const tot = ws.reduce((x, y) => x + y, 0) || 1;
  const before = ws.slice(0, k0).reduce((x, y) => x + y, 0), upto = ws.slice(0, k1 + 1).reduce((x, y) => x + y, 0);
  const len = Math.hypot(a, b) || 1, h = Math.hypot(c, d) || it.height || 10;
  const W = it.width || len * tot * 0.6;
  const x0 = (W * before) / tot - pad * h, x1 = (W * upto) / tot + pad * h;
  const ux = a / len, uy = b / len, vx = c / h, vy = d / h;
  const P = (x, y) => [e + ux * x + vx * y, f + uy * x + vy * y];
  const pts = [P(x0, -0.3 * h), P(x1, -0.3 * h), P(x1, 1.05 * h), P(x0, 1.05 * h)];
  return [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
}

// ---------------------------------------------------------------------------
// 6½ 쪽 글 밖에 사는 글 — 메모(Annots: Contents · T · RC · 모양 흐름) · 고리(URI · tel: · mailto:) · 대체 글(ActualText · Alt · E)
//   찾은 값이 거기 들었으면 가리지 않은 쪽에서도 뺀다. pdf.js 쪽 글 꺼내기는 이것들을 안 보므로 checkOut 이 따로 다시 읽는다
const sqLow = (s) => String(s).replace(/\s+/g, '').toLowerCase();
/** 찾은 값 → 찾을 꼴(빈칸 뺀 글 · 숫자만 8자 이상) */
export function formsOf(text) {
  const s = sqLow(text), d = s.replace(/\D/g, '');
  return [...new Set([...(s.length >= 2 ? [s] : []), ...(d.length >= 8 && d !== s ? [d] : [])])];
}
/** 글 더미에 꼴 하나라도 들었나 */
function holds(texts, forms) {
  if (!forms.length) return false;
  return texts.some((t) => { const s = sqLow(t), d = s.replace(/\D/g, ''); return forms.some((f) => s.includes(f) || (/^\d+$/.test(f) && d.includes(f))); });
}
function pdfStr(u8) {
  if (u8.length >= 2 && u8[0] === 0xfe && u8[1] === 0xff) { let o = ''; for (let i = 2; i + 1 < u8.length; i += 2) o += String.fromCharCode((u8[i] << 8) | u8[i + 1]); return o; }
  let o = ''; for (const x of u8) o += String.fromCharCode(x); return o;
}
/** pdf-lib 객체 아래 글을 모두 긁는다(글 · 16진 글 · 흐름 바이트) — 부모 · 쪽 · 짝 메모 고리는 안 탄다 */
export function objTexts(L, obj, out = [], d = 0, seen = new Set()) {
  if (d > 10 || obj == null || seen.has(obj)) return out;
  if (typeof obj === 'object') seen.add(obj);
  if (obj instanceof L.PDFString || obj instanceof L.PDFHexString) { try { out.push(obj.decodeText()); } catch { out.push(obj.asString()); } return out; }
  if (obj instanceof L.PDFArray) { for (const v of obj.asArray()) objTexts(L, v instanceof L.PDFRef ? obj.context.lookup(v) : v, out, d + 1, seen); return out; }
  if (obj instanceof L.PDFDict) {
    for (const [k, v] of obj.entries()) {
      if (['Parent', 'P', 'Popup', 'IRT'].includes(k.asString().replace(/^\//, ''))) continue;
      objTexts(L, v instanceof L.PDFRef ? obj.context.lookup(v) : v, out, d + 1, seen);
    }
    return out;
  }
  if (obj instanceof L.PDFRawStream) {
    objTexts(L, obj.dict, out, d + 1, seen);
    try { out.push(pdfStr(L.decodePDFRawStream(obj).decode())); } catch { /* 모르는 필터 */ }
  }
  return out;
}
/** 쪽 Resources 의 Properties 사전 안 대체 글 칸 값들 */
function propsAlt(L, resources) {
  const pd = look(L, resources, 'Properties'), out = [];
  if (!(pd instanceof L.PDFDict)) return out;
  for (const [, v] of pd.entries()) {
    const x = v instanceof L.PDFRef ? pd.context.lookup(v) : v;
    if (!(x instanceof L.PDFDict)) continue;
    for (const k of ALT_KEYS) { const s = x.lookup(L.PDFName.of(k)); if (s !== undefined) objTexts(L, s, out); }
  }
  return out;
}
/** 쪽 대체 글 — 내용 흐름 사전 안 글 + Properties 의 대체 글 칸 */
export function altTexts(L, page) {
  let dstrs = [];
  try { dstrs = parseOps(pageContent(L, page)).dstrs; } catch { /* 못 읽는 흐름 */ }
  return [...dstrs.map(pdfStr), ...propsAlt(L, page.node.Resources())];
}
/** 쪽 메모 하나하나의 글 */
function annotsOf(L, page) {
  const a = page.node.Annots();
  if (!(a instanceof L.PDFArray)) return [];
  return a.asArray().map((ref) => { const d = ref instanceof L.PDFRef ? page.doc.context.lookup(ref) : ref; return { ref, d, texts: d instanceof L.PDFDict ? objTexts(L, d) : [] }; });
}
/** 찾은 값이 든 메모(+ 그것을 부모 · 답으로 가리키는 메모)를 쪽에서 뺀다 → 뺀 수 */
export function scrubAnnots(L, page, forms) {
  if (!forms.length) return 0;
  const list = annotsOf(L, page);
  if (!list.length) return 0;
  const gone = new Set(list.filter((x) => holds(x.texts, forms)).map((x) => x.ref));
  if (!gone.size) return 0;
  for (let more = true; more;) {   // 뺀 메모를 Parent · IRT 로 가리키는 메모도 뺀다(남기면 copyPages 가 그 고리를 따라 뺀 메모를 다시 옮긴다)
    more = false;
    for (const x of list) {
      if (gone.has(x.ref) || !(x.d instanceof L.PDFDict)) continue;
      const up = ['Parent', 'IRT', 'Popup'].map((k) => x.d.get(L.PDFName.of(k)));
      if (up.some((r) => r && [...gone].some((g) => g === r || String(g) === String(r)))) { gone.add(x.ref); more = true; }
    }
  }
  const keep = list.filter((x) => !gone.has(x.ref)).map((x) => x.ref);
  if (keep.length) page.node.set(L.PDFName.of('Annots'), page.doc.context.obj(keep));
  else page.node.delete(L.PDFName.of('Annots'));
  return gone.size;
}

// ---------------------------------------------------------------------------
// 7 짓기 — 새 문서에 쪽을 옮기며 가린 쪽만 바꾼다
const INFO = ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate'];

/**
 * redactPdf(bytes, { L, boxes: [{ p, r:[x0,y0,x1,y1] }](쪽 좌표), mode: 'burn'|'precise', clearMeta, render(p) → { png: Uint8Array, w, h } })
 *   → { bytes, pages: [{ p, how: 'copy'|'burn'|'precise', why?, removed? }] }
 *   render 는 그 쪽을 그림으로 그리고 상자를 그림 안에서 검게 칠해 준다(브라우저 canvas · pdf.js — 앱 · 검증단이 준다). w · h 는 쪽 크기(pt)
 */
export async function redactPdf(bytes, o) {
  const { L } = o;
  const src = await L.PDFDocument.load(bytes, { updateMetadata: false });
  const out = await L.PDFDocument.create({ updateMetadata: false });
  const by = new Map();
  for (const b of o.boxes || []) { if (!by.has(b.p)) by.set(b.p, []); by.get(b.p).push(norm(b.r)); }
  const pages = [];
  const n = src.getPageCount();
  // 찾은 값의 꼴 — 가리지 않은 쪽의 메모 · 고리 · 대체 글에 같은 값이 있으면 그것도 뺀다(쪽 글만 보면 놓친다 · 2026-11-01 공방 자 other-page)
  const forms = [...new Set((o.secrets || []).flatMap(formsOf))];
  for (let p = 0; p < n; p++) {
    const rects = by.get(p);
    const annotsOut = scrubAnnots(L, src.getPage(p), forms);   // 모든 쪽 · 옮기기 전에(옮긴 뒤면 뺀 메모가 결과 파일에 남는다)
    const extra = annotsOut ? { annotsOut } : {};
    let how = o.mode === 'precise' ? 'precise' : 'burn', why, plan = null;
    if (!rects || !rects.length) {
      if (!holds(altTexts(L, src.getPage(p)), forms)) { const [cp] = await out.copyPages(src, [p]); out.addPage(cp); pages.push({ p, how: 'copy', ...extra }); continue; }
      how = 'burn'; why = '대체 글(ActualText · Alt · E)에 찾은 값';   // 상자 없는 쪽이라도 굽는다(그림에 검은 상자는 없다)
    }
    if (how === 'precise') { plan = planPrecise(L, src.getPage(p), rects); if (!plan.ok) { how = 'burn'; why = plan.why; } }
    if (how === 'burn') {
      const r = await o.render(p);
      const img = await out.embedPng(r.png);
      const pg = out.addPage([r.w, r.h]);
      pg.drawImage(img, { x: 0, y: 0, width: r.w, height: r.h });
      pages.push({ p, how, ...(why ? { why } : {}), ...extra });
      continue;
    }
    // 원본 쪽(우리 손의 사본 — 저장하지 않는다)에서 먼저 갈아 끼운 뒤 옮긴다. 옮긴 뒤에 갈면 옛 내용 흐름 · 메모가 «아무도 안 가리키는 객체»로 결과 파일에 남는다
    const sp = src.getPage(p);
    const black = rects.map((r) => `${r[0].toFixed(3)} ${r[1].toFixed(3)} ${(r[2] - r[0]).toFixed(3)} ${(r[3] - r[1]).toFixed(3)} re`).join('\n');
    const tail = new TextEncoder().encode(`\nQ\nq\n0 0 0 rg\n${black}\nf\nQ\n`);
    const body = new Uint8Array(2 + plan.bytes.length + tail.length);
    body.set(new TextEncoder().encode('q\n')); body.set(plan.bytes, 2); body.set(tail, 2 + plan.bytes.length);
    sp.node.set(L.PDFName.of('Contents'), src.context.register(src.context.flateStream(body)));
    for (const k of ['Annots', 'Thumb', 'Metadata', 'PieceInfo', 'StructParents']) sp.node.delete(L.PDFName.of(k));
    const [cp] = await out.copyPages(src, [p]);
    out.addPage(cp);
    pages.push({ p, how, removed: plan.removed });
    Object.assign(pages[pages.length - 1], extra);
  }
  if (!o.clearMeta) {
    const sInfo = src.context.lookup(src.context.trailerInfo.Info);
    if (sInfo instanceof L.PDFDict) {
      const d = out.context.obj({});
      for (const k of INFO) { const v = sInfo.lookup(L.PDFName.of(k)); if (v instanceof L.PDFString || v instanceof L.PDFHexString) d.set(L.PDFName.of(k), v); }
      out.context.trailerInfo.Info = out.context.register(d);
    }
  }
  return { bytes: await out.save(), pages };
}

/** 결과 문서의 정보 칸 수(비었나) */
export function infoCount(L, doc) {
  const ref = doc.context.trailerInfo.Info;
  const d = ref ? doc.context.lookup(ref) : null;
  if (!(d instanceof L.PDFDict)) return 0;
  return INFO.filter((k) => { const v = d.lookup(L.PDFName.of(k)); return v && String(v.decodeText ? v.decodeText() : v).length > 0; }).length;
}

/**
 * checkOut(outBytes, { L, boxes, pages(redactPdf 의 pages), hits, texts: [쪽 글](pdf.js 로 결과를 다시 꺼낸 것) })
 *   → { glyphs(가린 자리 글리프 · 구운 쪽은 쪽 전체), left: [결과 글에 남은 찾은 글], info(정보 칸 수), unknown }
 */
export async function checkOut(outBytes, o) {
  const { L } = o;
  const doc = await L.PDFDocument.load(outBytes, { updateMetadata: false });
  let glyphs = 0, unknown = 0;
  for (const pg of o.pages) {
    if (pg.how === 'copy') continue;
    const rects = o.boxes.filter((b) => b.p === pg.p).map((b) => norm(b.r));
    const g = glyphsIn(L, doc.getPage(pg.p), pg.how === 'burn' ? null : rects);
    glyphs += g.n; unknown += g.unknown;
  }
  const squash = (s) => String(s).replace(/\s+/g, '');
  const all = (o.texts || []).map(squash);
  const inText = [...new Set((o.hits || []).map((h) => h.text))].filter((t) => squash(t).length && all.some((x) => x.includes(squash(t))));
  // 쪽 글 밖도 다시 읽는다 — 모든 쪽의 메모 · 고리(Annots 아래 글 전부) · 대체 글(ActualText · Alt · E). pdf.js 쪽 글은 이것들을 안 꺼낸다
  const outside = [];
  for (const pg of doc.getPages()) {
    for (const a of annotsOf(L, pg)) outside.push(...a.texts);
    outside.push(...altTexts(L, pg));
  }
  const hidden = [...new Set((o.hits || []).map((h) => h.text))].filter((t) => holds(outside, formsOf(t)));
  const left = [...new Set([...inText, ...hidden])];
  // 옛 내용 흐름이 결과 파일 어딘가(아무도 안 가리키는 객체 포함)에 그대로 남았나 — 가린 쪽의 원본 흐름과 바이트가 같은 흐름 수
  let stale = 0;
  if (o.src) {
    const sdoc = await L.PDFDocument.load(o.src, { updateMetadata: false });
    const key = (u) => `${u.length}:${fnv(u)}`;
    const olds = new Set(o.pages.filter((p) => p.how !== 'copy').flatMap((p) => streamsOf(L, sdoc.getPage(p.p)).map(key)));
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      if (!(obj instanceof L.PDFRawStream)) continue;
      let u; try { u = L.decodePDFRawStream(obj).decode(); } catch { continue; }
      if (olds.has(key(u))) stale++;
    }
  }
  return { glyphs, left, inText, hidden, info: infoCount(L, doc), unknown, stale };
}
function streamsOf(L, page) {
  const c = page.node.Contents();
  const list = !c ? [] : c instanceof L.PDFArray ? c.asArray().map((r) => page.doc.context.lookup(r)) : [c];
  return list.filter((s) => s instanceof L.PDFRawStream).map((s) => L.decodePDFRawStream(s).decode()).filter((u) => u.length > 16);
}
function fnv(u) { let h = 0x811c9dc5; for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); }

/** 찾은 것 + 손으로 그린 상자 → 상자 목록(넓힌 찾음은 조각 통째) */
export function boxesOf(hits, manual, widen = new Set()) {
  const out = [];
  hits.forEach((h, i) => { for (const r of widen.has(i) ? h.wide : h.rects) out.push({ p: h.p, r, from: 'find' }); });
  for (const m of manual || []) out.push({ p: m.p, r: norm(m.r), from: 'hand' });
  return out;
}

/**
 * run — 앱 · 검증단이 같이 쓰는 한 바퀴: 짓기 → 다시 읽기 → 찾은 글이 남았으면 그 찾음을 조각 통째로 넓혀 한 번 더(최대 2번)
 *   o = { L, hits, manual, mode, clearMeta, render(p, rects) , readText(bytes) → [쪽 글] }
 */
export async function run(bytes, o) {
  const widen = new Set();
  let res = null, chk = null, boxes = null;
  for (let round = 0; round < 3; round++) {
    boxes = boxesOf(o.hits, o.manual, widen);
    res = await redactPdf(bytes, { L: o.L, boxes, mode: o.mode, clearMeta: o.clearMeta, secrets: (o.hits || []).map((h) => h.text), render: (p) => o.render(p, boxes.filter((b) => b.p === p).map((b) => norm(b.r))) });
    const texts = await o.readText(res.bytes);
    chk = await checkOut(res.bytes, { L: o.L, boxes, pages: res.pages, hits: o.hits, texts, src: bytes });
    if (!chk.left.length) break;
    let more = false;   // 넓히기는 쪽 글에 남은 것만(메모 · 대체 글은 상자를 넓혀도 안 바뀐다)
    o.hits.forEach((h, i) => { if (chk.inText.includes(h.text) && !widen.has(i)) { widen.add(i); more = true; } });
    if (!more) break;
  }
  return { ...res, boxes, check: chk, widened: widen.size };
}

/** 받을 이름 — 원본 이름 + -redacted.pdf (확장자는 하나) */
export function outName(name) {
  const base = String(name || 'document').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'document';
  return `${base}-redacted.pdf`;
}
