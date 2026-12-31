'use strict';
// AURIX-SYNC-UNION-harness — v920 · SYNC-UNION v1: la unión real entre dispositivos (función pura). Ejecuta los
// bytes reales de `_aurixSyncUnion` con dos «dispositivos» simulados. Exigencia del founder: ningún dispositivo
// borra lo de otro; cada movimiento se conserva. Diseño: docs/AURIX-SYNC-UNION-DESIGN.md.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const fnSrc = n => braceSlice(app, app.indexOf('function ' + n + '('));
const c = { Number, String, Math, Map, Set, Array, Object };
vm.createContext(c);
vm.runInContext(['_aurixSyncTxKey', '_aurixSyncNum', '_aurixSyncCanon', '_aurixSyncMergeLists', '_aurixSyncMergeTx', '_aurixSyncInstrumentKey', '_aurixSyncUnion'].map(fnSrc).join('\n') + '; this.U = _aurixSyncUnion;', c);
let pass = 0, fail = 0;
const ok = (n, cond, x) => { if (cond) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-SYNC-UNION — dos dispositivos, nada se pierde\n');
const A = (id, extra = {}) => Object.assign({ id, name: id, symbol: id.toUpperCase(), type: 'stock' }, extra);
const tx = (ts, qty, price, extra = {}) => Object.assign({ type: 'buy', ts, qty, price }, extra);
const H = (id, txs, extra = {}) => Object.assign({ id, asset_id: id, quantity: txs.reduce((s, t) => s + (t.type === 'sell' ? -t.qty : t.qty), 0), costBasis: 0, realizedPnL: 0, transactions: txs }, extra);
const ids = r => r.assets.map(a => a.id).sort().join(',');
const txOf = (r, id) => (r.holdings.find(h => h.asset_id === id) || { transactions: [] }).transactions;

// 1 · A añade X, B añade Y ⇒ los dos ven X+Y (antes: el que tenía más borraba al otro)
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(1, 1, 10)])] }, rem = { assets: [A('y')], holdings: [H('y', [tx(2, 1, 20)])] };
  ok('1 · A añade X y B añade Y ⇒ unión X+Y', ids(c.U(loc, rem)) === 'x,y', ids(c.U(loc, rem))); }
// 2 · El caso real: 12 en local, 7 en el servidor con ids distintos ⇒ 19, nada borrado
{ const mk = (p, n) => Array.from({ length: n }, (_, i) => p + i);
  const loc = { assets: mk('w', 12).map(i => A(i)), holdings: mk('w', 12).map((i, k) => H(i, [tx(100 + k, 1, 1)])) };
  const rem = { assets: mk('m', 7).map(i => A(i)), holdings: mk('m', 7).map((i, k) => H(i, [tx(200 + k, 1, 1)])) };
  ok('2 · 12 locales + 7 del servidor ⇒ 19 (ninguno borrado)', c.U(loc, rem).assets.length === 19); }
// 3 · A borra X, B no lo toca ⇒ X desaparece
{ const loc = { assets: [], holdings: [], deletedAssets: [{ id: 'x', deletedAt: 50 }] }, rem = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 10)])] };
  ok('3 · borrado en A sin tocar en B ⇒ desaparece', ids(c.U(loc, rem)) === ''); }
// 4 · A borra X y B lo edita DESPUÉS ⇒ X permanece
{ const loc = { assets: [], holdings: [], deletedAssets: [{ id: 'x', deletedAt: 50 }] }, rem = { assets: [A('x', { updatedAt: 60 })], holdings: [H('x', [tx(10, 1, 10)])] };
  const r = c.U(loc, rem);
  ok('4 · borrado en A pero editado después en B ⇒ se conserva (y se avisa)', ids(r) === 'x' && r.notes.some(n => n.kind === 'tombstone_lost')); }
// 4b · B compra después del borrado ⇒ permanece
{ const loc = { assets: [], holdings: [], deletedAssets: [{ id: 'x', deletedAt: 50 }] }, rem = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 10), tx(70, 1, 11)])] };
  ok('4b · una compra posterior al borrado lo mantiene', ids(c.U(loc, rem)) === 'x'); }
// 5 · La MISMA operación en los dos lados (misma identidad) ⇒ una sola vez
{ const t = tx(10, 2, 100), loc = { assets: [A('x')], holdings: [H('x', [t])] }, rem = { assets: [A('x')], holdings: [H('x', [Object.assign({}, t)])] };
  ok('5 · la misma operación sincronizada en los dos ⇒ cuenta una vez', txOf(c.U(loc, rem), 'x').length === 1); }
// 6 · Dos compras iguales en momentos distintos ⇒ son DOS (podría ser una DCA real). Re-decidido en la revisión
//     v920: el activo comparte su compra de alta y cada dispositivo añade una igual en su momento.
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(5, 1, 90), tx(10, 1, 100)])] }, rem = { assets: [A('x')], holdings: [H('x', [tx(5, 1, 90), tx(20, 1, 100)])] };
  ok('6 · dos compras iguales en momentos distintos ⇒ se conservan las dos', txOf(c.U(loc, rem), 'x').length === 3); }
