// sleep/core.mjs — song.mjs 의 읽기 · 밤 고르기 · 합성을 노드 · 브라우저가 같이 쓰게 뺀 순수 모듈(fs 없음 · gal-2rz).
// 입력 = [{ name, text }] (폴더 파일들). 꼴 설명은 song.mjs 머리말.

export function csvRows(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x !== ''));
}
const fileRe = kind => new RegExp(`^com\\.samsung\\.(health|shealth)\\.${kind}\\.\\d+\\.csv$`);
function table(files, kind) { // kind = 'sleep_stage' 같은 꼬리. 같은 꼬리 파일이 여럿이면 다 합친다
  const out = [];
  for (const f of files.filter(f => fileRe(kind).test(f.name))) {
    let rows = csvRows(f.text);
    if (rows[0] && /^com\.samsung\./.test(rows[0][0])) rows = rows.slice(1); // 앞머리 줄
    const head = rows[0].map(h => h.replace(/^com\.samsung\.[a-z_.]+\.(?=[a-z_]+$)/, '')); // 머리에 이름이 붙은 꼴도 받는다
    for (const r of rows.slice(1)) out.push(Object.fromEntries(head.map((h, i) => [h, r[i]])));
  }
  return out;
}
function t(s) { // «05/04/2024, 7:13:00 PM» · «2026-05-01 08:05:00.000» · ISO — 기기 시계 그대로(맞대기에만 쓰니 시간대는 무시)
  if (!s) return NaN;
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)$/i);
  if (m) { let h = +m[4] % 12; if (/p/i.test(m[7])) h += 12; return Date.UTC(+m[3], +m[1] - 1, +m[2], h, +m[5], +(m[6] || 0)); }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  return NaN;
}
const STAGE = { '40001': 'awake', '40002': 'light', '40003': 'deep', '40004': 'rem' };
// HC Webhook(mcnaveen/health-connect-webhook) JSON — 단계는 Health Connect 숫자(androidx SleepSessionRecord: 1 깸 · 2 잠 · 3 침대 밖 · 4 얕음 · 5 깊음 · 6 렘 · 7 침대 위 깸)
const HC_STAGE = { 1: 'awake', 2: 'light', 3: 'awake', 4: 'light', 5: 'deep', 6: 'rem', 7: 'awake' };
const isoOff = s => { const m = String(s).match(/([+-])(\d{2}):?(\d{2})$/); return m ? `UTC${m[1]}${m[2]}${m[3]}` : 'UTC+0000'; };
function loadHC(files) {
  const seen = new Set(), stages = [], hrAll = [], count = {};
  for (const f of files.filter(f => f.name.endsWith('.json')).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    let p; try { p = JSON.parse(f.text); } catch { continue; }
    for (const [k, v] of Object.entries(p)) if (Array.isArray(v) && k !== 'deleted') count[k] = (count[k] || 0) + v.length;
    for (const s of p.sleep || []) for (const g of s.stages || []) {
      const key = g.start_time + g.stage; if (seen.has(key)) continue; seen.add(key);
      stages.push({ a: Date.parse(g.start_time), b: Date.parse(g.end_time), s: HC_STAGE[+g.stage], id: s.session_end_time, off: isoOff(g.start_time) });
    }
    for (const h of p.heart_rate || []) hrAll.push({ at: Date.parse(h.time), v: +(h.avg ?? h.bpm) });
  }
  return { stages, hrAll, count };
}
function loadSamsung(files) {
  const count = {};
  for (const k of ['sleep', 'sleep_stage', 'heart_rate', 'hrv', 'oxygen_saturation', 'respiratory_rate', 'skin_temperature', 'stress', 'snoring'])
    if (files.some(f => fileRe(k).test(f.name))) count[k] = table(files, k).length;
  return {
    count,
    stages: table(files, 'sleep_stage').map(r => ({ a: t(r.start_time), b: t(r.end_time), s: STAGE[String(r.stage).trim()], id: r.sleep_id, off: r.time_offset })),
    hrAll: table(files, 'heart_rate').map(r => ({ at: t(r.start_time), v: parseFloat(r.heart_rate) })),
  };
}
/** 파일들 → { count, stages, hrAll } — *.json 이 있으면 HC Webhook 꼴, 아니면 삼성 헬스 내보내기. **순수.** */
export function load(files) { return files.some(f => f.name.endsWith('.json')) ? loadHC(files) : loadSamsung(files); }

