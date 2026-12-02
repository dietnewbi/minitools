// engine.mjs — 숨은 정보 지우기 엔진 (순수 · 화면 · 망 없음 — 브라우저와 node 24 둘 다에서 돈다)
//   읽기(inspect) → 덩어리(block) 목록: 무엇이 들었나 · 위험 색 · 지울 수 있나(remove) · 남기나(keep) · 알림만(notice)
//   지우기(clean) → 고른 덩어리를 뺀 사본. 사진 픽셀 바이트 · 문서 본문은 다시 쓰지 않는다(JPEG 다시 압축 없음 · 오피스 본문 항목은 압축 바이트째 옮김)
//   PDF 만 pdf-lib(MIT · vendor/) 를 밖에서 넣어 준다(opt.pdfLib) — 무게 예산: PDF 를 넣을 때만 싣는다
//   지우기만 한다. 작성자를 다른 이름으로 «바꾸는» 기능은 없다(법 규칙 — 남의 파일 위조 꼴)

const te = new TextEncoder();
const td = new TextDecoder();
const latin1 = (b) => { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
const ascii = (b, o, n) => latin1(b.subarray(o, o + n));
const tdStrict = new TextDecoder('utf-8', { fatal: true });
const text8 = (b) => { try { return tdStrict.decode(b); } catch (e) { return latin1(b); } };   // 꼬리표 글은 원래 라틴1 이지만 요즘 기기 · 편집기는 UTF-8 로 쓴다
const RANK = { gray: 0, orange: 1, red: 2 };
export const RISKS = ['red', 'orange', 'gray'];

// 시험만 쓰는 고리 — 지우기 하나를 빠뜨리게 심어 시험이 눈멀지 않았나 본다(tools/tamper.mjs). 화면은 부르지 않는다
let TAMPER = '';
export function _tamper(k) { TAMPER = k || ''; }

// 낱말(k) → 위험 색. 계획 3절: 위치 빨강 · 기기 일련번호 · 작성자 이름 주황 · 프로그램 이름 회색
const FIELD_RISK = {
  gps: 'red', place: 'red',
  serial: 'orange', uid: 'orange', person: 'orange', owner: 'orange', company: 'orange', history: 'orange', maker: 'orange',
  device: 'gray', date: 'gray', software: 'gray', text: 'gray', custom: 'gray', other: 'gray', thumb: 'gray', id: 'gray', count: 'gray', orient: 'gray', color: 'gray', rev: 'gray',
  rights: 'gray', macro: 'orange',
};

// 권리관리정보(저작권법 제2조 제29호 · 제104조의3) — 저작자 · 권리자 · 권리 문구는 기본으로 «남김»(act keep · optin).
//   사용자가 «내 저작물이라 이것도 지운다» 를 직접 고를 때(pick 에 'rights')만 지운다. 기본 고르기는 defaultPick() 한 곳 — 화면도 이것을 쓴다
//   오피스 core 의 creator · lastModifiedBy 는 권리 칸이 아니라 프로그램이 계정 이름을 자동으로 적는 «작성 기록»으로 본다(DESIGN.md «권리 칸» · FAILED 없음)
export const RIGHTS_ID = 'rights';
/** 기본으로 지울 덩어리 — 'remove' 만. 권리(keep · optin)는 절대 넣지 않는다(tools/legal_lint.mjs 8 이 잰다) */
export function defaultPick(r) {
  const ids = r && r.blocks ? r.blocks.filter((b) => b.act === 'remove').map((b) => b.id) : [];
  if (TAMPER === 'rights-default' && r && r.blocks && r.blocks.some((b) => b.id === RIGHTS_ID)) ids.push(RIGHTS_ID);
  return ids;
}
const fld = (k, v) => ({ k, v: v == null ? '' : String(v).replace(/\s+/g, ' ').trim().slice(0, 200), risk: FIELD_RISK[k] || 'gray' });
function block(id, act, fields, extra) {
  const seen = new Set(); fields = fields.filter((f) => { const key = f.k + '=' + f.v; if (seen.has(key)) return false; seen.add(key); return true; });
  const risk = fields.reduce((r, f) => (RANK[f.risk] > RANK[r] ? f.risk : r), 'gray');
  return Object.assign({ id, act, risk, fields }, extra || {});
}
function mergeBlocks(list) {   // 같은 id 덩어리는 하나로(여러 조각 · 여러 청크)
  const m = new Map();
  for (const b of list) {
    const o = m.get(b.id);
    if (!o) { m.set(b.id, { ...b, fields: [...b.fields] }); continue; }
    o.fields.push(...b.fields); o.size = (o.size || 0) + (b.size || 0);
    if (RANK[b.risk] > RANK[o.risk]) o.risk = b.risk;
  }
  return [...m.values()];
}

// ── 공용: 압축 풀기 · 묶기(브라우저 내장 DecompressionStream / CompressionStream — node 24 에도 있다) ──
async function pipe(bytes, ts) {
  const s = new Blob([bytes]).stream().pipeThrough(ts);
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export const inflateRaw = (b) => pipe(b, new DecompressionStream('deflate-raw'));
export const deflateRaw = (b) => pipe(b, new CompressionStream('deflate-raw'));
const inflateZ = (b) => pipe(b, new DecompressionStream('deflate'));

let CRC = null;
export function crc32(bytes, init) {
  if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
  let c = init == null ? 0xffffffff : (init ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function concat(parts) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const p2 = (n) => String(n).padStart(2, '0');
const be16 = (b, o) => (b[o] << 8) | b[o + 1];
const be32 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
const le16 = (b, o) => b[o] | (b[o + 1] << 8);
const le32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 16777216;
function u32be(n) { return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]); }
function u32le(n) { return new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]); }

// ── 무엇인가 ──
export function detect(b) {
  if (!b || b.length < 12) return { kind: null, why: 'small' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'jpeg' };
  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return { kind: 'png' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return { kind: 'webp' };
  if (ascii(b, 0, 5) === '%PDF-' || latin1(b.subarray(0, 1024)).includes('%PDF-')) return { kind: 'pdf' };
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4) return { kind: 'zip' };   // 오피스인지는 inspect 가 속을 보고 가른다
  if (ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4);
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1|avif|avis)$/.test(brand)) return { kind: null, why: 'heic' };
    return { kind: null, why: 'video' };
  }
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'AVI ') return { kind: null, why: 'video' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: null, why: 'video' };
  return { kind: null, why: 'unknown' };
}

