// app.js — 사진 줄이기 화면. 셈 · 이름 · zip 은 엔진(shrink.mjs — tools/shrink.mjs 를 지붕 짓기가 그대로 싣는다)
// 사진은 이 탭 안에서만: 망 요청 0(CSP connect-src 'none') · 다시 그려 저장하므로 EXIF(위치 · 기기)가 남지 않는다
import { fitSize, outName, saved, zip } from './shrink.mjs';

const T = JSON.parse(document.getElementById('i18n').textContent);
const $ = (id) => document.getElementById(id);
const el = { drop: $('ps-drop'), inp: $('ps-in'), max: $('ps-max'), fmt: $('ps-fmt'), q: $('ps-q'), qv: $('ps-qv'), res: $('ps-res'), skip: $('ps-skip'), list: $('ps-list'), total: $('ps-total'), zip: $('ps-zip'), clear: $('ps-clear') };
let items = [], run = 0;   // { file, out: Blob|null, name, url, thumb, err, w, h }

function store(k, v) { try { if (v === undefined) return localStorage.getItem('ps.' + k); localStorage.setItem('ps.' + k, v); } catch (e) { return null; } return null; }
function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function opts() { return { max: +el.max.value, type: el.fmt.value, q: +el.q.value / 100 }; }

async function shrinkOne(file, o) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { w, h } = fitSize(bmp.width, bmp.height, o.max);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (o.type === 'image/jpeg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }   // JPEG 는 투명이 없다 — 흰 바탕
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((res) => c.toBlob(res, o.type, o.type === 'image/png' ? undefined : o.q));
    if (!blob) throw new Error('encode');
    return { blob, w, h };
  } finally { bmp.close && bmp.close(); }
}

async function process() {
  const my = ++run, o = opts(), used = new Set();
  store('max', el.max.value); store('fmt', el.fmt.value); store('q', el.q.value);
  for (const it of items) { it.name = outName(it.file.name, o.type, used); it.state = 'wait'; }
  paint();
  for (const it of items) {
    if (my !== run) return;
    it.state = 'work'; paint();
    try {
      const r = await shrinkOne(it.file, o);
      if (my !== run) return;
      if (it.url) URL.revokeObjectURL(it.url);
      it.out = r.blob; it.w = r.w; it.h = r.h; it.url = URL.createObjectURL(r.blob); it.err = null;
    } catch (e) { it.out = null; it.err = T.fail; }
    it.state = 'done'; paint();
  }
}

function paint() {
  el.res.hidden = !items.length;
  const done = items.filter((x) => x.out);
  const a = done.reduce((s, x) => s + x.file.size, 0), b = done.reduce((s, x) => s + x.out.size, 0);
  el.total.textContent = done.length ? T.total.replace('{n}', done.length).replace('{a}', kb(a)).replace('{b}', kb(b)).replace('{p}', saved(a, b)) : T.working;
  el.zip.disabled = !done.length || items.some((x) => x.state !== 'done');
  el.list.innerHTML = items.map((x, i) => {
    const thumb = x.thumb ? `<img src="${x.thumb}" alt="" loading="lazy">` : '<span class="ps-ph"></span>';
    let info;
    if (x.err) info = `<span class="note">${esc(x.err)}</span>`;
    else if (!x.out || x.state !== 'done') info = `<span class="mut">${T.working}</span>`;
    else {
      const p = saved(x.file.size, x.out.size);
      info = `<span class="mut">${x.w} × ${x.h} · ${kb(x.file.size)} → <b>${kb(x.out.size)}</b> ${p >= 0 ? `(−${p}%)` : ''}</span>${p < 0 ? `<span class="note">${esc(T.bigger)}</span>` : ''}`;
    }
    const dl = x.out && x.state === 'done' ? `<a class="btn ghost" href="${x.url}" download="${esc(x.name)}">${T.save}</a>` : '';
    return `<li class="panel ps-item" data-i="${i}">${thumb}<div class="ps-meta"><b>${esc(x.name || x.file.name)}</b>${info}</div>${dl}</li>`;
  }).join('');
}

function add(files) {
  const imgs = [...files].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name));
  const n = files.length - imgs.length;   // 그림 아닌 파일 — 말없이 버리지 않고 몇 개 뺐는지 알린다(gal-kn1x)
  el.skip.hidden = !n; el.skip.textContent = n ? T.skip.replace('{n}', n) : '';
  for (const f of imgs) items.push({ file: f, thumb: URL.createObjectURL(f), state: 'wait' });
  if (imgs.length) process();
}

function clear() {
  run++;
  for (const x of items) { if (x.url) URL.revokeObjectURL(x.url); if (x.thumb) URL.revokeObjectURL(x.thumb); }
  items = []; el.inp.value = ''; paint();
}

async function zipAll() {
  const done = items.filter((x) => x.out);
  const files = await Promise.all(done.map(async (x) => ({ name: x.name, bytes: new Uint8Array(await x.out.arrayBuffer()) })));
  const url = URL.createObjectURL(new Blob([zip(files, new Date())], { type: 'application/zip' }));
  const a = document.createElement('a'); a.href = url; a.download = 'photos.zip'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// 처음 — 지난번 고른 값
for (const [k, e] of [['max', el.max], ['fmt', el.fmt], ['q', el.q]]) { const v = store(k); if (v && [...(e.options || [])].some((o) => o.value === v) || (k === 'q' && v && +v >= 40 && +v <= 95)) e.value = v; }
el.qv.textContent = el.q.value;
el.inp.addEventListener('change', () => add(el.inp.files));
for (const ev of ['dragenter', 'dragover']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.add('on'); });
for (const ev of ['dragleave', 'drop']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.remove('on'); });
el.drop.addEventListener('drop', (e) => add(e.dataTransfer.files));
document.addEventListener('paste', (e) => { const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length) add(f); });
el.max.addEventListener('change', () => items.length && process());
el.fmt.addEventListener('change', () => items.length && process());
el.q.addEventListener('input', () => { el.qv.textContent = el.q.value; });
el.q.addEventListener('change', () => items.length && process());
el.zip.addEventListener('click', zipAll);
el.clear.addEventListener('click', clear);
window.PSHRINK = { add, state: () => items.map((x) => ({ name: x.name, state: x.state, err: x.err, w: x.w, h: x.h, before: x.file.size, after: x.out ? x.out.size : 0, type: x.out ? x.out.type : '' })) };   // 검사(tools/check.py)가 쓰는 창구
