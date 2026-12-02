// app.js — PDF 한 번에 (2026-11-02 · game 섞는 자 1위 묶음). PDF 하나를 넣으면 세 결과를 한 화면에서 고른다
//   ① 글자 꺼내기 → .txt   ② 숨은 정보 보기 · 지운 사본   ③ 이름 · 번호를 찾아 가린 사본
// 셈은 세 앱의 엔진을 고치지 않고 그대로 부른다(eng/ — 지붕 짓기가 app.json files 로 옆 저장소의 tools/engine.mjs 를 싣는다 · 사본 없음)
//   eng/text.mjs = text-lift · eng/clean.mjs = meta-clean · eng/redact.mjs = pdf-redact
// 엔진을 부르는 차례 · 값(쪽 그림 배율 · 언어 · 고르기 · 가리는 길 · 문서 정보 비우기)은 세 앱 app.js 의 처음 값과 같다 — 같은 PDF 면 같은 결과(tools/compare.py 가 바이트로 잰다)
// 파일은 이 탭 안에서만: 망 요청 0(CSP connect-src 'none') · 엔진(vendor/)은 PDF 를 넣을 때 늦게 · 글자 읽는 엔진은 그림 쪽을 읽을 때 · 저장 0
import * as fb from './fb.mjs';

const V = new URL('./vendor/', import.meta.url).href;   // 엔진 자리 — 세 앱 legal_lint 의 L8 이 이 줄을 본다
const T = JSON.parse(document.getElementById('i18n').textContent);
const $ = (id) => document.getElementById(id);
const el = {
  drop: $('po-drop'), inp: $('po-in'), err: $('po-err'), st: $('po-state'), res: $('po-res'), name: $('po-name'), clear: $('po-clear'),
  get: { text: $('po-get-text'), clean: $('po-get-clean'), redact: $('po-get-redact') },
  n: { text: $('po-n-text'), clean: $('po-n-clean'), redact: $('po-n-redact') },
  out: $('po-out'), copy: $('po-copy'), tmsg: $('po-tmsg'), list: $('po-list'), words: $('po-words'), hits: $('po-hits'), chk: $('po-chk'),
};
const KINDS = ['text', 'clean', 'redact'];
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : ''));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lab = (pre, k) => T[pre + k] || k;
const say = (t) => { el.st.textContent = t || ''; };
const errOf = (e) => String(e && e.message || e).slice(0, 200);
function showErr(t) { el.err.textContent = t || ''; el.err.hidden = !t; }

let X = null, E = null, R = null;   // 엔진 셋 — X 글자 꺼내기(text-lift) · E 숨은 정보 지우기(meta-clean) · R PDF 가리기(pdf-redact)
let pdfjs = null, L = null;
let src = null, busy = false, refind = false, lastErr = '';
const counts = { put: 0, text: 0, clean: 0, redact: 0, fail: 0 };   // 검사 창구용(화면 안에만) — 밖으로 안 간다

async function engines() {
  if (!X) [X, E, R] = await Promise.all([import('./eng/text.mjs'), import('./eng/clean.mjs'), import('./eng/redact.mjs')]);
  if (!pdfjs) {
    pdfjs = await import(V + 'pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.min.mjs';
  }
  if (!L) L = await import(V + 'pdf-lib.esm.min.js');
}

// 받기 — meta-clean app.js save() 와 같은 꼴(한 번 누름에 만들기 · 받기까지)
function save(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  say(fill(T.saved, { name }));
}

// ---- ① 글자 꺼내기 — text-lift app.js 의 pdfPagesOf · engine · cut · run 그대로(상자 없음 · 언어는 그 앱의 처음 값) ----
const MAX_PAGES = 20;
const lang = () => X.defaultChoice(document.documentElement.lang === 'ko' ? 'ko' : navigator.language);
async function textRead(bytes) {
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false });
  const doc = await task.promise;
  const want = X.pdfPages(doc.numPages, MAX_PAGES), pages = [];
  for (const i of want) {
    const pg = await doc.getPage(i);
    const v1 = pg.getViewport({ scale: 1 });
    const vp = pg.getViewport({ scale: Math.min(4, 2000 / Math.max(v1.width, v1.height)) });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    const tc = await pg.getTextContent();
    const text = tc.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : '')).join('');
    pages.push({ canvas: c, text: X.pdfHasText(text) ? text : null });
    pg.cleanup();
  }
  const total = doc.numPages; task.destroy();
  // 글자 층만인 PDF 는 엔진을 안 받고 바로 글이 선다(text-lift 와 같은 길)
  const raw = pages.every((p) => p.text) ? pages.map((p) => p.text).join('\n\n') : null;
  return { pages, total, raw };
}

