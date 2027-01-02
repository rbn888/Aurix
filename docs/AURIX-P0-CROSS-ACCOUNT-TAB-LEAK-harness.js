'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-P0-CROSS-ACCOUNT-TAB-LEAK — la cartera de A acaba en la fila de B
// ════════════════════════════════════════════════════════════════════════════
// Reproduce, con los owners REALES de app.js (extraídos del fuente, como los
// harnesses de docs/), dos PESTAÑAS del mismo navegador que comparten
// localStorage:
//   · Pestaña 1 — A (founder, 19 posiciones) que sigue viva con `assets` en memoria.
//   · Pestaña 2 — A cierra sesión (ruta normal: _aurixDoLoginRedirect → purga
//     SAME_USER), B entra por OTP (carga nueva: `let assets = load()` de módulo +
//     `_aurixEnforceCacheOwner(B)` del arranque), ve 0 activos y registra
//     1.250,50 € de liquidez.
// El tic de precios de la pestaña 1 (save('price-refresh') cada 30 s) re-escribe
// en el localStorage COMPARTIDO aurix_assets/aurix_holdings/portfolio_assets, el
// diario aurix_portfolio_events y re-sella aurix_cache_owner = A. En la pestaña
// de B, el candado de integridad de saveData ve «19 → 1» como reducción, bloquea
// el alta de la liquidez y restaura `assets = load()` ⇒ las 19 de A (vía diario,
// porque getPortfolioData ve la caché como ajena). El siguiente autoguardado de B
// (currentUser = B) sube las 19 de A a la fila de B.
//
// Uso:  node AURIX-P0-CROSS-ACCOUNT-TAB-LEAK-harness.js [ruta/a/app.js]
// Sale con código 1 si la fuga se reproduce (estado actual de main).
const fs = require('fs'), path = require('path'), vm = require('vm');
const appPath = process.argv[2] || path.join(__dirname, '..', 'app.js');
const app = fs.readFileSync(appPath, 'utf8');

