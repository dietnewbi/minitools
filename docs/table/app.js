// app.js — 표 한 번에 (mix-kit 이 지음 · 섞는 자 묶음 benford+csv@받는:csv). 넣는 자리 하나 → 결과 2개를 한 화면에서 고른다
//   표 열어 보기(csv-look) · 첫자리 검사(game)
// 셈은 재료 앱의 엔진을 고치지 않고 그대로 부른다(eng/ · vendor/ — 지붕 짓기가 app.json files 로 옆 저장소 원본을 싣는다 · 사본 없음)
// 재료마다 부르는 차례 · 처음 값은 그 앱 app.js 와 같다(아래 조각 머리말) — 같은 파일이면 같은 결과(tools/compare.py 가 바이트로 잰다)
// 파일은 이 탭 안에서만: 망 요청 0(CSP connect-src 'none') · 엔진은 넣을 때 늦게 · 저장 0
// 사람 몫 «빈 칸» 은 BLANKS.md — 짓개가 지어내지 않은 자리다
import * as fb from './fb.mjs';

const V = new URL('./vendor/', import.meta.url).href;   // 남의 코드 자리 — 재료 legal_lint 의 L8 이 이 줄을 본다
const T = JSON.parse(document.getElementById('i18n').textContent);
const $ = (id) => document.getElementById(id);
const KINDS = ["csv", "benford"];   // 재료 차례 = 단추 · 칸 · 읽기 차례(빈 칸: 배치)
const ACCEPT = ["csv"];   // 받는 갈래(이야기 «받는:csv»)
const el = { drop: $('mx-drop'), inp: $('mx-in'), err: $('mx-err'), st: $('mx-state'), res: $('mx-res'), name: $('mx-name'), clear: $('mx-clear'), get: {}, n: {} };
for (const k of KINDS) { el.get[k] = $('mx-get-' + k); el.n[k] = $('mx-n-' + k); }
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : ''));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lab = (pre, k) => T[pre + k] || k;
const say = (t) => { el.st.textContent = t || ''; };
const errOf = (e) => String(e && e.message || e).slice(0, 200);
function showErr(t) { el.err.textContent = t || ''; el.err.hidden = !t; }

let src = null, busy = false, lastErr = '';
const counts = { put: 0, fail: 0 };   // 검사 창구용(화면 안에만) — 밖으로 안 간다
for (const k of KINDS) counts[k] = 0;
const P = {};   // 재료 조각 — P[k] = { handles · read(bytes, f, kind) · paint(x) · badge(x) · can(x) · make(x) · shown(x) · state(x) · clear() · [after(x) · set(x, …)] }

// 받기 — 한 번 누름에 만들기 · 받기까지(meta-clean app.js save() 꼴)
function save(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  say(fill(T.saved, { name }));
}

// ======== 재료 csv ========
{
// ---- 재료 csv — 표 열어 보기(csv-look · eng/csv.mjs = csv-look tools/engine.mjs · worker.js = csv-look release/open/worker.js 그대로) ----
//   csv-look app.js 의 call · add · run · show 그대로(넣자마자 처음 질의 firstQuery 를 돌린다 · 받기 = 그 결과 CSV · BOM · CRLF)
//   SQL 을 고쳐 쓰는 칸은 없다 — 다른 질의는 따로 쓰는 «CSV 열어 보기» 앱에서(빈 칸: 배치)
const W = new URL('./worker.js', import.meta.url);   // 엔진 자리 — csv-look legal_lint L8 이 이 줄을 본다
let C = null, worker = null, seq = 0;
const wait = new Map();
const info = $('mx-csv-info'), grid0 = $('mx-csv-grid'), cutEl = $('mx-csv-cut');

function call(m) {
  if (!worker) {
    worker = new Worker(W);
    worker.onmessage = (e) => { const r = e.data || {}; const p = wait.get(r.id); if (p) { wait.delete(r.id); r.ok ? p.ok(r) : p.no(new Error(r.err)); } };
    worker.onerror = (e) => { for (const p of wait.values()) p.no(new Error(e.message || 'worker')); wait.clear(); };
  }
  const id = ++seq;
  return new Promise((ok, no) => { wait.set(id, { ok, no }); worker.postMessage({ ...m, id }); });
}

// 표 그리기(글은 textContent 로만 — 칸 속 글을 HTML 로 읽지 않는다 · csv-look grid 그대로)
function grid(box, cols, rows, types) {
  const tb = document.createElement('table');
  const hr = document.createElement('tr');
  cols.forEach((c, j) => {
    const th = document.createElement('th'); th.textContent = c;
    if (types) { const s = document.createElement('small'); s.textContent = T['cv_t_' + types[j]] || ''; th.append(document.createElement('br'), s); }
    hr.append(th);
  });
  const thead = document.createElement('thead'); thead.append(hr); tb.append(thead);
  const body = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    for (let j = 0; j < cols.length; j++) {
      const td = document.createElement('td'); const v = r[j];
      if (v === null || v === undefined) td.className = 'nul'; else { td.textContent = String(v); if (typeof v === 'number') td.className = 'num'; }
      tr.append(td);
    }
    body.append(tr);
  }
  tb.append(body);
  box.replaceChildren(tb);
}

