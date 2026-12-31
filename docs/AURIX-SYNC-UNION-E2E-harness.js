'use strict';
// AURIX-SYNC-UNION-E2E-harness — v920 · SYNC-UNION v1 de extremo a extremo con DOS dispositivos y un servidor falso
// con escritura condicional real (`updated_at`). Ejecuta los bytes reales de app.js: autoSaveToBackend,
// _aurixUnionPush/Prepare/Adopt, _aurixSyncUnion, los conversores y los recálculos (sin stubs de los owners).
// Exigencia del founder: ningún dispositivo borra lo de otro; cada movimiento se conserva.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(i) { let k = app.indexOf('{', i), d = 0; for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return app.slice(i, k); }
function fnSrc(name) { let i = app.indexOf('async function ' + name + '('); if (i < 0) i = app.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing fn ' + name); return braceSlice(i); }
function constSrc(name) { const m = app.match(new RegExp('(?:const|var) ' + name + ' = [^;]+;')); if (!m) throw new Error('missing const ' + name); return m[0].replace(/^const /, 'var '); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };

function makeServer(row) {
  const srv = { row: row ? JSON.parse(JSON.stringify(row)) : null, ops: [], failReads: 0, hook: null };
  srv.from = () => {
    const st = { op: 'select', obj: null, filters: [] };
    const b = {
      select() { return b; }, upsert(x) { st.op = 'upsert'; st.obj = x; return b; }, update(x) { st.op = 'update'; st.obj = x; return b; },
      insert(x) { st.op = 'insert'; st.obj = x; return b; },
      eq(k, v) { st.filters.push([k, v]); return b; }, single() { return b; }, maybeSingle() { return b; },
      then(res, rej) {
        const go = async () => {
          if (srv.hook) await srv.hook(st);   // el gancho decide cuándo actuar (y se desactiva solo)
          srv.ops.push({ op: st.op, filters: st.filters.slice() });
          if (st.op === 'select' && srv.failReads > 0) { srv.failReads--; return { data: null, error: { message: 'network' } }; }
          const match = r => r && st.filters.every(([k, v]) => k === 'updated_at' ? Date.parse(r.updated_at) === Date.parse(v) : String(r[k]) === String(v));
          if (st.op === 'select') return { data: srv.row ? JSON.parse(JSON.stringify(srv.row)) : null, error: null };
          if (st.op === 'insert') { if (srv.row) return { data: null, error: { message: 'duplicate key 23505' } }; srv.row = JSON.parse(JSON.stringify(st.obj)); return { data: [srv.row], error: null }; }
          if (st.op === 'upsert') { srv.row = Object.assign({}, srv.row || {}, JSON.parse(JSON.stringify(st.obj))); return { data: [srv.row], error: null }; }
          if (st.op === 'update') { if (match(srv.row)) { srv.row = Object.assign({}, srv.row, JSON.parse(JSON.stringify(st.obj))); return { data: [srv.row], error: null }; } return { data: [], error: null }; }
        };
        return go().then(res, rej);
      },
    };
    return b;
  };
  return srv;
}
const FNS = ['convertToNewModel', 'convertFromNewToFlat', 'inferPriceSource', 'inferProviderId', '_aurixSalvageHolding', '_aurixHoldingIsClosed',
  'syncQtyFromTransactions', 'syncCostBasisFromTransactions', '_aurixAvgCostReplay', '_aurixSyncTxKey', '_aurixSyncNum', '_aurixSyncCanon', '_aurixSyncMergeLists', '_aurixSyncMergeTx', '_aurixSyncInstrumentKey',
  '_aurixSyncUnion', '_aurixTombKey', '_aurixReadAssetTombs', '_aurixRecordAssetTombstone', '_aurixUnionPrepare', '_aurixUnionAdopt', '_aurixUnionPush',
  '_aurixContentFingerprint', '_aurixStructuralFingerprint', 'autoSaveToBackend', '_aurixAssetRemovalFlowId'];
let clock = Date.parse('2026-12-14T10:00:00Z');
function device(srv, flat, user = 'u1', col = true) {   // col = la columna deleted_assets existe (requisito de publicación)
  const store = {};
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, JSON, Object, Array, Math, Number, String, Promise, Error, Set, Map, isFinite,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [clock])); } static now() { return clock; } },
    setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    IS_DEV: false, RESET_AT_KEY: 'k', _AURIX_BLOCK_DESTRUCTIVE_SAVES: false, _aurixLastDestructiveSaveAt: 0, _aurixResetInProgress: false,
    _isSaving: false, _aurixRemoteLoadOutcome: 'ok-row', _aurixPersistenceReady: () => true, _aurixResetAt: () => 0,
    _persistDebug() {}, _setSaveStatus() {}, _aurixAuditSave() {}, _aurixReadPersistedCounts: () => null, _aurixCountModel: () => ({}),
    _aurixSyncState: {}, currentUser: { id: user }, render() {}, _aurixPortfolioEpoch: () => 0, isClosedAsset: a => a && a.lifecycleStatus === 'closed',
    _aurixUsableQuantity: q => Number(q) || 0, _goldGrams: q => q, _goldPurity: () => 1, OZ_TO_G: 31.1035, toBase: v => v, _aurixCacheIsForeign: () => false,
    getPortfolioData: () => ({ source: 'new', assets: [], holdings: [] }),
    _meta: { version: 1, updatedAt: clock, syncedAt: 0, lastRealMutationAt: clock },
    saveCalls: [], revoked: [],
  };
  ctx.assets = flat;
  ctx.saveData = (m, c) => { ctx.saveCalls.push(c); };
  ctx._aurixRevokeFlow = id => { ctx.revoked.push(id); return true; };
  ctx._aurixReadPortfolioMeta = () => Object.assign({}, ctx._meta);
  ctx._aurixWritePortfolioMeta = m => { ctx._meta = Object.assign({}, m); };
  ctx._aurixMarkSynced = ms => { ctx._meta.syncedAt = ms; ctx._meta.updatedAt = Math.max(ctx._meta.updatedAt, ms); };
  ctx._aurixAssetsForBackend = () => { const m = ctx.convertToNewModel(ctx.assets); return { assets: m.assets, holdings: m.holdings, omit: false, reason: 'live-data' }; };
  ctx.supabaseClient = { from: srv.from };
  vm.createContext(ctx);
  for (const c of ['_AURIX_LIVE_PRICE_KEYS', '_AURIX_LIVE_PRICE_PERSIST_MS', '_AURIX_LIVE_PUSH_DEFER_MS', '_AURIX_TOMB_KEY']) vm.runInContext(constSrc(c), ctx);
  vm.runInContext('var _aurixLastSyncedStructFp = null; var _aurixLastBackendSaveOkAt = 0; var _aurixLastSyncedStructUser = null; var _aurixLivePushDeferUntil = 0; var _aurixDeletedColumnSeen = ' + (col ? 'true' : 'false') + '; var _aurixPrevAssetCount = 0;', ctx);
  FNS.forEach(f => vm.runInContext(fnSrc(f), ctx));
  vm.runInContext('var __assetsRef = assets;', ctx);
  return ctx;
}
const A = (id, qty = 1, price = 100, ts = 1000) => ({ id, name: id, ticker: id.toUpperCase(), type: 'stock', qty, price, assetCurrency: 'USD', costBasis: qty * price, transactions: [{ type: 'buy', qty, price, ts }] });
const srvIds = s => (s.row && s.row.assets || []).map(a => a.id).sort().join(',');
const devIds = d => vm.runInContext('assets', d).map(a => a.id).sort().join(',');
const run = (d, code) => vm.runInContext(code, d);

