// 화면 글 영어 시험 — 사용자 12-17 «모든 건 베이스가 영어가 돼야 돼». 찍는 화면의 제목 · 라벨 · 버튼 · 접기 제목에 한글이 없어야 함.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const 쪽 = ['sock/walk.html', 'sock/traffic.html', 'sock/index.html', 'sock/swatch.html', 'wash/index.html', 'wash/tshirt.html', 'wash/world.html', 'trail/index.html', 'clap/index.html', 'coffee/index.html', 'swimday/index.html', 'pool/index.html'];
for (const f of 쪽) {
  const h = readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const 보이는 = [...h.matchAll(/<(title|label|button|summary|h1|h2|th|p)[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, '').replace(/value="[^"]*"/g, ''));
  const 한글 = 보이는.join(' ').match(/[가-힣]+/g) || [];
  assert.equal(한글.length, 0, `${f} 화면 글에 한글: ${한글.slice(0, 5).join(' ')}`);
}
console.log('OK 화면 글 영어', 쪽.join(' · '));
