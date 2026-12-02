// shim.js — 토스 웹뷰 덧층. 앱 원본(photo-shrink · pdf-one)은 <a download> 로 파일을 내주는데 웹뷰는 그 받기를 못 한다 →
// 그 누름을 가로채 토스 SDK File.saveBase64 로 기기에 저장한다(공식 예제 apps-in-toss-examples/common-apis App.tsx 의 쓰는 법).
// SDK 가 안 되는 곳(일반 브라우저)에서는 손대지 않는다.
import { File } from '@apps-in-toss/web-framework';

function supported() { try { return !!File.saveBase64.isSupported(); } catch (e) { return false; } }
function b64(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
}

document.addEventListener('click', async (e) => {
  const a = e.target && e.target.closest && e.target.closest('a[download]');
  if (!a || !supported()) return;
  e.preventDefault(); e.stopPropagation();
  try {
    const blob = await (await fetch(a.href)).blob();
    await File.saveBase64({ data: await b64(blob), fileName: a.getAttribute('download') || 'file', mimeType: blob.type || 'application/octet-stream' });
  } catch (err) { console.error('saveBase64', err); }
}, true);
