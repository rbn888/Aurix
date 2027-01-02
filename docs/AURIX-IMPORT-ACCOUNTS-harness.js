'use strict';
// AURIX-IMPORT-ACCOUNTS-harness — CUENTAS DE ORIGEN en la importación: actualizar un saldo, sumar una cuenta, una
// operación nueva o un traspaso, con trazabilidad (cuenta, archivo, modo) y REVERSIÓN EXACTA. Base: la sonda TRUST.
// Importador REAL (del parser al alta), cierre y coste medio REALES; buscador, cotizaciones y almacén simulados.
// Conciliación contable en cada caso: cantidad = Σ saldos por cuenta = Σ compras − Σ ventas; un flujo por lote de
// compra o venta; un traspaso no mueve capital; recargar y un segundo intento no cambian nada; deshacer vuelve exacto.
// SINCRONIZACIÓN REAL (auditoría de Marketing, 30-12 y 31-12): todo guardado pasa por `_aurixUnionPrepare` REAL
// (convertToNewModel → _aurixSyncUnion → convertFromNewToFlat y el recálculo del realizado al unir) contra la copia del
// servidor, recargar es leer el servidor, y «otro dispositivo» une su copia de ANTES con la del servidor. El flujo de
// capital se valora con `assetNativeValue` REAL (oro incluido) a precio de mercado, como `_ledgerTrade`.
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
const life = ['isClosedAsset', '_reactivatePosition', '_aurixFindForBuy', '_aurixAssetClass', '_aurixTickerKey', '_aurixSameAssetIdentity', '_closePosition', '_aurixTxNativeAmount', '_aurixAvgCostReplay', 'syncQtyFromTransactions', 'syncCostBasisFromTransactions', '_aurixSyncTxKey', '_aurixRecordTxTombstone', '_aurixSyncNum', '_aurixSyncCanon', '_aurixSyncMergeLists', '_aurixSyncMergeTx', '_aurixSyncInstrumentKey', '_aurixSyncUnion',
  'convertToNewModel', 'convertFromNewToFlat', '_aurixSalvageHolding', '_aurixHoldingIsClosed', '_aurixUsableQuantity', '_aurixStructuralFingerprint', '_aurixContentFingerprint', '_aurixUnionPrepare',
  'assetNativeValue', '_goldGrams', '_goldPurity', 'inferPriceSource', 'inferProviderId'].map(n => { const i = app.indexOf('function ' + n + '('); return i < 0 ? '' : braceSlice(app, i); }).join('\n');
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
    var lang = 'es', baseCurrency = 'EUR', assets = [], LEDGER = [], TOASTS = [], STORE = null, SERVER = { assets: [], holdings: [] }, TOMBS = [], SERVER_TOMBS = [], JOURNAL = [], READY = true, NET = true, _AURIX_TX_PRICE_CONTRACT = 2;
    var _AURIX_FX_PAIRS = { USD: 1 }, OZ_TO_G = 31.1034768, OTHER = false;
    const _PURITY_TABLE = { 10: 0.4167, 14: 0.5833, 18: 0.7500, 21: 0.8750, 22: 0.9167, 24: 1.0000 };
    function liquidityNominal(a) { return Number(a.qty) || 0; }
    function _aurixLegacyFallbackById() { return undefined; }
    function _aurixReadAssetTombs() { return OTHER ? [] : TOMBS; }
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
    // Como _ledgerTrade: el flujo es el VALOR DE MERCADO de lo que entra o sale (asset.price); el coste, aparte.
    function _ledgerTrade(a, side, qty, px, ts) { const kind = side === 'sell' ? 'asset_remove' : 'asset_add';
      const v = Number(a.price) > 0 ? assetNativeValue(Object.assign({}, a, { qty })) : qty * px;
      LEDGER.push({ id: kind + ':' + a.id + ':' + ts, kind, ts, assetId: a.id, side, qty, px, value: +v.toFixed(8), cost: +(qty * px).toFixed(8) }); }
    function _aurixJournalAppend(type, assetId, payload) { JOURNAL.push({ type, assetId, payload }); }
    function _aurixLoadCapitalFlowsRaw() { return LEDGER; }
    function _aurixRevokeFlow(id) { const f = LEDGER.find(x => x.id === id); if (f && !f.deletedAt) { f.deletedAt = 1; f.revision = (f.revision || 1) + 1; } }
    function _aurixRecordAssetTombstone(id, at, known, undo) { const prev = TOMBS.find(d => d.id === String(id)), kn = Array.isArray(known) ? [...new Set([].concat(prev && Array.isArray(prev.known) ? prev.known : [], known).map(String))] : null;
      TOMBS = TOMBS.filter(d => d.id !== String(id)).concat([Object.assign({ id: String(id), deletedAt: Math.max(Number.isFinite(at) ? at : Date.now(), prev ? Number(prev.deletedAt) || 0 : 0) }, kn ? { known: kn } : {}, (undo && (!prev || prev.undo || !prev.known)) ? { undo: true } : {})]); }
    function getFallbackData() { return null; }
    function _aurixWlAutoFollow() {}
    function _aurixRecordFunnelStep() {}
    // Guardar = la ruta REAL de la app: _aurixUnionPrepare (lo local con la fila del servidor) y adoptar su resultado.
    const clone = v => JSON.parse(JSON.stringify(v));
    function row() { return clone({ assets: SERVER.assets || [], holdings: SERVER.holdings || [], deleted_assets: SERVER_TOMBS }); }
    function syncWith(localFlat, other) { OTHER = !!other; try { const p = _aurixUnionPrepare(row(), clone(localFlat)); syncWith.prep = p; return p.flat; } finally { OTHER = false; } }
    function save() { const flat = syncWith(assets); const p = syncWith.prep; SERVER = clone(p.model); SERVER_TOMBS = clone(p.deletedAssets || []); TOMBS = clone(SERVER_TOMBS);
      assets = clone(flat); STORE = JSON.stringify({ LEDGER }); }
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
    function reload() { const s = JSON.parse(STORE || '{"LEDGER":[]}'); assets = syncWith([], true); LEDGER = s.LEDGER; return snap(); }
    // Otro dispositivo que se quedó con la copia de ANTES abre la app: une su copia con la del servidor.
    function otherDevice(prev) { return syncWith(prev, true); }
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
  T.prev = T.run('JSON.stringify(assets)');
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
const ecoSrc = list => `JSON.stringify({ a: (${list}).map(a => ({ id: a.id, qty: +(+a.qty).toFixed(8), cost: +(+a.costBasis).toFixed(6), rpl: +(+(a.realizedPnL || 0)).toFixed(6), st: a.lifecycleStatus || 'active',
  tx: (a.transactions || []).map(x => ({ t: x.type, q: x.qty, ts: x.ts, acct: x.acct || '', out: x.acctOut || null })) })), f: LEDGER.filter(f => !f.deletedAt).map(f => f.id) })`;
