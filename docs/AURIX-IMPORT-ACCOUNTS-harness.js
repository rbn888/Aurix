'use strict';
// AURIX-IMPORT-ACCOUNTS-harness — CUENTAS DE ORIGEN en la importación: actualizar un saldo, sumar una cuenta, una
// operación nueva o un traspaso, con trazabilidad (cuenta, archivo, modo) y REVERSIÓN EXACTA. Base: la sonda TRUST.
// Importador REAL (del parser al alta), cierre y coste medio REALES; buscador, cotizaciones y almacén simulados.
// Conciliación contable en cada caso: cantidad = Σ saldos por cuenta = Σ compras − Σ ventas; un flujo por lote de
// compra o venta; un traspaso no mueve capital; recargar y un segundo intento no cambian nada; deshacer vuelve exacto.
// ---- cabecera heredada de AURIX-IMPORT-TRUST-harness ----
// Reproduce los 11 casos sintéticos del encargo con datos FICTICIOS contra el importador REAL de app.js (todo el
// bloque, del parser al alta), con el buscador, las cotizaciones y el almacén simulados. Para cada caso registra
// saldos, coste, lotes (transacciones) y flujos (_ledgerTrade) antes y después, tras recargar (ida y vuelta por
// JSON) y tras un segundo intento. Un descuadre ⇒ ✗.
//   node docs/AURIX-IMPORT-TRUST-harness.js                 (app.js de esta rama)
//   AURIX_APP=/ruta/a/app.js node docs/AURIX-IMPORT-TRUST-harness.js   (otro importador: main, a15…)
const fs = require('fs'), vm = require('vm'), path = require('path');
const APP = process.env.AURIX_APP || path.join(__dirname, '..', 'app.js');
const app = fs.readFileSync(APP, 'utf8');
globalThis.__APP = app;
const i0 = app.indexOf('const _IMP_MAX_BYTES'), iC = app.indexOf('function _impCommit()');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
// Ciclo de vida REAL de las posiciones (cerrada/abierta y a cuál va una compra), si existe en este app.js:
// sustituye a los stubs de abajo (la última declaración gana).
const life = ['isClosedAsset', '_reactivatePosition', '_aurixFindForBuy', '_aurixAssetClass', '_aurixTickerKey', '_aurixSameAssetIdentity', '_closePosition', '_aurixTxNativeAmount', '_aurixAvgCostReplay', 'syncQtyFromTransactions', 'syncCostBasisFromTransactions', '_aurixSyncTxKey', '_aurixRecordTxTombstone'].map(n => { const i = app.indexOf('function ' + n + '('); return i < 0 ? '' : braceSlice(app, i); }).join('\n');
const block = app.slice(i0, iC) + braceSlice(app, iC) + '\n' + life;
// Textos reales en español (bloque ES: primera aparición de cada clave imp_*).
const esEnd = app.indexOf("imp_tpl_header", app.indexOf("imp_tpl_header") + 10);
const dict = {}; app.slice(0, esEnd).split('\n').forEach(l => { const m = /^\s{4}(imp_\w+):\s+(.*),\s*$/.exec(l); if (m && !(m[1] in dict)) dict[m[1]] = m[2]; });
const dictSrc = '({' + Object.entries(dict).map(([k, v]) => k + ': ' + v).join(',\n') + '})';

let pass = 0, fail = 0; const matrix = [];
function ok(caso, n, c, x) { (c ? pass++ : fail++); matrix.push({ caso, n, ok: !!c }); console.log('  ' + (c ? '✓' : '✗') + ' ' + n + (!c && x ? '  →  ' + x : '')); }

