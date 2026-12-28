'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-TODAY-MONEY-harness — v944 · «Lo que importa hoy»: el movimiento de precio en dinero
// ═════════════════════════════════════════════════════════════════
// Revisión financiera PRE: COMPUTABLE WITH CONDITIONS. Ejecuta `_intv944MoveMoney` (bytes reales)
// y comprueba cada condición: E = V·r/(1+r) en moneda BASE redondeado a la unidad, «con tu
// posición actual», y silencio con driver, cotización no fresca, valoración incompleta, precios
// sin cargar, operaciones en la ventana, r inválido o |E| < 1.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-TODAY-MONEY — el movimiento de precio sobre tu posición actual\n');

const NOW = 2000000000000;
function mk(o) {
  const c = Object.assign({ Math, Number, String, Array, Intl, lang: 'es', baseCurrency: 'EUR', _aurixPricesReady: true,
    _aurixQuoteFreshAt: { a1: NOW - 60e3 },
    _aurixAssessValuationCompleteness: () => ({ complete: true }),
    toBase: (v, from) => from === 'USD' ? v / 1.1 : NaN,   // 1 € = 1,10 US$
    _intv4T: (k, m) => k === 'intv944_today_money' ? 'Con tu posición actual, equivale a ≈ ' + m + '.' : k }, o || {});
  vm.createContext(c); vm.runInContext(fnSrc('_intv944MoveMoney') + '\nthis.M = _intv944MoveMoney;', c); return c;
}
const row = (o) => Object.assign({ usd: 22000, type: 'crypto', a: { id: 'a1', transactions: [{ ts: NOW - 60 * 864e5, type: 'buy' }] } }, o || {});
const c0 = mk();

