'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-A16-FLUJOS-harness — Intervención 16 · un lote, UN flujo de compra en el consumo
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO (CONSERVADOR): antes de v929 el backfill subía sus flujos DERIVADOS a capital_flows sin `source`; un
// dispositivo que no los creó los lee como «del usuario» y `_aurixFlowDuplicateIds` no los empareja. Sólo sale del
// consumo lo que se DEMUESTRA gemelo: más flujos de compra en el INSTANTE EXACTO de un lote que lotes en ese instante
// y sólo cuando los que se conservan son exactamente los que llevan `recordedAt` (que sólo escribe un acto del usuario):
// sin esa marca, o con empate, se conserva todo. Lo que no se puede demostrar —otro
// instante, sin procedencia— se conserva como antes. NUNCA por importe.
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
function tab(rows, assetsSeed, localSeed, opts) {
  const prov = (opts && opts.prov) || 'yes', recCol = (opts && opts.rec) || 'unknown';
  const ctx = { console, JSON, Math, Number, String, Object, Array, Date, Map, Set, Promise, isNaN };
  vm.createContext(ctx);
  vm.runInContext(`
    var STORE = {}; var localStorage = { getItem: k => (k in STORE ? STORE[k] : null), setItem: (k, v) => { STORE[k] = String(v); }, removeItem: k => { delete STORE[k]; } };
    var window = {}; var currentUser = { id: 'u1' }; var assets = ${JSON.stringify(assetsSeed)};
    var _aurixFlowIntentColumn = 'unknown', _aurixFlowRecordedColumn = ${JSON.stringify(recCol)}, _aurixFlowProvColumn = ${JSON.stringify(prov)}, _aurixCapitalFlowsIncomplete = true;
    var ROWS = ${JSON.stringify(rows)};
    // Servidor falso que, como el de verdad, devuelve SÓLO las columnas pedidas (y filtra por .in).
    var SELECTS = [];
    function _q() { let cols = null, ids = null, done = false;
      const proj = rs => rs.filter(r => !ids || ids.includes(r.flow_id)).map(r => { if (!cols) return r; const o = {}; cols.forEach(c => { if (c in r) o[c] = r[c]; }); return o; });
      const q = { select(c) { cols = String(c || '*') === '*' ? null : String(c).split(',').map(x => x.trim()); SELECTS.push(cols); return q; }, eq() { return q; }, lte() { return q; }, order() { return q; },
        in(col, v) { ids = v.map(String); return q; },
        limit() { const d = done ? [] : proj(ROWS); done = true; return Promise.resolve({ data: d, error: null, count: ROWS.length }); },
        then(res, rej) { return Promise.resolve({ data: proj(ROWS), error: null }).then(res, rej); } }; return q; }
    var supabaseClient = { from() { return _q(); } };
    var PUSHED = []; async function _aurixCapitalFlowsPush(l) { PUSHED.push(...l); return true; }
    function _aurixIntelScheduleRefresh() {}
    function _aurixPortfolioEpoch() { return 0; }
  `, ctx);
  [constSrc('_AURIX_CAPITAL_FLOWS_KEY'), constSrc('_AURIX_KNOWN_DERIVED_KEY'), braceSlice(app, app.indexOf('const _AURIX_FLOW_INTENT = ')) + ');',
   fnSrc('_aurixKnownDerivedIds'), fnSrc('_aurixLoadCapitalFlowsRaw'), fnSrc('_aurixSaveCapitalFlows'), fnSrc('_aurixLoadCapitalFlowsLive'),
   fnSrc('_aurixFlowIsDerived'), fnSrc('_aurixFlowDupKey'), fnSrc('_aurixFlowDuplicateIds'), ...(app.indexOf('function _aurixFlowExactTwinIds(') >= 0 ? [fnSrc('_aurixFlowExactTwinIds')] : []), fnSrc('_aurixLoadCapitalFlows'), fnSrc('_aurixCapitalFlowsPull')]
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

  const caso = async (n, rows, lots, want, wantN, extra, op) => { const P = pos(lots); if (extra) Object.assign(P[0], extra); const c = await consumed(tab(rows, P, null, op)); ok(n, sum(c) === want && (wantN == null || c.length === wantN), JSON.stringify(c)); };
  const REC = { rec: 'yes' };   // la columna recorded_at ya probada en la sesión (si no, el pull no la pide)
  const b = (ts, o) => Object.assign(buy(ts), o || {});

  console.log('X · gemelas DEMOSTRABLES: en el instante exacto de un lote hay más flujos que lotes Y los que se conservan son justo los que llevan recordedAt');
  await caso('X1 · lote T con su flujo (1.000) y una gemela en el MISMO instante (1.087), SIN recordedAt en ninguno: no hay prueba de cuál es el del usuario ⇒ se conservan los dos (2.087, como la base)', [row(T, 1000), row(T, 1087)], [buy(T)], 2087, 2);
  await caso('X1m · el caso del revisor: usuario 999 y gemela 1.087, sin recordedAt ⇒ los dos (2.086); nunca se queda la gemela por el orden del texto', [row(T, 999), row(T, 1087)], [buy(T)], 2086, 2);
  await caso('X2 · la que lleva recordedAt (acto del usuario) es la que se conserva: 1.087', [row(T, 1000), row(T, 1087, { recorded_at: new Date(T).toISOString() })], [buy(T)], 1087, 1, null, REC);
  await caso('X3m · el del usuario (999) lleva recordedAt y la gemela (1.087) no ⇒ se queda el 999 en TODOS los dispositivos', [row(T, 999, { recorded_at: new Date(T).toISOString() }), row(T, 1087)], [buy(T)], 999, 1, null, REC);
  await caso('X5 · tres flujos en el instante de un lote, sin recordedAt: se conservan los tres (3.177, como la base)', [row(T, 1000), row(T, 1087), row(T, 1090)], [buy(T)], 3177, 3);
  await caso('X5r · tres flujos y sólo el del usuario con recordedAt: queda ése (1.000)', [row(T, 1000, { recorded_at: new Date(T).toISOString() }), row(T, 1087), row(T, 1090)], [buy(T)], 1000, 1, null, REC);
  await caso('X6 · empate: dos con recordedAt para un lote ⇒ no se decide, se conservan todos (2.087)', [row(T, 1000, { recorded_at: new Date(T).toISOString() }), row(T, 1087, { recorded_at: new Date(T + 1).toISOString() })], [buy(T)], 2087, 2, null, REC);

  console.log('G · lo que NO se puede demostrar se conserva como antes (verdes ya sobre e14d8663: guardas)');
  await caso('X3 · dos lotes en el mismo instante y sus dos flujos: se conservan los dos (2.087)', [row(T, 1000), row(T, 1087)], [buy(T), buy(T)], 2087, 2);
  await caso('X4 · dos flujos en un instante sin lote (borrado): no se juzga, 2.087', [row(T, 1000), row(T, 1087)], [buy(T + D)], 2087, 2);
  await caso('F1 · gemelas antiguas a +40 s y +3 días, sin procedencia: NO demostrables, se conservan (3.174, como la base)', [row(T, 1000), row(T + 40000, 1087), row(T + 3 * D, 1087)], [buy(T)], 3174, 3);
  await caso('F2 · lote anterior a la captura con su única derivada antigua: 1.087', [row(T + 5 * 60000, 1087)], [buy(T)], 1087, 1);
  await caso('F3 · dos lotes y sus dos flujos: 1.500', [row(T, 1000), row(T + 9 * D, 500)], [buy(T), Object.assign(buy(T + 9 * D), { qty: 5 })], 1500, 2);
  { const c = await consumed(tab([row(T, 1000), row(T, 1087)], []));
    ok('F4 · activo que ya no está en la cartera: se conservan los dos', c.length === 2, JSON.stringify(c)); }
  await caso('F5 · la gemela con source (v929) ya se descartaba al leer: 1.000', [row(T, 1000), row(T + 40000, 1087, { source: 'tx-backfill', original_ts: new Date(T).toISOString() })], [buy(T)], 1000, 1);
  await caso('F6 · un flujo sin su lote: se conserva, 1.500', [row(T, 1000), row(T + 20 * D, 500)], [buy(T)], 1500, 2);
  // Revisión financiera v956 · pasada 1 (Marketing): S1-S6.
  await caso('S1 · dos compras reales iguales el mismo día: 2.000', [row(T, 1000), row(T + 3600e3, 1000)], [buy(T), buy(T + 3600e3)], 2000, 2);
  await caso('S1b · las mismas y una gemela a +40 s sin procedencia: no demostrable, 3.087 como la base', [row(T, 1000), row(T + 3600e3, 1000), row(T + 40000, 1087)], [buy(T), buy(T + 3600e3)], 3087, 3);
  await caso('S2 · compra con el lote borrado a mano: 6.000', [row(T, 1000), row(T + 2 * D, 5000)], [buy(T)], 6000, 2);
  await caso('S3 · sincronización a medias: 1.700', [row(T, 1000), row(T + 1 * D, 700)], [buy(T)], 1700, 2);
  await caso('S4 · posición sin lotes: 1.000', [row(T, 1000)], [], 1000, 1);
  await caso('S5 · sólo ventas como lotes: 1.000', [row(T, 1000)], [{ type: 'sell', qty: 1, price: 100, ts: T + D }], 1000, 1);
  await caso('S6 · flujo de un lote con lápida: 2.000', [row(T, 1000), row(T + 40000, 1000)], [buy(T)], 2000, 2, { deletedTx: [{ key: String(T + 40000), deletedAt: T + D }] });
  // Revisión financiera v956 · pasada 2 (Marketing): N1-N7.
  await caso('N1 · aportación de 100 con el tercer lote aún sin sincronizar: 300', [row(T, 100), row(T + 30 * D, 100), row(T + 60 * D, 100)], [b(T), b(T + 30 * D)], 300, 3);
  await caso('N1b · igual con 150: 350', [row(T, 100), row(T + 30 * D, 100), row(T + 60 * D, 150)], [b(T), b(T + 30 * D)], 350, 3);
  await caso('N2 · lote de aportación borrado con lápida rec:: 200', [row(T, 100), row(T + 30 * D, 100)], [b(T, { rec: 'r1:2026-10' })], 200, 2, { deletedTx: [{ key: 'rec:r1:2026-11', deletedAt: T + 31 * D }] });
  await caso('N3 · lote borrado con lápida por ts: 200', [row(T, 100), row(T + 30 * D, 100)], [b(T)], 200, 2, { deletedTx: [{ key: String(T + 30 * D), deletedAt: T + 31 * D }] });
  await caso('N3b · lote borrado antes de v920, sin lápida, mismo importe: 200', [row(T, 100), row(T + 30 * D, 100)], [b(T)], 200, 2);
  await caso('N4 · dos lotes 1.000 / 1.050 con su flujo: 2.050', [row(T, 1000), row(T + D, 1050)], [b(T), b(T + D)], 2050, 2);
  await caso('N5 · un lote, dos gemelas re-ancladas y una compra real sin su lote: nada demostrable, 4.174 como la base', [row(T, 1000), row(T + 40000, 1087), row(T + 3 * D, 1087), row(T + 10 * D, 1000)], [b(T)], 4174, 4);
  await caso('N6 · gemela a +40 s sin procedencia: no demostrable sin mirar el importe, 2.087 como la base', [row(T, 1000), row(T + 40000, 1087)], [b(T)], 2087, 2);
  await caso('N7 · gemela a +12 %: no demostrable, 2.120 como la base', [row(T, 1000), row(T + 40000, 1120)], [b(T)], 2120, 2);

  // SANEO de datos (propuesta duplicados-saneo-aplicar.sql): la gemela con lápida (deleted_at, revision + 1) en el
  // servidor; y su reversión. Con la lectura REAL de la app, en un móvil nuevo y en uno que ya la había adoptado.
  console.log('SA · saneo de datos y su reversión, vistos por la app');
  { const user = row(T, 1000, { recorded_at: new Date(T).toISOString() }), gem = row(T + 40000, 1087);
    const tomb = Object.assign({}, gem, { deleted_at: new Date(T + 9 * D).toISOString(), revision: 2 });
    const adop = [{ id: user.flow_id, ts: T, kind: 'asset_add', amountUSD: 1000, assetId: 'p', revision: 1, source: 'user', recordedAt: T },
                  { id: gem.flow_id, ts: T + 40000, kind: 'asset_add', amountUSD: 1087, assetId: 'p', revision: 1, source: 'user' }];
    const conLapida = [adop[0], Object.assign({}, adop[1], { deletedAt: T + 9 * D, revision: 2 })];
    const ver = async (rows, local) => sum(await consumed(tab(rows, pos([buy(T)]), local)));
    ok('SA1 · tras el saneo, móvil nuevo: 1.000', await ver([user, tomb]) === 1000);
    ok('SA2 · tras el saneo, móvil que YA había adoptado la gemela: 1.000 (la lápida llega por revisión)', await ver([user, tomb], adop) === 1000);
    const revB = Object.assign({}, gem, { revision: 3, retime_reason: 'dup_saneo_revertido' });
    ok('SA3 · reversión (revision 3, sin lápida, con la marca dup_saneo_revertido) en un móvil que ya bajó la lápida: vuelve a 2.087', await ver([user, revB], conLapida) === 2087);
    ok('SA4 · reversión en un móvil nuevo: 2.087', await ver([user, revB]) === 2087);
    ok('SA7 · una revisión remota mayor SIN la marca no quita una lápida local (p. ej. un borrado del usuario sin subir): 1.000', await ver([user, Object.assign({}, gem, { revision: 3 })], conLapida) === 1000);
    { const t8 = tab([user, Object.assign({}, gem, { revision: 1 })], pos([buy(T)]), [adop[0], Object.assign({}, adop[1], { deletedAt: T + 9 * D, revision: 2 })]);
      await t8.R('_aurixCapitalFlowsPull()');
      const pushed = JSON.parse(t8.R('JSON.stringify(PUSHED.map(f => [f.id, f.revision, !!f.deletedAt]))'));
      ok('SA8 · una lápida local más nueva que el servidor (envío fallido) se REENVÍA en el pull', pushed.some(x => x[0] === gem.flow_id && x[1] === 2 && x[2]), JSON.stringify(pushed)); }
    ok('SA5 · reversión A (exacta en el servidor, revisión 1) en un móvil que ya bajó la lápida: no le llega (declarado)', await ver([user, gem], conLapida) === 1000);
    ok('SA6 · una lápida local más NUEVA que el servidor no se pierde (revisión local mayor)', await ver([user, Object.assign({}, gem, { revision: 2 })], [adop[0], Object.assign({}, adop[1], { deletedAt: T + 9 * D, revision: 3 })]) === 1000); }

  // Auditoría de Marketing (2.ª pasada): en el ARRANQUE la columna de procedencia aún es 'unknown', el select principal
  // NO pide retime_reason y el servidor falso sólo devuelve lo pedido. La marca de la reversión tiene que llegar igual.
  await caso('X2b · lo mismo con la columna recorded_at AÚN SIN PROBAR: no llega la marca ⇒ se conservan los dos (2.087, como la base)', [row(T, 1000), row(T, 1087, { recorded_at: new Date(T).toISOString() })], [buy(T)], 2087, 2);
  console.log('SB · reversión del saneo con la columna de procedencia aún sin probar (arranque)');
  { const user = row(T, 1000, { recorded_at: new Date(T).toISOString() }), gem = row(T + 40000, 1087);
    const adop0 = { id: user.flow_id, ts: T, kind: 'asset_add', amountUSD: 1000, assetId: 'p', revision: 1, source: 'user', recordedAt: T };
    const lap = Object.assign({ id: gem.flow_id, ts: T + 40000, kind: 'asset_add', amountUSD: 1087, assetId: 'p', source: 'user' }, { deletedAt: T + 9 * D, revision: 2 });
    const t9 = tab([user, Object.assign({}, gem, { revision: 3, retime_reason: 'dup_saneo_revertido' })], pos([buy(T)]), [adop0, lap], { prov: 'unknown' });
    const c9 = await consumed(t9);
    ok('SB1 · columna sin probar: la marca llega con una lectura aparte y el móvil vuelve a 2.087', sum(c9) === 2087, JSON.stringify(c9));
    const t10 = tab([user, Object.assign({}, gem, { revision: 3 })], pos([buy(T)]), [adop0, lap], { prov: 'unknown' });
    const c10 = await consumed(t10);
    const rev10 = JSON.parse(t10.R(`JSON.stringify(_aurixLoadCapitalFlowsRaw().find(f => f.id === ${JSON.stringify(gem.flow_id)}).revision)`));
    ok('SB2 · sin la marca se conserva la lápida (1.000) Y NO se adopta la revisión del servidor (sigue en 2)', sum(c10) === 1000 && rev10 === 2, JSON.stringify([c10, rev10]));
    t10.R(`ROWS[1] = Object.assign({}, ROWS[1], { revision: 4, retime_reason: 'dup_saneo_revertido' })`);
    await t10.R('_aurixCapitalFlowsPull()');
    const c10b = JSON.parse(t10.R("JSON.stringify(_aurixLoadCapitalFlows().filter(f => f.kind === 'asset_add').map(f => [f.id, f.amountUSD]))"));
    ok('SB3 · y si después llega la reversión con su marca, el siguiente pull la aplica: 2.087', sum(c10b) === 2087, JSON.stringify(c10b)); }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