// Catálogo ficticio: el mismo símbolo puede tener dos clases (acumulación / distribución).
const CATALOG = [
  { name: 'Fondo Mundial Acc (ficticio)', ticker: 'FMA', type: 'etf', isin: 'IE00FICT0001', marketSymbol: 'FMA.DE', px: 100, ccy: 'EUR' },
  { name: 'Fondo Mundial Dist (ficticio)', ticker: 'FMD', type: 'etf', isin: 'IE00FICT0002', marketSymbol: 'FMD.DE', px: 90, ccy: 'EUR' },
  { name: 'Empresa Ficticia', ticker: 'EFX', type: 'stock', isin: 'US00FICT0003', marketSymbol: 'EFX', px: 50, ccy: 'USD' },
  { name: 'Empresa Ficticia EU', ticker: 'EFX', type: 'stock', isin: 'DE00FICT0004', marketSymbol: 'EFX.DE', px: 45, ccy: 'EUR' },
  // A22 · el mismo símbolo en dos mercados (EUR y USD), sin ISIN.
  { name: 'Fondo ficticio', ticker: 'ETF-1', type: 'etf', marketSymbol: 'ETF-1', px: 100, ccy: 'EUR' },
  { name: 'Fondo ficticio', ticker: 'ETF-1', type: 'etf', marketSymbol: 'ETF-1.US', px: 110, ccy: 'USD' },
  { name: 'Moneda Ficticia', ticker: 'MFC', type: 'crypto', coinId: 'moneda-ficticia', px: 20000, ccy: 'USD' },
];
function tab() {
  const cx = { console, TextDecoder, Math, Number, String, JSON, Date, Map, Set, Object, Array, Promise, Error, Event: function () {}, setTimeout, Response: undefined, CATALOG: JSON.parse(JSON.stringify(CATALOG)) };
  vm.createContext(cx);
  vm.runInContext(`
    var DICT = ${dictSrc};
    var lang = 'es', baseCurrency = 'EUR', assets = [], LEDGER = [], TOASTS = [], STORE = null, READY = true, NET = true, _AURIX_TX_PRICE_CONTRACT = 2;
    var _AURIX_FX_PAIRS = { USD: 1 };
    function t(k) { return k in DICT ? DICT[k] : k; }
    function escHtml(s) { return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function _aurixIsIsin(s) { return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(String(s || '').toUpperCase().trim()); }
    function _aurixValidExecDate(v) { return /^\\d{4}-\\d{2}-\\d{2}$/.test(v) && v <= '2026-12-31' ? v : null; }
    function _aurixFxLiveBetween() { return true; }
    function _aurixFxRate(c) { return c === 'USD' ? 1.1 : 0; }
    function toBase(v, c) { return c === 'USD' ? v / 1.1 : v; }
    function _aurixTickerKey(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
    function _aurixAssetClass(ty) { return ty; }
    function _aurixSameAssetIdentity(a, b) { if (a.isin && b.isin) return a.isin === b.isin; if (a.coinId || b.coinId) return a.coinId === b.coinId; return _aurixTickerKey(a.ticker) === _aurixTickerKey(b.ticker) && (a.assetCurrency || '') === (b.assetCurrency || ''); }
    async function searchAllAssets(q) {
      if (!NET) throw new Error('net');
      const k = String(q).toUpperCase();
      return CATALOG.filter(c => c.isin === k || c.ticker === k || c.name.toUpperCase() === k).map(c => Object.assign({}, c));
    }
    async function fetchLivePrices(ids) { const o = {}; ids.forEach(id => { const c = CATALOG.find(x => x.coinId === id); if (c) o[id] = { usd: c.px }; }); return o; }
    async function resolveSymbolQuote(sym) { const c = CATALOG.find(x => x.marketSymbol === sym); return c ? { price: c.px, currency: c.ccy } : null; }
    async function _yahooFundSymbolByISIN() { return null; }
    function _assetIconHtml() { return ''; }
    function getDisplayName(e) { return e && e.name; }
    function _aurixPersistenceReady() { return READY; }
    function _aurixShowToast(m, o) { TOASTS.push(String(m)); }
    function _aurixFxRefresh() {}
    function _reactivatePosition() {}
    function assetNativeValue(a) { return a.qty * a.price; }
    function _ledgerTrade(a, side, qty, px, ts) { const kind = side === 'sell' ? 'asset_remove' : 'asset_add'; LEDGER.push({ id: kind + ':' + a.id + ':' + ts, kind, ts, assetId: a.id, side, qty, px }); }
    function _aurixLoadCapitalFlowsRaw() { return LEDGER; }
    function _aurixRevokeFlow(id) { const f = LEDGER.find(x => x.id === id); if (f && !f.deletedAt) { f.deletedAt = 1; f.revision = (f.revision || 1) + 1; } }
    function _aurixRecordAssetTombstone() {}
    function getFallbackData() { return null; }
    function _aurixWlAutoFollow() {}
    function _aurixRecordFunnelStep() {}
    function save() { STORE = JSON.stringify({ assets, LEDGER }); }
    function render() {} function onPortfolioChange() {} function _flashAssetCard() {} function _flashCategoryCard() {}
    function _aurixRecClose() {}
    var window = {};
    function el() { return { innerHTML: '', textContent: '', disabled: false, hidden: false, addEventListener() {}, querySelector() { return el(); }, querySelectorAll() { return []; }, classList: { add() {}, toggle() {}, remove() {} } }; }
    var BODY = el();
    var document = { addEventListener() {}, getElementById(id) { return id === 'impBody' ? BODY : null; }, querySelector() { return null; } };
  ` + block + `
    function file(name, text) { return { name, size: text.length, arrayBuffer: async () => new TextEncoder().encode(text).buffer }; }
    async function load(name, text) { await _impHandleFile(file(name, text)); return _aurixImp; }
    function snap() { return JSON.parse(JSON.stringify({ pos: assets.map(a => ({ k: a.isin || a.ticker, qty: a.qty, cost: +(+a.costBasis).toFixed(6), lots: a.transactions.length })), flows: LEDGER.length })); }
    function reload() { const s = JSON.parse(STORE || '{"assets":[],"LEDGER":[]}'); assets = s.assets; LEDGER = s.LEDGER; return snap(); }
    function html() { return BODY.innerHTML; }
    function state() { return _aurixImp; }
  `, cx);
  cx.TextEncoder = TextEncoder;
  return {
    load: (n, t) => vm.runInContext(`load(${JSON.stringify(n)}, ${JSON.stringify(t)})`, cx),
    run: src => vm.runInContext(src, cx),
    snap: () => vm.runInContext('snap()', cx), reload: () => vm.runInContext('reload()', cx),
    html: () => vm.runInContext('html()', cx), st: () => vm.runInContext('state()', cx),
    commit: () => vm.runInContext('_impCommit()', cx), cx,
  };
}
const H = 'Nombre;ISIN;Cantidad\n';
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const it0 = T => T.st() && T.st().items[0];