// ── EXIF(TIFF) 읽기 · 쓰기 ──
const TSZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
export function readTiff(b) {
  if (b.length < 8) return null;
  const le = b[0] === 0x49 && b[1] === 0x49;
  if (!le && !(b[0] === 0x4d && b[1] === 0x4d)) return null;
  const u16 = (o) => (le ? le16(b, o) : be16(b, o)), u32 = (o) => (le ? le32(b, o) : be32(b, o));
  const seen = new Set();
  function ifd(off) {
    const tags = new Map();
    if (!off || off < 8 || off + 2 > b.length || seen.has(off)) return { tags, next: 0 };
    seen.add(off);
    const n = u16(off);
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12; if (e + 12 > b.length) break;
      const tag = u16(e), type = u16(e + 2), cnt = u32(e + 4), size = (TSZ[type] || 1) * cnt;
      const vo = size <= 4 ? e + 8 : u32(e + 8);
      if (vo + size > b.length || size > 1 << 24) continue;
      tags.set(tag, { type, cnt, vo, size });
    }
    const nx = off + 2 + n * 12;
    return { tags, next: nx + 4 <= b.length ? u32(nx) : 0 };
  }
  function val(t) {
    if (!t) return null;
    const { type, cnt, vo, size } = t;
    if (type === 2) return text8(b.subarray(vo, vo + size)).replace(/\0[\s\S]*$/, '');
    if (type === 3) return Array.from({ length: cnt }, (_, i) => u16(vo + i * 2));
    if (type === 4) return Array.from({ length: cnt }, (_, i) => u32(vo + i * 4));
    if (type === 5 || type === 10) return Array.from({ length: cnt }, (_, i) => { const d = u32(vo + i * 8 + 4); return d ? u32(vo + i * 8) / d : 0; });
    return b.subarray(vo, vo + size);
  }
  const i0 = ifd(u32(4));
  const ptr = (m, tag) => { const v = val(m.tags.get(tag)); return v && v.length ? v[0] : 0; };
  const ex = ifd(ptr(i0, 0x8769)), gps = ifd(ptr(i0, 0x8825));
  const i1 = ifd(i0.next);
  return { ifd0: i0, exif: ex, gps, ifd1: i1, val };
}
const UCS2 = (bytes) => { let s = ''; for (let i = 0; i + 1 < bytes.length; i += 2) { const c = bytes[i] | (bytes[i + 1] << 8); if (!c) break; s += String.fromCharCode(c); } return s; };
const HARMLESS0 = new Set([0x0112, 0x011a, 0x011b, 0x0128, 0x0213]);   // 방향 · 해상도 · YCbCr 자리 — 사람 · 기기를 말하지 않는다
const RIGHTS0 = new Map([[0x013b, 'Artist'], [0x8298, 'Copyright']]);   // EXIF 의 권리 칸 — 작가 · 저작권 문구
function exifFields(tiff) {
  const t = readTiff(tiff);
  if (!t) return { fields: [fld('other', tiff.length + ' B')], rights: [], orient: 0, harmless: false };
  const { ifd0, exif, gps, ifd1, val } = t;
  const F = [], R = [];
  const s = (m, tag) => { const v = val(m.tags.get(tag)); return typeof v === 'string' ? v.trim() : v instanceof Uint8Array ? latin1(v).replace(/\0/g, '').trim() : v; };
  const add = (k, v) => { if (v != null && v !== '' && !(Array.isArray(v) && !v.length)) F.push(fld(k, v)); };
  const make = s(ifd0, 0x010f), model = s(ifd0, 0x0110);
  if (make || model) add('device', [make, model].filter(Boolean).join(' '));
  add('software', s(ifd0, 0x0131));
  add('date', s(ifd0, 0x0132));
  for (const [tag, nm] of RIGHTS0) { const v = s(ifd0, tag); if (v) R.push(fld('rights', nm + ': ' + v)); }
  add('text', s(ifd0, 0x010e));
  add('owner', s(ifd0, 0x013c));
  for (const [tag, k] of [[0x9c9d, 'person'], [0x9c9b, 'text'], [0x9c9c, 'text'], [0x9c9e, 'text'], [0x9c9f, 'text']]) {
    const v = val(ifd0.tags.get(tag)); if (v instanceof Uint8Array) add(k, UCS2(v));
  }
  add('date', s(exif, 0x9003));
  add('owner', s(exif, 0xa430));
  add('serial', s(exif, 0xa431));
  add('serial', s(exif, 0xa435));
  const lm = s(exif, 0xa433), lmod = s(exif, 0xa434);
  if (lm || lmod) add('device', [lm, lmod].filter(Boolean).join(' '));
  add('uid', s(exif, 0xa420));
  const mn = exif.tags.get(0x927c); if (mn) add('maker', mn.size + ' B');
  const uc = val(exif.tags.get(0x9286)); if (uc instanceof Uint8Array && uc.length > 8) { const tx = latin1(uc.subarray(8)).replace(/\0/g, '').trim(); add('text', tx); }
  if (gps.tags.size) {
    const dms = (a) => (Array.isArray(a) && a.length >= 3 ? a[0] + a[1] / 60 + a[2] / 3600 : null);
    let la = dms(val(gps.tags.get(2))), lo = dms(val(gps.tags.get(4)));
    if (la != null && lo != null) {
      if (s(gps, 1) === 'S') la = -la; if (s(gps, 3) === 'W') lo = -lo;
      F.push(fld('gps', la.toFixed(5) + ', ' + lo.toFixed(5)));
    } else F.push(fld('gps', gps.tags.size + ' tags'));
  }
  if (ifd1.tags.size) add('thumb', 'IFD1');
  const known = new Set([0x010f, 0x0110, 0x0131, 0x0132, 0x013b, 0x8298, 0x010e, 0x013c, 0x9c9d, 0x9c9b, 0x9c9c, 0x9c9e, 0x9c9f, 0x8769, 0x8825, 0x8825]);
  const otherN = [...ifd0.tags.keys()].filter((k) => !known.has(k) && !HARMLESS0.has(k)).length + (exif.tags.size ? [...exif.tags.keys()].filter((k) => ![0x9003, 0xa430, 0xa431, 0xa435, 0xa433, 0xa434, 0xa420, 0x927c, 0x9286].includes(k)).length : 0);
  if (otherN) add('other', otherN + ' tags');
  const o = val(ifd0.tags.get(0x0112)); const orient = Array.isArray(o) ? o[0] : 0;
  const harmless = !F.length && !exif.tags.size && !gps.tags.size && !ifd1.tags.size && [...ifd0.tags.keys()].every((k) => HARMLESS0.has(k) || RIGHTS0.has(k));
  const rightsRaw = [...RIGHTS0.keys()].map((tag) => { const e = ifd0.tags.get(tag); return e && e.type === 2 && s(ifd0, tag) ? { tag, bytes: tiff.subarray(e.vo, e.vo + e.size) } : null; }).filter(Boolean);
  return { fields: F, rights: R, rightsRaw, orient, harmless };
}
/** IFD0 하나만 든 큰 끝(MM) TIFF — ents = [{ tag, type, cnt, bytes }] */
function tiffIfd0(ents) {
  ents = [...ents].sort((a, b) => a.tag - b.tag);
  const n = ents.length, dataAt = 8 + 2 + n * 12 + 4, head = [], extra = [];
  let off = dataAt;
  const b16 = (v) => [(v >> 8) & 255, v & 255], b32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  for (const e of ents) {
    let field;
    if (e.bytes.length <= 4) { field = [0, 0, 0, 0]; e.bytes.forEach((x, i) => { field[i] = x; }); } else { field = b32(off); extra.push(e.bytes); if (e.bytes.length % 2) extra.push(new Uint8Array(1)); off += e.bytes.length + (e.bytes.length % 2); }
    head.push(...b16(e.tag), ...b16(e.type), ...b32(e.cnt), ...field);
  }
  return concat([new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, ...b16(n), ...head, 0, 0, 0, 0]), ...extra]);
}
/** 방향 값 하나만 든 TIFF(26 바이트) — 지운 뒤에도 사진이 눕지 않게 */
export function minimalExif(orient) { return tiffIfd0([{ tag: 0x0112, type: 3, cnt: 1, bytes: new Uint8Array([0, orient & 255]) }]); }
/** EXIF 한 벌을 고른 대로 — { bytes: 새 TIFF | null(통째로 뺌) | 원본, removed:[] }
 *  exif 를 고르면 방향 · (권리를 안 골랐으면) 권리 칸만 든 최소 TIFF 를 새로 쓴다 · 권리만 고르면 그 값 바이트를 0 으로 채운다(자리 · 길이 그대로) */
function exifOut(tiff, pick) {
  const r = exifFields(tiff);
  const rmE = pick.has('exif') && !r.harmless, rmR = pick.has(RIGHTS_ID) && r.rights.length > 0;
  if (!rmE && !rmR) return { bytes: tiff, removed: [] };
  if (rmE) {
    const ents = [];
    if (r.orient > 1 && r.orient <= 8) ents.push({ tag: 0x0112, type: 3, cnt: 1, bytes: new Uint8Array([0, r.orient]) });
    if (!rmR) for (const x of r.rightsRaw) ents.push({ tag: x.tag, type: 2, cnt: x.bytes.length, bytes: x.bytes });
    return { bytes: ents.length ? tiffIfd0(ents) : null, removed: rmR ? ['exif', RIGHTS_ID] : ['exif'] };
  }
  const t = readTiff(tiff), out = tiff.slice();
  for (const tag of RIGHTS0.keys()) { const e = t.ifd0.tags.get(tag); if (e) out.fill(0, e.vo, e.vo + e.size); }
  return { bytes: out, removed: [RIGHTS_ID] };
}