P.csv = {
  handles: ['csv'],
  async read(bytes, f) {
    C = C || await import('./eng/csv.mjs');
    if (f.size > C.MAX_BYTES) return { err: T.cv_big };
    if (!f.size) return { err: T.cv_empty };
    const t = C.readTable(bytes, f.name, []);
    if (!t.rows.length) return { err: T.cv_empty };
    if (worker) await call({ op: 'reset' });   // 파일마다 새 표(csv-look 비우기 단추와 같은 길)
    await call({ op: 'load', create: C.createSQL(t.name, t.names, t.types), insert: C.insertSQL(t.name, t.names.length), data: t.data });
    const r = await call({ op: 'exec', sql: C.firstQuery(t.name) });
    return { file: f.name, t: { name: t.name, enc: t.enc, delim: t.delim, n: t.data.length, names: t.names, types: t.types }, res: { columns: r.columns, values: r.values } };
  },
  paint(x) {
    if (x.err) { info.textContent = x.err; grid0.replaceChildren(); cutEl.textContent = ''; return; }
    const t = x.t;
    info.textContent = [fill(T.cv_rows, { n: t.n.toLocaleString() }), fill(T.cv_cols, { n: t.names.length }), T['cv_enc_' + t.enc] || t.enc, T['cv_d_' + C.delimName(t.delim)]].join(' · ');
    grid(grid0, x.res.columns, x.res.values.slice(0, C.SHOW_ROWS), null);
    cutEl.textContent = x.res.values.length > C.SHOW_ROWS ? fill(T.cv_cut, { m: C.SHOW_ROWS, n: x.res.values.length.toLocaleString() }) : '';
  },
  badge(x) { return fill(T.cv_n, { n: x.t.n.toLocaleString() }); },
  can(x) { return !!x.res.columns.length; },
  async make(x) { save(C.outName(x.file), C.toCSV(x.res.columns, x.res.values), 'text/csv;charset=utf-8'); },
  drop() { if (worker) call({ op: 'reset' }).catch(() => {}); },
  shown() { return !!info.textContent; },
  state(x) { return { table: x.t, cols: x.res.columns, n: x.res.values.length }; },
  clear() { info.textContent = ''; grid0.replaceChildren(); cutEl.textContent = ''; },
};
}

