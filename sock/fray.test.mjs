// fray.mjs 과정 — 끊긴 날 · 구멍 날 · 면이 먼저 · 털/보풀 수가 코 모델과 같은 길
import { 과정, 되튐mm, 기본코 } from './fray.mjs';
const 틀림 = []; const 봐 = (ok, 말) => { if (!ok) 틀림.push(말); };
const P = 과정(...기본코()), N = P.섬유.length;
봐(N === 24, `섬유 24 · ${N}`);
봐(P.구멍날 !== null, '구멍 날 있음');
봐(P.끊긴날.every((b) => b !== null && b <= P.구멍날), '구멍 날까지 모든 섬유 끊김');
const 평 = (면) => { const b = P.끊긴날.filter((_, i) => (P.섬유[i] === '면') === 면); return b.reduce((a, x) => a + x, 0) / b.length; };
봐(평(true) < 평(false), `면이 나일론보다 먼저 끊김 · 면 ${평(true).toFixed(1)} · 나일론 ${평(false).toFixed(1)}`);
봐(P.날들.every((x, i) => i === 0 || x.남은 <= P.날들[i - 1].남은), '남은 섬유는 줄기만');
봐(P.날들.every((x, i) => i === 0 || x.떨어진 >= P.날들[i - 1].떨어진), '떨어진 보풀은 늘기만');
봐(되튐mm.나일론 > 되튐mm.면, '나일론이 더 멀리 되튐(TFT §13)');
if (틀림.length) { console.error('FAIL fray', 틀림); process.exit(1); }
console.log(`OK fray 구멍 ${P.구멍날}일 · 면 평균 ${평(true).toFixed(1)}일 · 나일론 ${평(false).toFixed(1)}일`);
