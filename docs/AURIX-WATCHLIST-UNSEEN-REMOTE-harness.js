'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-WATCHLIST-UNSEEN-REMOTE-harness — v908 · una carga fallida no sella la lista local
// ═════════════════════════════════════════════════════════════════
// Hallazgo de la revisión financiera v908 (preexistente): dispositivo nuevo sin sello + primera carga con
// error ⇒ la rama «local sin sellar» unía la local con [] y la sellaba AHORA; al recuperarse la carga, LWW
// se quedaba la local y el flush borraba la lista de los otros dispositivos. Se ejecuta el bloque REAL.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
const a = app.indexOf('    // ── Watchlist (last-write-wins, deletion-preserving).'), b = app.indexOf('    // ── Critical preferences', a);
if (a < 0 || b < 0) throw new Error('bloque de la lista no encontrado');
const block = app.slice(a, b);

function run(state, remoteRow, outcome) {
  const ctx = { Date, Array, Set, Math, String, _persistDebug() {}, WATCHLIST_TS_KEY: 'ts', _aurixRemoteLoadOutcome: outcome, distrust: false, remoteRow,
    localStorage: { getItem: k => state.store[k] ?? null, setItem: (k, v) => { state.store[k] = String(v); } },
    watchlistStore: { _hydrate: l => { state.list = [...l]; } } };
  ctx._aurixWatchlistTs = () => parseInt(state.store.ts || '0', 10) || 0;
  ctx.getWatchlist = () => [...state.list];
  vm.createContext(ctx);
  vm.runInContext('(function(){' + block + '})()', ctx);
}
console.log('AURIX-WATCHLIST-UNSEEN-REMOTE — carga fallida sin sello\n');
const REMOTE = { watchlist: ['BTC', 'ETH', 'AAPL', 'NVDA'], watchlist_updated_at: '2026-12-01T10:00:00Z' };
{ const st = { store: {}, list: ['SOL'] };
  run(st, null, 'failed');
  ok('carga fallida: la lista local se conserva', JSON.stringify(st.list) === '["SOL"]');
  ok('carga fallida: NO se sella', !st.store.ts, st.store.ts);
  run(st, REMOTE, 'ok-row');
  ok('al recuperarse: unión con la remota, nada de los otros dispositivos se pierde', ['BTC', 'ETH', 'AAPL', 'NVDA', 'SOL'].every(k => st.list.includes(k)), JSON.stringify(st.list));
  ok('…y ahora sí se sella', Number(st.store.ts) > Date.parse(REMOTE.watchlist_updated_at)); }
{ const st = { store: {}, list: ['SOL'] };
  run(st, null, 'no-row');
  ok('cuenta sin fila (vista): se sella la local', Number(st.store.ts) > 0); }
{ const st = { store: { ts: String(Date.parse('2026-11-01T00:00:00Z')) }, list: ['X'] };
  run(st, REMOTE, 'ok-row');
  ok('LWW intacto: remota más nueva gana', JSON.stringify(st.list) === JSON.stringify(REMOTE.watchlist)); }
{ // _touch real: un dispositivo sin sello que no ha visto la remota no se sella al editar.
  const i = app.indexOf('  function _touch() {'); let d = 0, k = app.indexOf('{', i); for (; k < app.length; k++) { if (app[k] === '{') d++; else if (app[k] === '}' && !--d) break; }
  const touchSrc = app.slice(i, k + 1);
  const mkT = (stamp, outcome) => { const store = stamp ? { ts: String(stamp) } : {}; const ctx = { Date, String, parseInt, WATCHLIST_TS_KEY: 'ts', _aurixRemoteLoadOutcome: outcome,
      localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
    ctx._aurixWatchlistTs = () => parseInt(store.ts || '0', 10) || 0; vm.createContext(ctx); vm.runInContext(touchSrc + '; _touch();', ctx); return store.ts; };
  ok('editar sin sello y con la carga fallida: no sella', !mkT(0, 'failed'));
  ok('editar sin sello con la carga en vuelo: no sella', !mkT(0, null));
  ok('editar sin sello tras ver la remota: sella', Number(mkT(0, 'ok-row')) > 0);
  ok('dispositivo ya sellado: sella como siempre (LWW de borrados intacto)', Number(mkT(1000, 'failed')) > 1000); }
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