// ── XMP(글) 읽기 ──
const unxml = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function xget(xml, qn) {
  const q = qn.replace(':', '\\:');
  const a = new RegExp('[\\s<]' + q + '\\s*=\\s*"([^"]*)"').exec(xml);
  if (a) return unxml(a[1]);
  const e = new RegExp('<' + q + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + q + '>').exec(xml);
  if (!e) return '';
  const lis = [...e[1].matchAll(/<rdf:li(?:\s[^>]*)?>([\s\S]*?)<\/rdf:li>/g)].map((m) => unxml(m[1])).filter(Boolean);
  return lis.length ? lis.join(', ') : unxml(e[1]);
}
// XMP 권리 칸 — 사진에선 dc:creator(촬영자 · 작가)도 권리 칸이다. PDF 에선 dc:creator 가 정보 사전 Author 의 짝(문서 작성 기록)이라 뺀다
const XMP_RIGHTS = ['dc:rights', 'xmpRights:UsageTerms', 'xmpRights:WebStatement', 'xmpRights:Owner', 'xmpRights:Marked', 'photoshop:Credit', 'photoshop:Source', 'plus:CopyrightOwner', 'plus:Licensor'];
const xmpRightsQ = (pdf) => (pdf ? XMP_RIGHTS : ['dc:creator', ...XMP_RIGHTS]);
export function xmpRights(xml, pdf) {
  return xmpRightsQ(pdf).map((q) => [q, xget(xml, q)]).filter(([, v]) => v).map(([q, v]) => fld('rights', q.split(':')[1] + ': ' + v));
}
function xmpProp(xml, q) {   // 속성 꼴 q="…" 또는 요소 꼴 <q …>…</q> · <q …/> 의 날 조각들
  const e = q.replace(':', '\\:');
  return [...xml.matchAll(new RegExp('\\s' + e + '\\s*=\\s*"[^"]*"', 'g')), ...xml.matchAll(new RegExp('<' + e + '(?:\\s[^>]*)?(?:/>|>[\\s\\S]*?</' + e + '>)', 'g'))].map((m) => m[0]);
}
/** XMP 한 벌을 고른 대로 — { text: 새 글 | null(통째로 뺌) | 원본, removed:[] } · 권리만 남길 때는 권리 칸만 든 최소 묶음을 새로 쓴다 */
function xmpOut(xml, pick, pdf) {
  const others = xmpFields(xml, pdf).filter((f) => f.k !== 'other' || !xmpRights(xml, pdf).length);
  const rights = xmpRights(xml, pdf);
  const rmX = pick.has('xmp') && others.length > 0, rmR = pick.has(RIGHTS_ID) && rights.length > 0;
  if (!rmX && !rmR) return { text: xml, removed: [] };
  if (rmX) {
    if (rmR || !rights.length) return { text: null, removed: rmR ? ['xmp', RIGHTS_ID] : ['xmp'] };
    let body = '';
    for (const q of xmpRightsQ(pdf)) for (const raw of xmpProp(xml, q)) body += raw.startsWith('<') ? raw : '<' + q + '>' + /"([^"]*)"/.exec(raw)[1] + '</' + q + '>';
    const packet = '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
      + '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/">'
      + body + '</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';
    return { text: packet, removed: ['xmp'] };
  }
  let out = xml;
  for (const q of xmpRightsQ(pdf)) for (const raw of xmpProp(xml, q)) out = out.split(raw).join('');
  return { text: out, removed: [RIGHTS_ID] };
}
export function xmpFields(xml, pdf) {
  const F = [];
  const add = (k, v) => { if (v) F.push(fld(k, v)); };
  const la = xget(xml, 'exif:GPSLatitude'), lo = xget(xml, 'exif:GPSLongitude');
  if (la || lo) add('gps', [la, lo].filter(Boolean).join(', '));
  for (const q of ['photoshop:City', 'photoshop:State', 'photoshop:Country', 'Iptc4xmpCore:Location']) add('place', xget(xml, q));
  if (pdf) add('person', xget(xml, 'dc:creator'));
  add('person', xget(xml, 'pdf:Author'));
  for (const q of ['aux:SerialNumber', 'exifEX:BodySerialNumber', 'aux:LensSerialNumber', 'exifEX:LensSerialNumber']) add('serial', xget(xml, q));
  const mk = [xget(xml, 'tiff:Make'), xget(xml, 'tiff:Model')].filter(Boolean).join(' '); add('device', mk);
  add('software', xget(xml, 'xmp:CreatorTool'));
  add('software', xget(xml, 'pdf:Producer'));
  for (const q of ['xmp:CreateDate', 'xmp:ModifyDate', 'exif:DateTimeOriginal']) add('date', xget(xml, q));
  add('text', xget(xml, 'dc:title'));
  add('text', xget(xml, 'dc:description'));
  const h = /<xmpMM:History\b[\s\S]*?<\/xmpMM:History>/.exec(xml);
  if (h) { const n = (h[0].match(/<rdf:li\b/g) || []).length; const sw = [...new Set([...h[0].matchAll(/stEvt:softwareAgent\s*=\s*"([^"]*)"/g)].map((m) => m[1]))].join(', '); add('history', n + (sw ? ' · ' + sw : '')); }
  add('id', xget(xml, 'xmpMM:DocumentID') || xget(xml, 'xmpMM:OriginalDocumentID'));
  if (!F.length && !xmpRights(xml, pdf).length) add('other', xml.length + ' B');
  return F;
}

// ── IPTC(Photoshop IRB) 읽기 ──
const IPTC_RIGHTS = new Map([[80, 'By-line'], [110, 'Credit'], [115, 'Source'], [116, 'Copyright']]);   // 작가 · 제공 · 출처 · 저작권 문구
function irbParse(d) {   // d = "Photoshop 3.0\0" 뒤 → [{ id, head(이름까지 날 바이트), data }]
  const res = []; let p = 0;
  while (p + 12 <= d.length && ascii(d, p, 4) === '8BIM') {
    const id = be16(d, p + 4); let q = p + 6; const nl = d[q]; q += 1 + nl; if ((nl + 1) % 2) q++;
    if (q + 4 > d.length) break;
    const sz = be32(d, q); const head = d.subarray(p, q); q += 4;
    res.push({ id, head, data: d.subarray(q, q + sz) });
    p = q + sz + (sz % 2);
  }
  return res;
}
function iimParse(data) {
  const out = []; let r = 0;
  while (r + 5 <= data.length && data[r] === 0x1c) {
    const len = be16(data, r + 3); if (len & 0x8000) break;
    out.push({ rec: data[r + 1], ds: data[r + 2], raw: data.subarray(r, r + 5 + len), v: data.subarray(r + 5, r + 5 + len) });
    r += 5 + len;
  }
  return out;
}
function iptcFields(d) {
  const F = [], R = []; let others = 0;
  for (const res of irbParse(d)) {
    if (res.id !== 0x0404) { others++; continue; }
    for (const x of iimParse(res.data)) {
      if (x.rec !== 2) continue;
      const v = td.decode(x.v);
      if (IPTC_RIGHTS.has(x.ds)) { if (v.trim()) R.push(fld('rights', IPTC_RIGHTS.get(x.ds) + ': ' + v)); continue; }
      const k = { 90: 'place', 92: 'place', 95: 'place', 101: 'place', 100: 'place', 120: 'text', 105: 'text', 5: 'text', 25: 'text', 55: 'date', 65: 'software', 85: 'person', 122: 'person' }[x.ds];
      if (k) F.push(fld(k, v)); else if (x.ds !== 0) others++;
    }
  }
  if (others) F.push(fld('other', others + ' items'));
  return { fields: F, rights: R };
}
/** IPTC(APP13 본문) 한 벌을 고른 대로 — { data: 새 본문 | null | 원본, removed } */
function iptcOut(d, pick) {
  const r = iptcFields(d);
  const rmI = pick.has('iptc') && r.fields.length > 0, rmR = pick.has(RIGHTS_ID) && r.rights.length > 0;
  if (!rmI && !rmR) return { data: d, removed: [] };
  if (rmI && (rmR || !r.rights.length)) return { data: null, removed: rmR ? ['iptc', RIGHTS_ID] : ['iptc'] };
  const keepDs = (x) => (rmI ? (x.rec === 1 && x.ds === 90) || (x.rec === 2 && (x.ds === 0 || IPTC_RIGHTS.has(x.ds))) : !(x.rec === 2 && IPTC_RIGHTS.has(x.ds)));
  const parts = [];
  for (const res of irbParse(d)) {
    if (res.id !== 0x0404) { if (!rmI) parts.push(res.head, u32be(res.data.length), res.data, res.data.length % 2 ? new Uint8Array(1) : new Uint8Array(0)); continue; }
    const iim = concat(iimParse(res.data).filter(keepDs).map((x) => x.raw));
    parts.push(res.head, u32be(iim.length), iim, iim.length % 2 ? new Uint8Array(1) : new Uint8Array(0));
  }
  return { data: concat(parts), removed: rmI ? ['iptc'] : [RIGHTS_ID] };
}

// ── JPEG ──
function jpegScan(b) {
  const segs = []; let p = 2, sos = -1;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) throw new Error('jpeg-bad');
    let m = b[p + 1];
    while (m === 0xff && p + 2 < b.length) { p++; m = b[p + 1]; }
    if (m === 0xda) { sos = p; break; }
    if (m === 0xd9) { sos = p; break; }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { segs.push({ m, start: p, end: p + 2 }); p += 2; continue; }
    const len = be16(b, p + 2); if (len < 2 || p + 2 + len > b.length) throw new Error('jpeg-bad');
    segs.push({ m, start: p, end: p + 2 + len, data: b.subarray(p + 4, p + 2 + len) });
    p += 2 + len;
  }
  if (sos < 0) throw new Error('jpeg-bad');
  // 그림 끝(EOI)을 찾는다 — 엔트로피 자료 안의 FF00 · RSTn 은 넘고, 표 · 다음 스캔 머리는 길이로 넘는다
  let i = sos, eoi = -1;
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const n = b[i + 1];
    if (n === 0x00 || n === 0xff || (n >= 0xd0 && n <= 0xd7)) { i += n === 0xff ? 1 : 2; continue; }
    if (n === 0xd9) { eoi = i + 2; break; }
    if (i + 4 > b.length) break;
    i += 2 + be16(b, i + 2);
  }
  return { segs, sos, eoi: eoi < 0 ? b.length : eoi };
}
const XMP_NS = 'http://ns.adobe.com/xap/1.0/\0', XMP_EXT = 'http://ns.adobe.com/xmp/extension/\0';
function jpegClass(s) {
  const d = s.data, m = s.m;
  if (m === 0xe0) {
    if (d && ascii(d, 0, 5) === 'JFIF\0') return { id: 'jfif', act: 'keep' };
    if (d && ascii(d, 0, 5) === 'JFXX\0') return { id: 'thumb', act: 'remove' };
    return { id: 'other', act: 'remove' };
  }
  if (m === 0xe1) {
    if (ascii(d, 0, 6) === 'Exif\0\0') return { id: 'exif', act: 'remove', tiff: d.subarray(6) };
    if (ascii(d, 0, XMP_NS.length) === XMP_NS) return { id: 'xmp', act: 'remove', xml: td.decode(d.subarray(XMP_NS.length)) };
    if (ascii(d, 0, XMP_EXT.length) === XMP_EXT) return { id: 'xmp', act: 'remove', ext: true, xml: td.decode(d.subarray(XMP_EXT.length + 40)) };
    return { id: 'other', act: 'remove' };
  }
  if (m === 0xe2 && ascii(d, 0, 12) === 'ICC_PROFILE\0') return { id: 'icc', act: 'keep' };
  if (m === 0xee && ascii(d, 0, 5) === 'Adobe') return { id: 'adobe', act: 'keep' };
  if (m === 0xed && ascii(d, 0, 14) === 'Photoshop 3.0\0') return { id: 'iptc', act: 'remove' };
  if (m === 0xfe) return { id: 'com', act: 'remove' };
  if (m >= 0xe0 && m <= 0xef) return { id: 'other', act: 'remove' };
  return null;   // 그림 구조(DQT · SOF · DHT · DRI) — 건드리지 않는다
}
const rightsBlock = (fields) => block(RIGHTS_ID, 'keep', fields, { optin: true });
function exifBlocks(tiff, size) {
  const r = exifFields(tiff), out = [];
  if (r.harmless) { if (r.orient) out.push(block('orient', 'keep', [fld('orient', r.orient)], { size })); }
  else out.push(block('exif', 'remove', r.fields.length ? r.fields : [fld('other', size + ' B')], { size, orient: r.orient }));
  if (r.rights.length) out.push(rightsBlock(r.rights));
  return out;
}
function xmpBlocks(xml, size, pdf) {
  const F = xmpFields(xml, pdf), R = xmpRights(xml, pdf), out = [];
  if (F.length) out.push(block('xmp', 'remove', F, { size }));
  if (R.length) out.push(rightsBlock(R));
  return out;
}
const app1 = (body) => concat([new Uint8Array([0xff, 0xe1, ((body.length + 2) >> 8) & 255, (body.length + 2) & 255]), body]);
function inspectJpeg(b) {
  const { segs, sos, eoi } = jpegScan(b);
  const out = [];
  for (const s of segs) {
    const c = jpegClass(s); if (!c) continue;
    const size = s.end - s.start;
    if (c.id === 'exif') out.push(...exifBlocks(c.tiff, size));
    else if (c.id === 'xmp') out.push(...xmpBlocks(c.xml, size));
    else if (c.id === 'iptc') { const r = iptcFields(s.data.subarray(14)); if (r.fields.length || !r.rights.length) out.push(block('iptc', 'remove', r.fields.length ? r.fields : [fld('other', size + ' B')], { size })); if (r.rights.length) out.push(rightsBlock(r.rights)); }
    else if (c.id === 'com') out.push(block('com', 'remove', [fld('text', text8(s.data).replace(/\0/g, '') || size + ' B')], { size }));
    else if (c.act === 'keep') out.push(block(c.id, 'keep', [fld('color', size + ' B')], { size }));
    else out.push(block(c.id, 'remove', [fld(c.id === 'thumb' ? 'thumb' : 'other', 'APP' + (s.m - 0xe0) + ' · ' + size + ' B')], { size }));
  }
  if (eoi < b.length) out.push(block('trailer', 'remove', [fld('other', (b.length - eoi) + ' B')], { size: b.length - eoi }));
  return mergeBlocks(out).map((x) => (x.id === 'exif' ? x : (delete x.orient, x)));
}
function cleanJpeg(b, pick) {
  const { segs, sos, eoi } = jpegScan(b);
  const parts = [b.subarray(0, 2)], removed = new Set();
  for (const s of segs) {
    const c = jpegClass(s);
    const keep = () => parts.push(b.subarray(s.start, s.end));
    if (!c || c.act !== 'remove') { keep(); continue; }
    if (c.id === 'exif') {
      const o = exifOut(c.tiff, pick); o.removed.forEach((x) => removed.add(x));
      if (o.bytes === c.tiff) keep(); else if (o.bytes) parts.push(app1(concat([te.encode('Exif\0\0'), o.bytes])));
      continue;
    }
    if (c.id === 'xmp') {
      if (TAMPER === 'jpeg-xmp') { keep(); continue; }
      if (c.ext) { if (pick.has('xmp')) removed.add('xmp'); else keep(); continue; }   // 확장 조각(큰 XMP 의 뒤쪽) — 고르면 통째로
      const o = xmpOut(c.xml, pick, false); o.removed.forEach((x) => removed.add(x));
      if (o.text === c.xml) keep(); else if (o.text) parts.push(app1(concat([te.encode(XMP_NS), te.encode(o.text)])));
      continue;
    }
    if (c.id === 'iptc') {
      const d = s.data.subarray(14), o = iptcOut(d, pick); o.removed.forEach((x) => removed.add(x));
      if (o.data === d) keep(); else if (o.data) { const body = concat([te.encode('Photoshop 3.0\0'), o.data]); parts.push(new Uint8Array([0xff, 0xed, ((body.length + 2) >> 8) & 255, (body.length + 2) & 255]), body); }
      continue;
    }
    if (pick.has(c.id)) { removed.add(c.id); continue; }
    keep();
  }
  parts.push(b.subarray(sos, eoi));
  if (eoi < b.length) { if (pick.has('trailer')) removed.add('trailer'); else parts.push(b.subarray(eoi)); }
  return { bytes: concat(parts), removed: [...removed] };
}

