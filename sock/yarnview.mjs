// 코 하나 · 올 그림 — stitch.html 과 walk.html 이 같이 씀(stitch.html 실() 에서 옮김). 상태는 yarn.mjs 올().
import { 코, 올세기, 올수, 닳음배, 올섬유, 나일론몫 } from './stitch.mjs';
import { 올 } from './yarn.mjs';

/** zoom(360×300 캔버스 2d) 에 고른 코 [줄, 바늘] 의 d 일째 올들을 그리고, 설명 HTML 을 돌려준다. */
export function 올그림(zoom, 표, 고른, d) {
  const k = 코(고른[0], 고른[1], d, 표), y = 올(고른[0], 고른[1], d, 표), 세기 = 올세기(고른[0], 고른[1]), W = 360, H = 300;
  const 배 = 닳음배(올섬유(표[고른[0]].실, 세기.length)), 닻 = 나일론몫(표[고른[0]].실);
  zoom.clearRect(0, 0, W, H); zoom.strokeStyle = '#000'; zoom.fillStyle = '#000';
  // 코 하나 = 고리 모양 길(걸을 때 당겨진 모양 · 늘음만큼 커짐). 올마다 조금씩 비켜 그림. 상태는 yarn.mjs 올().
  const 길 = (t, o, 늘 = 0, 물결 = 0) => { const a = Math.PI * (0.15 + 1.7 * t), R = 1 + Math.min(늘, 0.25) * 1.2 /* 화면 크기만 — 늘음 25% 에서 1.3배로 멈춤 */, q = 물결 * Math.sin(t * 60); return [180 + Math.cos(a + Math.PI / 2) * (90 + o + q) * R, 160 - Math.sin(a + Math.PI / 2) * (110 + o + q) * 0.9 * Math.min(R, 1.25)]; };
  const 긋기 = (o, t0, t1, 늘, 물결) => { zoom.beginPath(); for (let t = t0; t <= t1 + 1e-4; t += 0.01) { const [x, yy] = 길(t, o, 늘, 물결); t === t0 ? zoom.moveTo(x, yy) : zoom.lineTo(x, yy); } zoom.stroke(); };
  y.올들.forEach((x, i) => {
    const o = (i - 올수 / 2) * 2.4, s = 세기[i]; zoom.lineWidth = 0.4 + 0.8 * x.면적;
    if (x.상태 === '닳아끊김') { // 끊긴 자리 털 · 더 닳으면 떨어져 털도 없음
      긋기(o, 0, Math.max(0, s - 0.04), y.ε); 긋기(o, Math.min(1, s + 0.04), 1, y.ε);
      if (y.닳음 * 배[i] < s + 0.25 * (1 + 닻)) { const [a, b] = 길(s, o, y.ε); zoom.beginPath(); zoom.moveTo(a, b); zoom.lineTo(a + 14 * Math.cos(i), b - 14 * Math.abs(Math.sin(i * 1.7)) - 4); zoom.stroke(); }
    } else if (x.상태 === '당겨끊김') { 긋기(o, 0, 0.46); 긋기(o, 0.54, 1); for (const t of [0.46, 0.54]) { const [a, b] = 길(t, o); zoom.beginPath(); zoom.arc(a, b - 5, 5, 0, Math.PI * 1.5); zoom.stroke(); } }
    else if (x.상태 === '빠짐') { 긋기(o, 0.55, 1); const [a, b] = 길(0.55, o); zoom.beginPath(); zoom.moveTo(a, b); zoom.quadraticCurveTo(a - 20, b + 10, a - 30 + i, b + 30); zoom.stroke(); }
    else if (x.상태 === '미끄러짐') { 긋기(o, 0, 0.56, y.ε); 긋기(o + 3, 0.44, 1, y.ε); }
    else 긋기(o, 0, 1, y.ε, x.상태 === '늘어짐' ? Math.min(4, 1 + x.남음 * 40) : 0);
  });
  zoom.lineWidth = 1;
  for (let p = 0; p < k.공; p++) { zoom.beginPath(); zoom.arc(70 + p * 26, 40, 9, 0, Math.PI * 2); zoom.stroke(); zoom.beginPath(); zoom.arc(70 + p * 26, 40, 4, 0, Math.PI * 2); zoom.stroke(); }
  const 구멍 = k.구멍 || y.구멍;
  if (구멍) { zoom.font = 'bold 22px sans-serif'; zoom.fillText('Hole', 155, 290); }
  const 산 = y.올들.filter((x) => x.ε > 0), 회복 = 산.length ? Math.round((산.reduce((a, x) => a + x.회복률, 0) / 산.length) * 100) : 0;
  const 말 = 구멍 ? (k.구멍 ? 'Hole: every fibre worn through' : 'Hole: the fibres left snap under load') : y.빠짐 ? 'Cotton fibres slip out' : y.당겨끊김 ? 'Fibres snap under pull' : y.미끄러짐 ? 'Cotton fibres slip and stretch' : y.늘어짐 ? 'Stretched past its limit, stays loose' : k.공 ? 'A pill forms' : k.끊김 ? 'Broken fibres stick out' : 'Like new';
  const 구EN = { 고무단: 'Cuff', 다리: 'Leg', 뒤꿈치: 'Heel', 발: 'Foot', 발가락: 'Toe' };
  return `${구EN[k.구역] || k.구역} · row ${k.줄 + 1} · needle ${k.바늘 + 1}<br>Stress ${k.스트레스.toFixed(2)} (under heel ≈ 1)<br>Yarn stretch per step ${(y.ε * 100).toFixed(1)}% · recovers ${회복}% · fatigue ${Math.round(y.피로 * 100)}%<br>Elastic ${y.탄성} · stretched ${y.늘어짐} · slipping ${y.미끄러짐} · worn through ${y.닳아끊김} · slipped out ${y.빠짐} · snapped ${y.당겨끊김} (of ~120 real fibres left ${k.남은실제올}) · pills ${k.공}<br><b>${말}</b>`;
}
