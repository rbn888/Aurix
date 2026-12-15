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
  // 3 · identidad ESTABLE de una derivada: re-anclar edita la MISMA fila con revisión + 1
  {
    const c = world();
    const capture = (effTs) => {
      // la misma lógica que escribe el backfill (bytes reales del bloque de escritura)
      const i = app.indexOf("const _kind = c.isSell ? 'asset_remove' : 'asset_add';");
      const j = app.indexOf("fxBasis: c.fxBasis });", i) + "fxBasis: c.fxBasis });".length;
      const block = app.slice(i, j);
      vm.runInContext('(function(c, effTs, dec){ ' + block + ' })', c)({ isSell: false, amountUSD: 32347.4, assetId: 'btc', originalTs: 1000, fxBasis: null }, effTs, { reason: 'r', confidence: 0.9, matchedStepTs: effTs });
    };
    c._aurixPurgeDerivedFlows(); capture(5000);
    const a = c.store().filter(f => f.source === 'tx-backfill');
    ok('3 · la derivada se identifica por su operación de origen (instante ORIGINAL), no por el re-anclado', a.length === 1 && a[0].id === 'asset_add:btc:o1000:32347' && a[0].ts === 5000 && a[0].revision === 1, JSON.stringify(a));
    c._aurixPurgeDerivedFlows(); capture(5000);
    let b = c.store().filter(f => f.source === 'tx-backfill');
    ok('3b · reconstruir con el MISMO instante no cambia la revisión (no hay escritura nueva que ganar)', b.length === 1 && b[0].revision === 1);
    c._aurixPurgeDerivedFlows(); capture(9000);
    b = c.store().filter(f => f.source === 'tx-backfill');
    const ids = new Set(c.sent.flat().map(r => r.flow_id));
    ok('3c · re-anclar a otro instante edita la MISMA fila con revisión + 1 (antes: una fila nueva cada vez)', b.length === 1 && b[0].ts === 9000 && b[0].revision === 2 && ids.size === 1, JSON.stringify({ b, ids: [...ids] }));
  }
  // 4 · si ya existe el flujo de USUARIO con la identidad clásica, la derivada no se escribe (como hoy)
  {
    const c = world({ flows: [{ id: 'asset_add:btc:1000:32347', ts: 1000, amountUSD: 32347.4, kind: 'asset_add', source: 'user', revision: 1 }] });
    const i = app.indexOf("const _kind = c.isSell ? 'asset_remove' : 'asset_add';");
    const j = app.indexOf("fxBasis: c.fxBasis });", i) + "fxBasis: c.fxBasis });".length;
    vm.runInContext('(function(c, effTs, dec){ ' + app.slice(i, j) + ' })', c)({ isSell: false, amountUSD: 32347.4, assetId: 'btc', originalTs: 1000, fxBasis: null }, 1000, { reason: 'r', confidence: 1, matchedStepTs: null });
    ok('4 · con el flujo de usuario ya presente, no se añade la derivada (idempotencia de siempre)', c.store().length === 1 && c.store()[0].source === 'user');
  }
  // 5 · bajada: una fila DERIVADA de otro dispositivo no se adopta como «del usuario»
  {
    const pull = fnSrc('_aurixCapitalFlowsPull');
    ok('5 · la bajada pide la procedencia cuando existe la columna', /_aurixFlowProvColumn === 'yes'\) \? ', source, original_ts, retime_reason, retime_confidence, matched_step_ts, fx_basis' : ''/.test(pull));
    ok('5b · una fila derivada remota no entra como «usuario» (se reconstruye aquí desde las operaciones)', /if \(r\.source === 'tx-backfill' \|\| r\.source === 'inferred'\) continue;/.test(pull));
    ok('5c · el descubrimiento se reinicia al cambiar de cuenta', /_aurixFlowRecordedColumn = 'unknown'; \} catch \(_\) \{\}\s*try \{ _aurixFlowProvColumn = 'unknown'; \}/.test(app));
  }
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  ✗ excepción: ' + (e && e.stack)); process.exit(1); });