const HS = '﻿Símbolo,Nombre,Cantidad,Precio de compra,Moneda,Fecha\n';
const F = q => HS + 'ETF-1,Fondo ficticio,' + q + ',100,EUR,2026-11-30';
const HAS = typeof (function () { try { return vm; } catch (_) { return null; } })() !== 'undefined' && __APP.indexOf('function _impApplyAcct(') >= 0;
// Carga un archivo, indica la cuenta y (si se pide) el modo; confirma.
async function imp(T, q, acct, mode) {
  await new Promise(r => setTimeout(r, 5));   // una persona no importa dos archivos en el mismo milisegundo: cada alta, su instante
  await T.load('f.csv', F(q));
  if (acct != null) T.run(`_aurixImp.acct = ${JSON.stringify(acct)}; typeof _impApplyAcct === 'function' && _impApplyAcct(_aurixImp)`);
  if (mode) T.run(`_aurixImp.items[0].mode = ${JSON.stringify(mode)}; _aurixImp.items[0].on = true`);
  const it = T.st() && T.st().items && T.st().items[0];
  const info = it ? { mode: it.mode, modes: it.modes, on: it.on } : null;
  T.commit();
  return info;
}
const units = T => JSON.parse(T.run('JSON.stringify(assets.filter(a => a.ticker === "ETF-1").reduce((s, a) => s + a.qty, 0))'));
const balances = T => JSON.parse(T.run('JSON.stringify(typeof _aurixAcctBalances === "function" && assets[0] ? [..._aurixAcctBalances(assets[0]).entries()].filter(e => e[1]) : null)'));
// Conciliación contable de la posición: cantidad = Σ saldos por cuenta = Σ compras − Σ ventas; un flujo vivo por cada
// lote de compra (asset_add) y de venta (asset_remove), con su mismo instante.
function concilia(T) {
  return JSON.parse(T.run(`JSON.stringify((() => { const a = assets[0]; if (!a) return { ok: true, vacio: true };
    const tx = a.transactions || [], q = tx.reduce((s, x) => s + (x.type === 'buy' ? x.qty : x.type === 'sell' ? -x.qty : 0), 0);
    const bal = typeof _aurixAcctBalances === 'function' ? [..._aurixAcctBalances(a).values()].reduce((s, v) => s + v, 0) : q;
    const vivos = LEDGER.filter(f => !f.deletedAt && f.assetId === a.id);
    const porLote = tx.filter(x => x.type === 'buy' || x.type === 'sell').every(x => vivos.filter(f => f.ts === x.ts && f.kind === (x.type === 'sell' ? 'asset_remove' : 'asset_add')).length === 1);
    return { ok: Math.abs(+q.toFixed(8) - a.qty) < 1e-9 && Math.abs(+bal.toFixed(8) - a.qty) < 1e-9 && porLote && vivos.length === tx.filter(x => x.type === 'buy' || x.type === 'sell').length, qty: a.qty, lotes: tx.length, flujos: vivos.length };
  })())`));
}
const estado = T => T.run('JSON.stringify({ a: assets, f: LEDGER.filter(f => !f.deletedAt) })');
// Estado ECONÓMICO comparable tras deshacer: posiciones (cantidad, coste, realizado, ciclo, lotes) y flujos vivos.
const economia = T => T.run(`JSON.stringify({ a: assets.map(a => ({ id: a.id, qty: a.qty, cost: +(+a.costBasis).toFixed(6), rpl: +(+(a.realizedPnL || 0)).toFixed(6), st: a.lifecycleStatus || 'active',
  tx: (a.transactions || []).map(x => ({ t: x.type, q: x.qty, ts: x.ts, acct: x.acct || '', out: x.acctOut || null })) })), f: LEDGER.filter(f => !f.deletedAt).map(f => f.id) })`);
