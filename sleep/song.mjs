// sleep/song.mjs — 갤럭시 워치 수면 값으로 노래(WAV)를 만든다. 의존성 없음.
// 입력 = 삼성 헬스 «개인 데이터 다운로드» 폴더(com.samsung.health.*.csv) 또는 HC Webhook 이 보낸 JSON 이 쌓인 폴더(receive.mjs). 읽는 꼴은 실물 내보내기(첫 줄 앞머리 · 둘째 줄 머리)와
// davidmosiah/samsung-health-mcp(MIT) summary.ts 의 단계 코드(40001 깸 · 40002 얕음 · 40003 깊음 · 40004 렘)를 갖다 씀.
// 쓰는 법: node song.mjs <내보내기 폴더> [--minutes 3] [--out night.wav] [--night 0(가장 긴 밤) | last(마지막 밤) | YYYY-MM-DD]
//   하룻밤을 --minutes 로 줄여 들려준다. 단계 → 화음 · 높이 · 잡음 크기 / 심박 → 맥박 빠르기 · 크기.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args[0];
if (!dir) throw new Error('쓰는 법: node song.mjs <삼성 헬스 내보내기 폴더> [--minutes 3] [--out night.wav]');
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const MIN = Number(opt('minutes', 3));
const OUT = opt('out', 'night.wav');