// ======== 재료 benford ========
{
// ---- 재료 benford — 첫자리 검사(game · eng/benford_item.js = game product/items/benford/item.js 그대로 · 판 원본 eng/benford.mjs = game/ledger_benford.js) ----
//   item.js 는 window.GAME_USES['ledger_benford.js'] 로 판 원본을 받는다 — uses.mjs(짓개가 떠 온 다리)가 원본을 경로로 불러 넘긴다.
//   판정(첫자리들 · 카이제곱 · 문턱 15.51 · 최소수 20 · 상태of)은 한 줄도 다시 쓰지 않는다 — item.js lib(plan · build)가 판 원본을 부른다.
//   받기 = item.js «검사 보고서 받기»(paid.report → build)와 같은 길: 처음 설정(defaults — 잴 칸 자동 · 묶음 없음) · plan · <이름>.benford.csv
let B = null;
const box = $('mx-benford-box');
const load = async () => {
  if (!B) { await import('./uses.mjs'); await import('./eng/benford_item.js'); B = window.EQGAME_ITEM_LIB; }
  return B;
};
const pct = (x) => Math.round(x * 1000) / 10;

P.benford = {
  handles: ['csv'],
  async read(bytes, f) {
    await load();
    if (f.size > B.MAX_MB * 1024 * 1024) return { err: fill(T.bf_big, { mb: B.MAX_MB }) };
    const text = new TextDecoder('utf-8').decode(bytes);   // item.js take() 와 같은 풀기
    const F = { name: f.name, sp: B.split(text), src: { 이름: String(f.name).slice(0, 120), 바이트: bytes.length, sha256: '' } };
    const cfg = B.defaults();
    return { F, cfg, p: B.plan(F.name, F.sp, cfg) };
  },
  paint(x) {
    box.replaceChildren();
    if (x.err) { box.textContent = x.err; return; }
    const p = x.p, v = p.전체;
    const head = document.createElement('p'); head.className = 'mx-bf-head';
    head.dataset.state = p.잰칸.length && v.첫자리수 ? v.상태 : '';
    head.textContent = !p.잰칸.length ? T.bf_nocol : !v.첫자리수 ? T.bf_nonum : fill(T.bf_head, { s: lab('bf_st_', v.상태), x: v.카이제곱, t: p.문턱, n: v.첫자리수 });
    box.append(head);
    const meta = document.createElement('p'); meta.className = 'mut small';
    meta.textContent = fill(T.bf_meta, { cols: p.잰칸.join(' · ') || '—', rows: p.잰줄 }) + (p.칸별.length > 1 ? ' · ' + p.칸별.map((c) => c.칸 + ' ' + lab('bf_st_', c.상태)).join(' · ') : '');
    box.append(meta);
    if (v.첫자리수) {
      const tb = document.createElement('table'); tb.className = 'mx-bf-tab';
      const tr0 = document.createElement('tr');
      for (const h of [T.bf_d, T.bf_seen, T.bf_exp]) { const th = document.createElement('th'); th.textContent = h; tr0.append(th); }
      tb.append(tr0);
      for (let d = 0; d < 9; d++) {
        const tr = document.createElement('tr');
        for (const t of [String(d + 1), pct(v.분포[d] / v.첫자리수) + '%', pct(p.기대[d]) + '%']) { const td = document.createElement('td'); td.textContent = t; tr.append(td); }
        tb.append(tr);
      }
      box.append(tb);
    }
    const note = document.createElement('p'); note.className = 'mut small mx-bf-note'; note.textContent = T.bf_note;
    box.append(note);
    if (x.done) { const ok = document.createElement('div'); ok.className = 'ok'; ok.textContent = x.done; box.append(ok); }
  },
  badge(x) { const v = x.p.전체; return !x.p.잰칸.length || !v.첫자리수 ? T.bf_none : lab('bf_st_', v.상태); },
  can(x) { return !!x.p.잰칸.length && !!x.p.전체.첫자리수; },
  async make(x) {
    const r = B.build(x.F, x.cfg, Date.now(), x.p);
    if (r.why) { x.done = T.bf_nocol; return; }   // item.js 의 «잴 칸 없음 · 수 없음» — 단추가 꺼져 있어 오지 않는다
    x.done = T.bf_done;   // item.js done 글은 한국어 하나뿐이라 두 언어 글로
    save(r.name, r.body, r.type);
  },
  shown() { return box.children.length > 0 || !!box.textContent; },
  state(x) { const v = x.p.전체; return { cols: x.p.잰칸, state: v.상태, chi: v.카이제곱, n: v.첫자리수, groups: x.p.묶음별.length }; },
  clear() { box.replaceChildren(); },
};
}

