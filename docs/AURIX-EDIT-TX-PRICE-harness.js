'use strict';
// AURIX-EDIT-TX-PRICE-harness — v887
// CONTRATO (consulta previa de la revisión financiera, informe 05-12 A3): «Ver transacciones» permite editar
// SÓLO el precio de una operación. Conserva todos sus campos, congela la base de su flujo (`mkt`), se localiza
// por (ts, tipo), ajusta el realizado por diferencia con la MISMA repetición que el coste, respeta la barrera
// de persistencia y rechaza liquidez, inmueble, posición cerrada, asiento de apertura y casos ambiguos.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-EDIT-TX-PRICE — v887\n');
const grab = n => app.slice(app.indexOf(n), app.indexOf(';', app.indexOf(n)) + 1);
const log = { saves: [], journal: [] };
const cx = { Number, Math, String, Object, Array, assets: [], __ready: true, __log: log };
vm.createContext(cx);
vm.runInContext([grab('const OZ_TO_G ='), grab('const _PURITY_TABLE ='), grab('const _AURIX_TX_PRICE_CONTRACT ='),
  fnSrc('_goldPurity'), fnSrc('_goldGrams'), fnSrc('isClosedAsset'), fnSrc('_aurixAvgCostReplay'), fnSrc('syncCostBasisFromTransactions'), fnSrc('_aurixEditTxPrice'),
  'function _aurixPersistenceReady(){ return __ready; }', 'function save(c){ __log.saves.push(c); }', 'function render(){}', 'function onPortfolioChange(){}',
  'function _aurixJournalAppend(t, id, p){ __log.journal.push({ t, id, p }); }'].join('\n'), cx);
const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-9);
const mk = () => ({ id: 'a1', ticker: 'X', type: 'stock', qty: 5, price: 200, realizedPnL: 500,
  transactions: [{ type: 'buy', qty: 10, price: 100, ts: 1, rec: 'r1', execDate: '2026-01-01', flowId: 'f1', extra: 'keep' },
                 { type: 'sell', qty: 5, price: 200, ts: 2, mkt: 200 }] });
let a = mk(); cx.assets = [a]; cx.syncCostBasisFromTransactions(a);
ok('0 · punto de partida: coste 500, realizado 500 (10 a 100, vender 5 a 200)', near(a.costBasis, 500) && a.realizedPnL === 500);
let r = cx._aurixEditTxPrice('a1', 1, 'buy', 120);
ok('1 · editar la compra a 120: ok', r.ok === true, r);
ok('2 · coste 600 y realizado 400 (coste medio; el realizado por diferencia: −100)', near(a.costBasis, 600) && near(a.realizedPnL, 400), { c: a.costBasis, r: a.realizedPnL });
const t0 = a.transactions[0];
ok('3 · conserva TODOS los campos de la operación', t0.rec === 'r1' && t0.execDate === '2026-01-01' && t0.flowId === 'f1' && t0.extra === 'keep' && t0.qty === 10 && t0.ts === 1 && t0.type === 'buy');
ok('4 · congela la base de su flujo: `mkt` = precio anterior (100), así el ledger no cambia', t0.mkt === 100 && t0.price === 120 && t0.pvPrice === 120 && t0.pv === 2);
ok('5 · una segunda edición NO re-congela `mkt` (sigue en la base original)', cx._aurixEditTxPrice('a1', 1, 'buy', 130).ok && t0.mkt === 100);
ok('6 · guarda como edición (contexto canónico) y lo deja en el diario con antes/después', log.saves.every(c => c === 'edit-transaction') && log.journal.length === 2 && log.journal[1].p.before === 120 && log.journal[1].p.after === 130 && log.journal[1].t === 'edit_transaction');
ok('7 · editar el precio de una VENTA mueve el realizado, no el coste', (() => { a = mk(); cx.assets = [a]; cx.syncCostBasisFromTransactions(a); const c0 = a.costBasis;
  const res = cx._aurixEditTxPrice('a1', 2, 'sell', 250); return res.ok && near(a.costBasis, c0) && near(a.realizedPnL, 750) && a.transactions[1].mkt === 200; })());
