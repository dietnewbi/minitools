// shrink.mjs — 사진 줄이기 엔진: 크기 셈 · 받을 이름 · zip 묶기 (화면 · 망 없음 — 브라우저와 node 둘 다에서 돈다)
//   그림을 실제로 다시 그리는 일(캔버스)은 화면 쪽(release/open/app.js)이 하고, 여기는 숫자와 바이트만 다룬다.

/** 긴 변이 max 를 넘으면 비율을 지켜 줄인 크기. max 가 0 · 없음이면 원래 크기. 키우지 않는다. */
export function fitSize(w, h, max) {
  if (!(w > 0 && h > 0)) throw new Error('크기는 양수여야 한다');
  const long = Math.max(w, h);
  if (!max || long <= max) return { w: Math.round(w), h: Math.round(h) };
  const k = max / long;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

const EXT = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };

/** 받을 파일 이름 — 확장자를 형식에 맞추고, 이미 쓴 이름이면 (2) · (3) 을 붙인다. used 는 Set(소문자로 넣는다). */
export function outName(name, type, used) {
  const ext = EXT[type]; if (!ext) throw new Error('모르는 형식 ' + type);
  const base = String(name || 'photo').replace(/\.[^./\\]*$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 120) || 'photo';
  let n = `${base}.${ext}`, i = 2;
  while (used && used.has(n.toLowerCase())) n = `${base} (${i++}).${ext}`;
  if (used) used.add(n.toLowerCase());
  return n;
}

/** 줄어든 비율(%) — 커졌으면 음수. */
export function saved(before, after) { return before > 0 ? Math.round((1 - after / before) * 100) : 0; }

let TABLE = null;
export function crc32(bytes) {
  if (!TABLE) { TABLE = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TABLE[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 저장만 하는(압축 안 함 — 사진은 이미 압축돼 있다) zip. files = [{ name, bytes: Uint8Array }] → Uint8Array. 이름은 UTF-8(플래그 11번 비트). */
export function zip(files, when = new Date(2026, 0, 1)) {
  const enc = new TextEncoder(), parts = [], central = [];
  const dt = ((when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1)) & 0xffff;
  const dd = (((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xffff;
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), b = f.bytes, crc = crc32(b);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true);
    h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, b);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true);
    c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + b.length;
  }
  const csize = central.reduce((s, p) => s + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}