let worker = null, workerLangs = '';
async function reader(langs) {
  if (worker && workerLangs === langs) return worker;
  say(T.t_loading);
  if (worker) {
    workerLangs = '';   // 바꾸다 실패하면 다음 누름에 다시 싣는다
    try { await worker.reinitialize(langs); } catch (e) { const w = worker; worker = null; w.terminate().catch(() => {}); throw e; }
    workerLangs = langs; return worker;
  }
  const { default: Tesseract } = await import(V + 'tesseract.esm.min.js');
  // 싣기가 실패하면(언어 파일 404 등) createWorker 가 끝나지 않는다 — 실패를 받아 멈추지 않게(text-lift 와 같은 까닭)
  let failLoad = null;
  const failed = new Promise((_, rej) => { failLoad = rej; });
  const making = Tesseract.createWorker(langs, 1, {
    workerPath: V + 'worker.min.js', corePath: V, langPath: V.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', gzip: true,
    errorHandler: (e) => { if (failLoad) failLoad(new Error(errOf(e))); },
  });
  try { worker = await Promise.race([making, failed]); }
  catch (e) { making.then((w) => w.terminate()).catch(() => {}); throw e; }
  finally { failLoad = null; }
  workerLangs = langs;
  return worker;
}

function cut(page) {
  const c = page.canvas, s = X.scaleFor(c.width, c.height);
  if (s === 1) return c;
  const o = document.createElement('canvas'); o.width = Math.round(c.width * s); o.height = Math.round(c.height * s);
  const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, c.width, c.height, 0, 0, o.width, o.height);
  return o;
}

async function textMake() {
  const t = src.text;
  if (t.raw == null) {
    const w = t.pages.some((p) => !p.text) ? await reader(X.langsFor(lang())) : null;
    const parts = [];
    for (let i = 0; i < t.pages.length; i++) {
      const p = t.pages[i];
      if (p.text) { parts.push(p.text); continue; }   // PDF 글자 층 — 그림으로 읽는 것보다 정확하다
      say(fill(T.t_page, { i: i + 1, n: t.pages.length }));
      const { data } = await w.recognize(cut(p));
      parts.push(data.text || '');
    }
    t.raw = parts.join('\n\n');
    t.shown = false;
  }
  if (!t.shown) { el.out.value = X.tidy(t.raw, { join: false }); t.shown = true; }
  save(X.outName(src.name), el.out.value.replace(/\n/g, '\r\n'), 'text/plain;charset=utf-8');
}

function textPaint() {
  const t = src.text;
  el.tmsg.textContent = '';
  if (t.err) { el.out.value = ''; el.out.placeholder = t.err; return; }
  if (t.raw != null && !t.shown) { el.out.value = X.tidy(t.raw, { join: false }); t.shown = true; }
  const k = t.pages.filter((p) => !p.text).length;
  el.out.placeholder = t.raw == null ? fill(T.t_wait, { k }) : (el.out.value ? '' : T.t_empty);
  if (t.total > t.pages.length) el.tmsg.textContent = fill(T.pages_cut, { n: t.total, m: t.pages.length });
}

async function copy() {
  try { await navigator.clipboard.writeText(el.out.value); el.tmsg.textContent = T.copied; }
  catch { el.out.select(); el.tmsg.textContent = document.execCommand && document.execCommand('copy') ? T.copied : T.copy_fail; }
}

// ---- ② 숨은 정보 — meta-clean app.js 의 add · getAll 그대로(고르기 = «전부» 처음 값 E.defaultPick · 권리 표시는 남김) ----
async function cleanRead(bytes) {
  const d = E.detect(bytes);
  const r = await E.inspect(bytes, d.kind === 'pdf' ? { pdfLib: L } : {});
  if (!r.kind) return { err: lab('e_', r.why || 'unknown') };
  return { r, pick: E.defaultPick(r), bytes, out: null, left: null };
}

async function cleanMake() {
  const c = src.clean;
  const opt = { pick: [...c.pick], pdfLib: c.r.kind === 'pdf' ? L : null };
  const o = await E.clean(c.bytes, opt);
  const re = await E.inspect(o.bytes, opt);
  c.out = { bytes: o.bytes, removed: o.removed, name: E.outName(src.name, new Set()) };
  c.left = re.blocks.filter((b) => b.act === 'remove' && c.pick.includes(b.id)).length;   // 고른 것 가운데 다시 읽어도 남은 것
  save(c.out.name, c.out.bytes, src.type || 'application/octet-stream');
}

