'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-A16-LEDGER-harness — Intervención 16 · una compra es UNA cosa: lote + flujo, o ninguno
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: el alta manual por ISIN sobre una fila YA existente apunta su lote (transactions) además del flujo
// (_ledgerTrade). Antes sólo anotaba el flujo: el render siguiente (syncQtyFromTransactions) devolvía la cantidad a
// la suma de lotes, la compra desaparecía y el flujo quedaba descuadrado. Con [cerrada 0 + abierta 10] del mismo
// ISIN, la compra va a la abierta y la cerrada no cambia. Ejecuta el `submit` REAL del alta y la secuencia REAL del
// render (migrate → sanitize → syncQty → syncCost); registra saldos, lotes y flujos antes, después, tras recargar
// (ida y vuelta por JSON) y tras un segundo intento. Datos FICTICIOS.
//   node docs/AURIX-A16-LEDGER-harness.js                    (app.js de esta rama)
//   AURIX_APP=/ruta/a/app.js node docs/AURIX-A16-LEDGER-harness.js   (otro app.js: la base, para verlo en rojo)
const fs = require('fs'), vm = require('vm'), path = require('path');
const APP = process.env.AURIX_APP || path.join(__dirname, '..', 'app.js');
const app = fs.readFileSync(APP, 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }

let pass = 0, fail = 0; const TABLE = [];
function ok(n, c, extra) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } }

const iSub = app.indexOf("assetForm.addEventListener('submit', e => {");
const SUBMIT = braceSlice(app, iSub) + ');';
const m = app.match(/const _AURIX_TX_PRICE_CONTRACT = (\d+);/);

