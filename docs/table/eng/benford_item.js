/* item.js — 상품 «첫자리 검사»(초안 이름) : game 첫자리 검정관(ledger_benford.js)의 밖 판 · 2026-10-10 · 261010 Q-B 제품 라인
 *
 * 판 원본 : ledger_benford.js 의 첫자리들(글 → 수 개수 · 첫 유효 자리) · 카이제곱(자리 → 관측 · 값) · 상태of(첫자리 수 · 값 → 의심 · 보통 · 표본부족)
 *   + 그것들이 쓰는 기대 · 의심문턱 · 최소수 — build_game.py 가 저장소 뿌리 원본에서 박아 넣는다(window.GAME_USES[파일] = 부를 때마다 새 판).
 *   이 파일에는 사본이 없다 — 판에서 문턱 · 뽑기를 고치면 다음 빌드에 그대로 실린다(관문 g0 · s0 가 낡음을 잡는다).
 * 이 파일은 어댑터와 화면이다. 판정은 한 줄도 다시 쓰지 않는다 — 무엇을 넘기나만 정한다.
 *   꼴      첫 글줄이 { 로 시작하면 JSONL(한 줄 = 한 물건 · 칸 = 열쇠). 아니면 구분 글 — 구분자는 첫 줄에서 탭 > 쉼표 · 쌍반점 · 세로줄 중 많은 것
 *           (바꿀 수 있다 · 없음 = 한 줄이 한 칸). 따옴표 칸은 CSV 관례대로 받고, 한 칸이 여러 줄에 걸친 따옴표는 받지 않는다(줄마다 끊는다)
 *   칸 이름 첫 줄의 빈 아닌 칸이 모두 숫자 없는 글이고 둘째 줄에 숫자가 있으면 칸 이름 줄로 본다(바꿀 수 있다)
 *   잴 칸   기본 = 앞 5,000 줄에서 빈 아닌 칸의 60% 넘게 숫자가 들고 날짜 · 시각 꼴이 절반 안인 칸(날짜는 판 뽑기로 수 셋이 되어 분포를 흐린다)
 *   수      칸 글을 그대로 판 첫자리들 에 넘긴다 — 판과 같은 뽑기. JSON 수는 지수 꼴(1e-7)만 풀어 넘긴다(지수 7 이 수 하나로 따로 읽히지 않게)
 *   묶음    묶음 칸을 고르면 그 값마다 따로 잰다 — 판 짓기 가 판정 세션 · 하루마다 묶는 자리. 판 짓기 는 싣지 않는다
 *           (꼬리 5,000 · 오늘 빼기 · 이름 8자 자르기는 판 원장 전용이다)
 *   넘친 자리 보고서 «가장 넘친 자리» = 관측 − 기대(판 기대 비율 × 첫자리 수)가 가장 큰 자리 — 판정에는 안 쓴다(읽는 사람이 볼 곳)
 * 사람이 정할 것 — 아래 상수 셋의 기본값 · 이름 · 값
 */