function cleanCard(c) {   // meta-clean app.js fileCard 의 읽기 판(고르는 칸 없음 — 처음 값 그대로 지운다)
  if (c.err) return `<div class="note">${esc(c.err)}</div>`;
  const b = c.r.blocks;
  const rm = b.filter((x) => x.act === 'remove');
  const keep = b.filter((x) => x.act === 'keep' && x.id !== E.RIGHTS_ID);
  const rights = b.find((x) => x.id === E.RIGHTS_ID);
  const macro = b.find((x) => x.id === 'macro');
  const note = b.filter((x) => x.act === 'notice' && x.id !== 'body' && x.id !== 'macro');
  let h = '';
  if (!rm.length) h += `<p class="mut po-none">${esc(T.none)}</p>`;
  else h += '<ul class="po-blocks">' + rm.map((x) => `<li class="po-b r-${x.risk}"><b>${esc(lab('b_', x.id))}</b><span class="po-fs">${x.fields.map((f) => `<span class="chip r-${f.risk}"><i>${esc(lab('f_', f.k))}</i> ${esc(f.v)}</span>`).join('')}</span></li>`).join('') + '</ul>';
  if (rights) h += `<div class="po-keep"><span class="chip r-keep">${esc(T.rights_keep)}</span><span class="mut small">${esc(rights.fields.map((f) => f.v).join(' · '))}</span><p class="mut small">${esc(T.rights_warn)}</p></div>`;
  if (macro) h += `<div class="note po-note"><b>${esc(T.b_macro)}</b> ${esc(macro.fields.map((f) => f.v).join(', '))}<br><span>${esc(T.n_macro)}</span></div>`;
  if (keep.length) h += `<div class="po-keep"><span class="chip r-keep">${esc(T.kept)}</span><span class="mut small">${keep.map((x) => esc(lab('b_', x.id))).join(' · ')} — ${esc(T.kept_why)}</span></div>`;
  if (note.length) h += `<div class="note po-note"><b>${esc(T.notice)}</b> ${note.map((x) => esc(lab('b_', x.id) + ' ' + x.fields.map((f) => f.v).join(', '))).join(' · ')}<br><span>${esc(T.notice_why)}</span></div>`;
  if (c.out) h += `<div class="ok po-done">${esc(fill(T.recheck, { n: c.left }))}<span class="small"> · ${esc(c.out.removed.map((x) => lab('b_', x)).join(' · '))}</span></div>`;
  return h;
}

// ---- ③ 가리기 — pdf-redact app.js 의 open · add · doFind · render · readText · go 그대로(찾기 셋 켬 · 안전(굽기) · 문서 정보 비움 = 그 앱의 처음 값) ----
const MAX_REDACT = 60, DPI = 150;
// 쪽 좌표 상자 → 보기 좌표 상자(두 귀퉁이를 옮긴다 · 90도 돌린 쪽도 축에 맞음)
const vrect = (vp, r) => { const a = vp.convertToViewportPoint(r[0], r[1]), b = vp.convertToViewportPoint(r[2], r[3]); return R.norm([a[0], a[1], b[0], b[1]]); };
const shut = (d) => { try { (d.loadingTask || d).destroy(); } catch { /* 이미 닫힘 */ } };
const open = (bytes) => pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, standardFontDataUrl: V + 'standard_fonts/', useWorkerFetch: true }).promise;

async function redactRead(bytes) {
  let doc;
  try { doc = await open(bytes); } catch (e) { return { err: e && e.name === 'PasswordException' ? T.e_locked : T.e_bad }; }
  if (doc.numPages > MAX_REDACT) { shut(doc); return { err: T.e_many }; }
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i);
    const vp = pg.getViewport({ scale: 1 });
    const tc = await pg.getTextContent();
    pages.push({ vp, items: tc.items.filter((x) => typeof x.str === 'string') });
    pg.cleanup();
  }
  return { bytes, doc, pages, hits: [], out: null };
}

function find() {
  const rr = src && src.redact;
  if (!rr || rr.err || !rr.pages) return;
  const words = el.words.value.split(/[,\n、，]+/).map((s) => s.trim()).filter(Boolean);
  rr.hits = R.findHits(rr.pages.map((p) => ({ items: p.items })), { rrn: true, phone: true, email: true, words });
  rr.out = null;
}

