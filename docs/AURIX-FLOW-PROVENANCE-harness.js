'use strict';
// AURIX-FLOW-PROVENANCE-harness — v929 · procedencia de cada movimiento en `capital_flows` + identidad ESTABLE
// de las compras derivadas. Medido en producción: la misma alta derivada viva hasta 6 veces con instantes
// distintos (cada re-anclaje creaba una fila nueva), y otro dispositivo las adoptaba como «del usuario».
// Ejecuta los bytes reales de app.js con un Supabase y un almacén simulados.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(i) { let k = app.indexOf('{', i), d = 0; for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return app.slice(i, k); }
function fnSrc(n) { let i = app.indexOf('async function ' + n + '('); if (i < 0) i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(i); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-FLOW-PROVENANCE — procedencia e identidad estable de los movimientos\n');

function world(opts) {
  opts = opts || {};
  let store = (opts.flows || []).slice();
  const sent = [];
  const c = {
    console: { log() {}, warn() {}, debug() {} }, Math, Number, String, JSON, Date, Map, Set, Array, Object, Promise, isFinite,
    window: { __AURIX_APPJS_VERSION__: '890' }, IS_DEV: false, currentUser: { id: 'u1' },
    _AURIX_FLOW_INTENT: { INTERNAL_BUY: 1 }, _aurixFlowIntentColumn: 'unknown', _aurixFlowRecordedColumn: 'unknown', _aurixFlowProvColumn: 'unknown',
    _aurixLoadCapitalFlowsRaw: () => JSON.parse(JSON.stringify(store)),
    _aurixSaveCapitalFlows: f => { store = JSON.parse(JSON.stringify(f)); },
    _aurixBumpFlowLedgerRevision() {}, _aurixFlowIntentOf: () => 'UNKNOWN_LEGACY',
    supabaseClient: { from: () => ({ upsert(rows) { sent.push(rows); const hasProv = rows.some(r => 'source' in r); return Promise.resolve(hasProv && opts.noProvColumn ? { error: { message: 'column "source" does not exist' } } : { error: null }); } }) },
  };
  vm.createContext(c);
  vm.runInContext(['_aurixFlowIsDerived', '_aurixFlowRowFromLocal', '_aurixCapitalFlowsPush', '_aurixCaptureFlow', '_aurixPurgeDerivedFlows'].map(fnSrc).join('\n') + '\nvar _aurixPrevDerived = new Map();', c);
  c._aurixCapitalFlowsPush0 = c._aurixCapitalFlowsPush;
  c.sent = sent; c.store = () => store;
  return c;
}
(async () => {
  // 1 · fila con y sin procedencia
  {
    const c = world();
    const f = { id: 'x', ts: Date.UTC(2026, 7, 18), amountUSD: 100, kind: 'asset_add', source: 'tx-backfill', revision: 2, originalTs: Date.UTC(2026, 7, 1), retimeReason: 'corroborated_step', retimeConfidence: 0.8, matchedStepTs: Date.UTC(2026, 7, 18), fxBasis: 'anchor_reconstructed' };
    const r = c._aurixFlowRowFromLocal(f, true, true, true);
    ok('1 · con la columna, la fila lleva procedencia, instante original, re-anclaje, base de tipo y versión de la app',
      r.source === 'tx-backfill' && r.original_ts === new Date(f.originalTs).toISOString() && r.retime_reason === 'corroborated_step' && r.retime_confidence === 0.8 && r.matched_step_ts && r.fx_basis === 'anchor_reconstructed' && r.client_v === 890, JSON.stringify(r));
    const r0 = c._aurixFlowRowFromLocal(f, true, true, false);
    ok('1b · sin la columna, la fila es exactamente la de antes', !('source' in r0) && !('client_v' in r0) && !('original_ts' in r0));
  }
  // 2 · descubrimiento de esquema en la subida
  {
    const c = world();
    await c._aurixCapitalFlowsPush([{ id: 'a', ts: 1, amountUSD: 5, kind: 'deposit', source: 'user' }]);
    ok('2 · con las columnas creadas, la primera subida ya lleva la procedencia y la marca como existente', c._aurixFlowProvColumn === 'yes' && c.sent.length === 1 && 'source' in c.sent[0][0]);
    const n = world({ noProvColumn: true });
    await n._aurixCapitalFlowsPush([{ id: 'a', ts: 1, amountUSD: 5, kind: 'deposit', source: 'user' }]);
    ok('2b · sin las columnas, se retira SÓLO la procedencia y el movimiento se sube igual (como hoy)', n._aurixFlowProvColumn === 'no' && n.sent.length === 2 && !('source' in n.sent[1][0]) && 'intent' in n.sent[1][0]);
  }
  // 3 · el identificador NO cambia (revisión v929: migrar de id abría una transición con doble conteo)
  ok('3 · la derivada conserva su identidad de siempre (sin migración de ids)', !/stableId|_aurixPrevDerived/.test(app) &&
    /_aurixCaptureFlow\(c\.isSell \? 'asset_remove' : 'asset_add', c\.amountUSD, effTs, c\.assetId, 'tx-backfill', 'tx-backfill',/.test(app));
  // 4 · memoria de ids derivados de ESTE dispositivo
  {
    const c = world();
    const st = {}; c.localStorage = { getItem: k => (k in st ? st[k] : null), setItem: (k, v) => { st[k] = String(v); } };
    vm.runInContext(app.match(/const _AURIX_KNOWN_DERIVED_KEY = [^;]+;/)[0].replace('const ', 'var ') + fnSrc('_aurixKnownDerivedIds') + fnSrc('_aurixRememberDerivedIds'), c);
    c._aurixCaptureFlow('asset_add', 32347.4, 5000, 'btc', 'tx-backfill', 'tx-backfill', { originalTs: 1000 });
    c._aurixCaptureFlow('deposit', 100, 6000, null, 'x', 'user');
    const known = c._aurixKnownDerivedIds();
    ok('4 · al escribir una derivada, su id queda recordado en el dispositivo (y no el de un flujo de usuario)', known.has('asset_add:btc:5000:32347') && known.size === 1, JSON.stringify([...known]));
    c._aurixSaveCapitalFlows([{ id: 'asset_add:btc:4000:32347', ts: 4000, amountUSD: 1, kind: 'asset_add', source: 'tx-backfill' }]);
    c._aurixPurgeDerivedFlows();
    ok('4b · la purga recuerda también los ids derivados que quita', c._aurixKnownDerivedIds().has('asset_add:btc:4000:32347'));
    ok('4c · la memoria se purga con el estado del usuario', /const PORTFOLIO_KEYS = \[[\s\S]{0,900}'aurix_known_derived_flow_ids_v1'/.test(app));
  }
  // 5 · bajada: una fila DERIVADA de otro dispositivo no se adopta como «del usuario»
  {
    const pull = fnSrc('_aurixCapitalFlowsPull');
    ok('5 · la bajada pide la procedencia cuando existe la columna', /_aurixFlowProvColumn === 'yes'\) \? ', source, original_ts, retime_reason, retime_confidence, matched_step_ts, fx_basis' : ''/.test(pull));
    ok('5b · una fila derivada remota no entra como «usuario» (se reconstruye aquí desde las operaciones)', /if \(r\.source === 'tx-backfill' \|\| r\.source === 'inferred'\) continue;/.test(pull));
    ok('5d · una fila SIN procedencia cuyo id este dispositivo escribió como derivado tampoco entra como «usuario» (el hallazgo crítico de la revisión)', /if \(!r\.source && _knownDerived\.has\(remote\.id\)\) continue;/.test(pull) && /local\.forEach\(f => \{ if \(f && \(f\.source === 'tx-backfill' \|\| f\.source === 'inferred'\)\) _knownDerived\.add/.test(pull));
    ok('5c · el descubrimiento se reinicia al cambiar de cuenta', /_aurixFlowRecordedColumn = 'unknown'; \} catch \(_\) \{\}\s*try \{ _aurixFlowProvColumn = 'unknown'; \}/.test(app));
  }
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  ✗ excepción: ' + (e && e.stack)); process.exit(1); });