// ── PNG ──
const PNG_KNOWN = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'cHRM', 'gAMA', 'iCCP', 'sBIT', 'sRGB', 'cICP', 'mDCv', 'cLLi', 'bKGD', 'hIST', 'pHYs', 'sPLT', 'acTL', 'fcTL', 'fdAT', 'oFFs', 'pCAL', 'sCAL', 'sTER']);
const PNG_COLOR = new Set(['iCCP', 'sRGB', 'gAMA', 'cHRM', 'cICP']);
function pngChunks(b) {
  if (b[0] !== 0x89 || ascii(b, 1, 3) !== 'PNG') throw new Error('png-bad');
  const out = []; let p = 8;
  while (p + 12 <= b.length) {
    const len = be32(b, p), type = ascii(b, p + 4, 4);
    if (p + 12 + len > b.length) throw new Error('png-bad');
    out.push({ type, start: p, end: p + 12 + len, data: b.subarray(p + 8, p + 8 + len) });
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return { chunks: out, tail: p };
}
function pngChunk(type, data) {
  const t = te.encode(type), body = concat([t, data]);
  return concat([u32be(data.length), body, u32be(crc32(body))]);
}
const PNG_TEXTKEY = { author: 'person', copyright: 'person', software: 'software', 'creation time': 'date', comment: 'text', description: 'text', title: 'text', disclaimer: 'text', warning: 'text', source: 'device' };
async function pngTextOf(c) {
  const d = c.data, z = d.indexOf(0); if (z < 0) return null;
  const key = latin1(d.subarray(0, z));
  let text = '';
  try {
    if (c.type === 'tEXt') text = text8(d.subarray(z + 1));
    else if (c.type === 'zTXt') text = text8(await inflateZ(d.subarray(z + 2)));
    else {
      const comp = d[z + 1]; let q = z + 3; const l1 = d.indexOf(0, q); q = l1 + 1; const l2 = d.indexOf(0, q); q = l2 + 1;
      const raw = d.subarray(q); text = td.decode(comp ? await inflateZ(raw) : raw);
    }
  } catch (e) { text = ''; }
  return { key, text };
}
const PNG_RIGHTS = new Set(['author', 'copyright']);   // PNG 글 꼬리표 낱말 — Author(그림 만든 이) · Copyright(저작권 문구)
function pngClass(c) {
  if (c.type === 'tEXt' || c.type === 'zTXt' || c.type === 'iTXt') {
    const z = c.data.indexOf(0); const key = z > 0 ? latin1(c.data.subarray(0, z)) : '';
    return key === 'XML:com.adobe.xmp' ? 'xmp' : PNG_RIGHTS.has(key.toLowerCase()) ? RIGHTS_ID : 'text';
  }
  if (c.type === 'eXIf') return 'exif';
  if (c.type === 'tIME') return 'time';
  if (PNG_KNOWN.has(c.type)) return null;
  return 'other';
}
async function inspectPng(b) {
  const { chunks, tail } = pngChunks(b);
  const out = []; const color = [];
  for (const c of chunks) {
    const id = pngClass(c), size = c.end - c.start;
    if (PNG_COLOR.has(c.type)) color.push(c.type);
    if (!id) continue;
    if (id === 'xmp') { const t = await pngTextOf(c); out.push(...xmpBlocks(t ? t.text : '', size)); }
    else if (id === RIGHTS_ID) { const t = await pngTextOf(c); if (t && t.text.trim()) out.push(rightsBlock([fld('rights', t.key + ': ' + t.text)])); }
    else if (id === 'text') { const t = await pngTextOf(c); const k = t ? PNG_TEXTKEY[t.key.toLowerCase()] || 'text' : 'text'; out.push(block('text', 'remove', [fld(k, t ? t.key + ': ' + t.text : size + ' B')], { size })); }
    else if (id === 'exif') out.push(...exifBlocks(c.data, size));
    else if (id === 'time') { const d = c.data; out.push(block('time', 'remove', [fld('date', d.length >= 7 ? `${be16(d, 0)}-${p2(d[2])}-${p2(d[3])} ${p2(d[4])}:${p2(d[5])}:${p2(d[6])}` : '')], { size })); }
    else out.push(block('other', 'remove', [fld('other', c.type + ' · ' + size + ' B')], { size }));
  }
  if (color.length) out.push(block('color', 'keep', [fld('color', color.join(' · '))]));
  if (tail < b.length) out.push(block('trailer', 'remove', [fld('other', (b.length - tail) + ' B')], { size: b.length - tail }));
  return mergeBlocks(out);
}
async function cleanPng(b, pick) {
  const { chunks, tail } = pngChunks(b);
  const parts = [b.subarray(0, 8)], removed = new Set();
  for (const c of chunks) {
    const id = pngClass(c);
    const keep = () => parts.push(b.subarray(c.start, c.end));
    if (id === 'exif') {
      const o = exifOut(c.data, pick); o.removed.forEach((x) => removed.add(x));
      if (o.bytes === c.data) keep(); else if (o.bytes) parts.push(pngChunk('eXIf', o.bytes));
      continue;
    }
    if (id === 'xmp') {
      const t = await pngTextOf(c), xml = t ? t.text : '';
      const o = xmpOut(xml, pick, false); o.removed.forEach((x) => removed.add(x));
      if (o.text === xml) keep(); else if (o.text) parts.push(pngChunk('iTXt', concat([te.encode('XML:com.adobe.xmp\0'), new Uint8Array([0, 0, 0, 0]), te.encode(o.text)])));
      continue;
    }
    if (id && pick.has(id)) {
      if (TAMPER === 'png-text' && id === 'text') { keep(); continue; }
      removed.add(id); continue;
    }
    keep();
  }
  if (tail < b.length) { if (pick.has('trailer')) removed.add('trailer'); else parts.push(b.subarray(tail)); }
  return { bytes: concat(parts), removed: [...removed] };
}

// ── WebP ──
function webpChunks(b) {
  if (ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') throw new Error('webp-bad');
  const end = Math.min(b.length, 8 + le32(b, 4));
  const out = []; let p = 12;
  while (p + 8 <= end) {
    const type = ascii(b, p, 4), sz = le32(b, p + 4), pad = sz % 2;
    if (p + 8 + sz > end) throw new Error('webp-bad');
    out.push({ type, start: p, end: p + 8 + sz + pad, data: b.subarray(p + 8, p + 8 + sz) });
    p += 8 + sz + pad;
  }
  return out;
}
function webpChunk(type, data) { return concat([te.encode(type), u32le(data.length), data, data.length % 2 ? new Uint8Array(1) : new Uint8Array(0)]); }
const tiffOf = (d) => (ascii(d, 0, 6) === 'Exif\0\0' ? d.subarray(6) : d);
function inspectWebp(b) {
  const out = [];
  for (const c of webpChunks(b)) {
    const size = c.end - c.start;
    if (c.type === 'EXIF') out.push(...exifBlocks(tiffOf(c.data), size));
    else if (c.type === 'XMP ') out.push(...xmpBlocks(td.decode(c.data), size));
    else if (c.type === 'ICCP') out.push(block('icc', 'keep', [fld('color', size + ' B')], { size }));
  }
  return mergeBlocks(out);
}
function cleanWebp(b, pick) {
  const chunks = webpChunks(b), removed = new Set(), body = [];
  let hasExif = false, hasXmp = false;
  for (const c of chunks) {
    if (c.type === 'EXIF' && !(TAMPER === 'webp-exif')) {
      const t = tiffOf(c.data), o = exifOut(t, pick); o.removed.forEach((x) => removed.add(x));
      if (o.bytes === t) { body.push(c); hasExif = true; } else if (o.bytes) { body.push({ type: 'EXIF', bytes: webpChunk('EXIF', o.bytes) }); hasExif = true; }
      continue;
    }
    if (c.type === 'XMP ') {
      const x = td.decode(c.data), o = xmpOut(x, pick, false); o.removed.forEach((y) => removed.add(y));
      if (o.text === x) { body.push(c); hasXmp = true; } else if (o.text) { body.push({ type: 'XMP ', bytes: webpChunk('XMP ', te.encode(o.text)) }); hasXmp = true; }
      continue;
    }
    if (c.type === 'EXIF') hasExif = true;
    body.push(c);
  }
  const parts = body.map((c) => {
    if (c.bytes) return c.bytes;
    const raw = b.subarray(c.start, c.end);
    if (c.type !== 'VP8X') return raw;
    const x = raw.slice(); x[8] = (x[8] & ~0x0c) | (hasExif ? 0x08 : 0) | (hasXmp ? 0x04 : 0);   // VP8X 깃발: EXIF 0x08 · XMP 0x04
    return x;
  });
  const payload = concat(parts);
  return { bytes: concat([te.encode('RIFF'), u32le(payload.length + 4), te.encode('WEBP'), payload]), removed: [...removed] };
}

// ── ZIP(오피스) ──
export function unzipIndex(b) {
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 5 && b[i + 3] === 6) { e = i; break; }
  if (e < 0) throw new Error('zip-bad');
  const n = le16(b, e + 10), cd = le32(b, e + 16);
  const list = []; let p = cd;
  for (let i = 0; i < n; i++) {
    if (le32(b, p) !== 0x02014b50) throw new Error('zip-bad');
    const flags = le16(b, p + 8), method = le16(b, p + 10), crc = le32(b, p + 16), csize = le32(b, p + 20), usize = le32(b, p + 24);
    const nl = le16(b, p + 28), xl = le16(b, p + 30), cl = le16(b, p + 32), lho = le32(b, p + 42);
    if (csize === 0xffffffff || usize === 0xffffffff || lho === 0xffffffff) throw new Error('zip64');
    const name = td.decode(b.subarray(p + 46, p + 46 + nl));
    if (le32(b, lho) !== 0x04034b50) throw new Error('zip-bad');
    const data = lho + 30 + le16(b, lho + 26) + le16(b, lho + 28);
    list.push({ name, flags, method, crc, csize, usize, data });
    p += 46 + nl + xl + cl;
  }
  return list;
}
async function entryBytes(b, e) {
  const raw = b.subarray(e.data, e.data + e.csize);
  if (e.method === 0) return raw;
  if (e.method === 8) return inflateRaw(raw);
  throw new Error('zip-method');
}
const entryText = async (b, e) => td.decode(await entryBytes(b, e));
/** zip 묶기 — entries = [{ name, raw(압축된 바이트), method, crc, usize, flags }]. 시각은 1980-01-01 고정(묶은 때를 남기지 않는다) · 덧붙임 칸 · 주석 없음 */
export function zipWrite(entries) {
  const parts = [], central = []; let off = 0;
  for (const f of entries) {
    const nm = te.encode(f.name), flags = (f.flags || 0) & 0x0800 | 0x0800;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, flags, true); h.setUint16(8, f.method, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, f.crc, true); h.setUint32(18, f.raw.length, true); h.setUint32(22, f.usize, true);
    h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, f.raw);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, flags, true); c.setUint16(10, f.method, true);
    c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, f.crc, true); c.setUint32(20, f.raw.length, true); c.setUint32(24, f.usize, true);
    c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + f.raw.length;
  }
  const csize = central.reduce((s, p) => s + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return concat([...parts, ...central, new Uint8Array(e.buffer)]);
}
/** 받기용 zip(저장만) — files = [{ name, bytes }] */
export function zipStore(files) { return zipWrite(files.map((f) => ({ name: f.name, raw: f.bytes, method: 0, crc: crc32(f.bytes), usize: f.bytes.length }))); }
export async function zipDeflate(files) {
  const out = [];
  for (const f of files) out.push({ name: f.name, raw: await deflateRaw(f.bytes), method: 8, crc: crc32(f.bytes), usize: f.bytes.length });
  return zipWrite(out);
}

