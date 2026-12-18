// 쪽 사이 같은 날 · 전체 멈춤 (gal-bcc06 · 레퍼대조.md 피드백 칸 — 메인은 모든 데모에 전체 멈춤).
// 쪽 <head> 에 <script type="module" src="sync.mjs"></script> 한 줄. 쪽 스크립트보다 먼저 돌아 rAF · setInterval 을 감싸고,
// 날 맞춤은 DOMContentLoaded(쪽 모듈이 oninput 을 단 뒤)에 한다. 같은 출처 쪽 · iframe 은 localStorage 'storage' 로 서로 따라감.
export const 날열쇠 = 'sock.day', 멈춤열쇠 = 'sock.pause';
export const 맞춤날 = (v, min, max) => Math.min(max, Math.max(min, +v)); // 쪽마다 슬라이더 끝이 달라(100 · 400 · 600 · 730) 그 쪽 끝에 맞춤

if (typeof window !== 'undefined') {
  const ls = window.localStorage, 멈춤 = () => ls.getItem(멈춤열쇠) === '1';
  const raf = window.requestAnimationFrame.bind(window), iv = window.setInterval.bind(window);
  let 쉼 = [];
  window.requestAnimationFrame = (f) => (멈춤() ? (쉼.push(f), 0) : raf(f));
  window.setInterval = (f, ms, ...a) => iv(() => { if (!멈춤()) f(...a); }, ms);
  const 풀기 = () => { const h = 쉼; 쉼 = []; h.forEach((f) => raf(f)); };

  const 날쓰기 = (s) => { const v = ls.getItem(날열쇠); if (v === null) return; s.value = 맞춤날(v, +s.min || 0, +s.max || 100); s.dispatchEvent(new Event('input')); };
  document.addEventListener('DOMContentLoaded', () => {
    const s = document.getElementById('d');
    if (s && s.type === 'range') {
      날쓰기(s);
      s.addEventListener('input', (e) => { if (e.isTrusted) ls.setItem(날열쇠, s.value); }); // 사람이 끈 날만 나눔(자동 재생 · 맞춤 넣기는 안 씀)
    }
    let b = null;
    const 글 = () => { if (b) b.textContent = 멈춤() ? '▶ Play all' : '❚❚ Pause all'; };
    if (window === window.top) { // 버튼은 맨 바깥 쪽에만(iframe 안은 storage 로 따라감)
      b = Object.assign(document.createElement('button'), { id: 'pauseAll', title: 'Pause or play every demo on this page and in other open sock pages' });
      b.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9;padding:6px 10px;font:13px sans-serif';
      b.onclick = () => { ls.setItem(멈춤열쇠, 멈춤() ? '0' : '1'); 글(); if (!멈춤()) 풀기(); };
      document.body.append(b);
    }
    글();
    window.addEventListener('storage', (e) => {
      if (e.key === 날열쇠 && s && s.type === 'range') 날쓰기(s);
      if (e.key === 멈춤열쇠) { 글(); if (!멈춤()) 풀기(); }
    });
  });
}
