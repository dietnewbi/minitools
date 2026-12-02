// pwa.js — 미니앱 판 공용(머리에서 바로). ① 서비스 워커 등록(오프라인 · 홈 화면 설치) ② 한/영 — 처음 오면 기기 언어로, 사람이 고르면 그 언어를 기억
(function () {
  var me = document.currentScript, sw = me && me.getAttribute('data-sw'), lang = me && me.getAttribute('data-lang');
  var saved = null;
  try { saved = localStorage.getItem('mt.lang'); } catch (e) { /* 저장 막힘 */ }
  var want = saved || ((navigator.language || '').toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en');
  if (lang === 'en' && want === 'ko') { location.replace(location.pathname.replace(/\/?$/, '/') + 'ko/' + location.hash); return; }
  if (lang === 'ko' && saved === 'en') { location.replace(location.pathname.replace(/ko\/?$/, '') + location.hash); return; }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-set-lang]');
    if (a) try { localStorage.setItem('mt.lang', a.getAttribute('data-set-lang')); } catch (er) { /* 저장 막힘 */ }
  });
  if (sw && 'serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register(sw).catch(function () {}); });
})();
