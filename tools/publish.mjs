// «올려» 묶음 한 번에 내기 (gal-hku1 · gal-wsap). 기본은 계획만 찍는다 — 사용자 «올려» 뒤에만 --go.
// 한 줄마다: 저장소가 없으면 gh repo create --public --source --push, 비공개로 있으면 공개로 바꾸고 push, 공개면 push. 그다음 확인 주소 상태 코드를 본다.
// 쓰는 법: node tools/publish.mjs          (계획만)
//          node tools/publish.mjs --go     (실제로 올림 — «올려» 뒤에만)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 목록 · 저장소 상태(있나 → 'PUBLIC' | 'PRIVATE' | null) → 돌릴 명령들. **순수**(있나 주입). */
export function 계획(목록, 있나) {
  return 목록.map((x) => {
    const v = 있나(x.repo);
    const 명령 = !v ? [['gh', ['repo', 'create', x.repo, '--public', '--source', x.dir, '--push']]]
      : [...(v === 'PUBLIC' ? [] : [['gh', ['repo', 'edit', x.repo, '--visibility', 'public', '--accept-visibility-change-consequences']]]), ['git', ['-C', x.dir, 'push']]];
    return { 이름: x.이름, 명령,
    확인: x.확인 || [] };
  });
}

/** 상태 코드가 바라는 것 안에 있나. **순수.** */
export const 맞나 = (코드, 바라는) => Array.isArray(바라는) && 바라는.includes(코드);

const 지금 = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === 지금) {
  const go = process.argv.includes('--go');
  const 목록 = JSON.parse(fs.readFileSync(path.join(path.dirname(지금), 'publish.json'), 'utf8'));
  const 있나 = (repo) => { try { return JSON.parse(execFileSync('gh', ['repo', 'view', repo, '--json', 'visibility'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).visibility; } catch { return null; } };
  let 실패 = 0;
  for (const p of 계획(목록, 있나)) {
    console.log(`\n# ${p.이름}`);
    for (const [cmd, args] of p.명령) {
      console.log(`  ${go ? '돌림' : '계획'}: ${cmd} ${args.join(' ')}`);
      if (go) { try { execFileSync(cmd, args, { stdio: 'inherit' }); } catch (e) { 실패++; console.log(`  실패: ${e.message}`); } }
    }
    for (const c of p.확인) {
      if (!go) { console.log(`  계획: ${c.url} → ${c.바라는.join('/')}`); continue; }
      const r = await fetch(c.url, { redirect: 'manual' }).then((x) => x.status).catch(() => 0);
      const ok = 맞나(r, c.바라는); if (!ok) 실패++;
      console.log(`  ${ok ? '통과' : '실패'}: ${c.url} → ${r}`);
    }
  }
  console.log(go ? `\n끝 — 실패 ${실패}` : '\n계획만 찍음 — 올리려면 «올려» 뒤 --go');
  process.exit(실패 ? 1 : 0);
}
