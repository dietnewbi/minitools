// sleep/receive.mjs — 폰 HC Webhook(mcnaveen/health-connect-webhook) 이 POST 로 보내는 건강 JSON 을 받아 쌓고,
// 수면이 들어오면 그 마지막 밤으로 노래(song.mjs)를 만든다. 의존성 없음.
// 자료는 공개 저장소 밖(기본 D:/workspace/sleep-data)에만 둔다:  inbox/*.json · songs/<날짜>.wav · receive.log · key.txt
// 폰 → PC 길은 Tailscale(와이파이가 달라도 됨). 열쇠 머리 x-api-key 가 key.txt 와 같아야 받는다.
// 쓰는 법: node receive.mjs [--port 8790] [--data D:/workspace/sleep-data]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(opt('port', 8790));
const DATA = opt('data', 'D:/workspace/sleep-data');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const INBOX = path.join(DATA, 'inbox'), SONGS = path.join(DATA, 'songs'), LIVE = path.join(DATA, 'live');
for (const d of [INBOX, SONGS, LIVE]) fs.mkdirSync(d, { recursive: true });
const KEYF = path.join(DATA, 'key.txt');
if (!fs.existsSync(KEYF)) fs.writeFileSync(KEYF, crypto.randomBytes(18).toString('base64url'));
const KEY = fs.readFileSync(KEYF, 'utf8').trim();
const log = (...a) => fs.appendFileSync(path.join(DATA, 'receive.log'), `${new Date().toISOString()} ${a.join(' ')}\n`);

function makeSong() {
  const day = new Date().toISOString().slice(0, 10);
  const out = path.join(SONGS, `${day}.wav`);
  const p = spawn(process.execPath, [path.join(HERE, 'song.mjs'), INBOX, '--night', 'last', '--minutes', opt('minutes', '3'), '--out', out]);
  let txt = ''; p.stdout.on('data', d => txt += d); p.stderr.on('data', d => txt += d);
  p.on('close', code => log('노래', code === 0 ? out : '실패 ' + code, '|', txt.replace(/\s+/g, ' ').slice(0, 400)));
}

http.createServer((req, res) => {
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (req.method === 'GET' && req.url === '/ping') return send(200, { status: 'ok' });
  if (req.method !== 'POST') return send(405, { ok: false });
  const k = String(req.headers['x-api-key'] || '');
  if (k.length !== KEY.length || !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(KEY))) { log('열쇠 틀림', req.socket.remoteAddress); return send(401, { ok: false }); }
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > 32 * 1024 * 1024) req.destroy(); else chunks.push(c); });
  req.on('end', () => {
    let p; try { p = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { log('JSON 아님', size); return send(400, { ok: false }); }
    if (req.url === '/live') {   // 워치 watchrec 실시간 심박 {t, bpm} — 한 줄씩 live/<날짜>.jsonl 에 붙인다
      if (!Number.isFinite(p.t) || !Number.isFinite(p.bpm)) return send(400, { ok: false });
      const f = path.join(LIVE, new Date(p.t).toISOString().slice(0, 10) + '.jsonl');
      if (!fs.existsSync(f)) log('실시간 심박 시작', path.basename(f));
      fs.appendFileSync(f, JSON.stringify({ t: p.t, bpm: p.bpm }) + '\n');
      return send(200, { ok: true });
    }
    const name = new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    fs.writeFileSync(path.join(INBOX, name), JSON.stringify(p));
    const kinds = Object.entries(p).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k}:${v.length}`).join(' ');
    log('받음', name, kinds || '(빈 것)');
    send(200, { ok: true });
    if (Array.isArray(p.sleep) && p.sleep.length) makeSong();
  });
}).listen(PORT, '127.0.0.1', () => log('듣기 시작', PORT)); // 바깥은 tailscale serve 가 tailnet 안에서만 이쪽으로 넘긴다