// 6c · …también si llevan fecha de ejecución (operación real, no la sintética heredada)
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 100, { execDate: '2026-12-01' })])] }, rem = { assets: [A('x')], holdings: [H('x', [tx(20, 1, 100, { execDate: '2026-12-02' })])] };
  ok('6c · compras reales con fecha de ejecución nunca se funden', txOf(c.U(loc, rem), 'x').length === 2); }
// 7 · Editar el precio de una operación (misma ts) ⇒ gana la edición, sin duplicar
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 105, { editedAt: 90 })])] }, rem = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 100)])] };
  const t = txOf(c.U(loc, rem), 'x');
  ok('7 · editar el precio no duplica y gana la edición', t.length === 1 && t[0].price === 105, JSON.stringify(t)); }
// 7b · El editor antiguo cambia hasta el tipo conservando ts ⇒ sigue siendo UNA operación
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 100, { type: 'sell', editedAt: 5 })])] }, rem = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 100)])] };
  ok('7b · cambiar el tipo conservando el momento ⇒ una operación', txOf(c.U(loc, rem), 'x').length === 1); }
// 8 · Borrar una operación (lápida) ⇒ no resucita
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 1)], { deletedTx: [{ key: '20', deletedAt: 30 }] })] }, rem = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 1), tx(20, 1, 1)])] };
  ok('8 · una operación borrada en A no resucita desde B', txOf(c.U(loc, rem), 'x').length === 1); }
// 8b · …pero si B la editó después del borrado, se conserva
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 1)], { deletedTx: [{ key: '20', deletedAt: 30 }] })] }, rem = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 1), tx(20, 1, 2, { editedAt: 40 })])] };
  ok('8b · una operación editada después de su borrado se conserva', txOf(c.U(loc, rem), 'x').length === 2); }
// 9b · La MISMA ocurrencia periódica confirmada por separado en dos dispositivos (horas distintas) ⇒ una vez
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 100, { rec: 'r1|2026-12-01' })])] }, rem = { assets: [A('x')], holdings: [H('x', [tx(30, 1, 101, { rec: 'r1|2026-12-01' })])] };
  ok('9b · la misma aportación confirmada en dos dispositivos ⇒ una sola (la cantidad no se duplica)', txOf(c.U(loc, rem), 'x').length === 1); }
// 9 · Aportación periódica confirmada en los dos (misma ts y rec) ⇒ una vez
{ const t = tx(10, 1, 100, { rec: 'r1' }), loc = { assets: [A('x')], holdings: [H('x', [t])] }, rem = { assets: [A('x')], holdings: [H('x', [Object.assign({}, t)])] };
  ok('9 · la misma aportación periódica en los dos ⇒ una vez', txOf(c.U(loc, rem), 'x').length === 1); }
// 10 · Mismo instrumento con dos ids ⇒ NO se funde: se avisa «posible duplicado»
{ const loc = { assets: [A('b1', { type: 'crypto', coinId: 'bitcoin' })], holdings: [H('b1', [tx(10, 0.1, 40000)])] }, rem = { assets: [A('b2', { type: 'crypto', coinId: 'bitcoin' })], holdings: [H('b2', [tx(20, 0.2, 40000)])] };
  const r = c.U(loc, rem);
  ok('10 · mismo instrumento con dos ids ⇒ se conservan los dos y se avisa', r.assets.length === 2 && r.notes.some(n => n.kind === 'possible_duplicate')); }
// 11 · Cifras: si la unión coincide con un lado, sus cifras valen; si mezcla, se marca para recalcular
// (paso 4) con las mismas operaciones en los dos lados, las cifras son las del lado editado más tarde.
{ const rem = { assets: [A('x', { updatedAt: 5 })], holdings: [H('x', [tx(10, 1, 100)], { costBasis: 100, realizedPnL: 7 })] }, loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 100)])] };
  const r = c.U(loc, rem); const h = r.holdings[0];
  ok('11 · mismas operaciones ⇒ las cifras del lado editado más tarde (realizado incluido), sin recalcular', !h._needsRecompute && h.realizedPnL === 7);
  const r2 = c.U({ assets: [A('x')], holdings: [H('x', [tx(30, 1, 120)])] }, rem);
  ok('11b · unión que mezcla operaciones ⇒ marcada para recalcular (nunca se suman cifras)', r2.holdings[0]._needsRecompute === true && r2.holdings[0].transactions.length === 2); }
