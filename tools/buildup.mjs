// buildup.mjs — 빌드업 한 편 기계 몫(gal-5phw2): 다음 칸 집기 · 전체 node 시험 · (--screen) 헤드리스 화면 시험 한 번에.
// 쓰는 법: node tools/buildup.mjs            → 다음 칸 + 시험
//          node tools/buildup.mjs --screen   → + D:\workspace\_timelapse\longform\sock_vo\test_*.py (동시 4 개 · 그 폴더에서 돎)
//          화면 시험은 각 쪽 shots/ 캡처를 다시 찍는다 → 같은 그림이어도 git 에 바뀜으로 뜸. 새로 찍은 걸 안 쓰면 git checkout -- */shots
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const 순서표 = 'D:/workspace/game/data/game/tft/trunk_buildup.md';
const 화면시험 = 'D:/workspace/_timelapse/longform/sock_vo';

// 1. 다음 칸 = §2 표에서 ✓ 없는 첫 줄
export function 다음칸(글) {
  for (const 줄 of 글.split('\n')) {
    const m = 줄.match(/^\|\s*(\d+)(\s*✓)?\s*\|\s*([^|]+)\|/);
    if (m && !m[2]) return { 번: +m[1], 거리: m[3].trim() };
  }
  return null;
}

const 돌림 = (cmd, args, cwd = ROOT) => new Promise((r) => {
  const p = spawn(cmd, args, { cwd, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => r({ code, 끝: out.trim().split('\n').slice(-2).join(' / ') }));
});

async function 묶음(일들, 동시 = 4) {
  const 결과 = []; let i = 0;
  await Promise.all(Array.from({ length: 동시 }, async () => { while (i < 일들.length) { const k = i++; 결과[k] = await 일들[k](); } }));
  return 결과;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const 칸 = fs.existsSync(순서표) ? 다음칸(fs.readFileSync(순서표, 'utf8')) : null;
  console.log('다음 칸:', 칸 ? `${칸.번} ${칸.거리}` : '없음(다 ✓ 또는 순서표 없음)');

  const 폴더 = fs.readdirSync(ROOT).filter((d) => fs.statSync(path.join(ROOT, d)).isDirectory() && !/^(node_modules|docs|\.)/.test(d));
  const 시험 = 폴더.flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.test.mjs')).map((f) => `${d}/${f}`));
  const r = await 묶음(시험.map((t) => () => 돌림('node', [t]).then((x) => ({ t, ...x }))));
  const 틀 = r.filter((x) => x.code);
  console.log(`node 시험 ${r.length - 틀.length}/${r.length} 통과`); 틀.forEach((x) => console.log('  FAIL', x.t, '—', x.끝));

  let 화틀 = [];
  if (process.argv.includes('--screen')) {
    const py = fs.readdirSync(화면시험).filter((f) => /^test_.*\.py$/.test(f));
    const s = await 묶음(py.map((f) => () => 돌림('python', [f], 화면시험).then((x) => ({ t: f, ...x }))));
    화틀 = s.filter((x) => x.code);
    console.log(`화면 시험 ${s.length - 화틀.length}/${s.length} 통과`); 화틀.forEach((x) => console.log('  FAIL', x.t, '—', x.끝));
  }
  process.exit(틀.length || 화틀.length ? 1 : 0);
}