{ const t = c0.M(row(), -2.4, NOW, false);
  // 22.000 US$ · (−0,024/0,976) = −540,98 US$ → /1,10 = −491,80 € → −492 €
  ok('E = V·r/(1+r), en moneda BASE (desde USD) y redondeado a la unidad', /≈ −492\s€\.$/.test(t), t);
  ok('la frase dice «con tu posición actual» y no usa verbos de resultado', /^Con tu posición actual, equivale a/.test(t) && !/perdi|ganas|has /i.test(t)); }
{ const t = c0.M(row({ usd: 1100 }), 3.1, NOW, false); ok('subida con signo + explícito', /≈ \+30\s€\.$/.test(t), t); }
{ const t = mk({ baseCurrency: 'EUR' }).M(row({ usd: 220000 }), -2.4, NOW, false); ok('miles agrupados como el resto de la app («4.918 €»)', /4\.918\s€/.test(t), t); }
ok('con un «lo que más movió» certificado en pantalla ⇒ no se publica (no puede contradecirlo)', c0.M(row(), -2.4, NOW, true) === '');
ok('cotización NO refrescada en esta sesión ⇒ silencio', mk({ _aurixQuoteFreshAt: {} }).M(row(), -2.4, NOW, false) === '');
ok('cotización refrescada hace más de 30 min ⇒ silencio', mk({ _aurixQuoteFreshAt: { a1: NOW - 31 * 60e3 } }).M(row(), -2.4, NOW, false) === '');
ok('precios sin cargar ⇒ silencio', mk({ _aurixPricesReady: false }).M(row(), -2.4, NOW, false) === '');
ok('valoración incompleta ⇒ silencio', mk({ _aurixAssessValuationCompleteness: () => ({ complete: false }) }).M(row(), -2.4, NOW, false) === '');
ok('cripto con una compra en las últimas 24 h ⇒ silencio (la cantidad cambió)', c0.M(row({ a: { id: 'a1', transactions: [{ ts: NOW - 3600e3, type: 'buy' }] } }), -2.4, NOW, false) === '');
ok('acción con una venta hace 3 días (fin de semana / última sesión) ⇒ silencio', c0.M(row({ type: 'stock', a: { id: 'a1', transactions: [{ ts: NOW - 3 * 864e5, type: 'sell' }] } }), -1.2, NOW, false) === '');
ok('acción con una compra hace 4,6 días (puente jueves → martes) ⇒ silencio', c0.M(row({ type: 'stock', a: { id: 'a1', transactions: [{ ts: NOW - 4.6 * 864e5, type: 'buy' }] } }), -1.2, NOW, false) === '');
ok('…y con la última operación hace 6 días, sí', c0.M(row({ type: 'stock', a: { id: 'a1', transactions: [{ ts: NOW - 6 * 864e5, type: 'buy' }] } }), -1.2, NOW, false) !== '');
ok('el asiento de apertura no cuenta como operación', c0.M(row({ a: { id: 'a1', transactions: [{ ts: NOW - 3600e3, opening: true }] } }), -2.4, NOW, false) !== '');
ok('r no finito o 1+r ≤ 0 ⇒ silencio', c0.M(row(), NaN, NOW, false) === '' && c0.M(row(), -100, NOW, false) === '');
ok('|E| redondeado < 1 ⇒ silencio', c0.M(row({ usd: 20 }), 1, NOW, false) === '');
ok('sin tipo de cambio ⇒ silencio (nunca dólares con símbolo de euro)', mk({ toBase: () => NaN }).M(row(), -2.4, NOW, false) === '');
ok('NUNCA se suma: no existe un total de estos importes en el código', !/intv944_today_total|_intv944Sum/.test(app));
// REVIEW · el sello es la fecha del PROVEEDOR, no la hora de lectura (comportamiento, no regex).
{
  const S = { Number, String, Object, _aurixQuoteFreshAt: Object.create(null) };
  vm.createContext(S); vm.runInContext(fnSrc('_aurixQuoteSeal').replace('function _aurixQuoteSeal', 'this.seal = function') + ';', S);
  const old = NOW - 4 * 3600e3;
  S.seal({ id: 'a1' }, -2.4, old);
  ok('una fila de MARKET_DATA de hace 4 h se sella con SU fecha (4 h), no con la de lectura', S._aurixQuoteFreshAt.a1 === old);
  ok('…y por tanto el importe NO sale (su ventana de 24 h ya terminó hace 4 h)', mk({ _aurixQuoteFreshAt: { a1: old } }).M(row(), -2.4, NOW, false) === '');
  S.seal({ id: 'a2' }, -1, 0); S.seal({ id: 'a3' }, null, NOW);
  ok('sin fecha de proveedor o sin variación no se sella nada', !('a2' in S._aurixQuoteFreshAt) && !('a3' in S._aurixQuoteFreshAt));
  S.seal({ id: 'a4' }, -1, NOW); S.seal({ id: 'a4' }, -3, 0);
  ok('una variación nueva SIN fecha borra el sello anterior (ya no describe la vigente)', !('a4' in S._aurixQuoteFreshAt));
  S.seal({ id: 'a1' }, -2.5, NOW); ok('un dato nuevo del proveedor actualiza el sello de SU activo', S._aurixQuoteFreshAt.a1 === NOW);
}
{
  // REVIEW 2 · el reloj COMÚN de Market (lastSuccessAt, adelantado por otra pestaña) no cuenta:
  // manda la fecha de la FILA (`fetchedAt`).
  const U = { Number, String, Object, IS_DEV: false, MARKET_DATA: [{ symbol: 'AAPL', price: 200, change24h: -1.2, fetchedAt: 1234 }], MARKET_RUNTIME: { lastSuccessAt: 999999 },
    normalizeSymbol: x => String(x || '').toUpperCase(), _fc2FallbackCache: { ts: 0 }, _fetchStocksFallbackFC2: async () => null, _fetchSymbolSnapshotFC2: async () => null };
  vm.createContext(U); vm.runInContext('this.G = async ' + fnSrc('getUnifiedMarketPrice') + ';', U);
  U.MARKET_DATA.push({ symbol: 'MSFT', price: 400, change24h: 1 }, { symbol: 'NVDA', price: 100, change24h: 2, fetchedAt: 777, priceProvenance: 'cached' });
  U.G('AAPL').then(r => { ok('la cotización de MARKET_DATA lleva la fecha de SU fila, no el reloj común de Market', r && r.asOf === 1234, JSON.stringify(r));
    return U.G('MSFT'); }).then(r => { ok('una fila sin fecha propia (conservada o de caché) no cuenta como fresca', r && r.asOf === 0, JSON.stringify(r));
    return U.G('NVDA'); }).then(r => { ok('precio de la caché con variación del proveedor ⇒ no fresco', r && r.asOf === 0); done(); });
}
ok('el registro es sólo de memoria (nunca persistido)', /const _aurixQuoteFreshAt = Object\.create\(null\);/.test(app) && !/localStorage[^;\n]*_aurixQuoteFreshAt/.test(app));
ok('los dos caminos de precio sellan con `asOf` del proveedor', /_aurixQuoteSeal\(a, d\.usd_24h_change, d\.asOf\);/.test(app) && /_aurixQuoteSeal\(a, m\.change24h, m\.asOf\);/.test(app) && !/_aurixQuoteFreshAt\[String\(a\.id\)\] = Date\.now\(\)/.test(app));
ok('el importe caduca en pantalla (data-until) y Hoy se repinta sólo cuando llega la cotización de SU activo', /intv944-money\[data-until\]/.test(app) && /data-wait-asset=/.test(app) && !/_aurixQuoteFreshGen/.test(app));
{
  // v948 · la fecha es la del SERVIDOR (`timestamp`), y lo caducado (`stale`) nunca es fresco.
  const T0 = Date.now() - 120e3;
  const M = { Number, String, Set, Map, Date, Math, MARKET_DATA: [{ symbol: 'BTC', type: 'crypto' }, { symbol: 'BTC', type: 'etf' }, { symbol: 'ETH', type: 'crypto', fetchedAt: 5 }, { symbol: 'SOL', type: 'crypto', fetchedAt: 9 }],
    normalizeSymbol: x => String(x || '').toUpperCase() };
  vm.createContext(M); vm.runInContext(fnSrc('_aurixSnapClock') + '\n' + fnSrc('_aurixSnapAsOf') + '\n' + fnSrc('_aurixStampFetched') + '\nthis.F = _aurixStampFetched; this.A = _aurixSnapAsOf; this.C = _aurixSnapClock;', M);
  M.F('crypto', [{ symbol: 'btc', change24h: -2.4, timestamp: T0 }, { symbol: 'SOL', change24h: 1, timestamp: T0 - 4 * 3600e3, stale: true }]);
  ok('el sello por fila marca SÓLO las filas de ese mercado que trajeron variación (ETH conserva la suya)', M.MARKET_DATA[1].fetchedAt === undefined && M.MARKET_DATA[2].fetchedAt === 5);
  ok('la fecha sellada es la del SERVIDOR, no la de llegada al cliente', M.MARKET_DATA[0].fetchedAt === T0);
  ok('una fila que el servidor sirve CADUCADA (stale) borra el sello anterior: nunca cuenta como fresca', M.MARKET_DATA[3].fetchedAt === undefined);
  ok('sin timestamp o con stale ⇒ fecha 0; un reloj de servidor adelantado se recorta a ahora',
    M.A({ change24h: 1 }) === 0 && M.A({ timestamp: T0, stale: true }) === 0 && M.A({ timestamp: Date.now() + 3600e3 }) <= Date.now() + 5);
  // REVIEW · desfase de relojes: el servidor dice que el dato tiene 85 min (generatedAt − timestamp).
  // Aunque el reloj del móvil vaya 1 h atrasado respecto al del servidor, la edad sigue siendo 85 min.
  const G = Date.now() + 3600e3;   // reloj del servidor 1 h por delante del cliente
  const J = { generatedAt: G, snapshot: [{ symbol: '0P1', change24h: -1, timestamp: G - 85 * 60e3 }] };
  M.C(J); const a = M.A(J.snapshot[0]);
  ok('móvil con el reloj 1 h atrasado: un dato de hace 85 min sigue teniendo 85 min (no 25)', Math.abs((Date.now() - a) - 85 * 60e3) < 2000, String(Date.now() - a));
}
ok('ES y EN declaran la frase', /intv944_today_money: m => `Con tu posición actual, equivale a ≈ \$\{m\}\.`/.test(app) && /intv944_today_money: m => `On your current holding, that's ≈ \$\{m\}\.`/.test(app));

function done() {
  console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}