function officeKind(names) {
  if (!names.has('[Content_Types].xml')) return null;
  if (names.has('word/document.xml')) return 'docx';
  if (names.has('xl/workbook.xml')) return 'xlsx';
  if (names.has('ppt/presentation.xml')) return 'pptx';
  return null;
}
const CORE_KEYS = [['dc:creator', 'person'], ['cp:lastModifiedBy', 'person'], ['dcterms:created', 'date'], ['dcterms:modified', 'date'], ['cp:lastPrinted', 'date'], ['dc:title', 'text'], ['dc:subject', 'text'], ['cp:keywords', 'text'], ['dc:description', 'text'], ['cp:category', 'text'], ['cp:contentStatus', 'text'], ['dc:identifier', 'text'], ['cp:revision', 'rev']];
const APP_KEYS = [['Company', 'company'], ['Manager', 'person'], ['Application', 'software'], ['AppVersion', 'software'], ['Template', 'text'], ['TotalTime', 'count'], ['HyperlinkBase', 'text']];
const APP_DROP = ['Company', 'Manager', 'Application', 'AppVersion', 'Template', 'TotalTime', 'HyperlinkBase'];
function xmlTag(xml, name) {   // <name>값</name> 또는 <p:name>값</p:name> — 앞 이름(접두)은 아무것이나
  const m = new RegExp('<(?:[\\w.-]+:)?' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?' + name + '>').exec(xml);
  return m ? unxml(m[1]) : '';
}
function dropTag(xml, name) {
  return xml.replace(new RegExp('<(?:[\\w.-]+:)?' + name + '(?:\\s[^>]*)?(?:/>|>[\\s\\S]*?</(?:[\\w.-]+:)?' + name + '>)', 'g'), '');
}
function emptyCore(xml) {
  const m = /<((?:[\w.-]+:)?)coreProperties\b[^>]*?>/.exec(xml);
  if (!m) return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"></cp:coreProperties>';
  const open = m[0].replace(/\/>$/, '>');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + open + '</' + m[1] + 'coreProperties>';
}
// 속성 항목 자리 — 보통 docProps/*.xml 이지만 System.IO.Packaging · Open XML SDK 로 지은 파일은 core 를
//   /package/services/metadata/core-properties/<id>.psmdcp 에 둔다. 자리는 _rels/.rels 의 관계 종류로 찾는다(game probe_svc_clean 2026-11-01 이 잡음:
//   그 꼴에서 문서 속성을 안 읽어 «지울 것 0» 을 보였고 작성자 · 수정자 · 제목이 사본에 그대로 남았다)
const PROP_REL = { core: /\/metadata\/core-properties$/, app: /\/extended-properties$/, custom: /\/custom-properties$/ };
const PROP_DEF = { core: 'docProps/core.xml', app: 'docProps/app.xml', custom: 'docProps/custom.xml' };
async function propParts(b, by) {
  const out = { core: new Set(), app: new Set(), custom: new Set() };
  for (const k of Object.keys(PROP_DEF)) if (by.has(PROP_DEF[k])) out[k].add(PROP_DEF[k]);
  const rl = by.get('_rels/.rels');
  if (rl) {
    const x = await entryText(b, rl);
    for (const m of x.matchAll(/<Relationship\b[^>]*>/g)) {
      const t = (/\bType="([^"]*)"/.exec(m[0]) || [])[1] || '', g = unxml((/\bTarget="([^"]*)"/.exec(m[0]) || [])[1] || '').replace(/^\//, '');
      for (const k of Object.keys(PROP_REL)) if (PROP_REL[k].test(t) && by.has(g) && !/^(word|xl|ppt)\//.test(g)) out[k].add(g);   // 본문 자리를 가리키면 안 받는다
    }
  }
  return { core: [...out.core], app: [...out.app], custom: [...out.custom] };
}
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function inspectOffice(b, list, kind) {
  const by = new Map(list.map((e) => [e.name, e]));
  const out = [];
  const parts = await propParts(b, by);
  for (const name of parts.core) {
    const x = await entryText(b, by.get(name)); const F = [];
    for (const [k, r] of CORE_KEYS) { const v = xmlTag(x, k.split(':')[1]); if (v) F.push(fld(r, k.split(':')[1] + ': ' + v)); }
    if (F.length) out.push(block('core', 'remove', F));
  }
  for (const name of parts.app) {
    const x = await entryText(b, by.get(name)); const F = [];
    for (const [k, r] of APP_KEYS) { const v = xmlTag(x, k); if (v) F.push(fld(r, k + ': ' + v)); }
    if (F.length) out.push(block('app', 'remove', F));
  }
  for (const name of parts.custom) {
    const cu = by.get(name);
    const x = await entryText(b, cu);
    const F = [...x.matchAll(/<property\b[^>]*\bname="([^"]*)"[^>]*>([\s\S]*?)<\/property>/g)].map((m) => fld('custom', unxml(m[1]) + ': ' + unxml(m[2])));
    out.push(block('custom', 'remove', F.length ? F : [fld('custom', cu.usize + ' B')]));
  }
  // 알림(지우지 않음) — 본문을 고치는 일이라 이 도구는 손대지 않고 알리기만 한다
  const authors = (s, re) => [...new Set([...s.matchAll(re)].map((m) => unxml(m[1])))].filter(Boolean);
  if (kind === 'docx') {
    const doc = await entryText(b, by.get('word/document.xml'));
    const n = (doc.match(/<w:(?:ins|del)\b/g) || []).length;
    if (n) out.push(block('revisions', 'notice', [fld('count', n), ...authors(doc, /<w:(?:ins|del)\b[^>]*\bw:author="([^"]*)"/g).map((a) => fld('person', a))]));
    const cm = by.get('word/comments.xml');
    if (cm) { const x = await entryText(b, cm); const c = (x.match(/<w:comment\b/g) || []).length; if (c) out.push(block('comments', 'notice', [fld('count', c), ...authors(x, /<w:comment\b[^>]*\bw:author="([^"]*)"/g).map((a) => fld('person', a))])); }
  }
  if (kind === 'xlsx') {
    const wb = await entryText(b, by.get('xl/workbook.xml'));
    const hid = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => m[0]).filter((t) => /\bstate="(?:hidden|veryHidden)"/.test(t)).map((t) => unxml((/\bname="([^"]*)"/.exec(t) || [])[1] || '?'));
    if (hid.length) out.push(block('hidden', 'notice', hid.map((h) => fld('text', h))));
    let c = 0; const who = new Set();
    for (const e of list) if (/^xl\/(comments\d*|threadedComments\/[^/]+)\.xml$/.test(e.name)) { const x = await entryText(b, e); c += (x.match(/<(?:comment|threadedComment)\b/g) || []).length; for (const a of authors(x, /<author>([\s\S]*?)<\/author>/g)) who.add(a); }
    if (c) out.push(block('comments', 'notice', [fld('count', c), ...[...who].map((a) => fld('person', a))]));
  }
  if (kind === 'pptx') {
    let c = 0;
    for (const e of list) if (/^ppt\/comments\/[^/]+\.xml$/.test(e.name)) { const x = await entryText(b, e); c += (x.match(/<p(?:188)?:cm\b/g) || []).length; }
    const ca = by.get('ppt/commentAuthors.xml');
    const who = ca ? authors(await entryText(b, ca), /\bname="([^"]*)"/g) : [];
    if (c) out.push(block('comments', 'notice', [fld('count', c), ...who.map((a) => fld('person', a))]));
    let h = 0; for (const e of list) if (/^ppt\/slides\/slide\d+\.xml$/.test(e.name)) { const x = await entryText(b, e); if (/<p:sld\b[^>]*\bshow="0"/.test(x)) h++; }
    if (h) out.push(block('hidden', 'notice', [fld('count', h)]));
  }
  // 매크로(docm · xlsm · pptm 의 vbaProject.bin) — 사본에도 그대로 남는다. 지웠다고 말하지 않는다(legal_lint 9)
  const vba = list.filter((e) => /(^|\/)vbaProject\.bin$/i.test(e.name));
  if (vba.length) out.push(block('macro', 'notice', vba.map((e) => fld('macro', e.name + ' · ' + e.usize + ' B'))));
  return out;
}
async function cleanOffice(b, pick) {
  const list = unzipIndex(b);
  const removed = new Set(), repl = new Map(), drop = new Set();
  const by = new Map(list.map((e) => [e.name, e]));
  const parts = await propParts(b, by);
  if (pick.has('core') && TAMPER !== 'office-core') for (const name of parts.core) { repl.set(name, emptyCore(await entryText(b, by.get(name)))); removed.add('core'); }
  if (pick.has('app')) for (const name of parts.app) { let x = await entryText(b, by.get(name)); for (const k of APP_DROP) x = dropTag(x, k); repl.set(name, x); removed.add('app'); }
  if (pick.has('custom') && parts.custom.length) {
    let ctx = by.get('[Content_Types].xml') ? await entryText(b, by.get('[Content_Types].xml')) : null, rlx = by.get('_rels/.rels') ? await entryText(b, by.get('_rels/.rels')) : null;
    for (const name of parts.custom) {
      drop.add(name); removed.add('custom');
      if (ctx != null) ctx = ctx.replace(new RegExp('<Override\\b[^>]*PartName="/' + reEsc(name) + '"[^>]*/>', 'g'), '');
      if (rlx != null) rlx = rlx.replace(new RegExp('<Relationship\\b[^>]*Target="/?' + reEsc(name) + '"[^>]*/>', 'g'), '');
    }
    if (ctx != null) repl.set('[Content_Types].xml', ctx);
    if (rlx != null) repl.set('_rels/.rels', rlx);
  }
  if (TAMPER === 'macro-drop') for (const e of list) if (/vbaProject\.bin$/i.test(e.name)) drop.add(e.name);
  if (!removed.size && !drop.size) return { bytes: b, removed: [] };
  const out = [];
  for (const e of list) {
    if (drop.has(e.name)) continue;
    if (repl.has(e.name)) { const u = te.encode(repl.get(e.name)); out.push({ name: e.name, raw: await deflateRaw(u), method: 8, crc: crc32(u), usize: u.length, flags: e.flags }); }
    else out.push({ name: e.name, raw: b.subarray(e.data, e.data + e.csize), method: e.method, crc: e.crc, usize: e.usize, flags: e.flags });   // 본문 항목은 압축 바이트째 옮긴다
  }
  return { bytes: zipWrite(out), removed: [...removed] };
}

// ── PDF (pdf-lib 를 밖에서 받는다) ──
function pdfText(L, v) {
  if (!v) return '';
  if (v instanceof L.PDFString || v instanceof L.PDFHexString) { try { return v.decodeText(); } catch (e) { return v.asString(); } }
  if (v instanceof L.PDFName) return v.asString().replace(/^\//, '');
  return v.toString();
}
const PDF_RIGHTS = new Set(['Copyright', 'Rights', 'CopyrightNotice', 'Marked', 'WebStatement']);   // 정보 사전의 권리 칸(표준 밖 · 쓰는 프로그램이 있다)
const PDF_INFO = { Author: 'person', Creator: 'software', Producer: 'software', CreationDate: 'date', ModDate: 'date', Title: 'text', Subject: 'text', Keywords: 'text', Trapped: 'other' };
function pdfRevisions(b) { let n = 0, i = -1; const s = latin1(b); while ((i = s.indexOf('%%EOF', i + 1)) >= 0) n++; return n; }
async function pdfLoad(L, b) {
  let doc;
  try { doc = await L.PDFDocument.load(b, { updateMetadata: false, ignoreEncryption: true, throwOnInvalidObject: false }); } catch (e) { throw new Error('pdf-bad'); }
  if (doc.isEncrypted) throw new Error('pdf-locked');
  return doc;
}
async function inspectPdf(b, L) {
  const doc = await pdfLoad(L, b), ctx = doc.context, out = [];
  const info = ctx.lookup(ctx.trailerInfo.Info);
  const F = [], R = [];
  if (info instanceof L.PDFDict) for (const [k, v] of info.entries()) { const key = k.asString().slice(1); const t = pdfText(L, ctx.lookup(v)); if (!t) continue; if (PDF_RIGHTS.has(key)) R.push(fld('rights', key + ': ' + t)); else F.push(fld(PDF_INFO[key] || 'custom', key + ': ' + t)); }
  const revs = pdfRevisions(b); if (revs > 1) F.push(fld('history', revs));
  if (F.length) out.push(block('info', 'remove', F));
  if (R.length) out.push(rightsBlock(R));
  const x = pdfXmp(L, doc);
  if (x != null) out.push(...xmpBlocks(x, 0, true));
  let an = 0; const who = new Set();
  for (const p of doc.getPages()) { const a = p.node.Annots(); if (!a) continue; for (let i = 0; i < a.size(); i++) { const d = a.lookup(i); if (d instanceof L.PDFDict) { const st = d.lookup(L.PDFName.of('Subtype')); if (st && st.asString() === '/Link') continue; an++; const t = pdfText(L, d.lookup(L.PDFName.of('T'))); if (t) who.add(t); } } }
  if (an) out.push(block('comments', 'notice', [fld('count', an), ...[...who].map((w) => fld('person', w))]));
  out.push(block('body', 'notice', [fld('count', doc.getPageCount())]));
  return mergeBlocks(out);
}
function pdfReach(L, ctx, roots) {   // 닿는 것만 남긴다 — 옛 저장본의 정보 사전 · 주인 없는 XMP 가 다시 써지지 않게
  const seen = new Set(), stack = [...roots];
  while (stack.length) {
    const o = stack.pop(); if (!o) continue;
    if (o instanceof L.PDFRef) { const k = o.tag; if (seen.has(k)) continue; seen.add(k); stack.push(ctx.lookup(o)); continue; }
    if (o instanceof L.PDFDict) { for (const [, v] of o.entries()) stack.push(v); continue; }
    if (o instanceof L.PDFArray) { for (const v of o.asArray()) stack.push(v); continue; }
    if (o instanceof L.PDFStream) stack.push(o.dict);
  }
  return seen;
}
function pdfXmp(L, doc) {
  const md = doc.catalog.lookup(L.PDFName.of('Metadata'));
  if (!(md instanceof L.PDFStream)) return null;
  try { return td.decode(md instanceof L.PDFRawStream ? L.decodePDFRawStream(md).decode() : md.getContents()); } catch (e) { return ''; }
}
async function cleanPdf(b, pick, L) {
  if (!['info', 'xmp', RIGHTS_ID].some((k) => pick.has(k))) return { bytes: b, removed: [] };
  const doc = await pdfLoad(L, b), ctx = doc.context, removed = new Set();
  const info = ctx.lookup(ctx.trailerInfo.Info);
  const rKeys = info instanceof L.PDFDict ? info.keys().filter((k) => PDF_RIGHTS.has(k.asString().slice(1))) : [];
  const rmR = pick.has(RIGHTS_ID) && rKeys.length > 0;
  if (pick.has('info') && info instanceof L.PDFDict && TAMPER !== 'pdf-info') {
    const others = info.keys().filter((k) => !PDF_RIGHTS.has(k.asString().slice(1)));
    if (others.length || pdfRevisions(b) > 1) removed.add('info');
    if (rKeys.length && !rmR) { const nd = ctx.obj({}); for (const k of rKeys) nd.set(k, info.get(k)); ctx.trailerInfo.Info = ctx.register(nd); }   // 권리 칸만 든 새 정보 사전
    else ctx.trailerInfo.Info = undefined;
  } else if (rmR) for (const k of rKeys) info.delete(k);
  if (rmR) removed.add(RIGHTS_ID);
  const x = pdfXmp(L, doc);
  if (x != null) {
    const o = xmpOut(x, pick, true); o.removed.forEach((y) => removed.add(y));
    if (o.text === null) doc.catalog.delete(L.PDFName.of('Metadata'));
    else if (o.text !== x) doc.catalog.set(L.PDFName.of('Metadata'), ctx.register(ctx.stream(te.encode(o.text), { Type: 'Metadata', Subtype: 'XML' })));
  }
  const keep = pdfReach(L, ctx, [ctx.trailerInfo.Root, ctx.trailerInfo.Info]);
  for (const [ref] of ctx.enumerateIndirectObjects()) if (!keep.has(ref.tag)) ctx.delete(ref);
  const bytes = await doc.save({ useObjectStreams: false, updateFieldAppearances: false, addDefaultPage: false });
  return { bytes, removed: [...removed] };
}

// ── 바깥 문 ──
/** 무엇이 들었나 — { kind, blocks:[{ id, act:'remove'|'keep'|'notice', risk, fields:[{k,v,risk}] }] } · 못 열면 { kind:null, why } */
export async function inspect(bytes, opt = {}) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const d = detect(b);
  try {
    if (d.kind === 'jpeg') return { kind: 'jpeg', blocks: inspectJpeg(b) };
    if (d.kind === 'png') return { kind: 'png', blocks: await inspectPng(b) };
    if (d.kind === 'webp') return { kind: 'webp', blocks: inspectWebp(b) };
    if (d.kind === 'zip') {
      const list = unzipIndex(b), kind = officeKind(new Set(list.map((e) => e.name)));
      if (!kind) return { kind: null, why: 'zip' };
      return { kind, blocks: await inspectOffice(b, list, kind) };
    }
    if (d.kind === 'pdf') { if (!opt.pdfLib) return { kind: 'pdf', need: 'pdflib', blocks: [] }; return { kind: 'pdf', blocks: await inspectPdf(b, opt.pdfLib) }; }
  } catch (e) { return { kind: null, why: /locked/.test(e.message) ? 'locked' : /zip64/.test(e.message) ? 'big' : 'bad' }; }
  return { kind: null, why: d.why };
}
/** 지운 사본 — pick = 지울 덩어리 id 목록(없으면 지울 수 있는 것 전부). { bytes, removed } */
export async function clean(bytes, opt = {}) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const d = detect(b);
  const all = ['exif', 'xmp', 'iptc', 'com', 'other', 'thumb', 'trailer', 'text', 'time', 'core', 'app', 'custom', 'info'];   // 기본 — 권리('rights')는 없다(legal_lint 8)
  if (TAMPER === 'rights-default') all.push(RIGHTS_ID);
  const pick = new Set(opt.pick || all);
  if (d.kind === 'jpeg') return cleanJpeg(b, pick);
  if (d.kind === 'png') return cleanPng(b, pick);
  if (d.kind === 'webp') return cleanWebp(b, pick);
  if (d.kind === 'zip') return cleanOffice(b, pick);
  if (d.kind === 'pdf') { if (!opt.pdfLib) throw new Error('need-pdflib'); return cleanPdf(b, pick, opt.pdfLib); }
  throw new Error('unsupported');
}
/** 지울 것 수(다시 읽기 확인용) */
export const removable = (r) => (r && r.blocks ? r.blocks.filter((x) => x.act === 'remove').length : 0);
/** 받을 이름 — 원래 이름 + «-clean» · 겹치면 (2) */
export function outName(name, used) {
  const m = /^(.*?)(\.[^./\\]*)?$/.exec(String(name || 'file'));
  const base = (m[1] || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 120), ext = m[2] || '';
  let n = base + '-clean' + ext, i = 2;
  while (used && used.has(n.toLowerCase())) n = base + '-clean (' + i++ + ')' + ext;
  if (used) used.add(n.toLowerCase());
  return n;
}