// ---- 넣기 · 단추(틀) ----
function kindOf(f) {
  const n = String(f.name || '').toLowerCase(), t = f.type || '';
  if (t === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
  if (/^image\/(png|jpeg|webp|gif|bmp)$/.test(t) || /\.(png|jpe?g|webp|gif|bmp)$/.test(n)) return 'image';
  if (/\.(csv|tsv|tab|txt|psv)$/.test(n) || /^text\/(csv|plain|tab-separated-values)/.test(t)) return 'csv';
  return null;
}

function paint() {
  el.res.hidden = !src;
  for (const k of KINDS) {
    const x = src ? src[k] : null, ready = !!x && !x.wait && !x.err && !x.skip;
    el.get[k].disabled = busy || !ready || !P[k].can(x);
    el.n[k].textContent = !x || x.wait || x.skip ? '' : x.err ? '!' : P[k].badge(x);
  }
}

function reset() {
  if (src) for (const k of KINDS) if (P[k].drop && src[k]) P[k].drop(src[k]);
  src = null;
  for (const k of KINDS) P[k].clear();
}

async function add(files) {
  const f = [...(files || [])][0];
  if (!f || busy) return;
  const kind = kindOf(f);
  if (!ACCEPT.includes(kind)) { showErr(T.e_type); return; }
  busy = true; lastErr = ''; counts.put++; fb.mark('in'); showErr(''); reset();
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    src = { name: f.name || 'file', type: f.type, kind };
    for (const k of KINDS) src[k] = { wait: true };
    el.name.textContent = src.name; paint(); say(T.reading);
    // 재료마다 따로 읽는다(사본도 따로) — 한 재료가 못 읽어도 나머지는 선다. 앱을 따로 쓸 때와 같다
    for (const k of KINDS) {
      if (!P[k].handles.includes(kind)) { src[k] = { skip: true }; continue; }
      try { src[k] = await P[k].read(bytes.slice(), f, kind); } catch (e) { src[k] = { err: T.e_bad }; lastErr = errOf(e); }
      try { P[k].paint(src[k]); } catch (e) { lastErr = errOf(e); }
      paint();
    }
    say('');
    if (KINDS.every((k) => src[k].err || src[k].skip)) { counts.fail++; fb.mark('fail'); showErr(src[KINDS[0]].err || T.e_bad); }
  } catch (e) {
    lastErr = errOf(e); counts.fail++; fb.mark('fail'); showErr(T.e_bad); say('');
  } finally { busy = false; el.inp.value = ''; after(); }
}

async function go(k) {
  if (!src || busy) return;
  busy = true; lastErr = ''; counts[k]++; fb.mark(k); say(T.working); paint();
  try { await P[k].make(src[k]); }
  catch (e) { lastErr = errOf(e); counts.fail++; fb.mark('fail'); say(T.e_fail); }
  finally { busy = false; try { P[k].paint(src[k]); } catch (e) { lastErr = errOf(e); } after(); }
}

function after() { if (src) for (const k of KINDS) if (P[k].after && src[k] && !src[k].err && !src[k].skip && !src[k].wait) P[k].after(src[k]); paint(); }

el.inp.addEventListener('change', () => add(el.inp.files));
for (const ev of ['dragenter', 'dragover']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.add('on'); });
for (const ev of ['dragleave', 'drop']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.remove('on'); });
el.drop.addEventListener('drop', (e) => add(e.dataTransfer.files));
for (const k of KINDS) el.get[k].addEventListener('click', () => go(k));
el.clear.addEventListener('click', () => { if (busy) return; reset(); showErr(''); say(''); paint(); });

// 검사(tools/flow_check.py · tools/compare.py)가 쓰는 창구 — 화면 안에서만 · 밖으로 안 간다
window.MIXAPP = {
  add: (f) => add(f),
  set: (k, ...a) => (P[k].set ? P[k].set(src && src[k], ...a) : null),
  state: () => {
    const o = { busy, ready: !!src && !busy && KINDS.every((k) => !src[k].wait), name: src ? src.name : null, kind: src ? src.kind : null, err: lastErr,
      errShown: el.err.hidden ? '' : el.err.textContent, badges: {}, shown: {}, counts: { ...counts } };
    for (const k of KINDS) {
      const x = src && src[k];
      o.badges[k] = el.n[k].textContent; o.shown[k] = !!x && !x.wait && (x.skip ? false : x.err ? true : P[k].shown(x));
      o[k] = !x ? null : x.err ? { err: x.err } : x.skip ? { skip: true } : x.wait ? { wait: true } : P[k].state(x);
    }
    return o;
  },
};
