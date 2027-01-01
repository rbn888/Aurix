'use strict';
// AURIX-IMPORT-DEVICES-harness — IMPORTACIÓN POR CUENTA ENTRE VARIOS DISPOSITIVOS (Fiabilidad, 31-12-2026). Encargo de
// Rubén: resultados deterministas, operaciones idempotentes, identidad estable de movimientos y conflictos resueltos de
// forma explícita. Cada «dispositivo» es una pestaña con su copia local, su RELOJ (adelantado o atrasado hasta 24 h) y
// conexión que se puede cortar; todos comparten un servidor al que se guarda por la ruta REAL (_aurixUnionPrepare con
// convertToNewModel/_aurixSyncUnion/convertFromNewToFlat). Los flujos de capital se juntan por identidad y revisión.
// En cada caso se comprueba CUENTA POR CUENTA (saldo, lotes, coste, precio de cada lote, realizado, flujos vivos) en
// los dos dispositivos y en el servidor, y que el resultado es el MISMO reconectando en cualquier orden.
//   node docs/AURIX-IMPORT-DEVICES-harness.js                 (app.js de esta rama)
//   AURIX_APP=/ruta/a/app.js node docs/AURIX-IMPORT-DEVICES-harness.js   (otro app.js, p. ej. la v961, para verlo en rojo)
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
function tab(opts) {
  opts = opts || {};
  const OFF = opts.off || 0, SRV = opts.srv || { assets: [], holdings: [], tombs: [], ledger: [] }, RD = Date;
  class D extends RD { constructor(...a) { if (!a.length) super(RD.now() + OFF); else super(...a); } static now() { return RD.now() + OFF; } }
  const cx = { console, TextDecoder, Math, Number, String, JSON, Date: D, SRV, Map, Set, Object, Array, Promise, Error, Event: function () {}, setTimeout, Response: undefined, CATALOG: JSON.parse(JSON.stringify(CATALOG)) };
  vm.createContext(cx);
  vm.runInContext(`
    var DICT = ${dictSrc};
    var ONLINE = true, lang = 'es', baseCurrency = 'EUR', assets = [], LEDGER = [], TOASTS = [], STORE = null, SERVER = { assets: [], holdings: [] }, TOMBS = [], SERVER_TOMBS = [], JOURNAL = [], READY = true, NET = true, _AURIX_TX_PRICE_CONTRACT = 2;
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
    function _aurixRevokeFlow(id) { const f = LEDGER.find(x => x.id === id); if (f && !f.deletedAt) { f.deletedAt = Date.now(); f.revision = (f.revision || 1) + 1; } }
    function _aurixRecordAssetTombstone(id, at, known, undo) { const prev = TOMBS.find(d => d.id === String(id)), kn = Array.isArray(known) ? [...new Set([].concat(prev && Array.isArray(prev.known) ? prev.known : [], known).map(String))] : null;
      TOMBS = TOMBS.filter(d => d.id !== String(id)).concat([Object.assign({ id: String(id), deletedAt: Math.max(Number.isFinite(at) ? at : Date.now(), prev ? Number(prev.deletedAt) || 0 : 0) }, kn ? { known: kn } : {}, (undo && (!prev || prev.undo || !prev.known)) ? { undo: true } : {})]); }
    function getFallbackData() { return null; }
    function _aurixWlAutoFollow() {}
    function _aurixRecordFunnelStep() {}
    // Guardar = la ruta REAL de la app: _aurixUnionPrepare (lo local con la fila del servidor) y adoptar su resultado.
    const clone = v => JSON.parse(JSON.stringify(v));
    function row() { return clone({ assets: SRV.assets || [], holdings: SRV.holdings || [], deleted_assets: SRV.tombs || [] }); }
    function syncWith(localFlat, other) { OTHER = !!other; try { const p = _aurixUnionPrepare(row(), clone(localFlat)); syncWith.prep = p; return p.flat; } finally { OTHER = false; } }
    // Sin conexión, guardar se queda en el dispositivo; al reconectar, sync() une con el servidor (activos y flujos).
    function save() { if (ONLINE) sync(); }
    function sync() { const flat = syncWith(assets); const p = syncWith.prep; SRV.assets = clone(p.model.assets); SRV.holdings = clone(p.model.holdings);
      SRV.tombs = clone(p.deletedAssets || []); TOMBS = clone(SRV.tombs); assets = clone(flat); mergeLedger(); }
    function mergeLedger() { const m = new Map(); (SRV.ledger || []).forEach(f => m.set(f.id, f));
      LEDGER.forEach(f => { const c = m.get(f.id); if (!c || (f.revision || 1) > (c.revision || 1)) m.set(f.id, f); });
      SRV.ledger = clone([...m.values()].sort((a, b) => (a.id < b.id ? -1 : 1))); LEDGER = clone(SRV.ledger); }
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

// ── Utilidades de los casos
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HS = '﻿Símbolo,Nombre,Cantidad,Precio de compra,Moneda,Fecha\n';
const F = (q, px) => HS + 'ETF-1,Fondo ficticio,' + q + ',' + (px || 100) + ',EUR,2026-11-30';
async function imp(T, q, acct, mode, px) {
  await sleep(4);
  await T.load('f.csv', F(q, px));
  T.run(`_aurixImp.acct = ${JSON.stringify(acct)}; _impApplyAcct(_aurixImp)`);
  if (mode) T.run(`_aurixImp.items[0].mode = ${JSON.stringify(mode)}; _aurixImp.items[0].on = _impAcctOn(_aurixImp.items[0])`);
  const it = T.st().items[0], info = { mode: it.mode, modes: it.modes, on: it.on };
  T.commit(); return info;
}
const online = (T, v) => T.run(`ONLINE = ${!!v}`);
const sync = T => T.run('sync()');
const pull = T => T.run('sync()');
// Economía de la cartera, CUENTA POR CUENTA: por posición, cantidad, coste, realizado, saldos por cuenta y cada lote
// (identidad, tipo, cantidad, precio, cuenta), más los flujos vivos (identidad e importe). Canónica (ordenada).
const eco = T => T.run(`JSON.stringify({ pos: assets.map(a => ({ id: a.id, qty: +(+a.qty).toFixed(8), cost: +(+a.costBasis).toFixed(6), rpl: +(+(a.realizedPnL || 0)).toFixed(6),
  bal: [..._aurixAcctBalances(a).entries()].filter(e => Math.abs(e[1]) > 1e-12).sort(),
  lots: (a.transactions || []).map(x => [String(_aurixSyncTxKey(x)), x.type, +x.qty, +(+x.price).toFixed(6), x.acct || '']).sort() })).sort((p, q) => (p.id < q.id ? -1 : 1)),
  flows: LEDGER.filter(f => !f.deletedAt).map(f => [f.id, f.kind, +(+f.value).toFixed(6)]).sort() })`);
const bal = T => JSON.parse(T.run('JSON.stringify(assets[0] ? [..._aurixAcctBalances(assets[0]).entries()].filter(e => Math.abs(e[1]) > 1e-12).sort() : [])'));
const conflicts = T => JSON.parse(T.run('JSON.stringify(typeof _aurixImpConflicts === "function" ? _aurixImpConflicts().map(c => ({ kind: c.kind, a: c.a, b: c.b, targets: c.targets || [], noKeep: !!c.noKeep })) : [])'));
const resolve = (T, k, choice) => T.run(`aurixImpResolveConflict(_aurixImpConflicts()[${k}], ${JSON.stringify(choice)})`);
const H24 = 24 * 3600e3;
// Un mundo: servidor y dos dispositivos con relojes distintos.
function world(offX, offY) { const srv = { assets: [], holdings: [], tombs: [], ledger: [] }; return { srv, X: tab({ off: offX, srv }), Y: tab({ off: offY, srv }) }; }
// Foto de un mundo (servidor y la copia local de cada dispositivo) para reconectar en órdenes distintos con los
// MISMOS datos.
const devState = T => JSON.parse(T.run('JSON.stringify({ assets, LEDGER, TOMBS })'));
const snap = w => JSON.stringify({ srv: w.srv, X: devState(w.X), Y: devState(w.Y) });
function restore(sn) {
  const o = JSON.parse(sn), w = world(+H24, -H24); Object.assign(w.srv, o.srv);
  for (const k of ['X', 'Y']) w[k].run(`assets = ${JSON.stringify(o[k].assets)}; LEDGER = ${JSON.stringify(o[k].LEDGER)}; TOMBS = ${JSON.stringify(o[k].TOMBS)}; ONLINE = false`);
  return w;
}
function reconnectBoth(w0) {
  const sn = snap(w0), out = [];
  for (const order of [['X', 'Y'], ['Y', 'X']]) {
    const w = restore(sn), [p, q] = order.map(k => w[k]);
    online(p, true); sync(p); online(q, true); sync(q); sync(p); sync(q);
    out.push({ w, ex: eco(w.X), ey: eco(w.Y), cx: JSON.stringify(conflicts(w.X)), cy: JSON.stringify(conflicts(w.Y)) });
  }
  return out;
}
const det = r => r[0].ex === r[1].ex && r[0].ex === r[0].ey && r[1].ex === r[1].ey && r[0].cx === r[1].cx && r[0].cx === r[0].cy;
const E = T => JSON.parse(eco(T));

(async () => {
  console.log('AURIX-IMPORT-DEVICES · ' + path.relative(process.cwd(), APP) + '\n');

  console.log('1 · Relojes desfasados ±24 h: traspasos encadenados');
  { const w = world(+H24, -H24);
    await imp(w.X, '12.50', 'A'); await imp(w.X, '12.50', 'B', 'traspaso'); pull(w.Y);          // X (+24 h): A y A→B
    await imp(w.Y, '12.50', 'C', 'traspaso'); pull(w.X);                                         // Y (−24 h): B→C, después
    const bx = bal(w.X), by = bal(w.Y);
    ok('C', 'A→B en un dispositivo adelantado 24 h y B→C después en otro atrasado 24 h: C tiene los 12,5 (orden causal, no de reloj), en los dos', JSON.stringify(bx) === '[["C",12.5]]' && JSON.stringify(by) === JSON.stringify(bx), JSON.stringify({ bx, by })); }
  { const w = world(-H24, +H24);
    await imp(w.X, '12.50', 'A'); await imp(w.X, '12.50', 'B', 'traspaso'); pull(w.Y);
    await imp(w.Y, '12.50', 'C', 'traspaso'); pull(w.X);
    ok('C', '…y con los relojes al revés (atrasado primero, adelantado después): lo mismo', JSON.stringify(bal(w.X)) === '[["C",12.5]]' && eco(w.X) === eco(w.Y), JSON.stringify(bal(w.X))); }
  { const w = world(+H24, -H24);
    await imp(w.X, '12.50', 'A'); await imp(w.X, '12.50', 'B', 'traspaso'); pull(w.Y);
    await imp(w.Y, '12.50', 'C', 'traspaso'); pull(w.X); await imp(w.X, '12.50', 'D', 'traspaso'); pull(w.Y);   // C→D en el adelantado
    await imp(w.Y, '5', 'A', 'sumar'); pull(w.X);                                                               // A compra después (atrasado)
    ok('C', 'cadena A→B→C→D alternando relojes, y A compra 5 después en el atrasado: D 12,5, A 5 (lo comprado después no viaja por la cadena)',
      JSON.stringify(bal(w.X)) === '[["A",5],["D",12.5]]' && eco(w.X) === eco(w.Y), JSON.stringify(bal(w.X))); }

  console.log('2 · Deshacer en un dispositivo e importar en otro, a la vez y sin conexión');
  const base = async () => { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); pull(w.Y); return w; };
  const undoImport = async () => { const w = await base(); online(w.X, false); online(w.Y, false);
    w.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w.Y, '13.50', 'A'); return w; };
  { const r = reconnectBoth(await undoImport()), w = r[0].w, c = conflicts(w.X), e = E(w.X);
    ok('C', 'el resultado es el MISMO reconectando X→Y o Y→X, en los dos dispositivos (cuentas, lotes, coste, realizado, flujos y conflictos)', det(r), JSON.stringify(r.map(x => [x.ex.slice(0, 160), x.cx]))); 
    ok('C', 'y se DETECTA: la importación de Y se calculó sobre la que X deshizo (conflicto «base»), con lo que decía su archivo (A 13,5)',
      c.length === 1 && c[0].kind === 'base' && c[0].targets.length === 1 && c[0].targets[0].acct === 'A' && c[0].targets[0].target === 13.5 && JSON.stringify(bal(w.X)) === '[["A",1]]', JSON.stringify({ c, b: bal(w.X), e })); }
  for (const [choice, want, wcost, nflows] of [['target', '[["A",13.5]]', 1350, 2], ['undo', '[]', null, 0], ['keep', '[["A",1]]', 100, 1]]) {
    const r = reconnectBoth(await undoImport()), w = r[0].w; const c0 = conflicts(w.X)[0];
    const ch = choice === 'undo' ? 'undo:' + c0.b : choice;
    const done = resolve(w.X, 0, ch) === true; pull(w.Y); pull(w.X);
    const e = E(w.Y), p = e.pos[0];
    const okCost = wcost == null ? !p || p.qty === 0 : Math.abs(p.cost - wcost) < 1e-6 && p.rpl === 0;
    ok('C', `resolver «${choice}» en X: Y lo ve igual, el conflicto desaparece en los dos y las cifras cuadran (saldo ${want}, ${nflows} flujos vivos)`,
      done && JSON.stringify(bal(w.Y)) === want && eco(w.X) === eco(w.Y) && conflicts(w.X).length === 0 && conflicts(w.Y).length === 0 && okCost && e.flows.length === nflows,
      JSON.stringify({ done, b: bal(w.Y), p, f: e.flows.length, c: conflicts(w.Y) }));
    const again = resolve(w.X, 0, ch);
    ok('C', `…y resolver otra vez no hace nada (idempotente: no queda conflicto que resolver)`, again !== true && eco(w.X) === eco(w.Y), String(again)); }

  console.log('3 · La misma importación hecha a la vez en dos dispositivos');
  { const w0 = await base(); online(w0.X, false); online(w0.Y, false); await imp(w0.X, '13.50', 'A'); await imp(w0.Y, '13.50', 'A');
    const r = reconnectBoth(w0), w = r[0].w, c = conflicts(w.X);
    ok('C', 'mismo resultado en los dos órdenes; se detecta como «a la vez» y no se da por bueno en silencio (14,5 hasta que se elige)', det(r) && c.length === 1 && c[0].kind === 'simul' && JSON.stringify(bal(w.X)) === '[["A",14.5]]', JSON.stringify({ c, b: bal(w.X) }));
    resolve(w.Y, 0, 'undo:' + c[0].b); pull(w.X); pull(w.Y); const p = E(w.X).pos[0];
    ok('C', 'deshacer una de las dos: A 13,5, coste 1.350, 2 flujos vivos, sin conflicto, igual en los dos', JSON.stringify(bal(w.X)) === '[["A",13.5]]' && Math.abs(p.cost - 1350) < 1e-6 && E(w.X).flows.length === 2 && !conflicts(w.X).length && eco(w.X) === eco(w.Y), JSON.stringify({ b: bal(w.X), p })); }

  console.log('4 · Dos traspasos de la misma cuenta a la vez');
  { const w0 = await base(); online(w0.X, false); online(w0.Y, false); await imp(w0.X, '12.50', 'B', 'traspaso'); await imp(w0.Y, '12.50', 'C', 'traspaso');
    const r = reconnectBoth(w0), w = r[0].w, c = conflicts(w.X), b = bal(w.X);
    ok('C', 'A→B y A→C sin conocerse: nadie queda en negativo, el reparto es el mismo en los dos órdenes, el capital no se mueve y se pide elegir',
      det(r) && c.length === 1 && c[0].kind === 'simul' && (JSON.stringify(b) === '[["B",12.5]]' || JSON.stringify(b) === '[["C",12.5]]') && E(w.X).flows.length === 1, JSON.stringify({ b, c }));
    const keepC = JSON.stringify(b) === '[["B",12.5]]';   // deshacer el que ganó deja pasar el otro
    const winner = keepC ? c[0].a : c[0].b;
    const which = JSON.parse(w.X.run(`JSON.stringify(assets[0].transactions.flatMap(x => x.acctOut || []).map(o => [o.imp, o.to]))`));
    const toUndo = which.find(x => x[1] === (keepC ? 'B' : 'C'))[0];
    resolve(w.X, 0, 'undo:' + toUndo); pull(w.Y); pull(w.X);
    ok('C', 'deshacer el que ganó: el otro traspaso pasa entero, sin conflicto, igual en los dos', JSON.stringify(bal(w.X)) === (keepC ? '[["C",12.5]]' : '[["B",12.5]]') && !conflicts(w.X).length && eco(w.X) === eco(w.Y), JSON.stringify({ b: bal(w.X), winner })); }

  console.log('5 · Restauraciones, importaciones repetidas y modificaciones a mano');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); const viejo = JSON.stringify(devState(w.X));
    w.X.run('aurixImportRevert(_aurixLastImpId())');
    const Z = tab({ off: -H24, srv: w.srv }); const o = JSON.parse(viejo); Z.run(`assets = ${JSON.stringify(o.assets)}; LEDGER = ${JSON.stringify(o.LEDGER)}; ONLINE = true`); sync(Z); pull(w.X);
    ok('C', 'un dispositivo que RESTAURA una copia de antes de deshacer: lo deshecho no resucita (ni lotes ni flujos), y los tres coinciden',
      JSON.stringify(bal(Z)) === '[]' && E(Z).flows.length === 0 && eco(Z) === eco(w.X), JSON.stringify({ b: bal(Z), f: E(Z).flows })); }
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); const e1 = eco(w.X); await imp(w.X, '12.50', 'A'); pull(w.Y); const i = await imp(w.Y, '12.50', 'A');
    ok('C', 'el mismo archivo otra vez, en el mismo dispositivo y en el otro: no escribe nada (idempotente)', eco(w.X) === e1 && !i.on && eco(w.Y) === eco(w.X), JSON.stringify(i)); }
  { const w0 = await base(); online(w0.X, false); online(w0.Y, false);
    const edit = (T, px) => T.run(`{ const x = assets[0].transactions[0]; x.price = ${px}; x.pvPrice = ${px}; x.editedAt = _aurixImpStamp(x); syncCostBasisFromTransactions(assets[0]); save(); }`);
    edit(w0.X, 90); edit(w0.Y, 110);
    const r = reconnectBoth(w0), p = E(r[0].w.X).pos[0];
    ok('C', 'dos dispositivos corrigen a mano el precio del mismo lote sin conexión: el mismo resultado en los dos órdenes (gana el sello mayor), y el coste lo sigue', det(r) && [1125, 1375].includes(Math.round(p.cost)), JSON.stringify(p)); }
  { const w0 = await base(); online(w0.X, false); online(w0.Y, false);
    const edit = (T, px) => T.run(`{ const x = assets[0].transactions[0]; x.price = ${px}; x.pvPrice = ${px}; x.editedAt = 777; syncCostBasisFromTransactions(assets[0]); save(); }`);
    edit(w0.X, 90); edit(w0.Y, 110);
    const r = reconnectBoth(w0);
    ok('C', 'el MISMO sello en los dos (empate): el resultado no depende del orden de reconexión (desempate por contenido)', det(r), JSON.stringify(r.map(x => x.ex.slice(0, 200)))); }

  console.log('5b · El mismo lote atribuido a la vez a cuentas distintas');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', null); pull(w.Y); online(w.X, false); online(w.Y, false);
    await imp(w.X, '12.50', 'A', 'adopt'); await imp(w.Y, '12.50', 'B', 'adopt');
    const r = reconnectBoth(w), W = r[0].w, c = conflicts(W.X), b = bal(W.X);
    ok('C', 'X lo atribuye a A y Y a B sin conocerse: un solo dueño (el mismo en los dos órdenes), nada duplicado, y se pide elegir',
      det(r) && c.length === 1 && c[0].kind === 'simul' && (JSON.stringify(b) === '[["A",12.5]]' || JSON.stringify(b) === '[["B",12.5]]') && E(W.X).flows.length === 1, JSON.stringify({ b, c }));
    const owner = b[0][0], other = owner === 'A' ? 'B' : 'A';
    const ids = JSON.parse(W.X.run('JSON.stringify({ win: assets[0].transactions[0].acctBy, alt: (assets[0].transactions[0].acctByAlt || []).map(e => e.id) })'));
    resolve(W.X, 0, 'undo:' + ids.win); pull(W.Y); pull(W.X);
    ok('C', 'deshacer la atribución que ganó: pasa a mandar la otra (el lote es de ' + other + '), sin conflicto, igual en los dos', JSON.stringify(bal(W.Y)) === `[["${other}",12.5]]` && !conflicts(W.X).length && eco(W.X) === eco(W.Y), JSON.stringify({ b: bal(W.Y), ids, c: conflicts(W.X) })); }
  { const w = world(+H24, -H24); await imp(w.X, '12.50', null); pull(w.Y); online(w.X, false); online(w.Y, false);
    await imp(w.X, '12.50', 'A', 'adopt'); await imp(w.Y, '12.50', 'B', 'adopt');
    const r = reconnectBoth(w), W = r[0].w; const b0 = bal(W.X);
    resolve(W.Y, 0, 'keep'); pull(W.X); pull(W.Y);
    ok('C', '«Las dos están bien»: queda el dueño que había, ya sin conflicto, en los dos', JSON.stringify(bal(W.X)) === JSON.stringify(b0) && !conflicts(W.X).length && !conflicts(W.Y).length && eco(W.X) === eco(W.Y), JSON.stringify(bal(W.X))); }

  console.log('6 · Datos de la v961 (traspasos sin base causal) y lo que no cambia');
  { const T = tab(); await imp(T, '12.50', 'A'); await imp(T, '12.50', 'B', 'traspaso');
    T.run(`assets[0].transactions.forEach(x => (x.acctOut || []).forEach(o => { delete o.id; delete o.basis; delete o.after; delete o.deps; })); assets[0].transactions.forEach(x => { if (x.imp) delete x.imp.deps; })`);
    ok('C', 'un traspaso de la v961 (sin base causal ni dependencias) da lo mismo que antes y no fabrica conflictos', JSON.stringify(bal(T)) === '[["B",12.5]]' && conflicts(T).length === 0, JSON.stringify({ b: bal(T), c: conflicts(T) })); }
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); pull(w.Y); await imp(w.Y, '7.75', 'B'); pull(w.X); await imp(w.X, '13.50', 'A'); pull(w.Y);
    ok('C', 'importaciones en orden, alternando dispositivos y relojes: ningún conflicto, A 13,5 y B 7,75 en los dos', !conflicts(w.X).length && JSON.stringify(bal(w.Y)) === '[["A",13.5],["B",7.75]]' && eco(w.X) === eco(w.Y), JSON.stringify({ b: bal(w.Y), c: conflicts(w.X) })); }
  { const w0 = await base(); online(w0.X, false); online(w0.Y, false); await imp(w0.X, '13.50', 'A'); await imp(w0.Y, '7.75', 'B');
    const r = reconnectBoth(w0);
    ok('C', 'dos importaciones a la vez en CUENTAS DISTINTAS: no es un conflicto; A 13,5 y B 7,75', det(r) && !conflicts(r[0].w.X).length && JSON.stringify(bal(r[0].w.X)) === '[["A",13.5],["B",7.75]]', JSON.stringify({ b: bal(r[0].w.X), c: conflicts(r[0].w.X) })); }

  console.log('7 · Auditoría independiente (31-12): casos que no estaban cubiertos');
  {
  const P = T => { const e = E(T); return e.pos[0] || null; };
  const show = T => JSON.stringify({ b: bal(T), p: P(T) && { qty: P(T).qty, cost: P(T).cost, rpl: P(T).rpl, lots: P(T).lots.length }, f: E(T).flows.length, c: conflicts(T).map(c => c.kind) });
  const neg = T => bal(T).some(e => e[1] < -1e-9);
  const sumBal = T => +bal(T).reduce((s, e) => s + e[1], 0).toFixed(8);
  const off = (...Ts) => Ts.forEach(T => online(T, false));
  const base = async () => { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); pull(w.Y); return w; };
  const undoImport = async () => { const w = await base(); online(w.X, false); online(w.Y, false);
    w.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w.Y, '13.50', 'A'); return w; };
  const syncAll = (...Ts) => { for (let k = 0; k < 2; k++) Ts.forEach(T => { online(T, true); sync(T); }); };
  console.log('S1 · Bajar saldo de A en Y mientras X traspasa A→B (sin conexión)');
  { const w0 = await base(); off(w0.X, w0.Y);
    await imp(w0.X, '12.50', 'B', 'traspaso');      // X: A→B 12,5
    await imp(w0.Y, '10', 'A');                       // Y: A 12,5 → 10 (venta a coste 2,5)
    const r = reconnectBoth(w0), w = r[0].w;
    console.log('    ', show(w.X));
    ok('S1', 'determinista en los dos órdenes', det(r));
    ok('S1', 'ninguna cuenta en negativo', !neg(w.X), JSON.stringify(bal(w.X)));
    ok('S1', 'la suma de saldos por cuenta = cantidad de la posición', Math.abs(sumBal(w.X) - P(w.X).qty) < 1e-9, sumBal(w.X) + ' vs ' + P(w.X).qty);
    ok('S1', 'se detecta como conflicto', conflicts(w.X).length >= 1, JSON.stringify(conflicts(w.X)));
    const kb = conflicts(w.X).findIndex(c => c.kind === 'simul'); if (kb >= 0) { resolve(w.X, kb, 'keep'); pull(w.Y); pull(w.X); }
    ok('S1', '«Las dos están bien» deja un estado sin saldos negativos', !neg(w.X), JSON.stringify(bal(w.X))); }

  console.log('S2 · Deshacer el traspaso del medio de una cadena y resolver «Dejar como decía el archivo»');
  { const w = world(+H24, -H24);
    await imp(w.X, '12.50', 'A'); await imp(w.X, '12.50', 'B', 'traspaso'); pull(w.Y);
    off(w.X, w.Y);
    w.X.run('aurixImportRevert(_aurixLastImpId())');          // X deshace A→B
    await imp(w.Y, '12.50', 'C', 'traspaso');                  // Y hace B→C a la vez
    const r = reconnectBoth(w), W = r[0].w;
    console.log('     tras unir:', show(W.X));
    const c = conflicts(W.X);
    ok('S2', 'determinista y conflicto «base» detectado', det(r) && c.some(x => x.kind === 'base'), JSON.stringify(c));
    const k = c.findIndex(x => x.kind === 'base');
    const tg = k >= 0 && c[k].targets.length;
    if (tg) { resolve(W.X, k, 'target'); pull(W.Y); pull(W.X); }
    console.log('     tras «target»:', show(W.X));
    const p = P(W.X);
    ok('S2', 'resolver «Dejar C 12,5» NO compra: la cantidad total sigue en 12,5, coste 1.250 y un solo flujo vivo', !tg || (p.qty === 12.5 && Math.abs(p.cost - 1250) < 1e-6 && E(W.X).flows.length === 1), show(W.X)); }

  console.log('S3 · El mismo conflicto resuelto distinto en dos dispositivos sin conexión');
  { const w0 = await base(); off(w0.X, w0.Y); await imp(w0.X, '13.50', 'A'); await imp(w0.Y, '13.50', 'A');
    const r = reconnectBoth(w0), W = r[0].w, c = conflicts(W.X);
    off(W.X, W.Y);
    resolve(W.X, 0, 'undo:' + c[0].a);   // X se queda con b
    resolve(W.Y, 0, 'undo:' + c[0].b);   // Y se queda con a
    syncAll(W.X, W.Y);
    console.log('    ', show(W.X));
    ok('S3', 'no se pierden LAS DOS importaciones en silencio (o queda 13,5, o se vuelve a pedir elegir)', JSON.stringify(bal(W.X)) === '[["A",13.5]]' || conflicts(W.X).length > 0, show(W.X));
    ok('S3', 'igual en los dos', eco(W.X) === eco(W.Y)); }

  { const w0 = await base(); off(w0.X, w0.Y); await imp(w0.X, '13.50', 'A'); await imp(w0.Y, '13.50', 'A');
    const r = reconnectBoth(w0), W = r[0].w, c = conflicts(W.X);
    off(W.X, W.Y); resolve(W.X, 0, 'undo:' + c[0].a); resolve(W.Y, 0, 'undo:' + c[0].b); syncAll(W.X, W.Y);
    const c2 = conflicts(W.X), k = c2.findIndex(x => x.kind === 'decision');
    const okDet = k >= 0 && c2[k].targets.length >= 1 && JSON.stringify(bal(W.X)) === '[["A",12.5]]';
    if (k >= 0) { resolve(W.Y, k, 'target'); syncAll(W.X, W.Y); }
    ok('S3', 'resuelto distinto en los dos: se pide elegir otra vez («decisión») y «dejar como decía el archivo» deja A 13,5, coste 1.350, sin conflicto, igual en los dos',
      okDet && JSON.stringify(bal(W.X)) === '[["A",13.5]]' && Math.abs(P(W.X).cost - 1350) < 1e-6 && !conflicts(W.X).length && !conflicts(W.Y).length && eco(W.X) === eco(W.Y), JSON.stringify({ c2, after: show(W.X) })); }

  console.log('S4 · «Dejar como decía el archivo» pulsado en los dos dispositivos a la vez');
  { const r0 = reconnectBoth(await undoImport()), W = r0[0].w; off(W.X, W.Y);
    resolve(W.X, 0, 'target'); resolve(W.Y, 0, 'target'); syncAll(W.X, W.Y);
    console.log('    ', show(W.X));
    ok('S4', 'A no supera lo que decía el archivo (13,5) sin pedir elegir', JSON.stringify(bal(W.X)) === '[["A",13.5]]' || conflicts(W.X).length > 0, show(W.X));
    ok('S4', 'A queda en 13,5 (ni compra doble)', JSON.stringify(bal(W.X)) === '[["A",13.5]]', show(W.X)); }

  console.log('S5 · Deshacer la resolución «target»');
  { const r0 = reconnectBoth(await undoImport()), W = r0[0].w;
    resolve(W.X, 0, 'target'); pull(W.Y); pull(W.X);
    const last = W.X.run('_aurixLastImpId()'); const undone = W.X.run('aurixImportRevert(_aurixLastImpId())'); pull(W.Y); pull(W.X);
    console.log('     deshecha', undone, show(W.X));
    ok('S5', 'si se deshace la resolución, o vuelve el conflicto o la cuenta no queda en el saldo que no cuadra (1) sin aviso', !(JSON.stringify(bal(W.X)) === '[["A",1]]' && conflicts(W.X).length === 0), show(W.X)); }

  console.log('S6 · Tres dispositivos actualizan el saldo de la misma cuenta a la vez');
  { const srv = { assets: [], holdings: [], tombs: [], ledger: [] }; const X = tab({ off: +H24, srv }), Y = tab({ off: -H24, srv }), Z = tab({ off: 0, srv });
    await imp(X, '12.50', 'A'); pull(Y); pull(Z); off(X, Y, Z);
    await imp(X, '13.50', 'A'); await imp(Y, '13.50', 'A'); await imp(Z, '13.50', 'A');
    syncAll(Z, X, Y);
    const c = conflicts(X); console.log('    ', show(X));
    ok('S6', 'tres pares «simul» detectados y los tres dispositivos iguales', c.length === 3 && c.every(x => x.kind === 'simul') && eco(X) === eco(Y) && eco(Y) === eco(Z), JSON.stringify(c.map(x => x.kind)));
    // resolver dos: deshacer dos de las tres → 13,5 y sin conflicto
    const ids = [...new Set(c.flatMap(x => [x.a, x.b]))].sort();
    X.run(`aurixImpResolveConflict(_aurixImpConflicts().find(c => c.a === ${JSON.stringify(ids[0])} || c.b === ${JSON.stringify(ids[0])}), 'undo:' + ${JSON.stringify(ids[0])})`);
    X.run(`aurixImpResolveConflict(_aurixImpConflicts().find(c => c.a === ${JSON.stringify(ids[1])} || c.b === ${JSON.stringify(ids[1])}), 'undo:' + ${JSON.stringify(ids[1])})`);
    syncAll(X, Y, Z);
    console.log('     tras deshacer dos:', show(Z));
    ok('S6', 'deshaciendo dos: A 13,5, coste 1.350, 2 flujos, sin conflicto, en los tres', JSON.stringify(bal(Z)) === '[["A",13.5]]' && Math.abs(P(Z).cost - 1350) < 1e-6 && E(Z).flows.length === 2 && !conflicts(Z).length && eco(X) === eco(Z) && eco(Y) === eco(Z), show(Z)); }

  console.log('S7 · Precio editado a mano en un dispositivo mientras otro atribuye ese lote a una cuenta');
  { const w = world(-H24, +H24); await imp(w.X, '12.50', null); pull(w.Y); off(w.X, w.Y);
    await imp(w.X, '12.50', 'A', 'adopt');                                       // X (−24 h) atribuye a A
    w.Y.run(`{ const x = assets[0].transactions[0]; x.price = 90; x.pvPrice = 90; x.editedAt = _aurixImpStamp(x); syncCostBasisFromTransactions(assets[0]); save(); }`);   // Y (+24 h) corrige el precio
    const r = reconnectBoth(w), W = r[0].w; console.log('    ', show(W.X));
    ok('S7', 'determinista', det(r));
    ok('S7', 'la atribución a A no se pierde (A 12,5)', JSON.stringify(bal(W.X)) === '[["A",12.5]]', show(W.X));
    ok('S7', 'y el precio corregido tampoco (coste 1.125)', Math.abs(P(W.X).cost - 1125) < 1e-6, show(W.X)); }
  { const w = world(-H24, +H24); await imp(w.X, '12.50', 'A'); pull(w.Y); off(w.X, w.Y);
    await imp(w.X, '12.50', 'B', 'traspaso');
    w.Y.run(`{ const x = assets[0].transactions[0]; x.price = 90; x.pvPrice = 90; x.editedAt = _aurixImpStamp(x); syncCostBasisFromTransactions(assets[0]); save(); }`);
    const r = reconnectBoth(w), W = r[0].w; console.log('    ', show(W.X));
    ok('S7', 'precio editado (+24 h) mientras otro traspasa (−24 h): B 12,5 y coste 1.125', det(r) && JSON.stringify(bal(W.X)) === '[["B",12.5]]' && Math.abs(P(W.X).cost - 1125) < 1e-6, show(W.X)); }

  console.log('S8 · Borrar el lote que lleva un traspaso en un dispositivo mientras otro deshace ese traspaso');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); await sleep(4); await imp(w.X, '5', 'A', 'sumar'); await imp(w.X, '17.50', 'B', 'traspaso'); pull(w.Y);
    console.log('     antes:', show(w.X));
    off(w.X, w.Y);
    w.Y.run('aurixImportRevert(_aurixLastImpId())');     // Y deshace el traspaso
    // X borra a mano el último lote de compra (el que lleva el traspaso): ruta real (lápida + rehome)
    w.X.run(`{ const a = assets[0]; const i = a.transactions.map((x, k) => [x, k]).filter(e => e[0].acctOut).map(e => e[1])[0]; _aurixRecordTxTombstone(a, a.transactions[i]); const rm = a.transactions.splice(i, 1)[0]; _aurixAcctOutRehome(a, rm); syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    const r = reconnectBoth(w), W = r[0].w; console.log('     tras unir:', show(W.X));
    ok('S8', 'determinista', det(r));
    ok('S8', 'el traspaso deshecho no resucita: no hay nada en B', !bal(W.X).some(e => e[0] === 'B'), show(W.X)); }

  console.log('S10 · Falsos positivos de conflictos');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', null); pull(w.Y); await imp(w.Y, '3', null); pull(w.X); await imp(w.X, '12.50', 'A', 'adopt'); pull(w.Y); await imp(w.Y, '20', 'A'); pull(w.X);
    await imp(w.X, '4', 'B', 'sumar'); pull(w.Y); await imp(w.Y, '10', 'B', 'traspaso'); pull(w.X);
    console.log('    ', show(w.X));
    ok('S10', 'mezcla en orden (sin cuenta, adopt, saldo, sumar, traspaso), alternando dispositivos: ningún conflicto', conflicts(w.X).length === 0 && conflicts(w.Y).length === 0 && eco(w.X) === eco(w.Y), JSON.stringify(conflicts(w.X))); }
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); pull(w.Y); off(w.X, w.Y);
    w.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w.Y, '5', 'A', 'sumar');
    const r = reconnectBoth(w), W = r[0].w; console.log('    ', show(W.X));
    ok('S10', '«sumar» (no es diferencia) a la vez que se deshace la anterior: no se le dice al usuario que «su diferencia ya no cuadra»', !conflicts(W.X).some(c => c.kind === 'base'), JSON.stringify(conflicts(W.X))); }
  { const w = world(+H24, -H24); await imp(w.X, '12.50', null); pull(w.Y); off(w.X, w.Y);
    w.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w.Y, '5', null);
    const r = reconnectBoth(w), W = r[0].w; console.log('    ', show(W.X));
    ok('S10', 'sin cuenta: importar 5 mientras otro deshace la de 12,5 no da conflicto de cuenta', !conflicts(W.X).length, JSON.stringify(conflicts(W.X))); }

  console.log('S11 · Idempotencia de sync() repetido');
  { const r = reconnectBoth(await undoImport()), W = r[0].w; const e0 = eco(W.X), s0 = JSON.stringify(W.srv);
    for (let k = 0; k < 5; k++) { sync(W.X); sync(W.Y); }
    ok('S11', 'cinco sync() más no cambian ni la economía ni el servidor', eco(W.X) === e0 && JSON.stringify(W.srv) === s0 && eco(W.Y) === e0); }
  { const w = world(+H24, -H24); await imp(w.X, '12.50', null); pull(w.Y); off(w.X, w.Y);
    await imp(w.X, '12.50', 'A', 'adopt'); await imp(w.Y, '12.50', 'B', 'adopt');
    const r = reconnectBoth(w), W = r[0].w; const e0 = eco(W.X), s0 = JSON.stringify(W.srv);
    for (let k = 0; k < 5; k++) { sync(W.Y); sync(W.X); }
    ok('S11', '…con atribución alternativa (acctByAlt): estable', eco(W.X) === e0 && JSON.stringify(W.srv) === s0); }

  console.log('S12 · Traspaso parcial y otro del mismo origen; dos parciales a la vez');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); await imp(w.X, '5', 'B', 'traspaso'); pull(w.Y);
    await imp(w.Y, '7.50', 'C', 'traspaso'); pull(w.X);
    console.log('    ', show(w.X));
    ok('S12', 'A→B 5 y luego A→C 7,5 en el otro (reloj −24 h): B 5, C 7,5, A 0', JSON.stringify(bal(w.X)) === '[["B",5],["C",7.5]]' && eco(w.X) === eco(w.Y), show(w.X)); }
  { const w0 = await base(); off(w0.X, w0.Y); await imp(w0.X, '5', 'B', 'traspaso'); await imp(w0.Y, '5', 'C', 'traspaso');
    const r = reconnectBoth(w0), W = r[0].w; console.log('    ', show(W.X));
    ok('S12', 'A→B 5 y A→C 5 a la vez (caben los dos): A 2,5, B 5, C 5, sin pérdida', det(r) && JSON.stringify(bal(W.X)) === '[["A",2.5],["B",5],["C",5]]', show(W.X)); }

  console.log('S13 · Copia vieja restaurada después de resolver');
  for (const ch of ['keep', 'target', 'undo']) {
    const r0 = reconnectBoth(await undoImport()), W = r0[0].w; const old = devState(W.Y); const c0 = conflicts(W.X)[0];
    resolve(W.X, 0, ch === 'undo' ? 'undo:' + c0.b : ch); pull(W.Y); pull(W.X); const e1 = eco(W.X);
    const Z = tab({ off: +2 * H24, srv: W.srv }); Z.run(`assets = ${JSON.stringify(old.assets)}; LEDGER = ${JSON.stringify(old.LEDGER)}; TOMBS = ${JSON.stringify(old.TOMBS)}; ONLINE = true`); sync(Z); pull(W.X);
    ok('S13', `resolver «${ch}» y luego otro dispositivo (+48 h) sube una copia de antes: nada cambia y el conflicto no vuelve`, eco(Z) === e1 && eco(W.X) === e1 && !conflicts(Z).length, show(Z)); }

  console.log('S14 · Activo en USD: saldo y traspaso');
  { const HU = HS; const w = world(+H24, -H24);
    const impU = async (T, q, acct, mode) => { await sleep(4); await T.load('u.csv', HU + 'EFX,Empresa Ficticia,' + q + ',40,USD,2026-11-30'); T.run(`_aurixImp.acct = ${JSON.stringify(acct)}; _impApplyAcct(_aurixImp)`); if (mode) T.run(`_aurixImp.items[0].mode = ${JSON.stringify(mode)}; _aurixImp.items[0].on = _impAcctOn(_aurixImp.items[0])`); T.commit(); };
    await impU(w.X, 10, 'A'); pull(w.Y); off(w.X, w.Y); await impU(w.X, 10, 'B', 'traspaso'); await impU(w.Y, 8, 'A');
    const r = reconnectBoth(w), W = r[0].w; console.log('    ', show(W.X));
    ok('S14', 'USD: traspaso A→B y A baja a 8 a la vez: sin negativos y la suma de cuentas = cantidad', det(r) && !neg(W.X) && Math.abs(sumBal(W.X) - P(W.X).qty) < 1e-9, show(W.X)); }

  console.log('S15 · Lápida con `known` y operación periódica (rec)');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); pull(w.Y); off(w.X, w.Y);
    w.X.run('aurixImportRevert(_aurixLastImpId())');
    w.Y.run(`{ const a = assets[0]; a.transactions.push({ type: 'buy', qty: 1, price: 100, ts: Date.now(), rec: 'r1:2026-12-31', pv: 2, pvPrice: 100 }); syncQtyFromTransactions(a); syncCostBasisFromTransactions(a); save(); }`);
    const r = reconnectBoth(w), W = r[0].w; console.log('    ', show(W.X));
    ok('S15', 'la aportación periódica hecha a la vez sobrevive y sólo ella (qty 1, coste 100)', det(r) && P(W.X) && P(W.X).qty === 1 && Math.abs(P(W.X).cost - 100) < 1e-6, show(W.X)); }

  }
  console.log('8 · Coherencia lote ⇄ flujo de capital (auditoría de Marketing, 2.ª pasada)');
  // Cada lote de compra o venta vivo tiene su flujo vivo en su mismo instante, y cada flujo vivo, su lote.
  const coherent = T => JSON.parse(T.run(`JSON.stringify((() => { const lots = [], fl = LEDGER.filter(f => !f.deletedAt && (f.kind === 'asset_add' || f.kind === 'asset_remove'));
    assets.forEach(a => (a.transactions || []).forEach(x => { if (x && (x.type === 'buy' || x.type === 'sell')) lots.push(a.id + '|' + x.ts + '|' + (x.type === 'sell' ? 'asset_remove' : 'asset_add')); }));
    const fk = fl.map(f => f.assetId + '|' + f.ts + '|' + f.kind).sort(); return JSON.stringify(lots.sort()) === JSON.stringify(fk) ? true : { lots: lots.sort(), flows: fk }; })())`));
  for (const [cx, cy] of [['keep', 'undo'], ['undo', 'keep'], ['target', 'undo'], ['target', 'keep'], ['keep', 'keep'], ['target', 'target']]) {
    const w0 = world(+H24, -H24); await imp(w0.X, '12.50', 'A'); pull(w0.Y); online(w0.X, false); online(w0.Y, false);
    w0.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w0.Y, '13.50', 'A');
    const r = reconnectBoth(w0), W = r[0].w, c = conflicts(W.X)[0];
    online(W.X, false); online(W.Y, false);
    resolve(W.X, 0, cx === 'undo' ? 'undo:' + c.b : cx); resolve(W.Y, 0, cy === 'undo' ? 'undo:' + c.b : cy);
    online(W.X, true); online(W.Y, true); sync(W.X); sync(W.Y); sync(W.X);
    const k = coherent(W.X);
    ok('C', `X «${cx}» y Y «${cy}» a la vez, relojes ±24 h: ningún lote sin su flujo ni flujo sin su lote, sin negativos, igual en los dos`,
      k === true && !bal(W.X).some(e => e[1] < -1e-9) && eco(W.X) === eco(W.Y), JSON.stringify({ k, b: bal(W.X), c: conflicts(W.X).map(x => x.kind) })); }
  console.log('9 · Tres dispositivos: X deshace, Y importa 13,5 y Z importa 14, sin conexión (Marketing, 2.ª pasada)');
  for (const [pol, want] of [['target-keep', '[["A",14]]'], ['keep-keep', '[["A",2.5]]'], ['undo', '[]']]) {
    const srv = { assets: [], holdings: [], tombs: [], ledger: [] }, X = tab({ off: +H24, srv }), Y = tab({ off: -H24, srv }), Z = tab({ off: 0, srv });
    await imp(X, '12.50', 'A'); pull(Y); pull(Z); [X, Y, Z].forEach(T => online(T, false));
    X.run('aurixImportRevert(_aurixLastImpId())'); await imp(Y, '13.50', 'A'); await imp(Z, '14', 'A');
    [X, Y, Z].forEach(T => { online(T, true); sync(T); }); [X, Y, Z].forEach(T => sync(T));
    let g = 0;
    for (; g < 8 && conflicts(Z).length; g++) {
      const c0 = conflicts(Z)[0], ch = pol === 'undo' ? 'undo:' + c0.b : (c0.kind === 'base' && pol === 'target-keep') ? 'target' : 'keep';
      resolve(Z, 0, ch); [X, Y, Z].forEach(T => sync(T));
    }
    ok('C', `política «${pol}»: se resuelve en ${g} pasos sin que vuelvan conflictos, el saldo es ${want}, cada lote con su flujo, y los tres iguales`,
      !conflicts(Z).length && JSON.stringify(bal(Z)) === want && coherent(Z) === true && eco(X) === eco(Z) && eco(Y) === eco(Z), JSON.stringify({ g, b: bal(Z), c: conflicts(Z).map(c => c.kind), k: coherent(Z) })); }
  console.log('10 · Tres dispositivos resuelven a la vez conflictos distintos (Marketing, 3.ª pasada: N7)');
  {
  function world3() { const srv = { assets: [], holdings: [], tombs: [], ledger: [] }; return { srv, X: tab({ off: +H24, srv }), Y: tab({ off: -H24, srv }), Z: tab({ off: 0, srv }) }; }
  const snap3 = w => JSON.stringify({ srv: w.srv, X: devState(w.X), Y: devState(w.Y), Z: devState(w.Z) });
  function restore3(sn) { const o = JSON.parse(sn), w = world3(); Object.assign(w.srv, o.srv);
    for (const k of ['X', 'Y', 'Z']) w[k].run(`assets = ${JSON.stringify(o[k].assets)}; LEDGER = ${JSON.stringify(o[k].LEDGER)}; TOMBS = ${JSON.stringify(o[k].TOMBS)}; ONLINE = false`); return w; }
  const PERMS = [['X','Y','Z'],['X','Z','Y'],['Y','X','Z'],['Y','Z','X'],['Z','X','Y'],['Z','Y','X']];
  function reconnect3(w0) { const sn = snap3(w0); return PERMS.map(ord => { const w = restore3(sn); ord.forEach(k => { online(w[k], true); sync(w[k]); }); ord.forEach(k => sync(w[k])); ord.forEach(k => sync(w[k]));
    return { ord: ord.join(''), w, e: ['X','Y','Z'].map(k => eco(w[k])), c: ['X','Y','Z'].map(k => JSON.stringify(conflicts(w[k]))) }; }); }
  const det3 = r => r.every(x => x.e.every(v => v === r[0].e[0]) && x.c.every(v => v === r[0].c[0]));
  const negs = T => bal(T).filter(([, v]) => v < -1e-9);
  // Coherencia lote ⇄ flujo: cada lote vivo con importación tiene su flujo vivo (mismo ts), y ningún flujo vivo sin lote.
  const coh = T => JSON.parse(T.run(`JSON.stringify((() => { const lots = []; assets.forEach(a => (a.transactions||[]).forEach(x => { if (x.type==='buy'||x.type==='sell') lots.push(a.id+':'+Number(x.ts)); }));
    const fl = LEDGER.filter(f => !f.deletedAt).map(f => f.assetId+':'+Number(f.ts)); return { sinFlujo: lots.filter(l => !fl.includes(l)).length, sinLote: fl.filter(f => !lots.includes(f)).length }; })())`));
  const combos = [['target','undo','keep'], ['undo','target','keep'], ['keep','undo','undo'], ['target','target','undo'], ['undo','undo','keep'], ['target','keep','undo']];
  for (const cmb of combos) {
    const w = world3(); await imp(w.X, '12.50', 'A'); pull(w.Y); pull(w.Z);
    ['X','Y','Z'].forEach(k => online(w[k], false));
    w.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w.Y, '13.50', 'A'); await imp(w.Z, '14', 'A');
    const r0 = reconnect3(w), W = r0[0].w;
    const cs = conflicts(W.X);   // [base(Y), base(Z), simul(Y,Z)] — cada dispositivo resuelve UNO distinto, a la vez
    ['X','Y','Z'].forEach(k => online(W[k], false));
    ['X','Y','Z'].forEach((k, i) => { const c = cs[i], ch = cmb[i]; const idx = conflicts(W[k]).findIndex(x => x.a === c.a && x.b === c.b);
      const choice = ch === 'undo' ? 'undo:' + c.b : (ch === 'target' && c.kind !== 'base') ? 'keep' : ch; resolve(W[k], idx, choice); });
    const r = reconnect3(W), V = r[0].w, b = bal(V.X), c2 = conflicts(V.X), h = coh(V.X);
    ok('N7', `X/Y/Z resuelven a la vez conflictos distintos (${cmb.join('/')}): 6 órdenes iguales, sin negativos, lote⇄flujo coherente`, det3(r) && !negs(V.X).length && !h.sinFlujo && !h.sinLote, JSON.stringify({ b, h, c2: c2.map(x => x.kind) }));
    console.log('     saldo', JSON.stringify(b), '· conflictos que quedan', JSON.stringify(c2.map(x => x.kind)), '· coherencia', JSON.stringify(h));
    // y se puede terminar: resolver lo que quede en X con «keep»
    let g = 0; while (conflicts(V.X).length && g++ < 6) { const c0 = conflicts(V.X)[0]; resolve(V.X, 0, c0.noKeep ? 'undo:' + c0.b : 'keep'); } ['X','Y','Z'].forEach(k => sync(V[k])); ['X','Y','Z'].forEach(k => sync(V[k]));
    ok('N7', '…y lo que quede se cierra en ≤ 6 pasos (dos correcciones que no se conocían: deshaciendo una), igual en los tres y coherente', !conflicts(V.X).length && !conflicts(V.Z).length && eco(V.X) === eco(V.Y) && eco(V.Y) === eco(V.Z) && !coh(V.X).sinFlujo && !coh(V.X).sinLote, JSON.stringify({ g, c: conflicts(V.X).map(x => x.kind) }));
  }
  }
  { // H4 · dos «como decía el archivo» que no se conocían: no se ofrece «las dos están bien»
    const srv = { assets: [], holdings: [], tombs: [], ledger: [] }, X = tab({ off: +H24, srv }), Y = tab({ off: -H24, srv }), Z = tab({ off: 0, srv });
    await imp(X, '12.50', 'A'); pull(Y); pull(Z); [X, Y, Z].forEach(T => online(T, false));
    X.run('aurixImportRevert(_aurixLastImpId())'); await imp(Y, '13.50', 'A'); await imp(Z, '14', 'A');
    [X, Y, Z].forEach(T => { online(T, true); sync(T); }); [X, Y, Z].forEach(T => sync(T));
    const cs = conflicts(X), i1 = cs.findIndex(c => c.kind === 'base' && c.b === cs[0].b), i2 = cs.findIndex(c => c.kind === 'base' && c.b !== cs[0].b);
    [X, Y].forEach(T => online(T, false)); resolve(X, i1, 'target'); resolve(Y, conflicts(Y).findIndex(c => c.kind === 'base' && c.b === cs[i2].b), 'target');
    [X, Y, Z].forEach(T => { online(T, true); sync(T); }); [X, Y, Z].forEach(T => sync(T));
    const adj = conflicts(X).find(c => c.kind === 'simul' && c.noKeep);
    const refused = adj ? X.run(`aurixImpResolveConflict(_aurixImpConflicts().find(c => c.noKeep), 'keep')`) : null;
    ok('C', 'H4 · dos correcciones a la vez de conflictos distintos: se detectan juntas y «las dos están bien» no se acepta (ningún archivo dijo la suma)', !!adj && refused === false, JSON.stringify({ c: conflicts(X).map(c => c.kind + (c.noKeep ? '!' : '')), refused })); }
  console.log('11 · Lápida «known»: vaciar, editar a mano y reimportar a la vez (Marketing, 4.ª pasada: N8–N10)');
  {
  const coh = T => JSON.parse(T.run(`JSON.stringify((() => { const lots = []; assets.forEach(a => (a.transactions||[]).forEach(x => { if (x.type==='buy'||x.type==='sell') lots.push(a.id+':'+Number(x.ts)); }));
    const fl = LEDGER.filter(f => !f.deletedAt).map(f => f.assetId+':'+Number(f.ts)); return { sinFlujo: lots.filter(l => !fl.includes(l)).length, sinLote: fl.filter(f => !lots.includes(f)).length }; })())`));
  const cohOk = T => { const h = coh(T); return !h.sinFlujo && !h.sinLote; };
  console.log('N8 · La posición se vacía en X mientras Y (reloj −24 h) añade una compra NUEVA sin conexión');
  for (const [ox, oy] of [[+H24, -H24], [-H24, +H24]]) {
    const w = world(ox, oy); await imp(w.X, '12.50', 'A'); pull(w.Y); online(w.X, false); online(w.Y, false);
    w.X.run('aurixImportRevert(_aurixLastImpId())'); await imp(w.Y, '5', 'B');      // Y: compra nueva en otra cuenta
    const r = reconnectBoth(w), W = r[0].w;
    ok('N8', `relojes X ${ox > 0 ? '+' : '−'}24 h / Y ${oy > 0 ? '+' : '−'}24 h: la compra nueva de Y sobrevive con su flujo, igual en los dos órdenes`, det(r) && JSON.stringify(bal(W.X)) === '[["B",5]]' && cohOk(W.X) && E(W.X).flows.length === 1, JSON.stringify({ b: bal(W.X), h: coh(W.X), f: E(W.X).flows.length, c: conflicts(W.X).map(x => x.kind) }));
  }
  console.log('N9 · Vaciada en X; Y corrige a mano el precio del lote sin conexión (edición real posterior)');
  for (const [ox, oy] of [[+H24, -H24], [-H24, +H24]]) {
    const w = world(ox, oy); await imp(w.X, '12.50', 'A'); pull(w.Y); online(w.X, false); online(w.Y, false);
    w.X.run('aurixImportRevert(_aurixLastImpId())');
    await sleep(5); w.Y.run(`{ const x = assets[0].transactions[0]; x.price = 90; x.pvPrice = 90; x.editedAt = _aurixImpStamp(x); syncCostBasisFromTransactions(assets[0]); save(); }`);
    const r = reconnectBoth(w), W = r[0].w;
    ok('N9', `relojes X ${ox > 0 ? '+' : '−'}24 h / Y ${oy > 0 ? '+' : '−'}24 h: determinista y lote⇄flujo coherente (gane quien gane)`, det(r) && cohOk(W.X), JSON.stringify({ b: bal(W.X), h: coh(W.X) }));
    console.log('     resultado:', JSON.stringify(bal(W.X)), '· flujos', E(W.X).flows.length);
  }
  console.log('N10 · Vaciada y vuelta a importar el MISMO archivo; una copia vieja no la borra');
  { const w = world(+H24, -H24); await imp(w.X, '12.50', 'A'); pull(w.Y); const viejo = JSON.stringify(devState(w.Y));
    w.X.run('aurixImportRevert(_aurixLastImpId())'); pull(w.Y); await imp(w.Y, '12.50', 'A'); pull(w.X);
    const Z = tab({ off: 0, srv: w.srv }); const o = JSON.parse(viejo); Z.run(`assets = ${JSON.stringify(o.assets)}; LEDGER = ${JSON.stringify(o.LEDGER)}; TOMBS = ${JSON.stringify(o.TOMBS)}; ONLINE = true`); sync(Z); pull(w.X); pull(w.Y);
    ok('N10', 'reimportada en Y tras vaciarse: A 12,5 con 1 flujo en los tres; la copia vieja no la borra ni la duplica', JSON.stringify(bal(Z)) === '[["A",12.5]]' && eco(Z) === eco(w.X) && eco(w.Y) === eco(w.X) && E(Z).flows.length === 1 && cohOk(Z) && !conflicts(Z).length, JSON.stringify({ b: bal(Z), f: E(Z).flows.length, c: conflicts(Z).map(x => x.kind) })); }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