ok('8 · la cantidad y el valor de la posición no cambian', a.qty === 5 && a.price === 200 && a.transactions[1].qty === 5);
// Rechazos
const rej = (name, setup, args, reason) => { const x = setup(); cx.assets = [x]; const snap = JSON.stringify(x); const res = cx._aurixEditTxPrice(...args);
  ok(name, res.ok === false && res.reason === reason && JSON.stringify(x) === snap, res); };
rej('9 · barrera de persistencia cerrada: no escribe nada', () => { cx.__ready = false; return mk(); }, ['a1', 1, 'buy', 120], 'not_ready'); cx.__ready = true;
rej('10 · liquidez: no (su dueño es aurixCashOperation)', () => Object.assign(mk(), { type: 'cash' }), ['a1', 1, 'buy', 120], 'not_editable');
rej('11 · inmueble: no', () => Object.assign(mk(), { type: 'real_estate' }), ['a1', 1, 'buy', 120], 'not_editable');
rej('12 · posición cerrada: sólo lectura', () => Object.assign(mk(), { lifecycleStatus: 'closed' }), ['a1', 1, 'buy', 120], 'not_editable');
rej('13 · asiento de apertura: no', () => { const x = mk(); x.transactions[0].opening = true; return x; }, ['a1', 1, 'buy', 120], 'not_editable');
rej('14 · precio 0, negativo o no numérico: no', () => mk(), ['a1', 1, 'buy', 0], 'bad_price');
rej('15 · dos operaciones con la misma fecha y tipo: ambiguo, no se adivina', () => { const x = mk(); x.transactions.push({ type: 'buy', qty: 1, price: 1, ts: 1 }); return x; }, ['a1', 1, 'buy', 120], 'ambiguous');
rej('16 · operación inexistente', () => mk(), ['a1', 99, 'buy', 120], 'no_tx');
rej('17 · venta pendiente (repetición no exacta): no se edita', () => { const x = mk(); x.transactions = [{ type: 'sell', qty: 5, price: 200, ts: 1 }, { type: 'buy', qty: 10, price: 100, ts: 2 }]; return x; }, ['a1', 2, 'buy', 120], 'not_reconstructible');
rej('17b · operación guardada con precio 0 (venta sin cotización): no se edita (inflaría el realizado y fabricaría un flujo)', () => { const x = mk(); x.transactions[1].price = 0; delete x.transactions[1].mkt; x.realizedPnL = 0; return x; }, ['a1', 2, 'sell', 120], 'not_editable');
// El ledger deriva el flujo de `mkt` antes que de `price` (por eso congelar `mkt` deja la aportación intacta).
ok('18 · el backfill del ledger valora con `mkt` antes que con `price`', /const _txPx = \(Number\.isFinite\(Number\(tx\.mkt\)\) && Number\(tx\.mkt\) > 0\) \? Number\(tx\.mkt\) : Number\(tx\.price\);/.test(app));
// UI: sólo el precio
const wire = app.slice(app.indexOf('// v887 · editar el precio de una operación, en la propia fila.'), app.indexOf("document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closeAssetManage(); });"));
ok('19 · el editor tiene UN solo campo (precio): ni cantidad, ni tipo, ni fecha', (wire.match(/<input /g) || []).length === 1 && !/txTypeHidden|txQtyInput|type="date"|data-txtype/.test(wire));
ok('20 · la fila sólo ofrece «Editar precio» donde se puede', /const _txEditable = _txTy !== 'cash' && _txTy !== 'real_estate' && !isClosedAsset\(a\);/.test(app) && /const _editable = _txEditable && tx\.opening !== true && Number\.isFinite\(Number\(tx\.ts\)\) && Number\(tx\.price\) > 0;/.test(app));
ok('21 · textos en los dos idiomas', /mngTxEditPrice:           'Editar precio'/.test(app) && /mngTxEditPrice:           'Edit price'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
