'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-A16-FLUJOS-harness — Intervención 16 · un lote, UN flujo de compra en el consumo
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: antes de v929 el backfill subía sus flujos DERIVADOS a capital_flows sin `source`. Un dispositivo
// que no los creó (otro móvil, almacenamiento borrado) los lee con `_aurixCapitalFlowsPull` como «del usuario»
// y `_aurixFlowDuplicateIds` no los empareja: dos (o más) flujos de compra para UN lote ⇒ capital aportado
// inflado y rentabilidad/gráfico (computeAurixTWRSeries) neutralizando la misma compra dos veces.
// Ejecuta el pull REAL contra un Supabase simulado y la lectura canónica REAL (`_aurixLoadCapitalFlows`).
// Nada se borra: el duplicado sigue en el almacén y en capital_flows; sólo sale del consumo.
//   node docs/AURIX-A16-FLUJOS-harness.js                    (app.js de esta rama)
//   AURIX_APP=/ruta/a/app.js node docs/AURIX-A16-FLUJOS-harness.js   (otro app.js: la base, para verlo en rojo)
const fs = require('fs'), vm = require('vm'), path = require('path');
const APP = process.env.AURIX_APP || path.join(__dirname, '..', 'app.js');
const app = fs.readFileSync(APP, 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { let i = app.indexOf('async function ' + n + '('); if (i < 0) i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function constSrc(n) { const i = app.indexOf('const ' + n + ' ='); if (i < 0) throw new Error('missing const ' + n); const j = app.indexOf(';\n', i); return app.slice(i, j + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }

const T = Date.UTC(2026, 9, 15, 10), D = 864e5;
function tab(rows, assetsSeed, localSeed) {
  const ctx = { console, JSON, Math, Number, String, Object, Array, Date, Map, Set, Promise, isNaN };
  vm.createContext(ctx);
  vm.runInContext(`
    var STORE = {}; var localStorage = { getItem: k => (k in STORE ? STORE[k] : null), setItem: (k, v) => { STORE[k] = String(v); }, removeItem: k => { delete STORE[k]; } };
    var window = {}; var currentUser = { id: 'u1' }; var assets = ${JSON.stringify(assetsSeed)};
    var _aurixFlowIntentColumn = 'unknown', _aurixFlowRecordedColumn = 'unknown', _aurixFlowProvColumn = 'yes', _aurixCapitalFlowsIncomplete = true;
    var ROWS = ${JSON.stringify(rows)};
    function _q() { const q = { select() { return q; }, eq() { return q; }, lte() { return q; }, order() { return q; },
      limit() { const d = q.__done ? [] : ROWS; q.__done = true; return Promise.resolve({ data: d, error: null, count: ROWS.length }); } }; return q; }
    var supabaseClient = { from() { return _q(); } };
    var PUSHED = []; async function _aurixCapitalFlowsPush(l) { PUSHED.push(...l); return true; }
    function _aurixIntelScheduleRefresh() {}
    function _aurixPortfolioEpoch() { return 0; }
  `, ctx);
  [constSrc('_AURIX_CAPITAL_FLOWS_KEY'), constSrc('_AURIX_KNOWN_DERIVED_KEY'), braceSlice(app, app.indexOf('const _AURIX_FLOW_INTENT = ')) + ');',
   fnSrc('_aurixKnownDerivedIds'), fnSrc('_aurixLoadCapitalFlowsRaw'), fnSrc('_aurixSaveCapitalFlows'), fnSrc('_aurixLoadCapitalFlowsLive'),
   fnSrc('_aurixFlowIsDerived'), fnSrc('_aurixFlowDupKey'), fnSrc('_aurixFlowDuplicateIds'), ...(app.indexOf('function _aurixFlowExcessBuyIds(') >= 0 ? [fnSrc('_aurixFlowExcessBuyIds')] : []), fnSrc('_aurixLoadCapitalFlows'), fnSrc('_aurixCapitalFlowsPull')]
    .forEach(src => vm.runInContext(src, ctx));
  if (localSeed) vm.runInContext(`localStorage.setItem(_AURIX_CAPITAL_FLOWS_KEY, ${JSON.stringify(JSON.stringify(localSeed))})`, ctx);
  return { R: s => vm.runInContext(s, ctx) };
}
const row = (ts, usd, o = {}) => Object.assign({ flow_id: `asset_add:p:${ts}:${Math.round(usd)}`, ts: new Date(ts).toISOString(), kind: 'asset_add', amount: usd, currency: 'USD', amount_usd: usd, asset_id: 'p', revision: 1, deleted_at: null, source: null }, o);
const pos = (lots) => [{ id: 'p', ticker: 'XYZ', type: 'crypto', qty: 10, price: 100, assetCurrency: 'USD', transactions: lots }];
const buy = ts => ({ type: 'buy', qty: 10, price: 100, mkt: 100, ts, pv: 2, pvPrice: 100 });
const consumed = async T_ => { await T_.R('_aurixCapitalFlowsPull()'); return JSON.parse(T_.R("JSON.stringify(_aurixLoadCapitalFlows().filter(f => f.kind === 'asset_add').map(f => [f.id, f.amountUSD]))")); };
const sum = l => +l.reduce((s, f) => s + f[1], 0).toFixed(2);

(async () => {
  console.log('AURIX-A16-FLUJOS · ' + path.relative(process.cwd(), APP) + '\n');

  console.log('F1 · dispositivo NUEVO: el flujo del usuario y dos gemelas derivadas antiguas (sin source) para UN lote');
  { const T1 = tab([row(T, 1000), row(T + 40000, 1087), row(T + 3 * D, 1087)], pos([buy(T)]));
    const c = await consumed(T1);
    ok('F1a · el consumo ve UN flujo de compra para el lote (1.000 USD), no tres (3.174)', c.length === 1 && sum(c) === 1000, JSON.stringify(c));
    ok('F1b · el que queda es el del usuario, al instante del lote', c.length && c[0][0] === `asset_add:p:${T}:1000`, JSON.stringify(c));
    ok('F1c · nada se borra: los tres siguen en el almacén', JSON.parse(T1.R('JSON.stringify(_aurixLoadCapitalFlowsRaw().length)')) === 3); }

  console.log('F2 · un lote ANTERIOR a la captura (sin flujo del usuario) con su única derivada antigua: se conserva');
  { const T2 = tab([row(T + 5 * 60000, 1087)], pos([buy(T)]));
    const c = await consumed(T2);
    ok('F2 · la única fila que explica ese lote no se excluye (1.087)', c.length === 1 && sum(c) === 1087, JSON.stringify(c)); }

  console.log('F3 · dos lotes y dos flujos del usuario, cada uno a su instante: nada cambia');
  { const T3 = tab([row(T, 1000), row(T + 9 * D, 500)], pos([buy(T), Object.assign(buy(T + 9 * D), { qty: 5 })]));
    const c = await consumed(T3);
    ok('F3 · dos flujos, 1.500', c.length === 2 && sum(c) === 1500, JSON.stringify(c)); }

  console.log('F4 · activo que ya no está en la cartera: no se juzga (se conserva lo que hay)');
  { const T4 = tab([row(T, 1000), row(T + 40000, 1087)], []);
    const c = await consumed(T4);
    ok('F4 · sin la posición no hay con qué emparejar: los dos se conservan, como hoy', c.length === 2, JSON.stringify(c)); }

  console.log('F5 · la gemela con source (v929) ya se descartaba al leer: sigue igual');
  { const T5 = tab([row(T, 1000), row(T + 40000, 1087, { source: 'tx-backfill', original_ts: new Date(T).toISOString() })], pos([buy(T)]));
    const c = await consumed(T5);
    ok('F5 · un flujo, 1.000', c.length === 1 && sum(c) === 1000, JSON.stringify(c)); }

  console.log('F6 · flujo del usuario sin su lote (lote borrado, o alta manual por ISIN anterior a v955)');
  { const T6 = tab([row(T, 1000), row(T + 20 * D, 500)], pos([buy(T)]));
    const c = await consumed(T6);
    ok('F6 · una compra cuyo lote NO está (importe distinto) se conserva como antes: 1.500', c.length === 2 && sum(c) === 1500, JSON.stringify(c)); }

  // Casos de la revisión financiera de v956 (Marketing, 30-12): sólo se excluye una GEMELA del flujo que ya explica
  // un lote existente; un flujo sin su lote (borrado, o que aún no ha llegado por sincronización) se conserva.
  console.log('R · revisión financiera v956');
  const caso = async (n, rows, lots, want, wantN) => { const c = await consumed(tab(rows, pos(lots))); ok(n, sum(c) === want && (wantN == null || c.length === wantN), JSON.stringify(c)); };
  await caso('S1 · dos compras reales iguales el mismo día, con sus lotes: 2.000', [row(T, 1000), row(T + 3600e3, 1000)], [buy(T), buy(T + 3600e3)], 2000, 2);
  await caso('S1b · las mismas y una gemela antigua sin source: 2.000', [row(T, 1000), row(T + 3600e3, 1000), row(T + 40000, 1087)], [buy(T), buy(T + 3600e3)], 2000, 2);
  await caso('S2 · compra con el lote borrado a mano (flujo vivo de 5.000): 6.000, como antes', [row(T, 1000), row(T + 2 * D, 5000)], [buy(T)], 6000, 2);
  await caso('S3 · sincronización a medias (llegó el flujo de 700 y aún no su lote): 1.700, como antes', [row(T, 1000), row(T + 1 * D, 700)], [buy(T)], 1700, 2);
  await caso('S4 · posición sin lotes: 1.000, nunca 0', [row(T, 1000)], [], 1000, 1);
  await caso('S5 · sólo ventas como lotes: 1.000, nunca 0', [row(T, 1000)], [{ type: 'sell', qty: 1, price: 100, ts: T + D }], 1000, 1);
  { const lots = [buy(T)]; const P = pos(lots); P[0].deletedTx = [{ key: String(T + 40000), deletedAt: T + D }];
    const c = await consumed(tab([row(T, 1000), row(T + 40000, 1000)], P));
    ok('S6 · el flujo de un lote BORRADO (lápida) se conserva aunque su importe coincida: 2.000', sum(c) === 2000, JSON.stringify(c)); }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