let pass = 0, fail = 0;
function ok(n, c, info) {
  if (c) { pass++; console.log('  ✓ ' + n); }
  else { fail++; console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); }
}
// ── extracción de owners reales ────────────────────────────────────────────
function fnSrc(name) {
  let i = app.indexOf('\nasync function ' + name + '(');
  if (i >= 0) i += 1; else { i = app.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('owner ausente: ' + name); i += 1; }
  // cuerpo: desde la primera '{' tras el cierre de la lista de parámetros
  let p = app.indexOf('(', i), dp = 0;
  for (; p < app.length; p++) { const c = app[p]; if (c === '(') dp++; else if (c === ')') { dp--; if (!dp) break; } }
  let k = app.indexOf('{', p), d = 0;
  for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } }
  return app.slice(i, k);
}
function litSrc(name, open, close) {
  const m = new RegExp('const ' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*=\\s*\\' + open).exec(app);
  if (!m) throw new Error('literal ausente: ' + name);
  let k = app.indexOf(open, m.index), d = 0;
  for (; k < app.length; k++) { const c = app[k]; if (c === open) d++; else if (c === close) { d--; if (!d) { k++; break; } } }
  return app.slice(m.index, k) + ';';
}
function scalar(name) {
  const m = new RegExp('\\nconst ' + name.replace(/[$]/g, '\\$') + '\\s*=').exec(app);
  if (!m) throw new Error('constante ausente: ' + name);
  return app.slice(m.index + 1, app.indexOf(';', m.index) + 1);
}
const FNS = [
  // identidad / aislamiento
  '_aurixCacheOwner', '_aurixStampCacheOwner', '_aurixCacheIsForeign', '_aurixEnforceCacheOwner',
  ...(app.indexOf('function _aurixAccountContextStale(') >= 0 ? ['_aurixAccountContextStale', '_aurixOnStaleAccountContext'] : []),
  '_aurixParkedSlotName', '_aurixParkedSlotIndex', '_aurixParkedOwnerTag', '_aurixParkedCount',
  '_aurixParkedEvictOne', '_aurixParkKeyForOwner', '_aurixUnparkKeysForOwner', '_clearLocalUserState',
  '_aurixDoLoginRedirect',
  // persistencia local
  'load', 'getPortfolioData', 'saveData', 'save', 'scheduleSave',
  'convertToNewModel', 'convertFromNewToFlat', 'convertToLegacyFormat', '_aurixLegacyFallbackById',
  '_aurixSalvageHolding', '_aurixHoldingIsClosed', '_aurixUsableQuantity', 'inferPriceSource', 'inferProviderId',
  '_aurixReadPersistedCounts', '_aurixCountModel', 'assertNonDestructivePortfolioSave', '_aurixAuditSave',
  '_aurixSnapshotHash', '_aurixJournalRead', ...(app.indexOf('function _aurixJournalForeign(') >= 0 ? ['_aurixJournalForeign'] : []), '_aurixJournalLatestSnapshot', '_aurixJournalLatestAssetCount',
  '_aurixJournalAppend', '_aurixJournalTypeFromContext', 'rebuildPortfolioFromEvents',
  '_aurixRecoverFromJournalIfEmpty', '_aurixJournalContradictsSave',
  '_aurixAssetEditFp', '_aurixStampAssetEdits', '_aurixResetAssetEditBaseline',
  '_aurixDeviceId', '_aurixReadPortfolioMeta', '_aurixWritePortfolioMeta', '_aurixBumpPortfolioMeta', '_aurixMarkSynced',
  '_aurixResetAt',
  // subida
  'autoSaveToBackend', '_aurixAssetsForBackend', '_aurixPersistenceReady',
  '_aurixContentFingerprint', '_aurixStructuralFingerprint',
];
const CONSTS = [
  litSrc('PORTFOLIO_KEYS', '[', ']'), litSrc('AUTH_LOCAL_KEYS', '[', ']'),
  litSrc('USER_SCOPED_LOCAL_KEYS', '[', ']'), litSrc('USER_SCOPED_LOCAL_PREFIXES', '[', ']'),
  litSrc('USER_SCOPED_WORK_KEYS', '[', ']'), litSrc('USER_SCOPED_WORK_PREFIXES', '[', ']'),
  litSrc('_AURIX_PURGE', '{', '}'), litSrc('_AURIX_DESTRUCTIVE_CONTEXTS', '[', ']'),
  litSrc('_AURIX_LIVE_DATA_REVISION_REASONS', '[', ']'), litSrc('_AURIX_LIVE_PRICE_KEYS', '[', ']'),
  litSrc('_aurixGuardTelemetry', '{', '}'),
  scalar('_AURIX_PARKED_SUFFIX'), scalar('_AURIX_PARKED_MAX_SLOTS'), scalar('_AURIX_PARKED_MAX_TOTAL'),
  scalar('_AURIX_CACHE_OWNER_KEY'), scalar('_AURIX_PORTFOLIO_META_KEY'), scalar('_AURIX_DEVICE_ID_KEY'),
  scalar('_AURIX_JOURNAL_KEY'), scalar('STORAGE_KEY'), scalar('RESET_AT_KEY'),
  scalar('_AURIX_BLOCK_DESTRUCTIVE_SAVES'), scalar('_AURIX_LIVE_PRICE_PERSIST_MS'), scalar('_AURIX_LIVE_PUSH_DEFER_MS'),
];
const FN_SRC = FNS.map(fnSrc);

// ── «navegador»: un localStorage y una sesión Supabase compartidos ─────────
function makeStore() {
  const map = new Map();
  return { map, get length() { return map.size; }, key(i) { return Array.from(map.keys())[i]; },
    getItem(k) { return map.has(k) ? map.get(k) : null; }, setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }, clear() { map.clear(); } };
}
const LS = makeStore();
const AUTH = { user: null };          // la sesión que Supabase comparte entre pestañas (localStorage)
const WRITES = [];                    // upserts a user_portfolios: { user_id (payload), jwt (auth.uid()), ids }
function supabaseStub() {
  return {
    auth: { getSession: async () => ({ data: { session: AUTH.user ? { user: AUTH.user } : null } }), signOut: async () => { AUTH.user = null; } },
    from(table) {
      return {
        // RLS de user_portfolios: with check (user_id = auth.uid()).
        upsert(payload) {
          const jwt = AUTH.user && AUTH.user.id;
          const rls = payload.user_id === jwt;
          WRITES.push({ table, user_id: payload.user_id, jwt, accepted: rls,
            ids: (payload.assets || []).map(a => a.id) });
          return Promise.resolve({ error: rls ? null : { code: '42501', message: 'new row violates row-level security policy' } });
        },
        // escritura condicional (CAS) de precios: sólo se registra; la fila de B no existe aún ⇒ 0 filas.
        update(payload) {
          const jwt = AUTH.user && AUTH.user.id, rec = { table, cas: true, user_id: null, jwt, ids: (payload.assets || []).map(a => a.id) };
          const chain = { eq(col, v) { if (col === 'user_id') rec.user_id = v; return chain; },
            select() { WRITES.push(rec); return Promise.resolve({ data: [], error: null }); } };
          return chain;
        },
      };
    },
  };
}

