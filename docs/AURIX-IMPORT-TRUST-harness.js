'use strict';
// AURIX-IMPORT-TRUST-harness — Intervención 16A · confianza ANTES de guardar en la importación.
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
const life = ['isClosedAsset', '_reactivatePosition', '_aurixFindForBuy', '_aurixSyncTxKey'].map(n => { const i = app.indexOf('function ' + n + '('); return i < 0 ? '' : braceSlice(app, i); }).join('\n');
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
    function _ledgerTrade(a, side, qty, px, ts) { LEDGER.push({ id: a.id, side, qty, px }); }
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

(async () => {
  console.log('AURIX-IMPORT-TRUST · ' + path.relative(process.cwd(), APP) + '\n');

  console.log('Caso 1 · A 12,50 y B 7,75 en dos archivos, mismo instrumento y corte');
  { const T = tab();
    await T.load('cuenta-A.csv', H + 'Fondo Mundial Acc;IE00FICT0001;12,50'); T.commit();
    const before = T.snap();
    await T.load('cuenta-B.csv', H + 'Fondo Mundial Acc;IE00FICT0001;7,75');
    const it = it0(T), h = T.html();
    ok(1, '1a · B se reconoce como lo que ya tienes y sale DESMARCADA (sin confirmar no se suma)', it.owned && !it.on);
    ok(1, '1b · vista previa 20,25 con desglose (12,5 + 7,75) visible solo al marcar', /tendrás 20,25 \(12,5 que ya tienes \+ 7,75/.test(h) && /data-imp-sum-on hidden/.test(h), h.slice(0, 0));
    T.commit(); ok(1, '1c · sin confirmar, ninguna escritura', eq(T.snap(), before));
    T.run('_aurixImp.items[0].on = true'); T.commit();
    const after = T.snap();
    ok(1, '1d · confirmada: 20,25, coste 2025, 2 lotes y 2 flujos', after.pos[0].qty === 20.25 && after.pos[0].cost === 2025 && after.pos[0].lots === 2 && after.flows === 2, JSON.stringify(after));
    T.commit(); ok(1, '1e · segundo intento (doble clic) no escribe otra vez', eq(T.snap(), after));
    ok(1, '1f · tras recargar, el mismo estado', eq(T.reload(), after)); }

  console.log('Caso 2 · Dos cuentas de 12,50');
  { const T = tab();
    await T.load('a.csv', H + 'Fondo Mundial Acc;IE00FICT0001;12,50'); T.commit();
    await T.load('b.csv', H + 'Fondo Mundial Acc;IE00FICT0001;12,50');
    const h = T.html();
    ok(2, '2a · la igualdad no se trata como duplicado ni como cuenta: se pregunta y se dice', /no prueba que sea la misma cuenta/.test(h));
    ok(2, '2b · 25 solo tras confirmar independencia (oculto hasta marcar)', /data-imp-sum-on hidden>Como otra cuenta: tendrás 25 /.test(h));
    T.run('_aurixImp.items[0].on = true'); T.commit();
    ok(2, '2c · confirmada: 25 y 2 flujos', T.snap().pos[0].qty === 25 && T.snap().flows === 2); }

  console.log('Caso 3 · Repetir archivo, renombrarlo o cambiar el orden de filas');
  { const T = tab();
    const f = H + 'Fondo Mundial Acc;IE00FICT0001;12,5\nEmpresa Ficticia;US00FICT0003;3';
    await T.load('extracto.csv', f); T.commit(); const before = T.snap();
    for (const [n, txt] of [['extracto.csv', f], ['otro-nombre (1).csv', f], ['desordenado.csv', H + 'Empresa Ficticia;US00FICT0003;3\nFondo Mundial Acc;IE00FICT0001;12,5']]) {
      await T.load(n, txt);
      ok(3, '3 · «' + n + '»: coincidencias marcadas como ya en cartera, ninguna marcada', T.st().items.every(x => x.owned && !x.on));
      T.commit(); ok(3, '3 · «' + n + '»: el saldo se conserva', eq(T.snap(), before));
    } }

  console.log('Caso 4 · Dos filas idénticas de 4 en un CSV');
  { const T = tab();
    await T.load('dup.csv', H + 'Fondo Mundial Acc;IE00FICT0001;4\nFondo Mundial Acc;IE00FICT0001;4');
    const it = it0(T), h = T.html();
    ok(4, '4a · se ven las dos (filas 2 y 3) y se explica 4 frente a 8 antes de sumar', /2 filas idénticas de 4 \(filas 2, 3\): sumadas son 8/.test(h));
    ok(4, '4b · no se marca sola', !it.on);
    ok(4, '4c · se puede excluir una («Contar una sola vez (4)»)', /data-imp-once="4"/.test(h));
    T.run('_aurixImp.items[0].qtyEdit = 4; _aurixImp.items[0].on = true'); T.commit();
    ok(4, '4d · excluida una: 4, un lote, un flujo', eq(T.snap().pos[0], { k: 'IE00FICT0001', qty: 4, cost: 400, lots: 1 }) && T.snap().flows === 1, JSON.stringify(T.snap())); }

  console.log('Caso 5 · Saldo de A de ayer y de B de hoy (traspaso o actualización del mismo extracto)');
  { const T = tab();
    await T.load('ayer.csv', H + 'Fondo Mundial Acc;IE00FICT0001;12,5'); T.commit(); const before = T.snap();
    await T.load('hoy.csv', H + 'Fondo Mundial Acc;IE00FICT0001;12,5');
    ok(5, '5a · entre archivos: no se acumula (desmarcada)', !it0(T).on);
    ok(5, '5b · se explica qué revisar (saldo más reciente / mismo saldo) y que Aurix no lo sustituye', /un saldo más reciente de la misma cuenta, Aurix no lo sustituye/.test(T.html()));
    T.run('_aurixImpClose()');
    ok(5, '5c · volver sin escribir', eq(T.snap(), before) && !T.st());
    const U = tab();
    await U.load('saldos.csv', 'Fecha;Nombre;ISIN;Cantidad\n28/12/2026;Fondo Mundial Acc;IE00FICT0001;12,5\n29/12/2026;Fondo Mundial Acc;IE00FICT0001;12,5');
    const it = it0(U);
    ok(5, '5d · en un archivo: dos saldos de días distintos sin tipo ni precio no se suman solos', !it.on && /saldos de días distintos/.test(U.html()), JSON.stringify(it));
    ok(5, '5e · se ofrece quedarse con el último (12,5)', /data-imp-once="12,5"/.test(U.html())); }

  console.log('Caso 6 · Mismo símbolo, clases distintas, ISIN ausente o mercado distinto');
  { const T = tab();
    await T.load('mercados.csv', 'Nombre;Ticker;Cantidad;Moneda\nEmpresa Ficticia;EFX;2;USD\nEmpresa Ficticia;EFX;3;EUR');
    ok(6, '6a · sin ISIN y dos monedas ⇒ dos candidatos separados, ninguno marcado', T.st().items.length === 2 && T.st().items.every(x => !x.on), JSON.stringify(T.st().items.map(x => [x.qty, x.ccy, x.on])));
    T.run(`CATALOG.push(Object.assign({}, CATALOG[0], { name: 'Fondo Mundial Dist' }))`);
    await T.load('clase.csv', H + 'Fondo Mundial Dist;IE00FICT0009;5');
    const c = it0(T);
    ok(6, '6b · ISIN del archivo distinto del reconocido (otra clase) ⇒ no se marca solo', c.status !== 'ok' || !c.on, JSON.stringify([c.status, c.entry && c.entry.isin, c.on]));
    const U = tab();
    await U.load('mezcla.csv', 'Nombre;ISIN;Ticker;Cantidad\nFondo Mundial Acc;IE00FICT0001;FMA;2\nFondo Mundial Acc;;FMA;3');
    ok(6, '6c · una fila con ISIN y otra sin él que acaban en el mismo activo ⇒ separadas y desmarcadas', U.st().items.length === 2 && U.st().items.every(x => !x.on), JSON.stringify(U.st().items.map(x => [x.qty, x.on])));
    U.run('_aurixImp.items.forEach(x => x.on = false)'); U.commit(); ok(6, '6d · sin consolidación automática: nada escrito', U.snap().pos.length === 0); }

  console.log('Caso 7 · Operaciones, posiciones cerradas, ventas parciales y transferencias');
  { const T = tab();
    await T.load('ops.csv', ['Fecha;Tipo;Nombre;ISIN;Cantidad;Precio;Moneda;Comisión',
      '01/03/2025;Compra;Fondo Mundial Acc;IE00FICT0001;10;100;EUR;2',
      '01/06/2025;Venta;Fondo Mundial Acc;IE00FICT0001;4;120;EUR;2',
      '01/09/2025;Compra;Fondo Mundial Acc;IE00FICT0001;5;110;EUR;2',
      '01/03/2025;Compra;Empresa Ficticia;US00FICT0003;3;44;USD;1',
      '01/04/2025;Venta;Empresa Ficticia;US00FICT0003;3;55;USD;1',
      '01/03/2025;Compra;Moneda Ficticia;;0,5;18000;USD;0',
      '01/05/2025;Traspaso;Moneda Ficticia;;0,5;0;USD;0',
      '01/07/2025;Dividendo;Fondo Mundial Acc;IE00FICT0001;1;3;EUR;0'].join('\n'));
    const st = T.st(), fm = st.items.find(x => x.isin === 'IE00FICT0001'), mf = st.items.find(x => /Moneda/.test(x.name));
    ok(7, '7a · venta parcial ⇒ 11 al coste medio 104,5454… (comisión fuera)', fm.qty === 11 && Math.abs(fm.price - 1150 / 11) < 1e-9, JSON.stringify(fm));
    ok(7, '7b · posición cerrada no entra y se cuenta', st.closed === 1 && !st.items.some(x => x.isin === 'US00FICT0003'));
    ok(7, '7c · transferencia ⇒ incompleta y desmarcada', mf && mf.incomplete && !mf.on);
    ok(7, '7d · la regla de saldos (suma de cuentas, filas idénticas, último saldo) no se aplica a operaciones', !fm.dup && !fm.snap && !/Como otra cuenta/.test(T.html()));
    T.commit();
    const s = T.snap();
    ok(7, '7e · un lote, un flujo; coste 1150; fecha de la 1.ª compra como execDate', s.pos.length === 1 && s.pos[0].lots === 1 && Math.abs(s.pos[0].cost - 1150) < 1e-6 && s.flows === 1 && T.run('assets[0].transactions[0].execDate') === '2025-03-01', JSON.stringify(s));
    await T.load('ops.csv', 'Fecha;Tipo;Nombre;ISIN;Cantidad;Precio\n01/03/2025;Compra;Fondo Mundial Acc;IE00FICT0001;10;100\n01/06/2025;Venta;Fondo Mundial Acc;IE00FICT0001;4;120');
    ok(7, '7f · ya en cartera con operaciones: aviso de siempre, sin «suma de dos cuentas»', !it0(T).on && /márcala solo si es una compra nueva/.test(T.html()) && !/Como otra cuenta/.test(T.html())); }

  console.log('Caso 8 · Compra manual ya registrada y después el CSV');
  { const T = tab();
    T.run(`assets.push({ id: 'm1', name: 'Fondo Mundial Acc', ticker: 'FMA', type: 'etf', isin: 'IE00FICT0001', qty: 3, price: 100, assetCurrency: 'EUR', costBasis: 300, transactions: [{ type: 'buy', qty: 3, price: 100, ts: 1 }] }); LEDGER.push({ id: 'm1', side: 'buy', qty: 3, px: 100 });`);
    const before = T.snap();
    await T.load('broker.csv', H + 'Fondo Mundial Acc;IE00FICT0001;3');
    ok(8, '8a · conflicto visible antes de guardar (ya tienes 3) y desmarcada', !it0(T).on && /Ya tienes 3 en tu cartera/.test(T.html()) && /lo que ya añadiste a mano/.test(T.html()));
    T.commit(); ok(8, '8b · ninguna aportación nueva', eq(T.snap(), before)); }

  console.log('Caso 9 · Archivo mixto, fila inválida, coma decimal y cantidades muy pequeñas');
  { const T = tab();
    await T.load('mixto.csv', ['Tipo;Nombre;ISIN;Cantidad', 'Compra;Fondo Mundial Acc;IE00FICT0001;1,5', 'Compra;Empresa Ficticia;US00FICT0003;abc',
      'Compra;;;7', 'Dividendo;Fondo Mundial Acc;IE00FICT0001;0,3', 'Compra;Moneda Ficticia;;0,00000123', 'Compra;Empresa Ficticia;US00FICT0003;0,00000001'].join('\n'));
    const st = T.st(), h = T.html();
    ok(9, '9a · se recupera el resto: 1,5 · 0,00000123 · 0,00000001 exactos', st.items.length === 3 && st.items.some(x => x.qty === 1.5) && st.items.some(x => x.qty === 0.00000123) && st.items.some(x => x.qty === 0.00000001), JSON.stringify(st.items.map(x => x.qty)));
    ok(9, '9b · filas inválidas marcadas con su número y cuántas quedan fuera', /2 filas no se han podido leer \(filas 3, 4\)/.test(h), h.match(/imp-note is-warn">[^<]*/g));
    ok(9, '9c · el dividendo se dice, no se calla', /1 fila es un dividendo/.test(h));
    const big = ['Nombre;ISIN;Cantidad'].concat(Array.from({ length: 5003 }, () => 'Fondo Mundial Acc;IE00FICT0001;1')).join('\n');
    await T.load('enorme.csv', big);
    ok(9, '9d · más de 5.000 filas: el corte se dice y nada se marca solo', /más de 5\.000 filas/.test(T.html()) && T.st().items.every(x => !x.on)); }

  console.log('Caso 10 · Doble clic, dos pestañas, fallo de red y reintento');
  { const T = tab();
    await T.load('a.csv', H + 'Fondo Mundial Acc;IE00FICT0001;2');
    T.run('READY = false'); T.commit();
    ok(10, '10a · almacén sin cargar: ningún éxito falso, ninguna escritura', T.snap().pos.length === 0 && T.run('TOASTS.length') === 1 && !!T.st());
    T.run('READY = true'); T.commit(); T.commit();
    ok(10, '10b · reintento + doble clic: UNA escritura efectiva', T.snap().pos.length === 1 && T.snap().pos[0].qty === 2 && T.snap().flows === 1);
    T.run('NET = false'); await T.load('b.csv', H + 'Empresa Ficticia;US00FICT0003;1');
    ok(10, '10c · fallo de red: «no reconocida», nada marcado ni escrito', it0(T).status === 'nomatch' && T.snap().pos.length === 1);
    T.run('NET = true'); await T.load('b.csv', H + 'Empresa Ficticia;US00FICT0003;1'); T.commit();
    ok(10, '10d · reintento con red: una sola escritura', T.snap().pos.length === 2 && T.snap().flows === 2);
    // Dos pestañas sobre el MISMO almacén: la segunda se abrió antes de que la primera guardara.
    const A = tab(), B = tab();
    await A.load('x.csv', H + 'Fondo Mundial Acc;IE00FICT0001;2'); await B.load('x.csv', H + 'Fondo Mundial Acc;IE00FICT0001;2');
    A.commit(); B.run('STORE = ' + JSON.stringify(A.run('STORE'))); B.commit();
    const fin = JSON.parse(B.run('STORE'));
    ok(10, '10e · dos pestañas: el almacén final tiene UNA posición de 2 (no 4); la segunda no vio la primera (último en guardar gana — límite fuera del importador)', fin.assets.length === 1 && fin.assets[0].qty === 2); }

  console.log('Caso 11 · Cancelar, atrás, cambiar archivo o cambiar de usuario');
  { const T = tab();
    await T.load('a.csv', H + 'Fondo Mundial Acc;IE00FICT0001;2');
    T.run('_aurixImpClose()');
    ok(11, '11a · cancelar: decisiones descartadas y la revisión borrada de la página', !T.st() && T.html() === '', T.html().slice(0, 60));
    await T.load('a.csv', H + 'Fondo Mundial Acc;IE00FICT0001;2'); T.run('_aurixImp.items[0].on = false'); T.run('aurixOpenImport = aurixOpenImport');
    T.run('_aurixImp.aborted = true; _aurixImp = null'); // «Otro archivo» (data-imp-again)
    T.commit(); ok(11, '11b · atrás («Otro archivo»): nada escrito', T.snap().pos.length === 0);
    const p1 = T.load('lento.csv', H + 'Fondo Mundial Acc;IE00FICT0001;9'); const p2 = T.load('nuevo.csv', H + 'Empresa Ficticia;US00FICT0003;1');
    await Promise.all([p1, p2]);
    ok(11, '11c · cambiar de archivo a mitad: solo cuenta el último', T.st().name === 'nuevo.csv' && T.st().items.length === 1 && /Empresa/.test(T.html()) && !/Fondo/.test(T.html()));
    T.run('_aurixImpClose()');
    ok(11, '11d · cambiar de usuario: tras cerrar no queda nada del archivo en memoria ni en la página (el cierre de sesión además recarga la página)', !T.st() && T.html() === ''); }

  console.log('Revisión financiera (Marketing, 29-12) · cinco escenarios del revisor + uno propio');
  { const T = tab();
    await T.load('signo.csv', 'Nombre;ISIN;Fecha;Cantidad\nFondo Mundial Acc;IE00FICT0001;02/01/2026;1\nFondo Mundial Acc;IE00FICT0001;02/02/2026;2\nFondo Mundial Acc;IE00FICT0001;02/03/2026;-0,5');
    const it = it0(T);
    ok('R', 'RF1 · cantidades con signo (sin columna de tipo) son operaciones: 2,5 marcada, sin «último saldo»', it.qty === 2.5 && it.on && !it.snap && !/último saldo/.test(T.html()), JSON.stringify([it.qty, it.on, it.snap]));
    await T.load('cierre.csv', 'Fecha;Tipo;Nombre;Ticker;Cantidad;Precio;Moneda\n01/03/2025;Compra;Empresa Ficticia;EFX;10;50;USD\n01/04/2025;Venta;Empresa Ficticia;EFX;10;46;EUR');
    ok('R', 'RF2 · compra en USD y venta en EUR sin ISIN: no se parten; la posición está cerrada', T.st().closed === 1 && T.st().items.length === 0, JSON.stringify([T.st().closed, T.st().items.map(x => [x.qty, x.ccy])]));
    const U = tab();
    await U.load('a.csv', H + 'Fondo Mundial Acc;IE00FICT0001;10'); U.commit();
    await U.load('b.csv', H + 'Fondo Mundial Acc;IE00FICT0001;5');
    U.run('_aurixImp.items[0].qtyEdit = 3; _aurixImp.items[0].on = true');
    const txt = U.run('typeof _impOwnedSumText === "function" ? _impOwnedSumText(_aurixImp.items[0]) : ""');
    U.commit();
    ok('R', 'RF3 · «tendrás X» usa la cantidad EDITADA: dice 13 y se guardan 13', /tendrás 13 \(10 que ya tienes \+ 3/.test(txt) && U.snap().pos[0].qty === 13, JSON.stringify([txt, U.snap().pos[0].qty]));
    const exact = ['Nombre;ISIN;Cantidad'].concat(Array.from({ length: 5000 }, () => 'Fondo Mundial Acc;IE00FICT0001;1')).join('\n');
    await T.load('exacto.csv', exact);
    ok('R', 'RF4a · cabecera + 5.000 filas exactas: sin falso «archivo cortado» y 5.000 leídas', !T.st().cutRows && T.st().items[0].qty === 5000, JSON.stringify([T.st().cutRows, T.st().items[0].qty]));
    const xl = T.run(`typeof _impTakeRows === 'function' && (function(){ var row = function () { return ['x', '1']; }, a = Array.from({ length: 5001 }, row), b = Array.from({ length: 5002 }, row);
      var ra = _impTakeRows(a, function (x) { return x; }), rb = _impTakeRows(b, function (x) { return x; }), c = _impParseCsv(['h;q'].concat(Array.from({ length: 5001 }, function () { return 'x;1'; })).join('\\n'));
      return ra.rows.length === 5001 && !ra.cut && rb.rows.length === 5001 && rb.cut && c.rows.length === 5001 && c.cutRows; })()`);
    ok('R', 'RF4b · XLSX corta en el MISMO punto que CSV (cabecera + 5.000; la 5.001.ª de datos avisa)', xl);
    const V = tab();
    await V.load('saldos.csv', 'Fecha;Nombre;ISIN;Cantidad\n01/01/2026;Fondo Mundial Acc;IE00FICT0001;1\n06/01/2026;Fondo Mundial Acc;IE00FICT0001;3');
    V.run('typeof _impUseOnce === "function" && _impUseOnce(_aurixImp.items[0]); _aurixImp.items[0].on = true'); V.commit();
    const tx = V.run('assets[0] ? JSON.stringify([assets[0].qty, assets[0].transactions[0].execDate]) : "[]"');
    ok('R', 'RF5 · «Quedarme con el último saldo» guarda 3 con la fecha de ESE saldo (2026-01-06), no la primera', tx === '[3,"2026-01-06"]', tx);
    const W = tab();
    W.run(`assets.push({ id: 'x1', name: 'F', ticker: 'FMA', type: 'etf', isin: 'IE00FICT0001', qty: 4, price: 100, assetCurrency: 'EUR', costBasis: 400, transactions: [] }, { id: 'x2', name: 'F', ticker: 'FMA', type: 'etf', isin: 'IE00FICT0001', qty: 6, price: 100, assetCurrency: 'EUR', costBasis: 600, transactions: [] })`);
    await W.load('b.csv', H + 'Fondo Mundial Acc;IE00FICT0001;1');
    ok('R', 'RF6 · con dos filas guardadas del mismo activo, la vista previa cuenta la que el alta suma (la primera): 4, no 10', it0(W).haveQty === 4, String(it0(W).haveQty)); }

  console.log('Revisión financiera · segunda pasada (Marketing, 29-12)');
  { const T = tab();
    await T.load('dup-venta.csv', 'Fecha;Tipo;Nombre;ISIN;Cantidad;Precio\n01/02/2026;Compra;Empresa Ficticia;US00FICT0003;5;50\n01/02/2026;Compra;Empresa Ficticia;US00FICT0003;5;50\n02/02/2026;Venta;Empresa Ficticia;US00FICT0003;3;55');
    let it = it0(T);
    ok('R2', 'RS1a · filas idénticas con una venta en el grupo: se avisa, sin atajo «Contar una sola vez» (ni 5 ni nada)', it.qty === 7 && !it.on && !/data-imp-once/.test(T.html()) && T.run('typeof _impUseOnce === "function" ? _impUseOnce(_aurixImp.items[0]) : "sin"') === null, JSON.stringify([it.qty, it.on, it.dup]));
    await T.load('dup-signo.csv', 'Fecha;Nombre;ISIN;Cantidad;Precio\n01/02/2026;Empresa Ficticia;US00FICT0003;5;50\n01/02/2026;Empresa Ficticia;US00FICT0003;5;50\n02/02/2026;Empresa Ficticia;US00FICT0003;-3;55');
    it = it0(T);
    ok('R2', 'RS1b · lo mismo con la venta en negativo (sin columna de tipo)', it.qty === 7 && !/data-imp-once/.test(T.html()) && T.run('typeof _impUseOnce === "function" ? _impUseOnce(_aurixImp.items[0]) : "sin"') === null, JSON.stringify([it.qty, it.dup]));
    const sep = ['Nombre;ISIN;Cantidad'].concat(Array.from({ length: 5000 }, () => 'Fondo Mundial Acc;IE00FICT0001;1'), [';;', ' ; ; ', '"";;']).join('\n');
    await T.load('separadores.csv', sep);
    ok('R2', 'RS2 · 5.000 filas + filas de solo separadores: sin falso «archivo cortado»', !T.st().cutRows && T.st().items[0].qty === 5000, String(T.st().cutRows));
    const take = T.run('typeof _impTakeRows === "function"');
    const run = (src) => take ? T.run(src) : null;
    const empty = [[''], ['', ' ']], full = r => Array.from({ length: r }, () => ['x', '1']);
    const r1 = run(`JSON.stringify((r => ({ n: r.rows.length, cut: r.cut }))(_impTakeRows(${JSON.stringify(empty.concat(full(5001), empty, empty))}, x => x)))`);
    const r2 = run(`JSON.stringify((r => ({ n: r.rows.length, cut: r.cut }))(_impTakeRows(${JSON.stringify(full(5001).concat(empty, [['x', '1']]))}, x => x)))`);
    ok('R2', 'RS3 · XLSX: las filas vacías no cuentan para el corte; solo avisa si queda una fila CON valor', r1 === '{"n":5001,"cut":false}' && r2 === '{"n":5001,"cut":true}' && /_impTakeRows\(/.test(__APP.slice(__APP.indexOf('async function _impParseXlsx'), __APP.indexOf('async function _impReadFile'))), JSON.stringify([r1, r2]));
    await T.load('cero.csv', H + 'Fondo Mundial Acc;IE00FICT0001;0\nEmpresa Ficticia;US00FICT0003;2');
    ok('R2', 'RS4 · una cantidad 0 se dice como cantidad 0, no como «no es un número»', /cantidad 0 \(fila 2\)/.test(T.html()) && !/no es un número/.test(T.html()), (T.html().match(/imp-note is-warn">[^<]*/g) || []).join(' | ')); }

  console.log('Ledger · [cerrada 0 + abierta 10] del mismo ISIN e importación de 5 (A16, 29-12)');
  { const T = tab();
    T.run(`assets.push(
      { id: 'cerrada', name: 'Fondo Mundial Acc', ticker: 'FMA', type: 'etf', isin: 'IE00FICT0001', marketSymbol: 'FMA.DE', qty: 0, price: 100, assetCurrency: 'EUR', costBasis: 0, lifecycleStatus: 'closed', closedAt: 1, realizedPnL: 40,
        transactions: [{ type: 'buy', qty: 2, price: 80, ts: 1 }, { type: 'sell', qty: 2, price: 100, ts: 2 }] },
      { id: 'abierta', name: 'Fondo Mundial Acc', ticker: 'FMA', type: 'etf', isin: 'IE00FICT0001', marketSymbol: 'FMA.DE', qty: 10, price: 100, assetCurrency: 'EUR', costBasis: 900,
        transactions: [{ type: 'buy', qty: 10, price: 90, ts: 3 }] }); save();`);
    const rows = () => JSON.parse(T.run('JSON.stringify({ a: assets, f: LEDGER })'));
    const before = rows(), closed0 = JSON.stringify(before.a[0]);
    await T.load('extracto.csv', H + 'Fondo Mundial Acc;IE00FICT0001;5');
    ok('L', 'RL1 · la vista previa cuenta la ABIERTA (10), la misma fila que suma el alta', it0(T).haveQty === 10, String(it0(T).haveQty));
    T.run('_aurixImp.items[0].on = true'); T.commit();
    const after = rows(), c = after.a.find(x => x.id === 'cerrada'), o = after.a.find(x => x.id === 'abierta');
    ok('L', 'RL2 · la cerrada no cambia: historia, lotes, estado y ningún flujo', JSON.stringify(c) === closed0 && !after.f.some(x => x.id === 'cerrada'), JSON.stringify([c && [c.qty, c.lifecycleStatus, c.transactions.length], after.f]));
    ok('L', 'RL3 · la abierta pasa a 15 con 2 lotes y un flujo; sigue habiendo UNA abierta', o.qty === 15 && o.transactions.length === 2 && after.f.length === 1 && after.f[0].id === 'abierta' && after.a.filter(x => x.lifecycleStatus !== 'closed' && x.qty > 0).length === 1, JSON.stringify([o.qty, o.transactions.length, after.f]));
    T.commit(); ok('L', 'RL4 · segundo intento: no escribe otra vez', eq(rows(), after));
    T.reload(); ok('L', 'RL5 · tras recargar, el mismo estado', eq(rows(), after)); }

  console.log('A22 · el mismo símbolo en otra moneda nunca se suma a la posición de otra moneda (Marketing, 30-12)');
  { const HS = '\ufeffSímbolo,Nombre,Cantidad,Precio de compra,Moneda,Fecha\n';
    const T = tab();
    await T.load('A.csv', HS + 'ETF-1,Fondo ficticio,12.50,100,EUR,2026-11-30'); T.commit();
    const eur0 = T.run('JSON.stringify(assets[0])');
    await T.load('usd.csv', HS + 'ETF-1,Fondo ficticio,5,110,USD,2026-11-30');
    let it = it0(T);
    ok('M', 'MC1 · fila en USD con mercado en USD: se reconoce el de USD, no el ETF en EUR que ya tienes', it.status === 'ok' && it.ccyAsset === 'USD' && it.entry.marketSymbol === 'ETF-1.US' && !it.owned, JSON.stringify([it.status, it.ccyAsset, it.entry && it.entry.marketSymbol, it.owned]));
    ok('M', 'MC2 · sale desmarcada, sin «dos cuentas» y diciendo las dos monedas', !it.on && !/dos cuentas/.test(T.html()) && /EUR/.test(T.html()) && /USD/.test(T.html()), (T.html().match(/imp-note[^>]*>[^<]*/g) || []).join(' | '));
    T.run('_aurixImp.items[0].on = true'); T.commit();
    const p = JSON.parse(T.run('JSON.stringify(assets.map(a => [a.marketSymbol, a.assetCurrency, a.qty]))'));
    ok('M', 'MC3 · al marcarla es OTRA posición en USD (5) y la de EUR sigue intacta (12,5)', p.length === 2 && T.run('JSON.stringify(assets[0])') === eur0 && p[1][0] === 'ETF-1.US' && p[1][1] === 'USD' && p[1][2] === 5, JSON.stringify(p));
    const U = tab();
    U.run("CATALOG.splice(CATALOG.findIndex(c => c.marketSymbol === 'ETF-1.US'), 1)");
    await U.load('A.csv', HS + 'ETF-1,Fondo ficticio,12.50,100,EUR,2026-11-30'); U.commit();
    const eur1 = U.run('JSON.stringify({ a: assets, f: LEDGER })');
    await U.load('usd.csv', HS + 'ETF-1,Fondo ficticio,5,110,USD,2026-11-30');
    it = it0(U);
    ok('M', 'MC4 · sin mercado en USD: como antes (ya en cartera, desmarcada, precio convertido UNA vez)', it.status === 'ok' && it.owned && !it.on && it.ccyAsset === 'EUR' && Math.abs(it.buyPx - 100) < 1e-9, JSON.stringify([it.status, it.owned, it.on, it.ccyAsset, it.buyPx]));
    ok('M', 'MC5 · y sin el texto de «otra inversión»', !/otra inversión/.test(U.html()));
    // Revisión financiera v956 · C3: una cripto que ya tienes, desde un exchange que exporta en EUR. La cripto cotiza
    // siempre en USD: la moneda del archivo es la de su precio, no otro mercado.
    const C = tab();
    await C.load('a.csv', 'Ticker;Cantidad;Precio;Moneda\nMFC;1;18000;USD'); C.commit();
    await C.load('b.csv', 'Ticker;Cantidad;Precio;Moneda\nMFC;0,5;18000;EUR');
    it = it0(C);
    ok('M', 'MC7 · cripto en EUR que ya tienes: ya en cartera, desmarcada, se puede sumar, precio convertido una vez', it.status === 'ok' && it.owned && !it.on && it.ccyAsset === 'USD' && Math.abs(it.buyPx - 19800) < 1e-6 && !/otra inversión|otro mercado/.test(C.html()), JSON.stringify([it.status, it.owned, it.on, it.ccyAsset, it.buyPx]));
    const Z = tab();
    await Z.load('A.csv', HS + 'ETF-1,Fondo ficticio,12.50,100,EUR,2026-11-30'); Z.commit();
    const z0 = Z.run('JSON.stringify({ a: assets, f: LEDGER })');
    await Z.load('A-traspasada.csv', HS + 'ETF-1,Fondo ficticio,0,100,EUR,2026-11-30');
    ok('M', 'MZ1 · un archivo con solo saldo 0 dice que la fila tiene cantidad 0 y que la cartera no ha cambiado', /cantidad 0 \(fila 2\): no se importa nada y tu cartera no ha cambiado/.test(Z.html()), Z.html().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));
    ok('M', 'MZ2 · y no toca nada', Z.run('JSON.stringify({ a: assets, f: LEDGER })') === z0);
    const V = tab();
    V.run("CATALOG.splice(CATALOG.findIndex(c => c.marketSymbol === 'ETF-1.US'), 1)");
    await V.load('usd.csv', HS + 'ETF-1,Fondo ficticio,5,110,USD,2026-11-30');
    it = it0(V);
    ok('M', 'MC6 · sin nada en EUR, la fila en USD se importa como antes (precio convertido, marcada)', it.status === 'ok' && it.on && it.ccyAsset === 'EUR' && Math.abs(it.buyPx - 100) < 1e-9, JSON.stringify([it.status, it.on, it.ccyAsset, it.buyPx])); }

  const byCase = {}; matrix.forEach(m => { byCase[m.caso] = byCase[m.caso] || [0, 0]; byCase[m.caso][m.ok ? 0 : 1]++; });
  console.log('\nMatriz: ' + Object.entries(byCase).map(([c, [p, f]]) => c + ':' + (f ? '✗' : '✓') + p + '/' + (p + f)).join('  '));
  console.log(pass + ' passed, ' + fail + ' failed');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
