// sync.mjs 시험 (gal-bcc06) — 쪽 끝이 달라도 날을 그 쪽 끝에 맞추고, 모든 쪽 머리에 sync.mjs 가 붙음.
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { 맞춤날, 날열쇠, 멈춤열쇠 } from './sync.mjs';
assert.equal(맞춤날('500', 0, 100), 100);
assert.equal(맞춤날('-3', 0, 730), 0);
assert.equal(맞춤날('180', 0, 600), 180);
assert.notEqual(날열쇠, 멈춤열쇠);
const 쪽 = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.html'));
for (const f of 쪽) assert.match(readFileSync(new URL(f, import.meta.url), 'utf8'), /<script type="module" src="sync\.mjs"><\/script><\/head>/, f);
console.log('OK sync', 쪽.length, '쪽');
