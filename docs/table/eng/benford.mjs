// ledger_benford.js — 새 원장 benford.jsonl (수비 제안 · 2026-09-24 defense 계획서 「첫자리 검정관」). 순수.
// 판정 세션(verdicts.by)마다 UTC 하루 단위로: 판정 글(text)에 나온 수의 개수 · 첫 유효 자리(1~9) 분포가
// 벤포드 법칙에서 얼마나 먼지 카이제곱 · 의심 표시. 끝난 날만 적는다(오늘 줄은 내일 판에 선다).
// 의심 기준: 자유도 8 카이제곱 15.51 (유의수준 5%) 을 넘으면 의심. 수가 최소수(20) 미만이면 판단하지 않는다(표본부족).
export const 원장 = 'benford.jsonl';
export const 진영 = 'defense';
export const 의심문턱 = 15.51; // chi-square, df=8, p=0.05
export const 최소수 = 20;
export const 꼬리 = 5000;      // 재료가 꼬리에서 잘렸으면(이 길이 이상) 창의 첫날은 반쪽이라 안 적는다
export const 세계 = {
  이름: '판정 수 첫자리 분포', 갈래: ['판정', '수치'],
  흐름: [{ 종류: '첫자리 의심', 조건: { 상태: '의심' } }, { 종류: '첫자리 보통', 조건: { 상태: '보통' } }],
};

export const 기대 = Array.from({ length: 9 }, (_, i) => Math.log10(1 + 1 / (i + 1)));   // export(2026-11-02) — 묶음 짓개가 떠 오던 한 줄을 경로로 부르게(작업 PC NOTE 6)

/** 글에서 수를 뽑아 첫 유효 자리(1~9)를 낸다. 0 뿐인 수는 첫자리가 없어 수로만 센다. */
export function 첫자리들(글 = '') {
  const 수 = String(글).match(/\d+(?:[.,]\d+)*/g) || [];
  const 자리 = [];
  for (const s of 수) { const m = s.match(/[1-9]/); if (m) 자리.push(Number(m[0])); }
  return { 수: 수.length, 자리 };
}

export function 카이제곱(자리 = []) {
  const 관측 = Array(9).fill(0);
  for (const d of 자리) 관측[d - 1]++;
  const N = 자리.length;
  if (!N) return { 관측, 값: 0 };
  let x = 0;
  for (let i = 0; i < 9; i++) { const e = N * 기대[i]; x += ((관측[i] - e) ** 2) / e; }
  return { 관측, 값: Math.round(x * 100) / 100 };
}

/** 상태 한 벌 — 첫자리 수가 최소수 미만이면 표본부족(판단 안 함), 카이제곱이 의심문턱을 넘으면 의심, 아니면 보통.
 *  짓기 와 제품 «첫자리 검사»(product/items/benford — 빌드가 이 선언을 떠 간다)가 같은 규칙을 쓴다 (2026-10-10 · 261010 Q-B). */
export function 상태of(첫자리수, 값) {
  return 첫자리수 < 최소수 ? '표본부족' : 값 > 의심문턱 ? '의심' : '보통';
}

export function 짓기(재료 = {}, 앞줄 = []) {
  const 적은 = new Set(앞줄.filter(Boolean).map((r) => `${r.by}|${r.날}`));
  const 오늘 = new Date(재료.now ?? Date.now()).toISOString().slice(0, 10);
  const vs = (재료.verdicts || []).filter((v) => v && v.by && Number.isFinite(Date.parse(v.ts || '')));
  let 첫날 = null;
  if ((재료.verdicts || []).length >= 꼬리) for (const v of vs) { const d = new Date(Date.parse(v.ts)).toISOString().slice(0, 10); if (!첫날 || d < 첫날) 첫날 = d; }
  const 묶음 = new Map();
  for (const v of vs) {
    const 날 = new Date(Date.parse(v.ts)).toISOString().slice(0, 10);
    if (날 >= 오늘 || 날 === 첫날) continue;
    const by = String(v.by).slice(0, 8); const key = `${by}|${날}`;
    if (적은.has(key)) continue;
    const g = 묶음.get(key) || { by, 날, 판정: 0, 수: 0, 자리: [] };
    const { 수, 자리 } = 첫자리들(v.text);
    g.판정++; g.수 += 수; g.자리.push(...자리);
    묶음.set(key, g);
  }
  const out = [];
  for (const g of [...묶음.values()].sort((a, b) => (a.날 + a.by).localeCompare(b.날 + b.by))) {
    const { 관측, 값 } = 카이제곱(g.자리);
    const 상태 = 상태of(g.자리.length, 값);
    out.push({ at: `${g.날}T23:59:59.999Z`, 날: g.날, by: g.by, 판정: g.판정, 수: g.수, 첫자리수: g.자리.length,
      분포: 관측, 카이제곱: 값, 문턱: 의심문턱, 의심: 상태 === '의심', 상태 });
  }
  return out;
}