async function render(p, rects) {
  const pg = await src.redact.doc.getPage(p + 1);
  const vp1 = pg.getViewport({ scale: 1 });
  const s = Math.min(DPI / 72, Math.sqrt(16e6 / (vp1.width * vp1.height)));
  const vp = pg.getViewport({ scale: s });
  const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
  await pg.render({ canvasContext: g, viewport: vp, annotationMode: pdfjs.AnnotationMode.ENABLE }).promise;
  g.fillStyle = '#000000';
  for (const r of rects) { const v = vrect(vp, r); g.fillRect(Math.floor(v[0]), Math.floor(v[1]), Math.ceil(v[2] - v[0]) + 1, Math.ceil(v[3] - v[1]) + 1); }
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  pg.cleanup();
  c.width = 0; c.height = 0;
  return { png: new Uint8Array(await blob.arrayBuffer()), w: vp1.width, h: vp1.height };
}

async function readText(bytes) {
  const d = await open(bytes); const out = [];
  try {
    for (let i = 1; i <= d.numPages; i++) { const pg = await d.getPage(i); const tc = await pg.getTextContent(); out.push(tc.items.map((x) => (x.str || '') + (x.hasEOL ? '\n' : '')).join('')); pg.cleanup(); }
  } finally { shut(d); }
  return out;
}

async function redactMake() {
  const rr = src.redact;
  if (!rr.hits.length) return;
  rr.out = await R.run(rr.bytes, { L, hits: rr.hits.map((h) => ({ ...h })), manual: [], mode: 'burn', clearMeta: true, render, readText });
  save(R.outName(src.name), rr.out.bytes, 'application/pdf');
}

function redactPaint() {
  const rr = src.redact;
  el.chk.textContent = '';
  if (rr.err) { el.hits.innerHTML = `<li class="note">${esc(rr.err)}</li>`; return; }
  el.hits.innerHTML = rr.hits.length
    ? rr.hits.map((h) => `<li><span class="chip">${esc(lab('rule_', h.rule))}</span><span>${esc(h.text)}</span></li>`).join('')
    : `<li class="mut small">${esc(T.hits_none)}</li>`;
  if (!rr.out) return;
  const r = rr.out, c = r.check, cnt = (k) => r.pages.filter((x) => x.how === k).length;   // pdf-redact app.js show() 의 줄 그대로
  const fall = r.pages.filter((x) => x.why);
  const rows = [
    [c.glyphs === 0 && c.unknown === 0, fill(T.c_boxes, { n: r.boxes.length, g: c.glyphs + c.unknown })],
    [c.left.length === 0, fill(T.c_left, { m: new Set(rr.hits.map((h) => h.text)).size, k: c.left.length })],
    [c.stale === 0, fill(T.c_stale, { s: c.stale })],
    [c.info === 0, fill(T.c_meta_clear, { i: c.info })],
    [null, fill(T.c_pages, { b: cnt('burn'), q: cnt('precise'), c: cnt('copy') })],
  ];
  if (fall.length) rows.push([null, fill(T.c_fall, { f: fall.length, why: [...new Set(fall.map((x) => x.why))].join(' · ') })]);
  if (r.widened) rows.push([null, fill(T.c_widen, { w: r.widened })]);
  for (const [ok, t] of rows) { const li = document.createElement('li'); li.className = ok === null ? 'i' : ok ? 'ok' : 'bad'; li.textContent = t; el.chk.append(li); }
}

// ---- 넣기 · 세 단추 ----
function badge(k, x) {
  if (k === 'text') return x.raw != null ? fill(T.t_n, { n: (x.shown ? el.out.value : X.tidy(x.raw, { join: false })).replace(/\s+/g, '').length }) : fill(T.t_ocr, { k: x.pages.filter((p) => !p.text).length });
  if (k === 'clean') { const n = E.removable(x.r); return n ? fill(T.c_n, { n }) : T.c_none; }
  return x.hits.length ? fill(T.r_n, { n: x.hits.length }) : T.r_none;
}

function paint() {
  el.res.hidden = !src;
  for (const k of KINDS) {
    const x = src ? src[k] : null, ready = !!x && !x.wait && !x.err;
    el.get[k].disabled = busy || !ready || (k === 'redact' && !x.hits.length);
    el.n[k].textContent = !x || x.wait ? '' : x.err ? '!' : badge(k, x);
  }
}

function reset() {
  if (src && src.redact && src.redact.doc) shut(src.redact.doc);
  src = null; el.out.value = ''; el.out.placeholder = ''; el.tmsg.textContent = ''; el.list.innerHTML = ''; el.hits.innerHTML = ''; el.chk.textContent = ''; el.words.value = '';
}