/** 밤 고르기 — pick = '0'(가장 긴 밤) · 'last' · 'YYYY-MM-DD' · { index }(시간 차례 · 화면용). → { night, A, B, hr, nights, fmt, sum } **순수.** */
export function pickNight(src, pick = '0') {
  const stages = src.stages.filter(x => x.s && x.b > x.a).sort((x, y) => x.a - y.a);
  if (!stages.length) throw new Error('sleep_stage 가 없다 — 워치를 차고 잔 밤이 있어야 한다');
  const nights = [];
  for (const x of stages) { // sleep_id 가 있으면 그것으로, 없으면 2시간 넘게 비면 새 밤
    const last = nights.at(-1);
    if (last && (x.id ? x.id === last.id : x.a - last.at(-1).b < 2 * 3600e3)) last.push(x); else { const n = [x]; n.id = x.id; nights.push(n); }
  }
  const night = typeof pick === 'object' ? nights[pick.index] : pick === 'last' ? nights.at(-1) : /^\d{4}-/.test(pick) ? nights.find(n => new Date(n[0].a).toISOString().startsWith(pick))
    : [...nights].sort((p, q) => (q.at(-1).b - q[0].a) - (p.at(-1).b - p[0].a))[+pick];
  if (!night) throw new Error('그 밤이 없다');
  const A = night[0].a, B = night.at(-1).b;
  const hr = src.hrAll.filter(x => x.at >= A && x.at <= B && x.v > 20).sort((p, q) => p.at - q.at);
  // 내보내기 시각은 UTC, time_offset 이 현지 시차(ms 수 또는 «UTC+0900») — 보여 줄 때만 더한다
  const off = (s => { if (/^-?\d+$/.test(s || '')) return +s; const m = (s || '').match(/UTC([+-])(\d{2})(\d{2})/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60e3 : 0; })(night[0].off);
  const fmt = ms => new Date(ms + off).toISOString().slice(0, 16).replace('T', ' ');
  const sum = {}; for (const x of night) sum[x.s] = (sum[x.s] || 0) + (x.b - x.a) / 60e3;
  return { night, A, B, hr, nights, fmt, sum };
}

// 단계마다 소리 꼴: 바탕음(Hz) · 화음 비 · 위 줄 크기 · 잡음 크기
const VOICE = {
  deep:  { root: 55,    ratios: [1, 1.5, 2],          top: 0.0,  noise: 0.10 },
  light: { root: 110,   ratios: [1, 1.2, 1.5, 2],     top: 0.15, noise: 0.18 },
  rem:   { root: 130.8, ratios: [1, 1.25, 1.5, 2.25], top: 0.35, noise: 0.14 },
  awake: { root: 164.8, ratios: [1, 1.25, 1.5, 2],    top: 0.5,  noise: 0.30 },
};

/** 하룻밤 → 크기 맞춘 소리(Float32Array · -0.8~0.8 · 앞뒤 3초 흐림). 단계 → 화음 · 높이 · 잡음 / 심박 → 맥박. **순수.** */
export function synth({ night, A, B, hr }, minutes = 3, SR = 22050) {
  const N = Math.round(minutes * 60 * SR), buf = new Float32Array(N);
  const hrMid = hr.length ? hr.reduce((s, x) => s + x.v, 0) / hr.length : 60;
  let si = 0, hi = 0;
  const stageAt = ms => { while (si < night.length - 1 && ms >= night[si].b) si++; return night[si].s; };
  const hrAt = ms => { // 가까운 두 점 사이를 잇고, 심박이 없으면 밤 평균
    if (!hr.length) return hrMid;
    while (hi < hr.length && hr[hi].at <= ms) hi++;
    if (hi === 0) return hr[0].v; if (hi === hr.length) return hr[hr.length - 1].v;
    const p = hr[hi - 1], q = hr[hi]; return p.v + (q.v - p.v) * (ms - p.at) / (q.at - p.at);
  };
  const keys = Object.keys(VOICE);
  const mix = Object.fromEntries(keys.map(k => [k, 0])); // 단계 사이를 1~2초에 걸쳐 바꾼다
  const phase = {}; for (const k of keys) phase[k] = VOICE[k].ratios.map(() => 0);
  let brown = 0, beat = 0, arp = 0, topPh = 0, seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
  const glide = 2 / SR;
  for (let n = 0; n < N; n++) {
    const ms = A + (B - A) * n / N, s = stageAt(ms), bpm = hrAt(ms);
    let y = 0, nz = 0, top = 0, root = 0;
    for (const k of keys) {
      mix[k] += ((k === s ? 1 : 0) - mix[k]) * glide;
      const w = mix[k]; if (w < 1e-4) continue; const v = VOICE[k];
      v.ratios.forEach((r, j) => { phase[k][j] += 2 * Math.PI * v.root * r / SR; y += w * Math.sin(phase[k][j]) * 0.12 / Math.sqrt(j + 1); });
      nz += w * v.noise; top += w * v.top; root += w * v.root;
    }
    // 위 줄 — 렘 · 깸에서 바탕음 두 옥타브 위를 천천히 오르내림
    arp += 2 * Math.PI * 0.2 / SR; topPh += 2 * Math.PI * root * 4 * (1 + 0.06 * Math.sin(arp)) / SR;
    y += top * 0.05 * Math.sin(topPh);
    // 잡음 — 갈색 잡음(빗소리 바탕)
    brown = (brown + rnd() * 0.02) * 0.998; y += nz * brown * 1.5;
    // 맥박 — 심박의 절반 빠르기로 낮은 두드림, 심박이 밤 평균보다 높을수록 조금 크게
    beat += (bpm / 2) / 60 / SR; const ph = beat % 1;
    y += Math.exp(-ph * 18) * Math.sin(2 * Math.PI * 48 * ph * 0.25) * (0.05 + Math.max(0, bpm - hrMid) * 0.004);
    buf[n] = y;
  }
  return buf;
}

/** 날 소리 → 크기 맞춤(봉우리 0.8) · 앞뒤 3초 흐림을 곱한 값(Float32Array). WAV 와 재생이 같은 값을 쓴다. **순수.** */
export function shape(buf, SR = 22050) {
  const N = buf.length, out = new Float32Array(N), fade = SR * 3;
  let peak = 1e-9; for (const v of buf) peak = Math.max(peak, Math.abs(v));
  for (let n = 0; n < N; n++) out[n] = buf[n] / peak * 0.8 * Math.min(1, n / fade, (N - n) / fade);
  return out;
}

/** 날 소리 → 16비트 모노 WAV 바이트(옛 song.mjs 와 같은 셈 · 같은 바이트). **순수.** */
export function wav(buf, SR = 22050) {
  const N = buf.length, out = new Uint8Array(44 + N * 2), d = new DataView(out.buffer), fade = SR * 3;
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); d.setUint32(4, 36 + N * 2, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true);
  d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, SR, true); d.setUint32(28, SR * 2, true);
  d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, N * 2, true);
  let peak = 1e-9; for (const v of buf) peak = Math.max(peak, Math.abs(v));
  for (let n = 0; n < N; n++) d.setInt16(44 + n * 2, Math.round(buf[n] / peak * 0.8 * Math.min(1, n / fade, (N - n) / fade) * 32767), true);
  return out;
}