(function (W) {
  'use strict';
  var MAX_MB = 50;               // 파일 크기 상한(MB) — 사람이 정할 것
  var MAX_ROWS = 1000000;        // 잴 자료 줄 상한 — 넘으면 앞에서 이만큼만 잰다(보고서에 적는다). 사람이 정할 것
  var MAX_GROUPS = 5000;         // 묶음 수 상한 — 넘는 묶음 값은 «(그 밖)» 하나로 모은다. 사람이 정할 것
  var AUTO_ROWS = 5000, AUTO_DIGIT = 0.6, AUTO_DATE = 0.5, MAX_COLS = 64, NAME_MAX = 60, TOP = 20;
  var SEPS = { auto: '자동', ',': '쉼표', '\t': '탭', ';': '쌍반점', '|': '세로줄', none: '없음' };
  var SEP_KEYS = ['auto', ',', '\t', ';', '|', 'none'];
  var HEADS = { auto: '자동', yes: '예', no: '아니오' };
  var DATE_RE = /^\s*(\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}:\d{2})/;
  var DIGIT_RE = /\d/;
  var STATES = ['의심', '보통', '표본부족'];
  var HELP = { 의심: '카이제곱이 문턱을 넘었다 — 더 볼 자리(조작의 증거는 아니다)', 보통: '벤포드 분포에서 멀지 않다', 표본부족: '첫자리 수가 최소수보다 적어 판단하지 않는다' };

  function benford() {   // 판 원본의 새 판 — 부를 때마다 새것
    var f = W.GAME_USES && W.GAME_USES['ledger_benford.js'];
    if (typeof f !== 'function') throw new Error('판 원본(ledger_benford.js)이 실리지 않았다');
    return f();
  }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function txt(v) { return v == null ? '' : String(v); }

  // 견본 — 거래처 셋: 가게A 는 벤포드에 가까운 금액 60건 · 가게B 는 5 · 6 으로 시작하는 금액 30건 · 가게C 는 8건(표본부족). 날짜 칸은 자동 고르기에서 빠진다
  function sampleText() {
    var L = ['날짜,거래처,금액'], i, d;
    function day(k) { d = 1 + (k % 28); return '2026-09-' + (d < 10 ? '0' + d : String(d)); }
    for (i = 0; i < 60; i++) L.push(day(i) + ',가게A,' + Math.round(Math.pow(10, 2 + 3 * ((i * 0.6180339887498949) % 1))));
    for (i = 0; i < 30; i++) L.push(day(i) + ',가게B,' + (5000 + (i * 137) % 1999));
    for (i = 0; i < 8; i++) L.push(day(i + 9) + ',가게C,' + (120 + i * 345));
    return L.join('\n') + '\n';
  }
  var SAMPLE = sampleText();

  // ── 설정 ─────────────────────────────────────────────────────────────
  function defaults() { return { sep: 'auto', header: 'auto', cols: [], group: '' }; }
  function names(v) {   // 칸 이름 목록 — 쉼표로 가른다(칸 이름 안의 띄어쓰기는 그대로)
    var a = Array.isArray(v) ? v : txt(v).split(','), out = [];
    for (var i = 0; i < a.length && out.length < MAX_COLS; i++) {
      var s = txt(a[i]).trim().slice(0, NAME_MAX);
      if (s && !/[\u0000-\u001f]/.test(s) && out.indexOf(s) < 0) out.push(s);
    }
    return out;
  }
  function cleanCfg(c) {   // 손님 설정을 꼴 안으로 — 모르는 칸은 버리고 빈 칸은 기본값
    var d = defaults(); c = c && typeof c === 'object' ? c : {};
    return { sep: typeof c.sep === 'string' && own(SEPS, c.sep) ? c.sep : d.sep, header: c.header === 'yes' || c.header === 'no' ? c.header : d.header,
             cols: c.cols === undefined ? d.cols : names(c.cols), group: names(c.group)[0] || '' };
  }

  // ── 줄 → 표 ──────────────────────────────────────────────────────────
  function split(text) {
    var t = txt(text), bom = t.charCodeAt(0) === 0xFEFF, raw = t.split('\n');
    if (raw.length && raw[raw.length - 1] === '') raw.pop();
    return { lines: raw.map(function (s, i) { s = s.charAt(s.length - 1) === '\r' ? s.slice(0, -1) : s; return i === 0 && bom ? s.slice(1) : s; }) };
  }
  function sepOf(line, want) {
    if (want === 'none') return '';
    if (want && want !== 'auto') return want;
    var n = { '\t': 0, ',': 0, ';': 0, '|': 0 }, q = false, i, ch, best = '', top = 0;
    for (i = 0; i < line.length; i++) { ch = line.charAt(i); if (ch === '"') q = !q; else if (!q && own(n, ch)) n[ch] += 1; }
    if (n['\t']) return '\t';
    [',', ';', '|'].forEach(function (s) { if (n[s] > top) { best = s; top = n[s]; } });
    return best;
  }
  function cellsOf(line, sep) {   // 따옴표 칸 — 칸 처음의 " 부터 짝 " 까지 · "" 는 따옴표 하나
    if (!sep) return [line];
    var out = [], cur = '', q = false, i, ch;
    for (i = 0; i < line.length; i++) {
      ch = line.charAt(i);
      if (q) { if (ch === '"') { if (line.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && !cur.trim()) { q = true; cur = ''; }
      else if (ch === sep) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }
  function plain(v) {   // JSON 수 → 글. 지수 꼴만 푼다
    if (typeof v !== 'number' || !isFinite(v)) return '';
    var s = String(v), a = Math.abs(v);
    if (!/e/i.test(s)) return s;
    if (a >= 1) { try { return BigInt(Math.round(a)).toString(); } catch (e) { return s; } }
    return a.toFixed(20);
  }
  function cellOf(v) { return typeof v === 'number' ? plain(v) : typeof v === 'string' ? v : ''; }
  function looksHead(rows) {
    if (rows.length < 2) return false;
    var a = rows[0].칸.filter(function (s) { return txt(s).trim(); });
    if (!a.length || a.some(function (s) { return DIGIT_RE.test(s); })) return false;
    return rows[1].칸.some(function (s) { return DIGIT_RE.test(s); });
  }
  function jsonl(L, first) {
    var cols = [], at = Object.create(null), rows = [], bad = 0, cut = false, i, k;
    for (i = first; i < L.length; i++) {
      var t = L[i].trim(), o;
      if (!t) continue;
      try { o = JSON.parse(t); } catch (e) { o = undefined; }
      if (!o || typeof o !== 'object' || Array.isArray(o)) { bad++; continue; }
      if (rows.length >= MAX_ROWS) { cut = true; break; }
      var cells = [];
      for (k in o) {
        if (!own(o, k)) continue;
        if (at[k] === undefined) { if (cols.length >= MAX_COLS) continue; at[k] = cols.length; cols.push(String(k).slice(0, NAME_MAX)); }
        cells[at[k]] = cellOf(o[k]);
      }
      rows.push({ 줄: i, 칸: cells });
    }
    return { 꼴: 'JSONL', 구분: '', 칸들: cols, 줄들: rows, 못읽은줄: bad, 머리: false, 잘림: cut };
  }
  function table(sp, cfg) {   // 줄 → { 꼴, 구분, 칸들, 줄들:[{ 줄, 칸:[글] }], 못읽은줄, 머리, 잘림 }
    var c = cleanCfg(cfg), L = sp.lines, first = -1, i;
    for (i = 0; i < L.length; i++) if (L[i].trim()) { first = i; break; }
    if (first < 0) return { 꼴: '빈 파일', 구분: '', 칸들: [], 줄들: [], 못읽은줄: 0, 머리: false, 잘림: false };
    if (L[first].trim().charAt(0) === '{') return jsonl(L, first);
    var sep = sepOf(L[first], c.sep), rows = [], cut = false;
    for (i = first; i < L.length; i++) {
      if (!L[i].trim()) continue;
      if (rows.length > MAX_ROWS) { cut = true; break; }
      rows.push({ 줄: i, 칸: cellsOf(L[i], sep) });
    }
    var head = c.header === 'yes' ? true : c.header === 'no' ? false : !!sep && looksHead(rows);
    var width = 0;
    rows.forEach(function (r) { if (r.칸.length > width) width = r.칸.length; });
    width = Math.min(width, MAX_COLS);
    var cols = [], used = Object.create(null);
    for (i = 0; i < width; i++) {
      var nm = head ? txt(rows[0].칸[i]).trim().slice(0, NAME_MAX) : '', k = i + 1;
      while (!nm || used[nm]) { nm = '칸' + k; k += width; }
      used[nm] = 1; cols.push(nm);
    }
    var data = head ? rows.slice(1) : rows;
    if (data.length > MAX_ROWS) { data = data.slice(0, MAX_ROWS); cut = true; }
    return { 꼴: sep === '\t' ? 'TSV' : sep ? 'CSV(' + SEPS[sep] + ')' : '글(한 줄 = 한 칸)', 구분: sep, 칸들: cols, 줄들: data, 못읽은줄: 0, 머리: head, 잘림: cut };
  }
  function autoCols(T, group) {   // 잴 칸 자동 — 숫자가 든 칸 · 날짜 꼴 아닌 칸
    var out = [], rows = T.줄들.slice(0, AUTO_ROWS);
    T.칸들.forEach(function (nm, j) {
      if (nm === group) return;
      var n = 0, dg = 0, dt = 0;
      rows.forEach(function (r) { var s = r.칸[j]; if (s == null || !txt(s).trim()) return; n++; if (DIGIT_RE.test(s)) dg++; if (DATE_RE.test(s)) dt++; });
      if (n && dg / n > AUTO_DIGIT && dt / n < AUTO_DATE) out.push(nm);
    });
    return out;
  }

  // ── 판정 — 판 원본 그대로 ────────────────────────────────────────────
  function judge(B, 자리, 수) {
    var k = B.카이제곱(자리);
    return { 수: 수, 첫자리수: 자리.length, 분포: Array.prototype.slice.call(k.관측), 카이제곱: k.값, 상태: B.상태of(자리.length, k.값) };
  }
  function over(B, v) {   // 가장 넘친 자리 — 읽는 사람 몫(판정에 안 씀)
    var N = v.첫자리수, best = null;
    if (!N) return null;
    for (var d = 0; d < 9; d++) { var x = v.분포[d] - N * B.기대[d]; if (best === null || x > best.더) best = { 자리: d + 1, 더: Math.round(x * 10) / 10 }; }
    return best;
  }
  function rank(s) { var i = STATES.indexOf(s); return i < 0 ? 9 : i; }
  function plan(name, sp, cfg) {
    var c = cleanCfg(cfg), B = benford(), T = table(sp, c);
    var g = c.group ? T.칸들.indexOf(c.group) : -1;
    var pick = c.cols.length ? c.cols.filter(function (n) { return T.칸들.indexOf(n) >= 0 && n !== c.group; }) : autoCols(T, c.group);
    var miss = c.cols.filter(function (n) { return T.칸들.indexOf(n) < 0; });
    var idx = pick.map(function (n) { return T.칸들.indexOf(n); });
    var all = [], allN = 0, per = pick.map(function () { return { 자리: [], 수: 0 }; }), groups = new Map(), other = false, used = 0;
    T.줄들.forEach(function (r) {
      var G = null;
      if (g >= 0) {
        var gk = txt(r.칸[g]).trim().slice(0, NAME_MAX) || '(빈 칸)';
        if (!groups.has(gk) && groups.size >= MAX_GROUPS) { gk = '(그 밖)'; other = true; }
        G = groups.get(gk);
        if (!G) { G = { 묶음: gk, 줄: 0, 자리: [], 수: 0 }; groups.set(gk, G); }
      }
      var any = false;
      idx.forEach(function (j, k) {
        var s = r.칸[j];
        if (s == null || s === '') return;
        var f = B.첫자리들(s);
        if (!f.수) return;
        any = true; allN += f.수; per[k].수 += f.수; if (G) G.수 += f.수;
        for (var q = 0; q < f.자리.length; q++) { var d = f.자리[q]; all.push(d); per[k].자리.push(d); if (G) G.자리.push(d); }
      });
      if (any) { used++; if (G) G.줄++; }
    });
    var 전체 = judge(B, all, allN); 전체.넘침 = over(B, 전체);
    var 칸별 = pick.map(function (n, k) { var v = judge(B, per[k].자리, per[k].수); v.칸 = n; v.넘침 = over(B, v); return v; });
    var 묶음별 = [], 셈 = { 의심: 0, 보통: 0, 표본부족: 0 };
    groups.forEach(function (G) { if (!G.수) return; var v = judge(B, G.자리, G.수); v.묶음 = G.묶음; v.줄 = G.줄; v.넘침 = over(B, v); 묶음별.push(v); 셈[v.상태] = (셈[v.상태] || 0) + 1; });
    묶음별.sort(function (x, y) { return rank(x.상태) - rank(y.상태) || y.카이제곱 - x.카이제곱 || (x.묶음 < y.묶음 ? -1 : x.묶음 > y.묶음 ? 1 : 0); });
    return {
      파일: name, 꼴: T.꼴, 구분: T.구분, 머리: T.머리, 칸들: T.칸들, 잰칸: pick, 없는칸: miss, 자동: !c.cols.length, 묶음칸: g >= 0 ? c.group : '', 없는묶음칸: c.group && g < 0 ? c.group : '',
      줄수: sp.lines.length, 자료줄: T.줄들.length, 잰줄: used, 못읽은줄: T.못읽은줄, 잘림: T.잘림, 묶음넘침: other,
      전체: 전체, 칸별: 칸별, 묶음별: 묶음별, 묶음셈: 셈, 기대: Array.prototype.slice.call(B.기대), 문턱: B.의심문턱, 최소수: B.최소수, 설정: c,
      why: !pick.length ? '잴 칸이 없다 — 수가 든 칸을 고르세요' : !전체.첫자리수 ? '고른 칸에 수가 없다' : '첫자리 ' + 전체.첫자리수 + ' · 카이제곱 ' + 전체.카이제곱 + ' → ' + 전체.상태
    };
  }

  // ── 보고서 ───────────────────────────────────────────────────────────
  function cell(v) {   // CSV 칸 — 쉼표 · 따옴표 · 줄바꿈은 따옴표로 · 수식으로 읽힐 머리(= + - @)는 ' 를 붙인다(표 프로그램이 실행하지 않게)
    var s = Array.isArray(v) ? v.join(' · ') : txt(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function pct(x) { return Math.round(x * 1000) / 10; }
  function csv(p) {
    var head = ['갈래', '이름', '줄', '수', '첫자리수', '1', '2', '3', '4', '5', '6', '7', '8', '9', '카이제곱', '문턱', '상태', '가장 넘친 자리'], out = [head.join(',')];
    function row(kind, nm, rows, v) {
      out.push([kind, nm, rows, v.수, v.첫자리수].concat(v.분포).concat([v.카이제곱, p.문턱, v.상태, v.넘침 ? v.넘침.자리 + '(+' + v.넘침.더 + ')' : '']).map(cell).join(','));
    }
    row('전체', p.파일, p.잰줄, p.전체);
    out.push(['기대 비율(%)', '벤포드', '', '', ''].concat(p.기대.map(pct)).concat(['', '', '', '']).map(cell).join(','));
    p.칸별.forEach(function (v) { row('칸', v.칸, '', v); });
    p.묶음별.forEach(function (v) { row('묶음', v.묶음, v.줄, v); });
    return '﻿' + out.join('\r\n') + '\r\n';   // 표 프로그램이 한글을 깨지 않게 BOM · 줄 끝 CRLF(CSV 관례)
  }
  function md(p, src, now) {
    function esc(s) { return txt(s).replace(/[|\n\r]/g, ' ').replace(/`/g, "'"); }
    var v = p.전체, L = ['# 첫자리 검사 요약 — ' + esc(p.파일), '',
      '- 만든 때: ' + new Date(now).toISOString() + ' · 원본: ' + esc(src && src.이름 || p.파일) + (src && src.바이트 != null ? ' · ' + src.바이트 + '바이트' : '') + (src && src.sha256 ? ' · ' + src.sha256 : ''),
      '- 꼴: ' + p.꼴 + (p.머리 ? ' · 첫 줄 = 칸 이름' : '') + ' · 자료 줄 ' + p.자료줄 + ' · 잰 줄 ' + p.잰줄 + (p.못읽은줄 ? ' · JSON 으로 못 읽은 줄 ' + p.못읽은줄 : '') + (p.잘림 ? ' · 줄이 ' + MAX_ROWS + '개를 넘어 앞에서 이만큼만 쟀다' : ''),
      '- 잰 칸: ' + (p.잰칸.length ? p.잰칸.map(esc).join(' · ') : '(없음)') + (p.자동 ? '(자동 고름)' : '') + ' · 묶음 칸: ' + (p.묶음칸 ? esc(p.묶음칸) : '(없음)') + (p.묶음넘침 ? ' · 묶음이 ' + MAX_GROUPS + '개를 넘어 나머지는 «(그 밖)»' : ''),
      '- 판정: 카이제곱이 문턱 ' + p.문턱 + ' 을 넘으면 의심 · 첫자리 ' + p.최소수 + '개 미만은 표본부족(판 원본 규칙 그대로)',
      '', '## 전체 — 카이제곱 ' + v.카이제곱 + ' → ' + v.상태, '', '| 첫자리 | 관측 | 관측 % | 벤포드 기대 % |', '|---|---|---|---|'];
    for (var d = 0; d < 9; d++) L.push('| ' + (d + 1) + ' | ' + v.분포[d] + ' | ' + (v.첫자리수 ? pct(v.분포[d] / v.첫자리수) : 0) + ' | ' + pct(p.기대[d]) + ' |');
    L.push('', '## 칸별', '', '| 칸 | 첫자리 수 | 카이제곱 | 상태 |', '|---|---|---|---|');
    if (!p.칸별.length) L.push('| (없음) | 0 | 0 | — |');
    p.칸별.forEach(function (x) { L.push('| ' + esc(x.칸) + ' | ' + x.첫자리수 + ' | ' + x.카이제곱 + ' | ' + x.상태 + ' |'); });
    if (p.묶음칸) {
      L.push('', '## 묶음별 — 의심 ' + p.묶음셈.의심 + ' · 보통 ' + p.묶음셈.보통 + ' · 표본부족 ' + p.묶음셈.표본부족 + ' (앞 ' + TOP + ')', '',
        '| 묶음 | 줄 | 첫자리 수 | 카이제곱 | 상태 | 가장 넘친 자리 |', '|---|---|---|---|---|---|');
      p.묶음별.slice(0, TOP).forEach(function (x) { L.push('| ' + esc(x.묶음) + ' | ' + x.줄 + ' | ' + x.첫자리수 + ' | ' + x.카이제곱 + ' | ' + x.상태 + ' | ' + (x.넘침 ? x.넘침.자리 + '(+' + x.넘침.더 + ')' : '') + ' |'); });
    }
    L.push('', '판정은 정해 둔 통계 규칙(카이제곱 문턱)일 뿐이다 — «의심» 은 더 볼 자리라는 뜻이지 조작의 증거가 아니다.');
    return L.join('\n') + '\n';
  }
  function baseName(name) {
    var b = txt(name).split(/[\\/]/).pop().replace(/\.(csv|tsv|jsonl|ndjson|json|txt|log)$/i, '').replace(/[^A-Za-z0-9가-힣._-]+/g, '_').replace(/^[._]+|[._]+$/g, '').slice(0, 60);
    return b || 'data';
  }
  // 유료 결과 — 검사 보고서(내려받기 하나) + 요약(받은 뒤 단추)
  function build(file, cfg, now, p) {
    if (!file) return { why: '먼저 표 파일을 넣으세요' };
    p = p || plan(file.name, file.sp, cfg);
    if (!p.잰칸.length) return { why: '잴 칸이 없습니다 — 수가 든 칸을 설정에서 고르세요' };
    if (!p.전체.첫자리수) return { why: '고른 칸에 수가 없습니다 — 칸 · 구분자 설정을 확인하세요' };
    var b = baseName(file.name);
    return { name: b + '.benford.csv', type: 'text/csv', body: csv(p),
             done: '검사 보고서를 받았습니다(첫자리 ' + p.전체.첫자리수 + ' · 전체 ' + p.전체.상태 + (p.묶음칸 ? ' · 의심 묶음 ' + p.묶음셈.의심 : '') + ')',
             extra: { name: b + '.benford.md', type: 'text/markdown', body: md(p, file.src, now), label: '요약 받기', note: '전체 분포 · 칸별 · 의심 묶음 · 설정' } };
  }

  var lib = { MAX_MB: MAX_MB, MAX_ROWS: MAX_ROWS, MAX_GROUPS: MAX_GROUPS, SAMPLE: SAMPLE, defaults: defaults, cleanCfg: cleanCfg, split: split, sepOf: sepOf, cellsOf: cellsOf,
              plain: plain, table: table, autoCols: autoCols, plan: plan, csv: csv, md: md, cell: cell, baseName: baseName, build: build };

  // ── 화면 ─────────────────────────────────────────────────────────────
  var F = null, CFG = null, cache = null, api = null, tm = null, paint = null, sync = null;
  function h(tag, attrs, kids) {
    var n = document.createElement(tag), k;
    for (k in attrs || {}) if (own(attrs, k)) { if (k === 'text') n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (x) { n.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
    return n;
  }
  function current() {
    if (!F) return null;
    var k = F.src.sha256 + '|' + JSON.stringify(cleanCfg(CFG));
    if (!cache || cache.k !== k) cache = { k: k, p: plan(F.name, F.sp, CFG) };
    return cache.p;
  }
  function hex(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
  function fnv(t) { var x = 2166136261; for (var i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return 'fnv-' + (x >>> 0).toString(16) + '-' + t.length; }

  function mount(root, a) {
    api = a; CFG = defaults();
    var file = h('input', { type: 'file', accept: '.csv,.tsv,.txt,.jsonl,.ndjson,.json,.log,text/csv,text/tab-separated-values,application/x-ndjson,application/json,text/plain', id: 'bf-file' });
    var sampleBtn = h('button', { type: 'button', id: 'bf-sample', title: '예시 거래표(거래처 셋 · 의심 · 보통 · 표본부족이 하나씩)로 미리보기를 해 본다', text: '견본 넣기' });
    var drop = h('section', { 'class': 'bf-drop', tabindex: '0', 'aria-label': '파일 넣기' }, [
      h('p', {}, [h('b', { text: '표 파일(.csv · .tsv · .jsonl · 글) 하나를 고르거나 여기에 끌어다 놓으세요' })]), file, ' ', sampleBtn,
      h('p', { 'class': 'bf-dim', text: '파일은 이 창 안에서만 읽습니다 — 서버로 보내지 않습니다 · 원본은 손대지 않습니다 · 상한 ' + MAX_MB + 'MB' }),
      h('p', { id: 'bf-fileinfo', 'class': 'bf-dim' })
    ]);
    function pressRow(label, keys, names0, key) {   // 누르면 하나만 켜지는 단추 줄
      var box = h('span', { 'class': 'bf-row' }, [label + ' ']);
      keys.forEach(function (v) {
        var b = h('button', { type: 'button', 'data-k': key, 'data-v': v, 'aria-pressed': String(CFG[key] === v), text: names0[v] });
        b.addEventListener('click', function () { CFG[key] = v; mark(); later(); });
        box.appendChild(b);
      });
      return box;
    }
    var sepRow = pressRow('구분자', SEP_KEYS, SEPS, 'sep'), headRow = pressRow('첫 줄을 칸 이름으로', ['auto', 'yes', 'no'], HEADS, 'header');
    var cIn = h('input', { type: 'text', id: 'bf-cols', size: '28', placeholder: '비우면 자동(숫자가 든 칸)' });
    var gIn = h('input', { type: 'text', id: 'bf-group', size: '16', placeholder: '예: 거래처 · 비우면 없음' });
    function field(label, input, note) { return h('label', {}, [label + ' ', input].concat(note ? [h('span', { 'class': 'bf-dim', text: ' ' + note })] : [])); }
    var setBox = h('fieldset', {}, [h('legend', { text: '설정' }), sepRow, headRow,
      field('잴 칸', cIn, '(쉼표로 여럿)'), field('묶음 칸', gIn, '(그 값마다 따로 잰다 — 어느 묶음이 튀는지는 보고서에)')]);
    var out = h('section', { id: 'bf-preview', 'aria-live': 'polite' }, [h('p', { 'class': 'bf-dim', text: '파일을 넣으면 미리보기가 여기에 섭니다(무료).' })]);
    var st = h('style', {});
    st.textContent = '.bf-drop{border:2px dashed var(--line);border-radius:12px;padding:14px 16px}.bf-drop.on{border-color:var(--accent)}.bf-dim{color:var(--dim);font-size:12px;margin:4px 0}'
      + '.bf-row{display:block;margin:4px 0}#bf-preview h3{font-size:14px;margin:6px 0}.bf-bar{display:inline-block;height:9px;background:var(--accent);border-radius:2px;vertical-align:middle}'
      + '.bf-exp{display:inline-block;height:9px;border:1px solid var(--dim);border-radius:2px;vertical-align:middle;margin-left:4px}[data-state="의심"]{color:var(--bad)}[data-state="표본부족"]{color:var(--warn)}';
    root.appendChild(st); [drop, setBox, out].forEach(function (x) { root.appendChild(x); });

    function mark() { [].forEach.call(setBox.querySelectorAll('[data-k]'), function (b) { b.setAttribute('aria-pressed', String(CFG[b.getAttribute('data-k')] === b.getAttribute('data-v'))); }); }
    function read() { CFG.cols = names(cIn.value); CFG.group = names(gIn.value)[0] || ''; }
    function later() { clearTimeout(tm); tm = setTimeout(function () { read(); render(); }, 150); }
    [cIn, gIn].forEach(function (x) { x.addEventListener('input', later); x.addEventListener('change', later); });
    sync = function () { cIn.value = CFG.cols.join(', '); gIn.value = CFG.group; mark(); };

    function take(f) {
      if (!f) return;
      if (f.size > MAX_MB * 1024 * 1024) { api.say('파일이 ' + Math.round(f.size / 1048576) + 'MB 라 읽지 않았습니다 — 상한 ' + MAX_MB + 'MB'); return; }
      api.say('읽는 중…');
      f.arrayBuffer().then(function (buf) {
        var text = new TextDecoder('utf-8').decode(buf);
        var dig = W.crypto && crypto.subtle ? crypto.subtle.digest('SHA-256', buf).then(hex, function () { return fnv(text); }) : Promise.resolve(fnv(text));
        return dig.then(function (sha) { setFile(f.name, text, buf.byteLength, sha); api.say(''); });
      }).catch(function (e) { api.say('파일을 읽지 못했습니다 — ' + String(e && e.message || e).slice(0, 80)); });
    }
    sampleBtn.addEventListener('click', function () { loadSample(); });
    file.addEventListener('change', function () { take(file.files && file.files[0]); file.value = ''; });
    drop.addEventListener('dragover', function (ev) { ev.preventDefault(); drop.classList.add('on'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('on'); });
    drop.addEventListener('drop', function (ev) { ev.preventDefault(); drop.classList.remove('on'); take(ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]); });

    function render() {
      out.textContent = '';
      if (!F) { out.appendChild(h('p', { 'class': 'bf-dim', text: '파일을 넣으면 미리보기가 여기에 섭니다(무료).' })); return; }
      var p = current(), v = p.전체, d;
      out.appendChild(h('h3', { 'data-state': p.잰칸.length && v.첫자리수 ? v.상태 : '', text: '미리보기 — ' + p.why }));
      out.appendChild(h('p', { 'class': 'bf-dim', text: '꼴 ' + p.꼴 + (p.머리 ? ' · 첫 줄 = 칸 이름' : '') + ' · 칸 ' + (p.칸들.join(' · ') || '없음') + ' · 잰 칸 ' + (p.잰칸.join(' · ') || '없음') + (p.자동 ? '(자동)' : '') +
        (p.없는칸.length ? ' · 없는 칸 ' + p.없는칸.join(' · ') : '') + (p.없는묶음칸 ? ' · 없는 묶음 칸 ' + p.없는묶음칸 : '') + ' · 자료 줄 ' + p.자료줄 + (p.못읽은줄 ? ' · JSON 으로 못 읽은 줄 ' + p.못읽은줄 : '') + (p.잘림 ? ' · 앞에서 ' + MAX_ROWS + '줄만 쟀다' : '') }));
      if (!v.첫자리수) return;
      var tb = h('tbody', {});
      for (d = 0; d < 9; d++) {
        var share = v.분포[d] / v.첫자리수, exp = p.기대[d];
        tb.appendChild(h('tr', {}, [h('td', { text: String(d + 1) }), h('td', { 'class': 'n', text: String(v.분포[d]) }), h('td', { 'class': 'n', text: pct(share) + '%' }), h('td', { 'class': 'n', text: pct(exp) + '%' }),
          h('td', {}, [h('span', { 'class': 'bf-bar', style: 'width:' + Math.round(share * 300) + 'px' }), h('span', { 'class': 'bf-exp', style: 'width:' + Math.round(exp * 300) + 'px', title: '벤포드 기대' })])]));
      }
      out.appendChild(h('table', {}, [h('thead', {}, [h('tr', {}, ['첫자리', '관측', '관측 %', '기대 %', '막대(채움 = 관측 · 테두리 = 기대)'].map(function (t) { return h('th', { text: t }); }))]), tb]));
      out.appendChild(h('p', { 'data-state': v.상태, text: '전체 — 카이제곱 ' + v.카이제곱 + ' (문턱 ' + p.문턱 + ') → ' + v.상태 + ' · ' + HELP[v.상태] }));
      if (p.칸별.length > 1) out.appendChild(h('p', { 'class': 'bf-dim', text: '칸별 — ' + p.칸별.map(function (x) { return x.칸 + ' ' + x.상태 + '(' + x.카이제곱 + ')'; }).join(' · ') }));
      if (p.묶음칸) out.appendChild(h('p', { id: 'bf-groups', text: '묶음 «' + p.묶음칸 + '» ' + p.묶음별.length + '개 — 의심 ' + p.묶음셈.의심 + ' · 보통 ' + p.묶음셈.보통 + ' · 표본부족 ' + p.묶음셈.표본부족 + ' · 어느 묶음이 튀는지는 «검사 보고서 받기» 에' }));
    }
    paint = render;
    render();
  }
  // 파일 하나를 세운다 — 고른 파일 · 끌어다 놓은 파일 · 견본이 같은 길
  function setFile(name, text, bytes, sha) {
    F = { name: name, sp: split(text), src: { 이름: String(name).slice(0, 120), 바이트: bytes, sha256: sha } };
    cache = null; if (api) api.clearAfter();
    var info = typeof document !== 'undefined' && document.getElementById('bf-fileinfo');
    if (info) info.textContent = '넣은 파일 : ' + F.src.이름 + ' · ' + F.sp.lines.length + '줄 · ' + bytes + '바이트';
    if (paint) paint();
  }
  function loadSample() {   // 무료 «견본 넣기» · 관문 prep — 견본은 거래처마다 묶어 본다
    if (CFG && !CFG.group) CFG.group = '거래처';
    if (sync) sync();
    setFile('sample.csv', SAMPLE, new TextEncoder().encode(SAMPLE).length, fnv(SAMPLE));
  }

  var def = {
    id: 'benford',
    mount: mount,
    prep: loadSample,
    key: function () { return null; },   // «같은 입력 10분 묶음» 없음 — 누를 때마다 1회(관문 9l)
    paid: { report: function () { return build(F, CFG, Date.now(), current()); } },
    lib: lib
  };
  W.EQGAME_ITEM_LIB = lib;   // 시험이 본다(순수 함수만)
  if (W.EQGAME && typeof W.EQGAME.register === 'function') W.EQGAME.register(def);
})(typeof window !== 'undefined' ? window : this);