// Una PESTAÑA = un contexto vm con los owners reales y el localStorage compartido.
function tab(label) {
  const timers = [];
  const ctx = {
    console: { log() {}, warn() {}, error() {}, debug() {} },
    localStorage: LS, sessionStorage: makeStore(),
    Object, Array, String, JSON, Number, Math, Date, Map, Set, Promise, Error, RegExp, isFinite, isNaN, parseInt, parseFloat,
    setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout: () => {},
    CustomEvent: function (n, o) { this.type = n; this.detail = o && o.detail; },
    navigator: { onLine: true },
  };
  ctx.window = { location: { pathname: '/index.html' }, dispatchEvent() {}, addEventListener() {}, AURIX_BUILD: 'harness' };
  vm.createContext(ctx);
  const pre = [
    'var IS_DEV = false;',
    'function _persistDebug() {}', 'function _setSaveStatus() {}', 'function t(k) { return k; }',
    'function render() {}', 'function safeRedirect() { return true; }', 'function _aurixAuthTrace() {}',
    'let currentUser = null; let supabaseClient = null; let _aurixActiveUserId = null;',
    'let _saveTimer = null; let _isSaving = false;',
    'let _aurixLastDestructiveSaveAt = 0; const _aurixSaveAuditLog = []; let _aurixJournalSeq = 0;',
    'const _aurixAssetFpSeen = new Map(); var _aurixDerivedStateInit = false; let _aurixPrevAssetCount = 0;',
    'let _bootLoadComplete = false; let _aurixRemoteLoadOutcome = null; var _aurixDeletedColumnSeen = false;',
    'let _aurixResetInProgress = false; let _aurixLastSyncedStructFp = null; let _aurixLastBackendSaveOkAt = 0;',
    'let _aurixLastSyncedStructUser = null; let _aurixLivePushDeferUntil = 0;',
  ];
  pre.concat(CONSTS, FN_SRC).forEach(c => vm.runInContext(c, ctx, { filename: 'app.js#' + label }));
  // carga de MÓDULO, exactamente como app.js:14933 (antes de que exista sesión)
  vm.runInContext('let assets = load();', ctx);
  const run = e => vm.runInContext(e, ctx);
  return {
    run, ctx,
    flushTimers: async () => { for (let r = 0; r < 20; r++) { while (timers.length) { const f = timers.shift(); try { await f(); } catch (_) {} } await new Promise(res => setImmediate(res)); } },
    // arranque autenticado, como app.js:92295-92298 + el final de initPortfolioData
    boot(userId, outcome) {
      ctx.supabaseClient = null;
      run('supabaseClient = __sb; currentUser = { id: ' + JSON.stringify(userId) + ' };' +
          ' _aurixActiveUserId = currentUser.id; _aurixEnforceCacheOwner(_aurixActiveUserId);' +
          ' _bootLoadComplete = true; _aurixRemoteLoadOutcome = ' + JSON.stringify(outcome) + ';');
    },
    ids: () => run('assets.map(a => a.id)'),
  };
}
function setSb(tb) { tb.ctx.__sb = supabaseStub(); }

