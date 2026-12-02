// worker.js — SQLite 를 이 탭 안 워커에서 돌린다 (2026-11-01 · 우리 코드)
// 엔진 sql.js(vendor/sql-wasm.js · sql-wasm.wasm)를 이 사이트 자리에서만 싣는다. 표는 메모리에만 있다 — 파일 · 저장소에 안 쓴다.
// 쪽(app.js)이 보내는 일: { id, op: 'load', table, create, insert, data } · { id, op: 'exec', sql } · { id, op: 'reset' }
// 돌려주는 것: { id, ok, columns, values, ms } 또는 { id, ok: false, err }
importScripts('./vendor/sql-wasm.js');

const ready = initSqlJs({ locateFile: (f) => './vendor/' + f });
let SQL = null, db = null;

async function open() {
  if (!SQL) SQL = await ready;
  if (!db) db = new SQL.Database();
  return db;
}

self.onmessage = async (e) => {
  const m = e.data || {};
  const t0 = performance.now();
  try {
    const d = await open();
    if (m.op === 'reset') { d.close(); db = null; self.postMessage({ id: m.id, ok: true }); return; }
    if (m.op === 'load') {
      d.run(m.create);
      const st = d.prepare(m.insert);
      d.run('BEGIN');
      try { for (const r of m.data) st.run(r); d.run('COMMIT'); } catch (err) { d.run('ROLLBACK'); throw err; } finally { st.free(); }
      self.postMessage({ id: m.id, ok: true, ms: Math.round(performance.now() - t0) });
      return;
    }
    if (m.op === 'exec') {
      const res = d.exec(m.sql);
      const last = res.length ? res[res.length - 1] : { columns: [], values: [] };
      self.postMessage({ id: m.id, ok: true, columns: last.columns, values: last.values, changes: d.getRowsModified(), ms: Math.round(performance.now() - t0) });
      return;
    }
    self.postMessage({ id: m.id, ok: false, err: 'unknown op' });
  } catch (err) {
    self.postMessage({ id: m.id, ok: false, err: String((err && err.message) || err).slice(0, 300) });
  }
};