const economia = T => T.run(ecoSrc('assets'));
// El dispositivo que tenía la copia de antes de la última importación ve, tras unirse, EXACTAMENTE lo mismo.
const otro = T => !T.prev || T.run(ecoSrc(`otherDevice(${T.prev})`)) === economia(T);
function caso(nombre, esperado, T, extra) {
  const u = units(T), c = concilia(T), st1 = estado(T);
  const dispo = otro(T);
  T.reload(); const recarga = estado(T) === st1;
  T.commit(); const segundo = estado(T) === st1;
  const bien = Math.abs(u - esperado) < 1e-9 && c.ok && recarga && segundo && dispo && (!extra || extra.ok);
  ok('C', `${nombre}: esperado ${esperado}, observado ${u}${c.ok ? '' : ' · ✗ no concilia ' + JSON.stringify(c)}${recarga ? '' : ' · ✗ cambia al recargar'}${dispo ? '' : ' · ✗ otro dispositivo ve otra cosa'}${segundo ? '' : ' · ✗ el segundo intento escribe'}${extra && !extra.ok ? ' · ✗ ' + extra.why : ''}`, bien, JSON.stringify({ c, bal: balances(T) }));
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
  // A100-02 · CUENTA GEMELA (revisión de Ingeniería, 02-01): «DEGIRO» y «degiro» cuando la posición está en «Degiro».
  { const T = tab(); await imp(T, '10', 'Degiro'); const i = await imp(T, '10', 'DEGIRO');
    caso('Cuenta gemela «DEGIRO» (la posición está en «Degiro»): sale desmarcada y NO se suma (10, no 20)', 10, T, { ok: i && i.on === false && i.mode === null && JSON.stringify(balances(T)) === '[["Degiro",10]]', why: JSON.stringify({ i, bal: balances(T) }) }); }
  { const T = tab(); await imp(T, '10', 'Degiro'); const i = await imp(T, '10', 'degiro');
    caso('Cuenta gemela «degiro»: tampoco se suma (10)', 10, T, { ok: i && i.on === false, why: JSON.stringify({ i, bal: balances(T) }) }); }
  { const T = tab(); await imp(T, '10', 'Degiro'); await imp(T, '10', 'IBKR');
    caso('Una cuenta de verdad distinta (IBKR) sigue sumando: 20', 20, T); }
  { const T = tab(); await imp(T, '12.50', 'A'); await new Promise(r => setTimeout(r, 5)); await T.load('f.csv', F('13.50')); T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp)'); T.commit(); T.commit();
    caso('Doble pulsación al confirmar la actualización: una sola escritura', 13.5, T); }

  console.log('Más casos: bajada de saldo, lo que no tenía cuenta, sin cuenta, otra moneda');
  { const T = tab(); await imp(T, '12.50', 'A'); T.run('CATALOG.find(c => c.marketSymbol === "ETF-1").px = 130'); await imp(T, '10', 'A');
    const r = JSON.parse(T.run('JSON.stringify({ rpl: assets[0].realizedPnL || 0, cost: assets[0].costBasis, sell: assets[0].transactions.filter(x => x.type === "sell").map(x => [x.qty, x.price, x.realized]), f: LEDGER.filter(f => f.kind === "asset_remove").map(f => f.value), rp: _aurixAvgCostReplay(assets[0], assets[0].transactions) })'));
    caso('El saldo de A BAJA a 10: sale 2,5 A COSTE (sin beneficio inventado) y el flujo vale lo de mercado de ahora', 10, T,
      { ok: JSON.stringify(r.sell) === '[[2.5,100,0]]' && r.rpl === 0 && Math.abs(r.cost - 1000) < 1e-9 && Math.abs(r.rp.realized) < 1e-9 && Math.abs(r.rp.cost - 1000) < 1e-9 && JSON.stringify(r.f) === '[325]', why: JSON.stringify(r) }); }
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
    const id = T.run('typeof _aurixLastImpId === "function" ? _aurixLastImpId() : (typeof _aurixLastImpId !== "undefined" ? _aurixLastImpId : null)');
    const hecho = typeof id === 'string' && T.run(`aurixImportRevert(${JSON.stringify(id)})`) === true;
    const despues = economia(T);
    ok('R', `deshacer ${n}: cantidad, coste, realizado, ciclo, lotes y flujos vivos vuelven a ser EXACTAMENTE los de antes`, hecho && despues === antes, JSON.stringify({ hecho, antes: antes.slice(0, 300), despues: despues.slice(0, 300) }));
  }
  console.log('Auditoría de Marketing (30-12): sincronización, traspaso de lo recibido, operaciones, mismo activo, deshacer');
  const lastId = T => T.run('_aurixLastImpId()');
  const flowsN = T => JSON.parse(T.run('JSON.stringify(LEDGER.filter(f => !f.deletedAt).length)'));
  { const T = tab(); await imp(T, '12.50', null); await imp(T, '13.50', 'A', 'adopt'); const i = await imp(T, '13.50', 'A');
    caso('S1 · lo atribuido a A SOBREVIVE a la unión: reimportar A 13,5 no suma (antes 26)', 13.5, T, { ok: i && i.mode === 'saldo' && !i.on && JSON.stringify(balances(T)) === '[["A",13.5]]', why: JSON.stringify({ i, bal: balances(T) }) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B'); await imp(T, '20.25', 'B', 'traspaso'); const f0 = flowsN(T); const i = await imp(T, '20.25', 'B');
    caso('S2 · el traspaso SOBREVIVE a la unión: reimportar B 20,25 no compra nada (antes 32,75)', 20.25, T, { ok: i && i.mode === 'saldo' && !i.on && flowsN(T) === f0 && JSON.stringify(balances(T)) === '[["B",20.25]]', why: JSON.stringify({ i, f0, f: flowsN(T), bal: balances(T) }) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '12.50', 'B', 'traspaso'); const f0 = flowsN(T); const i = await imp(T, '12.50', 'C', 'traspaso');
    caso('P1 · traspaso desde una cuenta cuyo saldo es sólo RECIBIDO (A→B→C): 12,5 y ningún flujo (antes 25)', 12.5, T, { ok: i && (i.modes || []).includes('traspaso') && flowsN(T) === f0 && JSON.stringify(balances(T)) === '[["C",12.5]]', why: JSON.stringify({ i, f0, f: flowsN(T), bal: balances(T) }) }); }
  const HO = '﻿Tipo,Símbolo,Nombre,Cantidad,Precio de compra,Moneda,Fecha\n';
  async function impOps(T, text, acct, mode) { await new Promise(r => setTimeout(r, 5)); await T.load('ops.csv', HO + text);
    T.run(`_aurixImp.acct = ${JSON.stringify(acct)}; _impApplyAcct(_aurixImp)`); const it = it0(T); const info = { mode: it.mode, modes: it.modes, on: it.on, opsFile: it.opsFile, hist: it.hist };
    if (mode) info.text = T.run(`_impModeText(_aurixImp.items[0], ${JSON.stringify(mode)}, ${JSON.stringify(acct)})`);
    if (mode) T.run(`_aurixImp.items[0].mode = ${JSON.stringify(mode)}; _aurixImp.items[0].on = _impAcctOn(_aurixImp.items[0])`);
    T.prev = T.run('JSON.stringify(assets)'); T.commit(); return info; }
  { const T = tab(); const O = q => 'Compra,ETF-1,Fondo ficticio,10,100,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,' + q + ',100,EUR,2026-11-01';
    await impOps(T, O('2.5'), 'A'); await new Promise(r => setTimeout(r, 5)); await T.load('ops.csv', HO + O('2.5') + '\nCompra,ETF-1,Fondo ficticio,1,100,EUR,2026-12-01');
    T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp); _aurixImp.items[0].on = true; TOASTS.length = 0'); T.prev = T.run('JSON.stringify(assets)'); T.commit();
    const toast = JSON.parse(T.run('JSON.stringify(TOASTS)'));
    caso('P4 · marcada SIN elegir qué es: no se suma por defecto (antes 26); pide elegir', 12.5, T, { ok: toast.length === 1 && toast[0] === T.run('t("imp_mode_pick")'), why: JSON.stringify(toast) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); const i = await impOps(T, 'Compra,ETF-1,Fondo ficticio,1,100,EUR,2026-12-29', 'A');
    caso('P2 · un archivo de UNA operación («Compra 1») no es un saldo: no vende 11,5; sin elegir, no escribe', 12.5, T, { ok: i.opsFile && i.mode === null && !i.on && (i.modes || []).includes('sumar'), why: JSON.stringify(i) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await impOps(T, 'Compra,ETF-1,Fondo ficticio,1,100,EUR,2026-12-29', 'A', 'sumar');
    caso('P2 · …y elegida «sumar estas operaciones»: 13,5', 13.5, T, { ok: JSON.stringify(balances(T)) === '[["A",13.5]]', why: JSON.stringify(balances(T)) }); }
  { const T = tab(); const O = q => 'Compra,ETF-1,Fondo ficticio,10,100,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,' + q + ',100,EUR,2026-11-01';
    await impOps(T, O('2.5'), 'A'); const i = await impOps(T, O('3.5'), 'A');
    caso('P4 · un historial que CAMBIA una operación antigua (2,5 → 3,5) no se aplica a medias: «historial completo» no se ofrece y no se escribe nada', 12.5, T,
      { ok: !(i.modes || []).includes('saldo') && i.hist && !i.hist.exact && i.mode === null && !i.on && JSON.stringify(balances(T)) === '[["A",12.5]]', why: JSON.stringify({ i, bal: balances(T) }) }); }
  { const T = tab(); await T.load('one.csv', H + 'Fondo Mundial Acc (ficticio);IE00FICT0001;12,5'); T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp)'); T.commit();
    await new Promise(r => setTimeout(r, 5));
    // El nombre en una fila y el ISIN en otra: las dos acaban en el MISMO fondo.
    await T.load('two.csv', H + 'Fondo Mundial Acc (ficticio);;7,75\nFondo Mundial Acc (ficticio);IE00FICT0001;5,75');
    T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp)'); const on = JSON.parse(T.run('JSON.stringify(_aurixImp.items.map(x => [x.sameAs, x.on, x.mode]))'));
    T.run('_aurixImp.items.forEach(x => { x.on = true; })'); T.commit();
    const r = JSON.parse(T.run('JSON.stringify({ q: assets[0].qty, sells: assets[0].transactions.filter(x => x.type === "sell").length, bal: [..._aurixAcctBalances(assets[0]).entries()] })'));
    ok('C', 'P3 · dos filas del MISMO activo: salen desmarcadas; marcadas las dos, son UN saldo (7,75 + 5,75 = 13,5), sin ventas encadenadas (antes 5,75)',
      on.length === 2 && on.every(x => x[0] === true && x[1] === false && x[2] === 'saldo') && r.q === 13.5 && r.sells === 0 && JSON.stringify(r.bal) === '[["A",13.5]]', JSON.stringify({ on, r })); }
  // Deshacer desde los datos: tras recargar, desde otro dispositivo, encadenado y bloqueado si algo lo siguió.
  { const T = tab(); await imp(T, '12.50', 'A'); const antes = economia(T); await imp(T, '13.50', 'A'); T.reload();
    const hecho = T.run(`aurixImportRevert(${JSON.stringify(lastId(T))})`) === true;
    ok('R', 'deshacer TRAS RECARGAR (la memoria se pierde, los datos no): vuelve exacto', hecho && economia(T) === antes, JSON.stringify({ hecho })); }
  { const T = tab(); await imp(T, '12.50', null); const antes = economia(T); await imp(T, '13.50', 'A', 'adopt');
    const hecho = T.run(`assets = otherDevice([]); aurixImportRevert(_aurixLastImpId())`) === true;
    const vuelto = economia(T) === antes, dispo = T.run(ecoSrc(`otherDevice(${T.prev})`)) === economia(T), rec = (T.reload(), economia(T) === antes);
    ok('R', 'deshacer una atribución DESDE OTRO DISPOSITIVO: vuelve exacto, y la unión lo conserva (recargar y la copia vieja ven lo mismo)', hecho && vuelto && dispo && rec, JSON.stringify({ hecho, vuelto, dispo, rec })); }
  { const T = tab(); const e0 = economia(T); await imp(T, '12.50', 'A'); const e1 = economia(T); await imp(T, '7.75', 'B'); const e2 = economia(T); await imp(T, '20.25', 'B', 'traspaso');
    const r1 = T.run('aurixImportRevert(_aurixLastImpId())') === true && economia(T) === e2;
    const r2 = T.run('aurixImportRevert(_aurixLastImpId())') === true && economia(T) === e1;
    const r3 = T.run('aurixImportRevert(_aurixLastImpId())') === true && economia(T) === e0;
    ok('R', 'deshacer ENCADENADO (de la última hacia atrás: traspaso, B, A): cada paso vuelve exacto al anterior', r1 && r2 && r3, JSON.stringify({ r1, r2, r3 })); }
  for (const [n, dt] of [['de ahora', 0], ['con un reloj ATRASADO (instante anterior a la importación)', -864e5]]) {
    const T = tab(); await imp(T, '12.50', 'A'); await new Promise(r => setTimeout(r, 5));
    T.run(`assets[0].transactions.push({ type: "sell", qty: 1, price: 100, ts: Date.now() + (${dt}) }); assets[0].qty -= 1; save()`);
    const id = lastId(T);
    ok('R', `con una operación posterior en la posición (${n}) no se ofrece deshacer y no se toca nada: se decide por los DATOS, no por el reloj`, id === null && units(T) === 11.5, JSON.stringify({ id, u: units(T) })); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '13.50', 'A'); T.run('JOURNAL.length = 0; aurixImportRevert(_aurixLastImpId())');
    const j = JSON.parse(T.run('JSON.stringify(JOURNAL.map(e => e.type))'));
    ok('R', 'la reversión queda apuntada en el diario (sólo añadir)', JSON.stringify(j) === '["import_revert"]', JSON.stringify(j)); }
  console.log('Auditoría de Marketing, 4.ª pasada (31-12): historial a su precio, ventas del archivo, sellos, borrar un lote, oro');
  const st = T => JSON.parse(T.run('JSON.stringify((() => { const a = assets[0]; return { q: a.qty, cost: +(+a.costBasis).toFixed(6), rpl: +(+(a.realizedPnL || 0)).toFixed(6), tx: a.transactions.map(x => [x.type, x.qty, +(+x.price).toFixed(6), x.realized == null ? null : +(+x.realized).toFixed(6)]), rp: _aurixAvgCostReplay(a, a.transactions) }; })())'));
  const OH = 'Compra,ETF-1,Fondo ficticio,10,100,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01';
  { const T = tab(); await impOps(T, OH, 'A'); const i = await impOps(T, OH + '\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01', 'A', 'saldo'); const r = st(T);
    caso('H1 · «historial completo» con una compra NUEVA de 1 a 200: entra a 200 (coste 1.450), no a la media del historial (1.357,41)', 13.5, T,
      { ok: (i.modes || []).includes('saldo') && Math.abs(r.cost - 1450) < 1e-6 && JSON.stringify(r.tx[r.tx.length - 1]) === '["buy",1,200,null]', why: JSON.stringify(r) }); }
  { const T = tab(); await impOps(T, OH, 'A'); await impOps(T, OH + '\nVenta,ETF-1,Fondo ficticio,4,150,EUR,2026-12-01', 'A', 'saldo'); const r = st(T);
    caso('H2 · «historial completo» con una VENTA de 4 a 150: es una venta con su precio y su realizado (+200), no una salida a coste', 8.5, T,
      { ok: Math.abs(r.rpl - 200) < 1e-6 && Math.abs(r.rp.realized - 200) < 1e-6 && Math.abs(r.cost - 850) < 1e-6 && JSON.stringify(r.tx[r.tx.length - 1]) === '["sell",4,150,200]', why: JSON.stringify(r) }); }
  { const T = tab(); await impOps(T, OH, 'A'); await impOps(T, OH + '\nCompra,ETF-1,Fondo ficticio,2,120,EUR,2026-12-01\nVenta,ETF-1,Fondo ficticio,1,150,EUR,2026-12-15', 'A', 'saldo'); const r = st(T);
    caso('H1b · operaciones nuevas mixtas (compra 2 a 120 y venta 1 a 150): cada una a su precio; realizado a coste medio, como el formulario', 13.5, T,
      { ok: JSON.stringify(r.tx.slice(-2).map(x => x.slice(0, 3))) === '[["buy",2,120],["sell",1,150]]' && Math.abs(r.rpl - (150 - 1490 / 14.5)) < 1e-6 && Math.abs(r.rp.realized - r.rpl) < 1e-6, why: JSON.stringify(r) }); }
  { const T = tab(); await imp(T, '12.50', null);
    const fut = Date.now() + 30 * 864e5;   // un lote de otro dispositivo con el reloj ADELANTADO un mes
    T.run(`assets[0].transactions.push({ type: "buy", qty: 1, price: 100, ts: ${fut} }); assets[0].qty += 1; save()`);
    await imp(T, '13.50', 'A', 'adopt');
    const e = JSON.parse(T.run('JSON.stringify(assets[0].transactions.map(x => x.editedAt || 0))'));
    ok('C', 'H3 · el sello de un lote atribuido es el suyo (ahora), nunca el instante adelantado de otro lote', e.every(v => v > 0 && v < fut - 864e5), JSON.stringify({ e, fut })); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '12.50', 'B', 'traspaso'); await imp(T, '7.75', 'C');
    await imp(T, '12.50', 'D', 'traspaso');   // B → D: B sólo tenía saldo RECIBIDO; se apunta en un lote ajeno (el último, de C)
    const lotC = JSON.parse(T.run('JSON.stringify(assets[0].transactions.findIndex(x => x.acct === "C"))'));
    const lleva = JSON.parse(T.run(`JSON.stringify((assets[0].transactions[${lotC}].acctOut || []).map(o => o.from + ">" + o.to))`));
    // Se borra a mano el lote de C (como el botón de borrar operación): lápida, quitarlo y realojar sus traspasos.
    T.run(`{ const a = assets[0]; _aurixRecordTxTombstone(a, a.transactions[${lotC}]); const rm = a.transactions.splice(${lotC}, 1)[0]; _aurixAcctOutRehome(a, rm); LEDGER.filter(f => f.ts === rm.ts && !f.deletedAt).forEach(f => _aurixRevokeFlow(f.id)); syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    const bal = balances(T); const f0 = flowsN(T); const i = await imp(T, '12.50', 'D');
    caso('H5 · borrar a mano el lote que llevaba un traspaso AJENO (B→D): el traspaso no se pierde y reimportar D no vuelve a comprar', 12.5, T,
      { ok: JSON.stringify(lleva) === '["B>D"]' && JSON.stringify(bal) === '[["D",12.5]]' && i && i.mode === 'saldo' && !i.on && flowsN(T) === f0, why: JSON.stringify({ lleva, bal, i }) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '20', 'B', 'sumar'); await imp(T, '12.50', 'B', 'traspaso');
    const lotA = JSON.parse(T.run('JSON.stringify(assets[0].transactions.findIndex(x => x.acct === "A"))'));
    T.run(`{ const a = assets[0]; _aurixRecordTxTombstone(a, a.transactions[${lotA}]); const rm = a.transactions.splice(${lotA}, 1)[0]; _aurixAcctOutRehome(a, rm); LEDGER.filter(f => f.ts === rm.ts && !f.deletedAt).forEach(f => _aurixRevokeFlow(f.id)); syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    ok('C', 'H5b · borrar el lote PROPIO de la cuenta que traspasó: lo traspasado salía de esa cantidad y ya no existe (no se inventa un saldo negativo)', JSON.stringify(balances(T)) === '[["B",20]]', JSON.stringify(balances(T))); }
  { const T = tab();
    T.run(`assets.push({ id: 'oro1', name: 'Oro', ticker: 'XAU', type: 'commodity', karat: 18, goldUnit: 'g', qty: 100, price: 2000, assetCurrency: 'USD', costBasis: 4000,
      transactions: [{ type: 'buy', qty: 100, price: 1800, ts: 1, pv: 2, pvPrice: 1800 }] }); save()`);
    const g0 = T.run('JSON.stringify(assets.find(a => a.id === "oro1"))');
    await imp(T, '12.50', 'A'); await imp(T, '13.50', 'A');
    const g1 = T.run('JSON.stringify(assets.find(a => a.id === "oro1"))');
    const v = JSON.parse(T.run('JSON.stringify(+assetNativeValue(Object.assign({}, assets.find(a => a.id === "oro1"), { qty: 1 })).toFixed(6))'));
    ok('C', 'oro físico (18 k, gramos): una importación por cuenta no lo toca, sobrevive a la unión real, y se valora con assetNativeValue real (1 g = 2000 × 0,75 ÷ 31,10)',
      g0 === g1 && Math.abs(v - 2000 * 0.75 / 31.1034768) < 1e-6 && units(T) === 13.5, JSON.stringify({ igual: g0 === g1, v })); }
  console.log('Auditoría de Marketing, 5.ª pasada (31-12): historial con el mismo saldo, correcciones, fechas propias, editar un lote');
  const B5 = 'Compra,ETF-1,Fondo ficticio,10,80,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01';
  { const T = tab(); await impOps(T, B5, 'A');
    const i = await impOps(T, B5 + '\nVenta,ETF-1,Fondo ficticio,2,150,EUR,2026-12-01\nCompra,ETF-1,Fondo ficticio,2,120,EUR,2026-12-02', 'A', 'saldo'); const r = st(T);
    // coste medio 1050/12,5 = 84 ⇒ vender 2 a 150 realiza +132 y deja 882; comprar 2 a 120 ⇒ 1.122
    caso('D0 · historial con el MISMO saldo (vende 2 y compra 2): las dos operaciones entran a su precio (+132 realizado, coste 1.122), no «no cambia nada»', 12.5, T,
      { ok: i.hist && i.hist.exact && i.hist.ops.length === 2 && Math.abs(r.rpl - 132) < 1e-6 && Math.abs(r.cost - 1122) < 1e-6 && /2 operaciones nuevas/.test(i.text), why: JSON.stringify({ i, r }) }); }
  { const T = tab(); await impOps(T, B5, 'A'); const i = await impOps(T, B5, 'A');
    caso('D0b · el MISMO historial otra vez: no hay operaciones nuevas, no cambia nada', 12.5, T, { ok: i.hist && i.hist.exact && !i.hist.ops.length && !i.on, why: JSON.stringify(i) }); }
  { const T = tab(); await impOps(T, B5, 'A');
    const i = await impOps(T, 'Compra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01\nCompra,ETF-1,Fondo ficticio,10,80,EUR,2026-10-01', 'A', 'saldo'); const r = st(T);
    caso('D0c · el historial REORDENADO con una compra nueva: sólo entra la nueva (1 a 200), nada se duplica', 13.5, T, { ok: i.hist.exact && i.hist.ops.length === 1 && Math.abs(r.cost - 1250) < 1e-6, why: JSON.stringify({ i, r }) }); }
  { const T = tab(); await impOps(T, B5, 'A');
    const i = await impOps(T, 'Compra,ETF-1,Fondo ficticio,10.5,80,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01', 'A');
    const r = st(T);
    caso('QC · se corrige una operación ANTIGUA (10 → 10,5 a 80): no hay regla exacta ⇒ no se ofrece ni se escribe (un coste aproximado entraría como exacto en todas partes)', 12.5, T,
      { ok: !(i.modes || []).includes('saldo') && !i.on && Math.abs(r.cost - 1050) < 1e-6, why: JSON.stringify({ i, r }) }); }
  { const T = tab(); await impOps(T, B5, 'A'); await new Promise(r => setTimeout(r, 5));
    await T.load('ops.csv', HO + 'Compra,ETF-1,Fondo ficticio,10.5,80,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01');
    T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp); _impRenderReview()');
    const aviso = /imp-note is-warn">Este historial no coincide con lo que Aurix ya tiene de «A»[^<]*importa un extracto con las posiciones y el saldo de hoy\./.test(T.html());
    await new Promise(r => setTimeout(r, 5)); await T.load('ops.csv', HO + B5 + '\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01');
    T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp); _impRenderReview()'); const sin = !/no coincide con lo que Aurix/.test(T.html());
    ok('C', 'QC · en la revisión, un historial sin regla exacta lo DICE con el estilo de aviso (y qué hacer); uno exacto, no', aviso && sin, JSON.stringify({ aviso, sin })); }
  { const T = tab(); await impOps(T, B5, 'A'); await impOps(T, B5 + '\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01', 'A', 'saldo');
    const d = JSON.parse(T.run('JSON.stringify(assets[0].transactions.slice(-1)[0].execDate)'));
    ok('C', 'la compra nueva del historial lleva la fecha de SU fila (2026-12-01), no la de la primera compra', d === '2026-12-01', JSON.stringify(d)); }
  { const T = tab(); await impOps(T, B5, 'A'); await impOps(T, 'Compra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01', 'A', 'sumar');
    const i = await impOps(T, B5 + '\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01\nCompra,ETF-1,Fondo ficticio,1,210,EUR,2026-12-20', 'A', 'saldo'); const r = st(T);
    caso('«sumar estas operaciones» AMPLÍA el registro: el historial entero después sólo trae como nueva la de 210', 14.5, T, { ok: i.hist.exact && i.hist.ops.length === 1 && Math.abs(r.cost - 1460) < 1e-6, why: JSON.stringify({ i, r }) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B'); await imp(T, '20.25', 'B', 'traspaso');
    // Editar el lote de A de 12,5 a 10 (como el manejador de edición, con el sello que pone la edición viva de precio) y ajustar.
    T.run(`{ const a = assets[0], k = a.transactions.findIndex(x => x.acct === "A"); const e = Object.assign({}, a.transactions[k], { qty: 10, editedAt: _aurixImpStamp(a.transactions[k]) }); a.transactions[k] = e; syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    const bal = balances(T); const i = await imp(T, '20.25', 'B');
    ok('C', 'editar a 10 el lote de A que traspasó 12,5 a B: el traspaso cuenta 10, lo que A tiene (A no queda en −2,5), y Σ saldos = cantidad',
      JSON.stringify(bal) === '[["B",17.75]]' && units(T) === 20.25, JSON.stringify({ bal, i, u: units(T) })); }
  console.log('Auditoría de Marketing, 6.ª pasada (31-12): tamaño del registro, aproximado, adopt, traspasos por saldo de cuenta');
  { const T = tab(); const row = (k, q, p, dd) => `Compra,ETF-1,Fondo ficticio,${q},${p},EUR,${dd}`;
    // 300 operaciones distintas (cada una su día): filas idénticas saldrían avisadas, como manda A16.
    const day = k => new Date(Date.UTC(2025, 0, 1) + k * 864e5).toISOString().slice(0, 10);
    const hist = []; for (let k = 0; k < 300; k++) hist.push(row(k, 1, 100 + (k % 7), day(k)));
    await impOps(T, hist.join('\n'), 'A'); const s0 = T.run('JSON.stringify(SERVER)').length; let sizes = [];
    for (let m = 1; m <= 12; m++) { for (let k = 0; k < 5; k++) hist.push(row(0, 1, 120 + m, `2026-${String(m).padStart(2, '0')}-${String(1 + k).padStart(2, '0')}`)); await impOps(T, hist.join('\n'), 'A', 'saldo'); sizes.push(T.run('JSON.stringify(SERVER)').length); }
    const grow = (sizes[11] - sizes[0]) / 11, r = st(T);
    ok('C', `tamaño: 300 operaciones + 5 nuevas al mes durante 12 meses ⇒ cada operación se guarda UNA vez (fila del servidor ${Math.round(sizes[11] / 1024)} KB, ${Math.round(grow)} B por mes; tope 40 KB y 4 KB/mes) y el saldo es 360`,
      sizes[11] < 40 * 1024 && grow < 4096 && r.q === 360, JSON.stringify({ s0, sizes, q: r.q })); }
  { const T = tab(); await impOps(T, B5, null);
    const i = await impOps(T, 'Compra,ETF-1,Fondo ficticio,10.5,80,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01', 'A');
    caso('adopt · un historial que no casa con lo que había SIN cuenta: no se ofrece atribuirlo (ni se aproxima) y no se toca nada', 12.5, T,
      { ok: !(i.modes || []).includes('adopt') && JSON.stringify(balances(T)) === '[["",12.5]]', why: JSON.stringify({ i, bal: balances(T) }) }); }
  { const T = tab(); await impOps(T, B5, null);
    const i = await impOps(T, B5 + '\nCompra,ETF-1,Fondo ficticio,1,200,EUR,2026-12-01', 'A', 'adopt'); const r = st(T);
    caso('adopt · el historial EXACTO de lo que había sin cuenta: se atribuye a A y entra sólo la nueva (1 a 200)', 13.5, T,
      { ok: (i.modes || []).includes('adopt') && JSON.stringify(balances(T)) === '[["A",13.5]]' && Math.abs(r.cost - 1250) < 1e-6, why: JSON.stringify({ i, bal: balances(T), r }) }); }
  { const T = tab(); await imp(T, '5', 'A'); await imp(T, '10', 'A'); await imp(T, '8', 'B', 'traspaso');
    // El traspaso A→B (8) va en el lote más reciente de A (L2). Se edita el HERMANO L1 de 5 a 2.
    T.run(`{ const a = assets[0], k = a.transactions.findIndex(x => x.acct === "A"); const e = Object.assign({}, a.transactions[k], { qty: 2, editedAt: _aurixImpStamp(a.transactions[k]) }); a.transactions[k] = e; syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    const bal = balances(T);
    ok('C', 'editar un lote HERMANO del que lleva el traspaso (L1 5 → 2): A no queda en −3; el traspaso cuenta lo que A tiene (A 0, B 7)', JSON.stringify(bal) === '[["B",7]]' && units(T) === 7, JSON.stringify({ bal, u: units(T) })); }
  console.log('Auditoría de Marketing, 7.ª pasada (31-12): «sumar» no repite lo que ya está; el traspaso registrado no se recorta');
  { const T = tab(); await impOps(T, B5, 'A'); const f0 = flowsN(T);
    const i = await impOps(T, B5, 'A');
    T.run('_aurixImp = null'); await new Promise(r => setTimeout(r, 5)); await T.load('ops.csv', HO + B5);
    T.run('_aurixImp.acct = "A"; _impApplyAcct(_aurixImp); _aurixImp.items[0].mode = "sumar"; _aurixImp.items[0].on = true'); T.commit();
    caso('S7 · el MISMO historial con «sumar»: no se ofrece (ya está en Aurix) y, forzado, no escribe nada (antes 25 y un flujo falso)', 12.5, T,
      { ok: !(i.modes || []).includes('sumar') && flowsN(T) === f0, why: JSON.stringify({ i, f: flowsN(T), f0 }) }); }
  { const T = tab(); await impOps(T, B5, 'A');
    const i = await impOps(T, 'Compra,ETF-1,Fondo ficticio,10.5,80,EUR,2026-10-01\nCompra,ETF-1,Fondo ficticio,2.5,100,EUR,2026-11-01', 'A');
    caso('S7b · historial que no casa y con operaciones que ya están: ni «historial completo» ni «sumar»; no se importa', 12.5, T, { ok: i.modes === null && !i.on, why: JSON.stringify(i) }); }
  { const T = tab(); await impOps(T, B5, 'A'); const i = await impOps(T, 'Compra,ETF-1,Fondo ficticio,3,90,EUR,2026-12-15', 'A', 'sumar');
    caso('S7c · operaciones que NO están en Aurix: «sumar» sí se ofrece y suma', 15.5, T, { ok: (i.modes || []).includes('sumar'), why: JSON.stringify(i) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '7.75', 'B'); await imp(T, '20.25', 'B', 'traspaso'); const sig0 = T.run('_aurixLastImpId()');
    const ed = q => T.run(`{ const a = assets[0], k = a.transactions.findIndex(x => x.acct === "A"); const e = Object.assign({}, a.transactions[k], { qty: ${q}, editedAt: _aurixImpStamp(a.transactions[k]) }); a.transactions[k] = e; syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    ed(10); const b10 = balances(T); ed(12.5); const b125 = balances(T); const sig1 = T.run('_aurixLastImpId()');
    const f0 = flowsN(T); const i = await imp(T, '20.25', 'B');
    caso('T7 · 12,5 → 10 → 12,5: el traspaso vuelve ENTERO (B 20,25), reimportar B no compra (antes 15) y deshacer sigue disponible', 20.25, T,
      { ok: JSON.stringify(b10) === '[["B",17.75]]' && JSON.stringify(b125) === '[["B",20.25]]' && i && i.mode === 'saldo' && !i.on && flowsN(T) === f0 && sig1 === sig0 && !!sig0, why: JSON.stringify({ b10, b125, i, sig0, sig1 }) }); }
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '12.50', 'B', 'traspaso'); await imp(T, '12.50', 'C', 'traspaso');
    T.run(`{ const a = assets[0], k = a.transactions.findIndex(x => x.acct === "A"); const e = Object.assign({}, a.transactions[k], { qty: 4, editedAt: _aurixImpStamp(a.transactions[k]) }); a.transactions[k] = e; syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    ok('C', 'traspasos ENCADENADOS (A→B→C) con A bajado a 4: en orden de fecha, B recibe 4 y pasa 4 a C; nadie en negativo', JSON.stringify(balances(T)) === '[["C",4]]', JSON.stringify(balances(T))); }
  console.log('Auditoría de Marketing, 8.ª pasada (31-12): el tope del traspaso es lo que el origen tenía EN SU FECHA');
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '12.50', 'B', 'traspaso');
    // Se corrige el lote de A a 1 (A 0, B 1); después A compra: su extracto dice 5.
    T.run(`{ const a = assets[0], k = a.transactions.findIndex(x => x.acct === "A"); const e = Object.assign({}, a.transactions[k], { qty: 1, editedAt: _aurixImpStamp(a.transactions[k]) }); a.transactions[k] = e; syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    const b1 = balances(T); const i1 = await imp(T, '5', 'A'); const b2 = balances(T); const f0 = flowsN(T); const i2 = await imp(T, '5', 'A');
    caso('P8 · A traspasa 12,5 a B, el lote de A se corrige a 1 y A compra hasta 5: B se queda en 1 (lo comprado después es de A) y reimportar A = 5 no ofrece sumar ni escribe', 6, T,
      { ok: JSON.stringify(b1) === '[["B",1]]' && JSON.stringify(b2) === '[["A",5],["B",1]]' && i2 && i2.mode === 'saldo' && !i2.on && !(i2.modes || []).includes('traspaso') && flowsN(T) === f0, why: JSON.stringify({ b1, i1, b2, i2 }) }); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