function caso(nombre, esperado, T, extra) {
  const u = units(T), c = concilia(T), st1 = estado(T);
  T.reload(); const recarga = estado(T) === st1;
  T.commit(); const segundo = estado(T) === st1;
  const bien = Math.abs(u - esperado) < 1e-9 && c.ok && recarga && segundo && (!extra || extra.ok);
  ok('C', `${nombre}: esperado ${esperado}, observado ${u}${c.ok ? '' : ' · ✗ no concilia ' + JSON.stringify(c)}${recarga ? '' : ' · ✗ cambia al recargar'}${segundo ? '' : ' · ✗ el segundo intento escribe'}${extra && !extra.ok ? ' · ✗ ' + extra.why : ''}`, bien, JSON.stringify({ c, bal: balances(T) }));
}

(async () => {
  console.log('AURIX-IMPORT-ACCOUNTS · ' + path.relative(process.cwd(), APP) + '\n');
  console.log('Los ocho casos de Marketing (A22), indicando la cuenta de cada archivo');
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B'); caso('A+B (dos cuentas)', 20.25, T); }
  { const T = tab(); await imp(T, '7.75', 'B'); await imp(T, '12.50', 'A'); caso('B+A (orden inverso)', 20.25, T); }
  { const T = tab(); await imp(T, '12.50', 'A'); const i = await imp(T, '12.50', 'A');
    caso('A y otra vez A (reintento): el saldo ya es ese, no escribe', 12.5, T, { ok: i && i.mode === 'saldo' && !i.on, why: JSON.stringify(i) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); const i = await imp(T, '13.50', 'A');
    caso('A y A-actualizada: ACTUALIZA el saldo de A (no suma)', 13.5, T, { ok: i && i.mode === 'saldo' && i.on, why: JSON.stringify(i) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B'); await imp(T, '13.50', 'A');
    caso('A, B y A-actualizada', 21.25, T, { ok: JSON.stringify(balances(T)) === '[["A",13.5],["B",7.75]]', why: JSON.stringify(balances(T)) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B');
    const f0 = JSON.parse(T.run('JSON.stringify(LEDGER.filter(f => !f.deletedAt).length)'));
    const i = await imp(T, '20.25', 'B', 'traspaso');
    const f1 = JSON.parse(T.run('JSON.stringify(LEDGER.filter(f => !f.deletedAt).length)'));
    caso('Traspaso terminado (B recibe los 12,5 de A): 20,25 y SIN mover capital', 20.25, T, { ok: i && (i.modes || []).includes('traspaso') && f0 === f1 && JSON.stringify(balances(T)) === '[["B",20.25]]', why: JSON.stringify({ i, f0, f1, bal: balances(T) }) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await new Promise(r => setTimeout(r, 5)); await T.load('f.csv', F('7.75')); T.run('_aurixImp.acct = "B"; _impApplyAcct(_aurixImp); _aurixImpClose()'); T.commit();
    caso('Cancelar B', 12.5, T); }
  { const T = tab(); await imp(T, '12.50', 'A'); await new Promise(r => setTimeout(r, 5)); await T.load('f.csv', F('13.50')); T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp)'); T.commit(); T.commit();
    caso('Doble pulsación al confirmar la actualización: una sola escritura', 13.5, T); }

  console.log('Más casos: bajada de saldo, lo que no tenía cuenta, sin cuenta, otra moneda');
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '10', 'A');
    const r = JSON.parse(T.run('JSON.stringify({ rpl: assets[0].realizedPnL, sell: assets[0].transactions.filter(x => x.type === "sell").map(x => x.qty) })'));
    caso('El saldo de A BAJA a 10: una venta de 2,5 con su realizado (como el formulario de venta)', 10, T, { ok: JSON.stringify(r.sell) === '[2.5]' && Number.isFinite(r.rpl), why: JSON.stringify(r) }); }
  { const T = tab(); await imp(T, '12.50', null); const i = await imp(T, '13.50', 'A');
    caso('Lo que ya tenías SIN cuenta no se atribuye solo: elegir, no se marca solo', 12.5, T, { ok: i && i.mode === null && !i.on && (i.modes || []).includes('adopt'), why: JSON.stringify(i) }); }
  { const T = tab(); await imp(T, '12.50', null); await imp(T, '13.50', 'A', 'adopt');
    caso('…y si dices que era de A: se ACTUALIZA a 13,5', 13.5, T, { ok: JSON.stringify(balances(T)) === '[["A",13.5]]', why: JSON.stringify(balances(T)) }); }
  { const T = tab(); await imp(T, '12.50', null); await imp(T, '7.75', null);
    caso('Sin cuenta: lo de siempre (A16, la segunda sale desmarcada)', 12.5, T); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B', 'sumar');
    caso('Sumar como cuenta nueva (elegido a mano)', 20.25, T); }

  console.log('Reversión exacta: deshacer la última importación');
  for (const [n, steps] of [['una actualización', [['12.50', 'A'], ['13.50', 'A']]], ['una bajada (venta)', [['12.50', 'A'], ['10', 'A']]],
                            ['un traspaso', [['12.50', 'A'], ['7.75', 'B'], ['20.25', 'B', 'traspaso']]], ['una atribución de lo que no tenía cuenta', [['12.50', null], ['13.50', 'A', 'adopt']]],
                            ['una posición nueva', [['12.50', 'A']]], ['una venta casi total (queda 0,0000001)', [['12.50', 'A'], ['0.0000001', 'A']]]]) {
    const T = tab(); for (const s of steps.slice(0, -1)) await imp(T, ...s);
    const antes = economia(T); await imp(T, ...steps[steps.length - 1]);
    const id = T.run('typeof _aurixLastImpId !== "undefined" ? _aurixLastImpId : null');
    const hecho = typeof id === 'string' && T.run(`aurixImportRevert(${JSON.stringify(id)})`) === true;
    const despues = economia(T);
    ok('R', `deshacer ${n}: cantidad, coste, realizado, ciclo, lotes y flujos vivos vuelven a ser EXACTAMENTE los de antes`, hecho && despues === antes, JSON.stringify({ hecho, antes: antes.slice(0, 300), despues: despues.slice(0, 300) }));
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
