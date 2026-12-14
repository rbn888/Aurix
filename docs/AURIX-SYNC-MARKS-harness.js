'use strict';
// AURIX-SYNC-MARKS-harness — v920 · SYNC-UNION v1 paso 2: las marcas que la unión necesita, sólo AÑADIDAS.
// Una operación editada lleva «editado en»; una operación borrada deja su lápida en la posición; un activo
// borrado deja su lápida por cuenta. Los conversores las llevan de ida y vuelta.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const fnSrc = n => braceSlice(app, app.indexOf('function ' + n + '('));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-SYNC-MARKS\n');
const store = {};
const c = { Number, String, Math, Date, JSON, Array, Object, currentUser: { id: 'u1' },
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } };
vm.createContext(c);
vm.runInContext(["const _AURIX_TOMB_KEY = 'aurix_deleted_assets_v1';", fnSrc('_aurixTombKey'), fnSrc('_aurixReadAssetTombs'), fnSrc('_aurixRecordAssetTombstone'), fnSrc('_aurixSyncTxKey'), fnSrc('_aurixRecordTxTombstone')].join('\n') + '; this.RA = _aurixRecordAssetTombstone; this.RT = _aurixRecordTxTombstone; this.READ = _aurixReadAssetTombs;', c);
c.RA('a1', 100); c.RA('a1', 200); c.RA('a2', 150);
ok('lápida de activo por CUENTA, una por id (la última)', c.READ().length === 2 && c.READ().find(d => d.id === 'a1').deletedAt === 200 && 'aurix_deleted_assets_v1_u1' in store);
c.currentUser = { id: 'u2' };
ok('otra cuenta no ve las lápidas de la anterior', c.READ().length === 0);
const asset = { transactions: [{ ts: 10, type: 'buy' }] }; c.RT(asset, asset.transactions[0], 50);
ok('lápida de operación dentro de su activo', Array.isArray(asset.deletedTx) && asset.deletedTx[0].key === '10' && asset.deletedTx[0].deletedAt === 50);
ok('borrar una operación deja su lápida (los dos caminos)', (app.match(/_aurixRecordTxTombstone\(asset, asset\.transactions\[(i|idx)\]\)/g) || []).length === 2);
ok('borrar un activo deja su lápida (los tres caminos)', (app.match(/_aurixRecordAssetTombstone\((delId|id)\)/g) || []).length === 3);
ok('editar el precio marca «editado en»', /tx\.editedAt = Date\.now\(\);/.test(fnSrc('_aurixEditTxPrice')));
ok('los conversores llevan las lápidas de operación de ida y vuelta', /deletedTx: a\.deletedTx/.test(fnSrc('convertToNewModel')) && /deletedTx: h\.deletedTx/.test(fnSrc('convertFromNewToFlat')));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