const A = 'user-A-founder', B = 'user-B-new';
const A_ASSETS = Array.from({ length: 19 }, (_, i) => ({
  id: 'a' + String(i + 1).padStart(2, '0') + '-founder', name: 'Pos ' + (i + 1), ticker: 'T' + i, type: 'stock',
  qty: 10 + i, price: 100 + i, costBasis: 900 + i, assetCurrency: 'USD', marketSymbol: 'T' + i,
  transactions: [{ type: 'buy', qty: 10 + i, price: 90, ts: 1700000000000 + i }],
}));
const A_IDS = A_ASSETS.map(a => a.id);

(async () => {
  console.log('AURIX-P0-CROSS-ACCOUNT-TAB-LEAK — dos pestañas, un localStorage\n');

  // ── 0 · A trabaja en DOS pestañas ─────────────────────────────────────────
  AUTH.user = { id: A };
  const t1 = tab('pestaña-1-A'); setSb(t1); t1.boot(A, 'ok-row');
  t1.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset");');
  await t1.flushTimers();
  const t2 = tab('pestaña-2-A'); setSb(t2); t2.boot(A, 'ok-row');
  ok('0.1 ambas pestañas de A ven sus 19 posiciones', t1.ids().length === 19 && t2.ids().length === 19);
  WRITES.length = 0;

  // ── 1 · A cierra sesión en la pestaña 2 por la ruta normal ───────────────
  // signOut() → SIGNED_OUT → aurixScheduleLoginRedirect(force) → _aurixDoLoginRedirect(…, true)
  AUTH.user = null;
  t2.run('_aurixDoLoginRedirect("onAuthStateChange:SIGNED_OUT", true);');
  ok('1.1 la purga SAME_USER borra la cartera local', LS.getItem('aurix_assets') == null && LS.getItem('aurix_portfolio_events') == null);
  ok('1.2 el sello de propietario sobrevive (= A)', LS.getItem('aurix_cache_owner') === A);
  // La pestaña 1 NO se ha ido (oculta/congelada/estrangulada o su redirección cancelada
  // porque getSession ya devuelve la sesión de B al reintentar): sigue con A en memoria.

  // ── 2 · B entra por OTP en la pestaña 2 (página NUEVA) ───────────────────
  AUTH.user = { id: B };
  const t2b = tab('pestaña-2-B'); setSb(t2b); t2b.boot(B, 'no-row');
  ok('2.1 el panel de B arranca con 0 activos', t2b.ids().length === 0);
  ok('2.2 el sello pasa a B', LS.getItem('aurix_cache_owner') === B);

  // ── 3 · tic de precios de la pestaña 1 (setInterval 30 s → save('price-refresh')) ──
  t1.run('save("price-refresh");');
  await t1.flushTimers();            // su autoguardado: currentUser sigue siendo A
  const t1Write = WRITES.find(w => w.user_id === A);
  ok('3.1 (diagnóstico) la pestaña 1 escribe su fila con user_id = A y token de B → RLS la rechaza; NO es quien escribe la fila de B',
    !t1Write || (t1Write.jwt === B && !t1Write.accepted));
  ok('3.2 INVARIANTE: una pestaña cuya sesión ya no es la suya NO escribe su cartera en el localStorage compartido',
    LS.getItem('aurix_assets') == null || JSON.parse(LS.getItem('aurix_assets')).every(a => A_IDS.indexOf(a.id) < 0),
    'aurix_assets vuelve a tener ' + (LS.getItem('aurix_assets') ? JSON.parse(LS.getItem('aurix_assets')).length : 0) + ' posiciones de A; cache_owner = ' + LS.getItem('aurix_cache_owner'));

  // ── 4 · B registra 1.250,50 € de liquidez (handler de liquidityForm → save()) ──
  t2b.run('assets.push({ id: "cash-b", name: "Euros", ticker: "€", type: "cash", qty: 1250.5, price: 1, assetCurrency: "EUR", costBasis: 1250.5,' +
          ' transactions: [{ type: "deposit", qty: 1250.5, price: 1, ts: Date.now() }] }); save();');
  const afterAdd = t2b.ids();
  ok('4.1 la liquidez de B sigue en su memoria tras guardar', afterAdd.indexOf('cash-b') >= 0,
    'memoria de B = ' + afterAdd.length + ' activos, ' + afterAdd.filter(id => A_IDS.indexOf(id) >= 0).length + ' de A');
  ok('4.2 la memoria de B no contiene NINGUNA posición de A', afterAdd.every(id => A_IDS.indexOf(id) < 0));

  // ── 5 · siguiente tic de precios de B → autoguardado con currentUser = B ──
  t2b.run('save("price-refresh");');
  await t2b.flushTimers();
  const bWrites = WRITES.filter(w => w.user_id === B && w.accepted);
  const leaked = bWrites.some(w => w.ids.some(id => A_IDS.indexOf(id) >= 0));
  const last = bWrites[bWrites.length - 1];
  ok('5.1 INVARIANTE P0: ningún upsert a user_portfolios de B lleva ids de A', !leaked,
    last ? ('upsert user_id=B con ' + last.ids.length + ' assets, ' + last.ids.filter(id => A_IDS.indexOf(id) >= 0).length + '/19 ids de A, liquidez de B ' + (last.ids.indexOf('cash-b') >= 0 ? 'presente' : 'AUSENTE')) : '');

  // ── Control · sin pestaña viva de A, la misma secuencia NO fuga ───────────
  console.log('\nControl · una sola pestaña (sin contexto vivo de A)');
  LS.clear(); WRITES.length = 0;
  AUTH.user = { id: A };
  const c1 = tab('ctl-A'); setSb(c1); c1.boot(A, 'ok-row');
  c1.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset");'); await c1.flushTimers();
  AUTH.user = null; c1.run('_aurixDoLoginRedirect("onAuthStateChange:SIGNED_OUT", true);');
  AUTH.user = { id: B };
  const c2 = tab('ctl-B'); setSb(c2); c2.boot(B, 'no-row'); WRITES.length = 0;
  c2.run('assets.push({ id: "cash-b", name: "Euros", ticker: "€", type: "cash", qty: 1250.5, price: 1, assetCurrency: "EUR", costBasis: 1250.5, transactions: [] }); save();');
  await c2.flushTimers();
  const cw = WRITES.filter(w => w.user_id === B && w.accepted);
  ok('C.1 con una sola pestaña B sube SOLO su liquidez', cw.length > 0 && cw.every(w => w.ids.length === 1 && w.ids[0] === 'cash-b'),
    JSON.stringify(cw.map(w => w.ids.length)));

  // ── Contrato · MISMO usuario con dos pestañas: sale y vuelve a entrar; nada se bloquea ──
  console.log('\nContrato · A sale y vuelve a entrar como A con otra pestaña suya abierta');
  LS.clear(); WRITES.length = 0;
  AUTH.user = { id: A };
  const s1 = tab('same-1'); setSb(s1); s1.boot(A, 'ok-row');
  s1.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset");'); await s1.flushTimers();
  const s2 = tab('same-2'); setSb(s2); s2.boot(A, 'ok-row');
  AUTH.user = null; s2.run('_aurixDoLoginRedirect("onAuthStateChange:SIGNED_OUT", true);');
  AUTH.user = { id: A };
  const s3 = tab('same-3'); setSb(s3); s3.boot(A, 'ok-row');
  s1.run('save("price-refresh");'); await s1.flushTimers();
  ok('D.1 la pestaña viva de A sigue guardando en local (misma cuenta)',
    !!LS.getItem('aurix_assets') && JSON.parse(LS.getItem('aurix_assets')).length === 19 && LS.getItem('aurix_cache_owner') === A);
  s3.run('assets = load();');
  ok('D.2 la nueva sesión de A ve sus 19 posiciones', s3.ids().length === 19);

  console.log('\n' + pass + ' ok · ' + fail + ' fallos');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERROR DEL HARNESS', e); process.exit(2); });