// 12 · Catálogo: gana el lado editado más tarde; a igualdad, el servidor
{ const loc = { assets: [A('x', { name: 'Local', updatedAt: 9 })], holdings: [H('x', [tx(1, 1, 1)])] }, rem = { assets: [A('x', { name: 'Servidor', updatedAt: 5 })], holdings: [H('x', [tx(1, 1, 1)])] };
  ok('12 · el nombre editado más tarde gana', c.U(loc, rem).assets[0].name === 'Local');
  // Re-decidido (paso 4): sin sellos gana el dispositivo que GUARDA — es el que acaba de editar. Un dispositivo
  // atrasado no gana a una edición sellada en otro (12c).
  ok('12b · sin sellos, gana el dispositivo que guarda (la edición recién hecha)', c.U({ assets: [A('x', { name: 'L' })], holdings: [] }, { assets: [A('x', { name: 'S' })], holdings: [] }).assets[0].name === 'L');
  ok('12c · una edición sellada en otro dispositivo gana a uno atrasado sin sello', c.U({ assets: [A('x', { name: 'Viejo' })], holdings: [] }, { assets: [A('x', { name: 'Nuevo', updatedAt: 50 })], holdings: [] }).assets[0].name === 'Nuevo'); }
// 16 · Inmueble editado SIN operación (valor = la edición): no se pierde al unir
{ const re = (q, extra = {}) => ({ assets: [A('re', Object.assign({ type: 'real_estate' }, extra))], holdings: [H('re', [tx(1, 100000, 1)], Object.assign({ quantity: q, costBasis: q }, extra))] });
  const r = c.U(re(250000, { updatedAt: 90 }), re(200000, { updatedAt: 10 }));
  ok('16 · el valor editado de un inmueble (sin operación) se conserva', r.holdings[0].quantity === 250000 && !r.holdings[0]._needsRecompute, JSON.stringify(r.holdings[0]));
  const r2 = c.U(re(200000), re(260000, { updatedAt: 99 }));
  ok('16b · …y si se editó después en el otro dispositivo, gana esa edición', r2.holdings[0].quantity === 260000); }
// 13 · Lápidas: la unión conserva la más reciente de cada id
{ const r = c.U({ assets: [], holdings: [], deletedAssets: [{ id: 'z', deletedAt: 5 }] }, { assets: [], holdings: [], deletedAssets: [{ id: 'z', deletedAt: 9 }] });
  ok('13 · las lápidas se unen (la más reciente)', r.deletedAssets.length === 1 && r.deletedAssets[0].deletedAt === 9); }
// 14 · Pura: no toca las entradas
{ const loc = { assets: [A('x')], holdings: [H('x', [tx(10, 1, 1)])] }, snap = JSON.stringify(loc); c.U(loc, { assets: [A('y')], holdings: [H('y', [tx(2, 1, 1)])] });
  ok('14 · no modifica las entradas (pura)', JSON.stringify(loc) === snap); }
// 16c · Compra sintética heredada YA divergente (migrada antes de v920 con horas distintas) ⇒ una sola
{ const s1 = { type: 'buy', qty: 3, price: 100, ts: 1700000000000, pv: 2, pvPrice: 100 }, s2 = Object.assign({}, s1, { ts: 1700000999000 });
  const r = c.U({ assets: [A('x')], holdings: [H('x', [s1])] }, { assets: [A('x')], holdings: [H('x', [s2])] });
  ok('16c · compra heredada migrada por separado antes de v920 ⇒ UNA (se conserva la del servidor)', txOf(r, 'x').length === 1 && txOf(r, 'x')[0].ts === s2.ts && r.notes.some(n => n.kind === 'legacy_opening_collapsed')); }
// 16d · …pero si una de las dos compras tiene lápida, no se funde (no se pierde la compra real que quedó)
{ const s1 = { type: 'buy', qty: 3, price: 100, ts: 1000 }, s2 = { type: 'buy', qty: 3, price: 100, ts: 2000 };
  const r = c.U({ assets: [A('x')], holdings: [H('x', [s2], { deletedTx: [{ key: '1000', deletedAt: 1500 }] })] }, { assets: [A('x')], holdings: [H('x', [s1])] });
  ok('16d · con una lápida de por medio no se funde: queda la compra nueva', txOf(r, 'x').length === 1 && txOf(r, 'x')[0].ts === 2000, JSON.stringify(txOf(r, 'x'))); }
// 16b · Activo heredado (sin operaciones) migrado en DOS dispositivos ⇒ una sola compra, cantidad intacta
{ const ctx = { Date, Number, Math, _AURIX_TX_PRICE_CONTRACT: 2, _getLegacyAvgPrice: a => a.costBasis / a.qty };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('migrateLegacyAssetToTransactions') + '; this.M = migrateLegacyAssetToTransactions;', ctx);
  const leg = () => ({ id: 'x', qty: 3, costBasis: 300, price: 120 });
  const a1 = leg(), a2 = leg(); ctx.M(a1); const t0 = Date.now(); while (Date.now() === t0) {} ctx.M(a2);
  const r = c.U({ assets: [A('x')], holdings: [H('x', a1.transactions)] }, { assets: [A('x')], holdings: [H('x', a2.transactions)] });
  const t = txOf(r, 'x');
  ok('16b · activo heredado migrado en dos dispositivos ⇒ UNA compra (cantidad no se duplica)', t.length === 1 && t[0].qty === 3 && t[0].ts < Date.UTC(2021, 0, 1), JSON.stringify(t)); }
ok('15 · conectada por la única ruta de preparación (paso 4)', /const u = _aurixSyncUnion\(localModel, remoteModel\);/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