function tab() {
  const ctx = { Number, Math, Object, Array, Date, JSON, String, isNaN, console };
  vm.createContext(ctx);
  vm.runInContext(`
    const _AURIX_TX_PRICE_CONTRACT = ${m ? m[1] : 'undefined'}; const OZ_TO_G = 31.1034768; const _PURITY_TABLE = {24:1,22:0.9167,21:0.875,18:0.75,14:0.5833,10:0.4167,9:0.375};
    var assets = [], FLOWS = [], STORE = null, OPEN = true, HANDLER = null, CLOCK = Date.UTC(2026, 11, 29, 12);
    var FIELDS = { isinInput: { value: '' }, manualName: { value: '' }, assetQty: { value: '' }, manualPrice: { value: '' } };
    var document = { getElementById: id => FIELDS[id] || null };
    var modalOverlay = { classList: { contains: () => OPEN } };
    var assetForm = { addEventListener: (t, fn) => { if (t === 'submit') HANDLER = fn; } };
    var qtyInput = FIELDS.assetQty;
    var isManualMode = true, isRealEstateMode = false, selectedDbAsset = null;
    var manualAssetType = 'stock', manualCurrency = 'USD', manualPendingSymbol = null, manualPendingCoinId = null;
    function _aurixReadNumberInput(el) { const n = Number(String(el && el.value || '').replace(',', '.')); return el && el.value !== '' ? n : NaN; }
    function _aurixNumTooLong() { return false; } function _aurixNumAmbiguityGate() { return true; } function _aurixNumSubmitReject() {}
    function _wlReadLocationForm() { return null; }
    function _ledgerTrade(a, side, qty, px, ts) { FLOWS.push({ id: a && a.id, side, qty, px }); }
    function renderPipe() { assets.forEach(a => { migrateLegacyAssetToTransactions(a); sanitizeTransactionPrices(a); syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); }); }
    function save() { STORE = JSON.stringify({ assets, FLOWS }); }
    function render() { renderPipe(); }
    function closeModal() { OPEN = false; }
    function _flashAssetCard() {} function _flashCategoryCard() {} function onPortfolioChange() {}
    Date.now = () => ++CLOCK;
  `, ctx);
  ['_goldPurity', '_goldGrams', 'isClosedAsset', '_aurixLegacyClippedPrice', 'sanitizeTransactionPrices', '_aurixAvgCostReplay',
   'syncCostBasisFromTransactions', 'syncQtyFromTransactions', 'migrateLegacyAssetToTransactions', '_reactivatePosition']
    .forEach(fn => vm.runInContext(fnSrc(fn), ctx));
  if (app.indexOf('function _aurixFindForBuy(') >= 0) vm.runInContext(fnSrc('_aurixFindForBuy'), ctx);
  vm.runInContext(SUBMIT, ctx);
  const R = s => vm.runInContext(s, ctx);
  return {
    R,
    seed: rows => { R('assets = ' + JSON.stringify(rows) + '; renderPipe(); save();'); },
    // Alta manual por ISIN tal como la deja la hoja: campos rellenos y modal abierto; un envío.
    add: (isin, qty, px) => { R(`FIELDS.isinInput.value = ${JSON.stringify(isin)}; FIELDS.manualName.value = 'Empresa Ficticia'; FIELDS.assetQty.value = ${JSON.stringify(String(qty))}; FIELDS.manualPrice.value = ${JSON.stringify(String(px))}; HANDLER({ preventDefault() {} });`); },
    reopen: () => R('OPEN = true'),
    snap: () => JSON.parse(R(`JSON.stringify({ pos: assets.map(a => ({ id: a.id, qty: a.qty, cost: +(+a.costBasis).toFixed(6), lots: (a.transactions || []).length, st: a.lifecycleStatus || 'active' })), flows: FLOWS.map(f => f.id + ':' + f.qty) })`)),
    reload: () => { R('(() => { const s = JSON.parse(STORE); assets = s.assets; FLOWS = s.FLOWS; renderPipe(); })()'); },
  };
}
const ISIN = 'US00FICT0003';
const base = { name: 'Empresa Ficticia', ticker: 'EFX', type: 'stock', isin: ISIN, marketSymbol: 'EFX', assetCurrency: 'USD', price: 200 };
const D = Date.UTC(2026, 0, 10);
const row = (id, o) => Object.assign({ id }, base, o);
const lotQty = p => p ? p.qty : null;
// Cada flujo de compra de una fila tiene su lote: lotes nuevos == flujos nuevos, por fila.
function coherent(before, after) {
  return after.pos.every(p => { const b = before.pos.find(x => x.id === p.id); const newLots = p.lots - (b ? b.lots : 0); const newFlows = after.flows.filter(f => f.startsWith(p.id + ':')).length - before.flows.filter(f => f.startsWith(p.id + ':')).length; return newLots === newFlows; });
}
function record(caso, b, a, r, s) { TABLE.push({ caso, antes: b, despues: a, recarga: r, segundo: s }); }
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('AURIX-A16-LEDGER · ' + path.relative(process.cwd(), APP) + '\n');
ok('0 · el alta (submit) y el contrato de precio existen en app.js', iSub > 0 && !!m);

console.log('M1 · alta manual por ISIN de 5 sobre una fila ABIERTA de 10 (con su lote)');
{ const T = tab();
  T.seed([row('abierta', { qty: 10, costBasis: 1800, transactions: [{ type: 'buy', qty: 10, price: 180, ts: D, pv: 2, pvPrice: 180 }] })]);
  const b = T.snap(); T.add(ISIN, 5, 200); const a = T.snap(); T.reload(); const r = T.snap(); T.add(ISIN, 5, 200); const s = T.snap();
  record('M1 abierta 10 + 5', b, a, r, s);
  const p = a.pos[0];
  ok('M1a · 15 unidades, 2 lotes y coste 2.800 tras el render', p.qty === 15 && p.lots === 2 && p.cost === 2800, JSON.stringify(p));
  ok('M1b · un flujo y un lote nuevos: la compra es UNA cosa coherente', a.flows.length === 1 && coherent(b, a), JSON.stringify(a.flows));
  ok('M1c · tras recargar, el mismo estado', eq(r, a), JSON.stringify(r));
  ok('M1d · segundo intento con la hoja ya cerrada: no escribe otra vez', eq(s, a), JSON.stringify(s)); }