async function add(files) {
  const f = [...(files || [])][0];
  if (!f || busy) return;
  if (!/\.pdf$/i.test(f.name || '') && f.type !== 'application/pdf') { showErr(T.e_type); return; }
  busy = true; lastErr = ''; counts.put++; fb.mark('in'); showErr(''); reset();
  try {
    say(T.loading); await engines();
    const bytes = new Uint8Array(await f.arrayBuffer());
    src = { name: f.name || 'document.pdf', type: f.type, text: { wait: true }, clean: { wait: true }, redact: { wait: true } };
    el.name.textContent = src.name; paint(); say(T.reading);
    // 세 길은 서로 따로 읽는다(사본도 따로) — 한 길이 못 읽어도 나머지는 선다. 앱 셋을 따로 쓸 때와 같다
    try { src.clean = await cleanRead(bytes.slice()); } catch (e) { src.clean = { err: T.e_bad }; lastErr = errOf(e); }
    el.list.innerHTML = cleanCard(src.clean); paint();
    try { src.redact = await redactRead(bytes.slice()); find(); } catch (e) { src.redact = { err: T.e_bad }; lastErr = errOf(e); }
    redactPaint(); paint();
    try { src.text = await textRead(bytes.slice()); }
    catch (e) { src.text = { err: e && (e.name === 'PasswordException' || /password/i.test(String(e.message || ''))) ? T.e_locked : T.e_bad }; lastErr = errOf(e); }
    textPaint(); say('');
    if (src.text.err && src.clean.err && src.redact.err) { counts.fail++; fb.mark('fail'); showErr(src.redact.err); }
  } catch (e) {
    lastErr = errOf(e); counts.fail++; fb.mark('fail'); showErr(T.e_bad); say('');
  } finally { busy = false; el.inp.value = ''; after(); }
}

async function go(k) {
  if (!src || busy) return;
  busy = true; lastErr = ''; counts[k]++; fb.mark(k); say(T.working); paint();
  try {
    if (k === 'text') await textMake(); else if (k === 'clean') await cleanMake(); else await redactMake();
  } catch (e) {
    lastErr = errOf(e); counts.fail++; fb.mark('fail'); say(T.e_fail);
  } finally {
    busy = false;
    if (k === 'text') textPaint(); else if (k === 'clean') el.list.innerHTML = cleanCard(src.clean); else redactPaint();
    after();
  }
}

function after() {   // 바쁜 사이에 낱말을 바꿨으면 이제 다시 찾는다
  if (refind && src && src.redact && !src.redact.err) { find(); redactPaint(); }
  refind = false; paint();
}

el.inp.addEventListener('change', () => add(el.inp.files));
for (const ev of ['dragenter', 'dragover']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.add('on'); });
for (const ev of ['dragleave', 'drop']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.remove('on'); });
el.drop.addEventListener('drop', (e) => add(e.dataTransfer.files));
for (const k of KINDS) el.get[k].addEventListener('click', () => go(k));
el.words.addEventListener('input', () => { if (busy) { refind = true; return; } if (src && src.redact && !src.redact.err) { find(); redactPaint(); paint(); } });
el.copy.addEventListener('click', copy);
el.clear.addEventListener('click', () => { if (busy) return; reset(); showErr(''); say(''); paint(); });

// 검사(tools/flow_check.py · tools/compare.py)가 쓰는 창구 — 화면 안에서만 · 밖으로 안 간다
window.PDFONE = {
  add: (f) => add(f),
  setWords: (s) => { el.words.value = s; el.words.dispatchEvent(new Event('input')); },
  state: () => {
    const t = src && src.text, c = src && src.clean, r = src && src.redact;
    return {
      busy, ready: !!src && !busy && KINDS.every((k) => !src[k].wait), name: src ? src.name : null, err: lastErr, errShown: el.err.hidden ? '' : el.err.textContent,
      text: t ? { err: t.err || null, raw: t.raw != null, ocr: t.pages ? t.pages.filter((p) => !p.text).length : 0, pages: t.pages ? t.pages.length : 0, total: t.total || 0, value: el.out.value, hint: el.out.placeholder } : null,
      clean: c ? { err: c.err || null, kind: c.r ? c.r.kind : null, remove: c.r ? E.removable(c.r) : 0, pick: c.pick || [], out: c.out ? c.out.name : null, left: c.left == null ? null : c.left, rows: el.list.querySelectorAll('li, .po-none, .po-keep, .note').length } : null,
      redact: r ? { err: r.err || null, pages: r.pages ? r.pages.length : 0, hits: (r.hits || []).map((h) => ({ p: h.p, rule: h.rule, text: h.text })), out: r.out ? { check: r.out.check, pages: r.out.pages, boxes: r.out.boxes.length, widened: r.out.widened } : null } : null,
      badges: { text: el.n.text.textContent, clean: el.n.clean.textContent, redact: el.n.redact.textContent },
      counts: { ...counts },
    };
  },
};
