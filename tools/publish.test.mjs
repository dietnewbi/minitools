// publish.mjs 순수 함수 거짓 양성 시험 — 공개 저장소에 visibility 명령을 넣지 않나 · 없는 저장소만 create 하나.
import assert from 'node:assert';
import { 계획, 맞나 } from './publish.mjs';
const L = [{ 이름: 'a', dir: 'D:/x', repo: 'o/a' }, { 이름: 'b', dir: 'D:/y', repo: 'o/b', 확인: [{ url: 'u', 바라는: [200] }] }, { 이름: 'c', dir: 'D:/z', repo: 'o/c' }];
const p = 계획(L, (r) => ({ 'o/b': 'PRIVATE', 'o/c': 'PUBLIC' })[r] || null);
assert.deepEqual(p[0].명령, [['gh', ['repo', 'create', 'o/a', '--public', '--source', 'D:/x', '--push']]]);
assert.deepEqual(p[1].명령, [['gh', ['repo', 'edit', 'o/b', '--visibility', 'public', '--accept-visibility-change-consequences']], ['git', ['-C', 'D:/y', 'push']]]);
assert.deepEqual(p[2].명령, [['git', ['-C', 'D:/z', 'push']]]);
assert.equal(p[0].확인.length, 0); assert.equal(p[1].확인.length, 1);
assert(맞나(200, [200, 301]) && !맞나(404, [200]) && !맞나(0, [200]) && !맞나(200, undefined));
console.log('OK');