// ── 읽기 ─────────────────────────────────────────────
function csvRows(text) {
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
function table(kind) { // kind = 'sleep_stage' 같은 꼬리. 같은 꼬리 파일이 여럿이면 다 합친다
  const out = [];
  for (const f of fs.readdirSync(dir).filter(n => fileRe(kind).test(n))) {
    let rows = csvRows(fs.readFileSync(path.join(dir, f), 'utf8'));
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

// HC Webhook(mcnaveen/health-connect-webhook) 이 보낸 JSON — 폴더에 *.json 이 있으면 이쪽. 단계는 Health Connect 숫자
// (androidx SleepSessionRecord: 1 깸 · 2 잠 · 3 침대 밖 · 4 얕음 · 5 깊음 · 6 렘 · 7 침대 위 깸), 시각은 ISO(시차 붙음)
const HC_STAGE = { 1: 'awake', 2: 'light', 3: 'awake', 4: 'light', 5: 'deep', 6: 'rem', 7: 'awake' };
const isoOff = s => { const m = String(s).match(/([+-])(\d{2}):?(\d{2})$/); return m ? `UTC${m[1]}${m[2]}${m[3]}` : 'UTC+0000'; };
function loadHC() {
  const seen = new Set(), stages = [], hrAll = [], count = {};
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort()) {
    let p; try { p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    for (const [k, v] of Object.entries(p)) if (Array.isArray(v) && k !== 'deleted') count[k] = (count[k] || 0) + v.length;
    for (const s of p.sleep || []) for (const g of s.stages || []) {
      const key = g.start_time + g.stage; if (seen.has(key)) continue; seen.add(key);
      stages.push({ a: Date.parse(g.start_time), b: Date.parse(g.end_time), s: HC_STAGE[+g.stage], id: s.session_end_time, off: isoOff(g.start_time) });
    }
    for (const h of p.heart_rate || []) hrAll.push({ at: Date.parse(h.time), v: +(h.avg ?? h.bpm) });
  }
  return { stages, hrAll, count };
}
function loadSamsung() {
  const count = {};
  for (const k of ['sleep', 'sleep_stage', 'heart_rate', 'hrv', 'oxygen_saturation', 'respiratory_rate', 'skin_temperature', 'stress', 'snoring'])
    if (fs.readdirSync(dir).some(n => fileRe(k).test(n))) count[k] = table(k).length;
  return {
    count,
    stages: table('sleep_stage').map(r => ({ a: t(r.start_time), b: t(r.end_time), s: STAGE[String(r.stage).trim()], id: r.sleep_id, off: r.time_offset })),
    hrAll: table('heart_rate').map(r => ({ at: t(r.start_time), v: parseFloat(r.heart_rate) })),
  };
}
const src = fs.readdirSync(dir).some(n => n.endsWith('.json')) ? loadHC() : loadSamsung();

// ── 값 목록(이 폴더에서 수면 쪽으로 나오는 것) ────────────
console.log('값 목록 (종류 · 줄 수)');
for (const [k, n] of Object.entries(src.count)) console.log(`  ${k.padEnd(24)} ${n}줄`);

// ── 밤 고르기 ─────────────────────────────────────────
const stages = src.stages.filter(x => x.s && x.b > x.a).sort((x, y) => x.a - y.a);
if (!stages.length) throw new Error('sleep_stage 가 없다 — 워치를 차고 잔 밤이 있어야 한다');
const nights = [];
for (const x of stages) { // sleep_id 가 있으면 그것으로, 없으면 2시간 넘게 비면 새 밤
  const last = nights.at(-1);
  if (last && (x.id ? x.id === last.id : x.a - last.at(-1).b < 2 * 3600e3)) last.push(x); else { const n = [x]; n.id = x.id; nights.push(n); }
}
const pick = opt('night', '0');
const night = pick === 'last' ? nights.at(-1) : /^\d{4}-/.test(pick) ? nights.find(n => new Date(n[0].a).toISOString().startsWith(pick))
  : [...nights].sort((p, q) => (q.at(-1).b - q[0].a) - (p.at(-1).b - p[0].a))[+pick];
if (!night) throw new Error('그 밤이 없다');
const A = night[0].a, B = night.at(-1).b;
const hr = src.hrAll.filter(x => x.at >= A && x.at <= B && x.v > 20).sort((p, q) => p.at - q.at);
// 내보내기 시각은 UTC, time_offset 이 현지 시차(ms 수 또는 «UTC+0900») — 보여 줄 때만 더한다
const off = (s => { if (/^-?\d+$/.test(s || '')) return +s; const m = (s || '').match(/UTC([+-])(\d{2})(\d{2})/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60e3 : 0; })(night[0].off);
const fmt = ms => new Date(ms + off).toISOString().slice(0, 16).replace('T', ' ');
const sum = {}; for (const x of night) sum[x.s] = (sum[x.s] || 0) + (x.b - x.a) / 60e3;
console.log(`밤 ${fmt(A)} → ${fmt(B)} · ${((B - A) / 3600e3).toFixed(1)}시간 · 단계 ${night.length}조각 · 심박 ${hr.length}점 (밤 ${nights.length}개 중)`);
console.log('  ' + Object.entries(sum).map(([k, v]) => `${k} ${Math.round(v)}분`).join(' · '));

// ── 만들기 ────────────────────────────────────────────
const SR = 22050, N = Math.round(MIN * 60 * SR), buf = new Float32Array(N);
const hrMid = hr.length ? hr.reduce((s, x) => s + x.v, 0) / hr.length : 60;
let si = 0, hi = 0;
const stageAt = ms => { while (si < night.length - 1 && ms >= night[si].b) si++; return night[si].s; };
const hrAt = ms => { // 가까운 두 점 사이를 잇고, 심박이 없으면 밤 평균
  if (!hr.length) return hrMid;
  while (hi < hr.length && hr[hi].at <= ms) hi++;
  if (hi === 0) return hr[0].v; if (hi === hr.length) return hr[hr.length - 1].v;
  const p = hr[hi - 1], q = hr[hi]; return p.v + (q.v - p.v) * (ms - p.at) / (q.at - p.at);
};
// 단계마다 소리 꼴: 바탕음(Hz) · 화음 비 · 위 줄 크기 · 잡음 크기
const VOICE = {
  deep:  { root: 55,    ratios: [1, 1.5, 2],          top: 0.0,  noise: 0.10 },
  light: { root: 110,   ratios: [1, 1.2, 1.5, 2],     top: 0.15, noise: 0.18 },
  rem:   { root: 130.8, ratios: [1, 1.25, 1.5, 2.25], top: 0.35, noise: 0.14 },
  awake: { root: 164.8, ratios: [1, 1.25, 1.5, 2],    top: 0.5,  noise: 0.30 },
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
let peak = 1e-9; for (const v of buf) peak = Math.max(peak, Math.abs(v));
const fade = SR * 3, pcm = Buffer.alloc(44 + N * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28);
pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 2, 40);
for (let n = 0; n < N; n++) pcm.writeInt16LE(Math.round(buf[n] / peak * 0.8 * Math.min(1, n / fade, (N - n) / fade) * 32767), 44 + n * 2);
fs.writeFileSync(OUT, pcm);
console.log(`소리 → ${path.resolve(OUT)} · ${MIN}분 · ${SR}Hz 모노`);