(async () => {
  console.log('AURIX-SYNC-UNION-E2E — dos dispositivos contra un servidor con escritura condicional\n');
  // 1 · El caso real del founder: servidor con 7 (móvil), pestaña web con 12 propios ⇒ nadie pierde nada
  {
    const mob = Array.from({ length: 7 }, (_, i) => A('m' + i, 1, 100, 1000 + i));
    const web = Array.from({ length: 12 }, (_, i) => A('w' + i, 1, 100, 2000 + i));
    const d0 = device(makeServer(null), mob); const s0 = makeServer(null); d0.supabaseClient = { from: s0.from };
    const srv = makeServer({ user_id: 'u1', assets: run(d0, 'convertToNewModel(assets)').assets, holdings: run(d0, 'convertToNewModel(assets)').holdings, updated_at: new Date(clock).toISOString() });
    const w = device(srv, web);
    clock += 1000; await run(w, 'autoSaveToBackend()');
    ok('1 · la pestaña de 12 guarda ⇒ el servidor tiene los 19 (los 7 del móvil intactos)', srv.row.assets.length === 19 && mob.every(a => srvIds(srv).includes(a.id)), srvIds(srv));
    ok('1b · …y la pestaña adopta la unión (ve también los 7)', run(w, 'assets').length === 19);
    const m = device(srv, mob); clock += 1000; await run(m, 'autoSaveToBackend()');
    ok('1c · el móvil guarda después ⇒ sigue habiendo 19 (no borra los 12)', srv.row.assets.length === 19 && run(m, 'assets').length === 19);
  }
  // 2 · Carrera: A y B leen la misma versión; B escribe entre la lectura y la escritura de A ⇒ A reintenta y une
  {
    const base = device(makeServer(null), [A('x')]);
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: new Date(clock).toISOString() });
    const a = device(srv, [A('x'), A('a', 1, 10, 3000)]); const b = device(srv, [A('x'), A('b', 1, 10, 3100)]);
    let fired = false;
    srv.hook = async (st) => { if (st.op === 'update' && !fired) { fired = true; clock += 1; await run(b, 'autoSaveToBackend()'); } };
    clock += 1000; await run(a, 'autoSaveToBackend()');
    ok('2 · dos dispositivos guardando a la vez ⇒ el servidor tiene lo de los dos (x, a, b)', srvIds(srv) === 'a,b,x', srvIds(srv));
  }
  // 3 · Lectura fallida ⇒ CERO escrituras
  {
    const srv = makeServer({ user_id: 'u1', assets: [], holdings: [], updated_at: new Date(clock).toISOString() }); srv.failReads = 5;
    const d = device(srv, [A('x')]); await run(d, 'autoSaveToBackend()');
    ok('3 · si no se puede leer el servidor, no se escribe nada', !srv.ops.some(o => o.op === 'update' || o.op === 'insert' || o.op === 'upsert'));
  }
  // 4 · Cuenta nueva sin fila ⇒ la crea
  {
    const srv = makeServer(null); const d = device(srv, [A('x')]); await run(d, 'autoSaveToBackend()');
    ok('4 · cuenta nueva ⇒ crea su fila con sus activos', srvIds(srv) === 'x' && srv.ops.some(o => o.op === 'insert'));
  }
  // 5 · Borrar en A (lápida) ⇒ desaparece en el servidor y B no lo resucita
  {
    const base = device(makeServer(null), [A('x'), A('y')]);
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: new Date(clock).toISOString(), deleted_assets: [] });
    const a = device(srv, [A('y')]); clock += 1000; run(a, "_aurixRecordAssetTombstone('x')"); clock += 1000; await run(a, 'autoSaveToBackend()');
    ok('5 · A borra X ⇒ el servidor ya no lo tiene y guarda su lápida', srvIds(srv) === 'y' && (srv.row.deleted_assets || []).some(d => d.id === 'x'), srvIds(srv));
    const b = device(srv, [A('x'), A('y')]); clock += 1000; await run(b, 'autoSaveToBackend()');
    ok('5b · B (que aún tenía X) guarda ⇒ X NO resucita', srvIds(srv) === 'y' && devIds(b) === 'y', srvIds(srv));
  }
  // 6 · Sin la columna de lápidas (SQL aún no aplicado) ⇒ NO se une (un borrado no viajaría y resucitaría en
  //     bucle): todo sigue como en v919 y la columna no se envía
  {
    const srv = makeServer({ user_id: 'u1', assets: [], holdings: [], updated_at: new Date(clock).toISOString() });
    const d = device(srv, [A('x')], 'u1', false); await run(d, 'autoSaveToBackend()');
    ok('6 · sin la columna nueva no se usa la unión (ruta v919) ni se envía la columna', !('deleted_assets' in srv.row) && srvIds(srv) === 'x' && !srv.ops.some(o => o.op === 'select'), JSON.stringify(srv.ops));
    ok('6b · el arranque y la resincronización sólo unen con la columna vista en la fila', (app.match(/Array\.isArray\((?:backendData|remote)\.assets\) && _aurixUnionLive\((?:backendData|remote)\) && \(_AURIX_UNION_DECIDES/g) || []).length === 2);
  }
  // 7 · Sin cambios respecto al servidor ⇒ no se escribe (no se mueve updated_at en balde)
  {
    const base = device(makeServer(null), [A('x')]);
    const stamp = new Date(clock).toISOString();
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: stamp });
    const d = device(srv, [A('x')]); clock += 1000; await run(d, "_aurixUnionPush('resync')");
    ok('7 · una resincronización cuya unión ya es lo del servidor no escribe (no mueve updated_at)', srv.row.updated_at === stamp && !srv.ops.some(o => o.op === 'update'));
    await run(d, 'autoSaveToBackend()');
    ok('7b · el guardado automático, que ya decidió subir, sí escribe (respaldo de precios incluido)', srv.ops.some(o => o.op === 'update'));
  }
  // 8 · Operaciones: una compra en cada dispositivo sobre el mismo activo ⇒ las dos, cantidad recalculada
  {
    const base = device(makeServer(null), [A('x', 1, 100, 1000)]);
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: new Date(clock).toISOString() });
    const x2 = A('x', 1, 100, 1000); x2.transactions.push({ type: 'buy', qty: 2, price: 110, ts: 5000 }); x2.qty = 3; x2.costBasis = 320;
    const d = device(srv, [x2]); clock += 1000; await run(d, 'autoSaveToBackend()');
    const h = srv.row.holdings.find(h => h.asset_id === 'x');
    ok('8 · una compra nueva se une a las del servidor (2 operaciones, 3 unidades)', h.transactions.length === 2 && Number(h.quantity) === 3, JSON.stringify(h));
  }
  // 9 · A borra su ÚLTIMO activo mientras B tiene otro ⇒ el servidor conserva el de B (antes era un «reset»)
  {
    const base = device(makeServer(null), [A('x'), A('y')]);
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: new Date(clock).toISOString(), deleted_assets: [] });
    const a = device(srv, []); clock += 1000; run(a, "_aurixRecordAssetTombstone('x')"); run(a, "_aurixRecordAssetTombstone('y')");
    // B tenía además 'z' recién dado de alta
    const b = device(srv, [A('x'), A('y'), A('z', 1, 5, 9000)]);
    clock += 1000; await run(a, 'autoSaveToBackend()');
    ok('9 · A borra sus dos últimos activos ⇒ se quitan del servidor', srvIds(srv) === '' && (srv.row.deleted_assets || []).length === 2, srvIds(srv));
    clock += 1000; await run(b, 'autoSaveToBackend()');
    ok('9b · B guarda ⇒ conserva su alta nueva Z y no resucita X ni Y', srvIds(srv) === 'z' && devIds(b) === 'z', srvIds(srv));
  }
  // 10 · Un servidor vacío CON lápidas y sin epoch de reset más nuevo es un borrado, no un reset
  {
    const d = device(makeServer(null), []); vm.runInContext(fnSrc('_aurixRemoteEmptyIsDeletion'), d);
    ok('10 · vacío + lápidas + mismo epoch ⇒ borrado (se une, no se vacía el dispositivo)', run(d, "_aurixRemoteEmptyIsDeletion({ assets: [], deleted_assets: [{ id: 'x', deletedAt: 1 }], portfolio_epoch_ms: 0, portfolio_history: [{ t: 1 }] })") === true);
    ok('10d · vacío + lápidas pero SIN historial ⇒ reset (un reset vacía el historial; borrar el último activo no)', run(d, "_aurixRemoteEmptyIsDeletion({ assets: [], deleted_assets: [{ id: 'x', deletedAt: 1 }], portfolio_epoch_ms: 0, portfolio_history: [], category_history: [] })") === false);
    ok('10e · el reset deja también vacías las lápidas (servidor y dispositivo)', /deleted_assets: \[\] \} : \{\}\),\s*\}, \{ onConflict: 'user_id' \}\);\s*if \(!error\) \{ try \{ localStorage\.removeItem\(_aurixTombKey\(\)\);/.test(app));
    ok('10b · vacío + epoch de reset más nuevo ⇒ es un reset de verdad', run(d, "_aurixRemoteEmptyIsDeletion({ assets: [], deleted_assets: [{ id: 'x', deletedAt: 1 }], portfolio_epoch_ms: 5, portfolio_history: [{ t: 1 }] })") === false);
    ok('10f · un reset llegado de otro dispositivo borra también las lápidas locales (arranque y resync)', (app.match(/removeItem\(_aurixTombKey\(\)\)/g) || []).length === 3);
    ok('10c · con la columna, los tres borrados ya no marcan «reset» (sin ella, como en v919)', (app.match(/_persistEmptyPortfolioIfNeeded\('delete'\)/g) || []).length === 3 && (app.match(/if \(!_aurixDeletedColumnSeen\) (?:\{ try \{ )?_persistEmptyPortfolioIfNeeded\('delete'\)/g) || []).length === 3);
  }
  // 11 · Cerrar en A y comprar en B ⇒ la posición unida está VIVA (no se copia el cierre)
  {
    const open0 = A('x', 1, 100, 1000);
    const base = device(makeServer(null), [open0]);
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: new Date(clock).toISOString() });
    const closedA = A('x', 1, 100, 1000); closedA.transactions.push({ type: 'sell', qty: 1, price: 120, ts: 2000 }); closedA.qty = 0; closedA.costBasis = 0; closedA.lifecycleStatus = 'closed'; closedA.closedAt = 2000; closedA.updatedAt = 2000;
    const a = device(srv, [closedA]); clock += 1000; await run(a, 'autoSaveToBackend()');
    const buyB = A('x', 1, 100, 1000); buyB.transactions.push({ type: 'buy', qty: 2, price: 130, ts: 3000 }); buyB.qty = 3;
    const b = device(srv, [buyB]); clock += 1000; await run(b, 'autoSaveToBackend()');
    const x = run(b, 'assets').find(t => t.id === 'x');
    ok('11 · cerrada en A + compra en B ⇒ viva con 2 unidades y sin marca de cerrada', x && Number(x.qty) === 2 && x.lifecycleStatus !== 'closed', JSON.stringify(x && { qty: x.qty, st: x.lifecycleStatus, n: x.transactions.length }));
  }
  // 12 · Un borrado que pierde (B tocó el activo después) ⇒ se anula la «retirada» del ledger
  {
    const base = device(makeServer(null), [A('x')]);
    const srv = makeServer({ user_id: 'u1', ...run(base, 'convertToNewModel(assets)'), updated_at: new Date(clock).toISOString(), deleted_assets: [{ id: 'x', deletedAt: 500 }] });
    const b = device(srv, [A('x', 1, 100, 1000)]); clock += 1000; await run(b, 'autoSaveToBackend()');
    ok('12 · borrado anterior a la última operación ⇒ el activo sigue y se anula rm:x', devIds(b) === 'x' && b.revoked.includes('rm:x'), JSON.stringify(b.revoked));
  }
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  ✗ excepción: ' + (e && e.stack)); process.exit(1); });