console.log('M2 · [cerrada 0 + abierta 10] del mismo ISIN y alta manual de 5');
{ const T = tab();
  const cerrada = row('cerrada', { qty: 0, costBasis: 0, lifecycleStatus: 'closed', closedAt: D + 864e5, realizedPnL: 40,
    transactions: [{ type: 'buy', qty: 2, price: 150, ts: D, pv: 2, pvPrice: 150 }, { type: 'sell', qty: 2, price: 170, ts: D + 864e5, pv: 2, pvPrice: 170 }] });
  T.seed([cerrada, row('abierta', { qty: 10, costBasis: 1800, transactions: [{ type: 'buy', qty: 10, price: 180, ts: D + 2 * 864e5, pv: 2, pvPrice: 180 }] })]);
  const before = T.R("JSON.stringify(assets.find(a => a.id === 'cerrada'))");
  const b = T.snap(); T.add(ISIN, 5, 200); const a = T.snap(); T.reload(); const r = T.snap(); T.add(ISIN, 5, 200); const s = T.snap();
  record('M2 cerrada 0 + abierta 10 + 5', b, a, r, s);
  ok('M2a · la cerrada no cambia: historia, lotes, estado y ningún flujo', T.R("JSON.stringify(assets.find(a => a.id === 'cerrada'))") === before && !a.flows.some(f => f.startsWith('cerrada:')), JSON.stringify(a));
  ok('M2b · la abierta pasa a 15 con 2 lotes y sigue habiendo UNA abierta', lotQty(a.pos.find(x => x.id === 'abierta')) === 15 && a.pos.find(x => x.id === 'abierta').lots === 2 && a.pos.filter(x => x.st !== 'closed' && x.qty > 0).length === 1, JSON.stringify(a.pos));
  ok('M2c · flujos y lotes cuadran por fila', a.flows.length === 1 && coherent(b, a), JSON.stringify(a.flows));
  ok('M2d · tras recargar y en un segundo intento, el mismo estado', eq(r, a) && eq(s, a), JSON.stringify([r, s])); }

console.log('M3 · fila heredada SIN lotes (sólo cantidad y coste) y alta manual de 5');
{ const T = tab();
  T.R(`assets = [${JSON.stringify(row('heredada', { qty: 10, costBasis: 1800 }))}]; save();`);
  const b = T.snap(); T.add(ISIN, 5, 200); const a = T.snap(); T.reload(); const r = T.snap();
  record('M3 heredada 10 (sin lotes) + 5', b, a, r, null);
  ok('M3a · conserva lo que tenía: 15 y coste 2.800 (la compra no pisa la cantidad heredada)', a.pos[0].qty === 15 && a.pos[0].cost === 2800, JSON.stringify(a.pos[0]));
  ok('M3b · tras recargar, el mismo estado', eq(r, a), JSON.stringify(r)); }

console.log('M4 · ISIN que no tienes: fila nueva (sin cambios de comportamiento)');
{ const T = tab();
  T.seed([]); const b = T.snap(); T.add(ISIN, 5, 200); const a = T.snap(); T.reload(); const r = T.snap();
  record('M4 nueva 5', b, a, r, null);
  ok('M4a · una fila de 5, un lote, coste 1.000 y un flujo', a.pos.length === 1 && a.pos[0].qty === 5 && a.pos[0].lots === 1 && a.pos[0].cost === 1000 && a.flows.length === 1, JSON.stringify(a));
  ok('M4b · tras recargar, el mismo estado', eq(r, a)); }

console.log('\nTabla (qty · coste · lotes por fila; flujos id:cantidad)');
const fmt = s => s ? s.pos.map(p => `${p.id}[${p.st === 'closed' ? 'cerrada' : 'abierta'}] ${p.qty} · ${p.cost} · ${p.lots}L`).join(' | ') + ' ‖ flujos ' + (s.flows.join(',') || '—') : '—';
TABLE.forEach(x => console.log(`  ${x.caso}\n    antes:    ${fmt(x.antes)}\n    después:  ${fmt(x.despues)}\n    recarga:  ${fmt(x.recarga)}\n    2.º:      ${fmt(x.segundo)}`));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exitCode = 1;
