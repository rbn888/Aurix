'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-P0-CROSS-ACCOUNT-TAB-LEAK — la cartera de A acaba en la fila de B (contención v2)
// ════════════════════════════════════════════════════════════════════════════
// Varias PESTAÑAS del mismo navegador = varios contextos vm con los owners REALES de app.js (extraídos del fuente,
// como el resto de harnesses de docs/) que comparten UN localStorage y UNA sesión Supabase (`sb-*-auth-token`,
// también en ese localStorage). Cada pestaña tiene SU PROPIO `Storage.prototype` (cada pestaña real es un realm
// distinto), así que una pestaña de VERSIÓN ANTIGUA —con las funciones de origin/main— escribe sin envoltorio.
// El servidor simulado aplica RLS (user_id = auth.uid() del token compartido en el momento de la llamada).
//
// Casos: original (S1) · pestaña obsoleta con historial (S2, FALLO 1) · pestaña de versión antigua viva mientras B
// usa la nueva (S3, FALLO 2) · A→B→A (S4) · recarga real, una vez (S1/S5) · onAuthStateChange con otra cuenta (S6)
// · storage event de la sesión (S7) · TOKEN_REFRESHED del mismo usuario (S8) · contrato (S9) · legacyLocalNoStamp
// (S10) · premiumWorkspace con temporizador pendiente y con pestaña antigua (S11).
//
// Uso:  node AURIX-P0-CROSS-ACCOUNT-TAB-LEAK-harness.js [ruta/a/app.js] [ruta/a/app-antiguo.js]
//   · app.js por defecto: ../app.js · app antiguo por defecto: `git show origin/main:app.js`.
// Sale con 1 si algún invariante falla (estado de origin/main), 0 si todo pasa.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const appPath = process.argv[2] || path.join(__dirname, '..', 'app.js');
const APP_NEW = fs.readFileSync(appPath, 'utf8');
let APP_OLD;
if (process.argv[3]) APP_OLD = fs.readFileSync(process.argv[3], 'utf8');
else APP_OLD = cp.execSync('git -C ' + JSON.stringify(path.join(__dirname, '..')) + ' show origin/main:app.js', { maxBuffer: 64 << 20 }).toString();

let pass = 0, fail = 0; const FAILS = [];
function ok(n, c, info) {
  if (c) { pass++; console.log('  ✓ ' + n); }
  else { fail++; FAILS.push(n); console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); }
}

// ── extracción de owners reales ────────────────────────────────────────────
function balanced(src, k, open, close) {
  let d = 0;
  for (; k < src.length; k++) { const c = src[k]; if (c === open) d++; else if (c === close) { d--; if (!d) return k + 1; } }
  throw new Error('sin cierre');
}
function fnSrc(app, name, optional) {
  let i = app.indexOf('\nasync function ' + name + '(');
  if (i >= 0) i += 1; else { i = app.indexOf('\nfunction ' + name + '('); if (i < 0) { if (optional) return ''; throw new Error('owner ausente: ' + name); } i += 1; }
  const p = balanced(app, app.indexOf('(', i), '(', ')');
  return app.slice(i, balanced(app, app.indexOf('{', p), '{', '}'));
}
function declSrc(app, name, optional) {
  const m = new RegExp('\\n(const|let) ' + name.replace(/[$]/g, '\\$') + '\\s*=').exec(app);
  if (!m) { if (optional) return ''; throw new Error('declaración ausente: ' + name); }
  let k = m.index + m[0].length, d = 0;
  for (; k < app.length; k++) { const c = app[k]; if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ';' && d === 0) break; }
  return app.slice(m.index + 1, k + 1);
}
function blockSrc(app) {
  const a = app.indexOf('// ── P0-CONTENCION-V2 BEGIN'), b = app.indexOf('// ── P0-CONTENCION-V2 END');
  return (a >= 0 && b > a) ? app.slice(a, b) : '';
}
function authHandlerSrc(app) {
  const at = app.indexOf('window.__AUTH_LISTENER__ = true;');
  const i = app.indexOf('supabaseClient.auth.onAuthStateChange(', at) + 'supabaseClient.auth.onAuthStateChange('.length;
  const arrow = app.indexOf('=>', i);
  return app.slice(i, balanced(app, app.indexOf('{', arrow), '{', '}'));
}
const FNS = [
  '_aurixCacheOwner', '_aurixStampCacheOwner', '_aurixCacheIsForeign', '_aurixEnforceCacheOwner',
  '_aurixParkedSlotName', '_aurixParkedSlotIndex', '_aurixParkedOwnerTag', '_aurixParkedCount',
  '_aurixParkedEvictOne', '_aurixParkKeyForOwner', '_aurixUnparkKeysForOwner', '_clearLocalUserState',
  '_aurixDoLoginRedirect', 'signOut',
  'load', 'getPortfolioData', 'saveData', 'save', 'scheduleSave',
  'convertToNewModel', 'convertFromNewToFlat', 'convertToLegacyFormat', '_aurixLegacyFallbackById',
  '_aurixSalvageHolding', '_aurixHoldingIsClosed', '_aurixUsableQuantity', 'inferPriceSource', 'inferProviderId',
  '_aurixReadPersistedCounts', '_aurixCountModel', 'assertNonDestructivePortfolioSave', '_aurixAuditSave',
  '_aurixSnapshotHash', '_aurixJournalRead', '_aurixJournalForeign', '_aurixJournalLatestSnapshot', '_aurixJournalLatestAssetCount',
  '_aurixJournalAppend', '_aurixJournalTypeFromContext', 'rebuildPortfolioFromEvents',
  '_aurixRecoverFromJournalIfEmpty', '_aurixJournalContradictsSave',
  '_aurixAssetEditFp', '_aurixStampAssetEdits', '_aurixResetAssetEditBaseline',
  '_aurixDeviceId', '_aurixReadPortfolioMeta', '_aurixWritePortfolioMeta', '_aurixBumpPortfolioMeta', '_aurixMarkSynced',
  '_aurixResetAt',
  'autoSaveToBackend', '_aurixAssetsForBackend', '_aurixPersistenceReady', '_aurixContentFingerprint', '_aurixStructuralFingerprint',
  // historial
  'loadHistory', 'saveHistory', 'loadCategoryHistory', 'saveCategoryHistory',
  // flujos
  '_aurixLoadCapitalFlowsRaw', '_aurixLoadCapitalFlowsLive', '_aurixSaveCapitalFlows', '_aurixCapitalFlowsPush', '_aurixFlowRowFromLocal', '_aurixCapitalFlowsPull',
  // workspace
  '_aurixBillingAccessToken',
  '_wshReadStore', '_wshWriteStore', '_wsDocsQueue', '_wsDocsPush', '_wsDocRows', '_wsDocSyncSet', '_wsDocErrPermanent', '_wsDocsSession', '_wsCanPersist',
];
const DECLS = ['PORTFOLIO_KEYS', 'AUTH_LOCAL_KEYS', 'USER_SCOPED_LOCAL_KEYS', 'USER_SCOPED_LOCAL_PREFIXES', 'USER_SCOPED_WORK_KEYS',
  'USER_SCOPED_WORK_PREFIXES', '_AURIX_PURGE', '_AURIX_DESTRUCTIVE_CONTEXTS', '_AURIX_LIVE_DATA_REVISION_REASONS', '_AURIX_LIVE_PRICE_KEYS',
  '_aurixGuardTelemetry', '_AURIX_PARKED_SUFFIX', '_AURIX_PARKED_MAX_SLOTS', '_AURIX_PARKED_MAX_TOTAL', '_AURIX_CACHE_OWNER_KEY',
  '_AURIX_PORTFOLIO_META_KEY', '_AURIX_DEVICE_ID_KEY', '_AURIX_JOURNAL_KEY', 'STORAGE_KEY', 'RESET_AT_KEY', '_AURIX_BLOCK_DESTRUCTIVE_SAVES',
  '_AURIX_LIVE_PRICE_PERSIST_MS', '_AURIX_LIVE_PUSH_DEFER_MS', 'HISTORY_KEY', 'CATEGORY_HISTORY_KEY', '_AURIX_CAPITAL_FLOWS_KEY',
  '_WS_DOC_TABLE', '_WS_DOC_KEYS', '_WS_PREF_KEYS', '_WS_DOC_PUSH_DEBOUNCE_MS', '_AURIX_FLOW_INTENT'];
function compile(app) {
  return {
    block: blockSrc(app),
    decls: DECLS.map(n => declSrc(app, n)),
    // la v1 (ed3c0d27) tenía sus guardas fuera del bloque: se cargan si existen, para poder compararla
    fns: FNS.concat(blockSrc(app) ? [] : ['_aurixAccountContextStale', '_aurixOnStaleAccountContext']).map(n => fnSrc(app, n, true)).filter(Boolean),
    auth: authHandlerSrc(app),
  };
}
const SRC = { neu: compile(APP_NEW), old: compile(APP_OLD) };
const HAS_V2 = !!SRC.neu.block;

// ── «navegador»: un localStorage, una sesión y un servidor con RLS ──────────
let MAP, BUS, REQ, DB, TABS, SEALDROP, TOKN;
function resetWorld() { MAP = new Map(); BUS = []; REQ = []; DB = { user_portfolios: {}, capital_flows: {}, workspace_documents: {} }; TABS = []; SEALDROP = []; TOKN = 0; }
const SB_KEY = 'sb-proj-auth-token';
function emit(from, key, oldValue, newValue) { BUS.push({ from, key, oldValue, newValue }); }
function mapSet(from, k, v) { k = String(k); const o = MAP.has(k) ? MAP.get(k) : null; MAP.set(k, String(v)); emit(from, k, o, String(v)); }
function mapDel(from, k) { k = String(k); if (!MAP.has(k)) return; const o = MAP.get(k); MAP.delete(k); if (k === 'aurix_cache_owner') SEALDROP.push(from); emit(from, k, o, null); }
function sessionUid() { try { const r = MAP.get(SB_KEY); return r ? JSON.parse(r).user.id : null; } catch (_) { return null; } }
function setSession(uid, from) { mapSet(from || 'auth', SB_KEY, JSON.stringify({ access_token: 'tok-' + (++TOKN), refresh_token: 'r' + TOKN, user: { id: uid } })); }
function clearSession(from) { mapDel(from || 'auth', SB_KEY); }
function deliver(tb) { const evs = BUS.filter(e => e.from !== tb.label); BUS = BUS.filter(e => e.from === tb.label); evs.forEach(e => tb.listeners.forEach(l => { try { l(e); } catch (_) {} })); }
function makeStorage(label) {
  function Storage() {}
  Storage.prototype.getItem = function (k) { return MAP.has(String(k)) ? MAP.get(String(k)) : null; };
  Storage.prototype.setItem = function (k, v) { mapSet(label, k, v); };
  Storage.prototype.removeItem = function (k) { mapDel(label, k); };
  Storage.prototype.clear = function () { Array.from(MAP.keys()).forEach(k => mapDel(label, k)); };
  Storage.prototype.key = function (i) { const a = Array.from(MAP.keys()); return i < a.length ? a[i] : null; };
  Object.defineProperty(Storage.prototype, 'length', { get() { return MAP.size; } });
  return { Storage, ls: new Storage() };
}
function sbStub(label) {
  const jwt = () => sessionUid();
  const rec = (table, op, payload, extra) => {
    const rows = Array.isArray(payload) ? payload : [payload];
    const j = jwt();
    const uid = rows[0] && rows[0].user_id;
    const accepted = (extra && extra.user_id != null) ? extra.user_id === j : (uid === j);
    const r = { tab: label, table, op, user_id: (extra && extra.user_id != null) ? extra.user_id : uid, jwt: j, accepted,
      ids: table === 'user_portfolios' ? ((rows[0] && rows[0].assets) || []).map(a => a.id)
        : table === 'capital_flows' ? rows.map(x => x.flow_id) : rows.map(x => x.doc_id) };
    REQ.push(r);
    if (accepted) {
      if (table === 'user_portfolios') DB.user_portfolios[r.user_id] = { ids: r.ids };
      else rows.forEach(x => { (DB[table][r.user_id] = DB[table][r.user_id] || {})[x.flow_id || x.doc_id] = x; });
    }
    return { error: accepted ? null : { code: '42501', message: 'new row violates row-level security policy' }, data: [] };
  };
  return {
    auth: {
      getSession: async () => ({ data: { session: sessionUid() ? { user: { id: sessionUid() }, access_token: 'jwt-' + sessionUid() } : null } }),
      signOut: async () => { clearSession(label); },
    },
    from(table) {
      return {
        upsert: (p) => Promise.resolve(rec(table, 'upsert', p)),
        insert: (p) => Promise.resolve(rec(table, 'insert', p)),
        update(p) {
          const chain = { _uid: null, eq(col, v) { if (col === 'user_id') chain._uid = v; return chain; },
            select() { rec(table, 'update', p, { user_id: chain._uid }); return Promise.resolve({ data: [], error: null }); } };
          return chain;
        },
        // lectura con RLS: sólo las filas de auth.uid() (el token compartido en el momento de la llamada)
        select() {
          const rows = () => Object.values((DB[table] || {})[jwt()] || {});
          const res = () => ({ data: rows(), error: null, count: rows().length });
          const ch = { eq: () => ch, lte: () => ch, in: () => ch, order: () => ch, limit: () => ch,
            maybeSingle: () => Promise.resolve({ data: null, error: null }), then: (a, b) => Promise.resolve(table === 'user_portfolios' ? { data: [], error: null } : res()).then(a, b) };
          return ch;
        },
      };
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
  };
}

function tab(label, version) {
  const S = SRC[version === 'old' ? 'old' : 'neu'];
  const timers = [], listeners = [];
  const st = makeStorage(label);
  const ctx = {
    console: { log() {}, warn() {}, error() {}, debug() {} },
    Storage: st.Storage, localStorage: st.ls, sessionStorage: makeStorage(label + ':ss').ls,
    Object, Array, String, JSON, Number, Math, Date, Map, Set, Promise, Error, RegExp, Proxy, isFinite, isNaN, parseInt, parseFloat,
    setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout: () => {},
    CustomEvent: function (n, o) { this.type = n; this.detail = o && o.detail; },
    navigator: { onLine: true },
  };
  const tb = { label, version, ctx, listeners, reloads: 0, redirects: 0 };
  ctx.window = { location: { pathname: '/index.html', reload() { tb.reloads++; } }, dispatchEvent() {},
    addEventListener(t, fn) { if (t === 'storage') listeners.push(fn); }, AURIX_BUILD: 'harness' };
  vm.createContext(ctx);
  const pre = [
    'var IS_DEV = false;',
    'function _persistDebug() {}', 'function _setSaveStatus() {}', 'function t(k) { return k; }',
    'function render() {}', 'function safeRedirect() { __redirect(); return true; }', 'function _aurixAuthTrace() {}',
    'function _aurixFilterAfterEpoch(a) { return a; }', 'function hasAurixPremiumAccess() { return true; }', 'function _wsSyncBadgeRefresh() {}',
    'function _aurixFlowIntentOf(f) { return (f && f.intent) || null; }', 'function _aurixBumpFlowLedgerRevision() {}',
    'function _aurixMarkSessionConfirmed() {}', 'function _aurixCancelLoginRedirect() {}', 'function aurixScheduleLoginRedirect() { __redirect(); }',
    'var _aurixStaleReloadDone = false;',
    'let currentUser = null; let supabaseClient = null; let _aurixActiveUserId = null; let _explicitSignOut = false;',
    'let _saveTimer = null; let _isSaving = false;',
    'let _aurixLastDestructiveSaveAt = 0; const _aurixSaveAuditLog = []; let _aurixJournalSeq = 0;',
    'const _aurixAssetFpSeen = new Map(); var _aurixDerivedStateInit = false; let _aurixPrevAssetCount = 0;',
    'let _bootLoadComplete = false; let _aurixRemoteLoadOutcome = null; var _aurixDeletedColumnSeen = false;',
    'let _aurixResetInProgress = false; let _aurixLastSyncedStructFp = null; let _aurixLastBackendSaveOkAt = 0;',
    'let _aurixLastSyncedStructUser = null; let _aurixLivePushDeferUntil = 0;',
    'let _aurixCapitalFlowsIncomplete = true;',
    "let _aurixFlowIntentColumn = 'no', _aurixFlowRecordedColumn = 'no', _aurixFlowProvColumn = 'no';",
    "let _wsDocTableState = 'unknown'; const _wsDocSync = Object.create(null); let _wsDocSyncState = 'idle'; let _wsDocSyncAt = 0; const _wsDocTimers = Object.create(null);",
  ];
  ctx.__redirect = () => { tb.redirects++; };
  pre.concat(S.decls, S.fns).forEach(c => vm.runInContext(c, ctx, { filename: 'app.js#' + label }));
  if (S.block) vm.runInContext(S.block, ctx, { filename: 'app.js#' + label + ':p0' });
  vm.runInContext('const __authHandler = ' + S.auth + ';', ctx, { filename: 'app.js#' + label + ':auth' });
  // carga de MÓDULO, como app.js (antes de que exista sesión resuelta)
  vm.runInContext('let assets = load(); let portfolioHistory = loadHistory(); let categoryHistory = loadCategoryHistory();', ctx);
  tb.run = e => vm.runInContext(e, ctx);
  tb.flush = async () => { for (let r = 0; r < 20; r++) { while (timers.length) { const f = timers.shift(); try { await f(); } catch (_) {} } await new Promise(res => setImmediate(res)); } };
  tb.pending = () => timers.length;
  tb.boot = (uid, outcome) => {
    ctx.__sb = sbStub(label);
    tb.run('supabaseClient = __sb; if (typeof _aurixInstallServerGuard === "function") _aurixInstallServerGuard(supabaseClient);' +
      ' currentUser = { id: ' + JSON.stringify(uid) + ' }; _aurixActiveUserId = currentUser.id; _aurixEnforceCacheOwner(_aurixActiveUserId);' +
      ' _bootLoadComplete = true; _aurixRemoteLoadOutcome = ' + JSON.stringify(outcome || 'ok-row') + '; assets = load();');   // el historial se queda con la carga de MÓDULO, como en app.js (sólo el cambio de cuenta lo vacía)
    return tb;
  };
  tb.ids = () => tb.run('assets.map(a => a.id)');
  TABS.push(tb);
  return tb;
}
async function signOutHere(tb) {   // cierre de sesión del usuario EN esta pestaña: signOut() → SIGNED_OUT → redirección forzada (purga SAME_USER)
  await tb.run('signOut()');
  tb.run('_aurixDoLoginRedirect("onAuthStateChange:SIGNED_OUT", true);');
}

const A = 'user-A-founder', B = 'user-B-new';
const A_ASSETS = Array.from({ length: 19 }, (_, i) => ({
  id: 'a' + String(i + 1).padStart(2, '0') + '-founder', name: 'Pos ' + (i + 1), ticker: 'T' + i, type: 'stock',
  qty: 10 + i, price: 100 + i, costBasis: 900 + i, assetCurrency: 'USD', marketSymbol: 'T' + i,
  transactions: [{ type: 'buy', qty: 10 + i, price: 90, ts: 1700000000000 + i }],
}));
const A_IDS = A_ASSETS.map(a => a.id);
const CASH_B = '{ id: "cash-b", name: "Euros", ticker: "€", type: "cash", qty: 1250.5, price: 1, assetCurrency: "EUR", costBasis: 1250.5, transactions: [{ type: "deposit", qty: 1250.5, price: 1, ts: Date.now() }] }';
const flow = (id, usd) => ({ id, ts: 1760000000000 + usd, kind: 'deposit', amountUSD: usd, amount: usd, currency: 'USD', revision: 1 });
const AFLOW = flow('flow-a', 5000), AFLOW2 = flow('flow-a2', 700), BFLOW = flow('flow-b', 1250.5);
const AHIST = [{ ts: 1760000000000, value: 190000 }, { ts: 1760000600000, value: 191000 }];
const BHIST = { ts: 1769000000000, value: 1250.5 };
const APROJ = { id: 'proj-a', name: 'Casa de A', revision: 1 }, BPROJ = { id: 'proj-b', name: 'Proyecto de B', revision: 1 };
const lsJson = k => { try { return JSON.parse(MAP.get(k) || 'null'); } catch (_) { return null; } };
const hasAny = (v, ids) => { const s = JSON.stringify(v == null ? null : v); return ids.some(id => s.indexOf(id) >= 0); };
const A_ALL = A_IDS.concat(['flow-a', 'flow-a2', 'proj-a', '190000', '191000']);
const B_ALL = ['cash-b', 'flow-b', 'proj-b', '1250.5'];
const bAccepted = () => REQ.filter(r => r.accepted && r.user_id === B);
const leakToB = () => bAccepted().filter(r => r.ids.some(id => A_ALL.indexOf(id) >= 0));
function seedA(tb) {   // A trabaja: cartera, historial, un flujo y un proyecto de Workspace
  tb.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset");');
  tb.run('portfolioHistory = ' + JSON.stringify(AHIST) + '; saveHistory(); categoryHistory = [{ ts: 1760000000000, total: 190000 }]; saveCategoryHistory();');
  tb.run('_aurixSaveCapitalFlows(' + JSON.stringify([AFLOW]) + ');');
  tb.run('_wshWriteStore("aurix_ws_projects_v1", ' + JSON.stringify([APROJ]) + ');');
}
function bWorks(tb) {  // B: liquidez, un flujo, un proyecto; todo leyendo lo que hay y añadiendo lo suyo
  tb.run('assets.push(' + CASH_B + '); save();');
  tb.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(BFLOW) + ']));');
  tb.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());');
  tb.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(BPROJ) + ']));');
  tb.run('portfolioHistory.push(' + JSON.stringify(BHIST) + '); saveHistory();');
}
function parkedUnder(tb, uid) {
  const tag = tb.run('_aurixParkedOwnerTag(' + JSON.stringify(uid) + ')');
  const out = {};
  MAP.forEach((v, k) => { if (k.indexOf('__parked_' + tag) >= 0) out[k] = v; });
  return out;
}

(async () => {
  console.log('AURIX-P0-CROSS-ACCOUNT-TAB-LEAK — pestañas con un localStorage y una sesión compartidos' + (HAS_V2 ? '' : '  [SIN contención v2 en el app.js probado]') + '\n');

  // ═══ S1 · caso original + recarga real + red de seguridad del servidor ═══
  console.log('S1 · A sale en la pestaña 2, B entra; la pestaña 1 de A sigue viva');
  resetWorld();
  setSession(A);
  const t1 = tab('s1-A1').boot(A);
  seedA(t1); await t1.flush();
  const t2 = tab('s1-A2').boot(A);
  ok('S1.0 las dos pestañas de A ven sus 19 posiciones', t1.ids().length === 19 && t2.ids().length === 19);
  await signOutHere(t2);
  ok('S1.1 la purga SAME_USER borra la cartera local y el sello sobrevive', MAP.get('aurix_assets') == null && MAP.get('aurix_cache_owner') === A);
  // S1b · sin sesión DESPUÉS de haberla tenido: la pestaña 1 ya no escribe (y se recarga)
  t1.run('save("price-refresh");'); await t1.flush();
  ok('S1.2 sin sesión (A salió en otra pestaña) la pestaña 1 NO reescribe la cartera de A', MAP.get('aurix_assets') == null,
    'aurix_assets = ' + (lsJson('aurix_assets') || []).length + ' posiciones');
  setSession(B);
  const t2b = tab('s1-B').boot(B, 'no-row');
  ok('S1.3 B arranca con 0 activos y el sello pasa a B', t2b.ids().length === 0 && MAP.get('aurix_cache_owner') === B);
  REQ.length = 0;
  t1.run('save("price-refresh"); portfolioHistory.push({ ts: 1769999999999, value: 191500 }); saveHistory();');
  t1.run('autoSaveToBackend(); supabaseClient.from("user_portfolios").upsert({ user_id: currentUser.id, assets: [] });');
  await t1.flush();
  ok('S1.4 INVARIANTE: la pestaña obsoleta no escribe su cartera ni su historial en el almacén compartido',
    !hasAny(lsJson('aurix_assets'), A_IDS) && !hasAny(lsJson('portfolio_history'), ['191500']) && MAP.get('aurix_cache_owner') === B);
  ok('S1.5 la pestaña obsoleta no hace NINGUNA petición al servidor (ni siquiera una que RLS rechazaría)', REQ.filter(r => r.tab === 's1-A1').length === 0,
    JSON.stringify(REQ.filter(r => r.tab === 's1-A1').map(r => r.table + ':' + r.op)));
  ok('S1.6 la pestaña obsoleta se recarga, y UNA sola vez', t1.reloads === 1, 'recargas = ' + t1.reloads);
  bWorks(t2b); await t2b.flush();
  t2b.run('save("price-refresh");'); await t2b.flush();   // siguiente tic de precios de B ⇒ autoguardado con currentUser = B
  ok('S1.7 la liquidez de B sigue en su memoria y la memoria de B no tiene nada de A', t2b.ids().indexOf('cash-b') >= 0 && t2b.ids().every(id => A_IDS.indexOf(id) < 0));
  ok('S1.8 INVARIANTE P0: ningún upsert aceptado en cuentas de B lleva ids de A', leakToB().length === 0, JSON.stringify(leakToB().map(r => r.table + ':' + r.ids.filter(id => A_ALL.indexOf(id) >= 0).length)));
  ok('S1.9 B sí sube lo suyo (cartera, flujo y proyecto)', !!DB.user_portfolios[B] && DB.user_portfolios[B].ids.indexOf('cash-b') >= 0 &&
    !!(DB.capital_flows[B] || {})['flow-b'] && !!(DB.workspace_documents[B] || {})['proj-b']);
  ok('S1.10 la pestaña legítima de B no se recarga', t2b.reloads === 0);
  // su redirección pendiente a login (SIGNED_OUT de la otra pestaña) purgaría el almacén: ya no borra nada de B
  t1.run('_aurixDoLoginRedirect("onAuthStateChange:SIGNED_OUT", true); localStorage.removeItem("aurixCapitalFlows");');
  ok('S1.11 la pestaña obsoleta tampoco BORRA lo de B (purga de salida, removeItem)', hasAny(lsJson('aurix_assets'), ['cash-b']) &&
    hasAny(lsJson('aurixCapitalFlows'), ['flow-b']) && MAP.get('aurix_cache_owner') === B);

  // ═══ S2 · FALLO 1 · historial de la pestaña obsoleta ═══
  console.log('\nS2 · la pestaña obsoleta escribe historial/categorías; B recarga');
  resetWorld();
  setSession(A);
  const h1 = tab('s2-A').boot(A); seedA(h1); await h1.flush();
  const h2 = tab('s2-A2').boot(A); await signOutHere(h2);
  setSession(B);
  const hb = tab('s2-B').boot(B, 'no-row');
  // refreshPrices ⇒ onPortfolioChange ⇒ recordSnapshot ⇒ saveHistory/saveCategoryHistory en la pestaña de A
  h1.run('portfolioHistory.push({ ts: 1769999999999, value: 191500 }); saveHistory(); categoryHistory.push({ ts: 1769999999999, total: 191500 }); saveCategoryHistory();');
  const hb2 = tab('s2-B-recarga').boot(B, 'ok-row');
  const hbHist = hb2.run('JSON.stringify(portfolioHistory) + JSON.stringify(categoryHistory)');
  ok('S2.1 INVARIANTE: al recargar, B no carga la serie de A (lo que _mergeRemoteState uniría y scheduleStateFlush subiría)', !hasAny(hbHist, ['190000', '191000', '191500']), hbHist.slice(0, 120));

  // ═══ S3 · FALLO 2 · pestaña de VERSIÓN ANTIGUA de A viva ═══
  console.log('\nS3 · una pestaña de A en versión antigua (origin/main) sigue viva mientras B usa la nueva');
  resetWorld();
  setSession(A);
  const o1 = tab('s3-A-old', 'old').boot(A); seedA(o1); await o1.flush();
  const o2 = tab('s3-A2').boot(A); await signOutHere(o2);
  setSession(B);
  let b3 = tab('s3-B').boot(B, 'no-row');
  const oldTick = async () => {   // cada 30 s: save('price-refresh') + historial + lo que tenga pendiente (flujo y proyecto)
    o1.run('save("price-refresh"); portfolioHistory.push({ ts: Date.now(), value: 191500 }); saveHistory();');
    o1.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
    o1.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(APROJ) + ']));');
    await o1.flush();
  };
  await oldTick();
  deliver(b3);
  bWorks(b3); await b3.flush(); deliver(b3);
  await oldTick(); deliver(b3);
  b3.run('save("price-refresh");'); await b3.flush();
  const b3Live = { ids: b3.ids() };
  // B recarga dos veces con el sello re-escrito por la pestaña antigua
  b3 = tab('s3-B-r1').boot(B, 'ok-row'); deliver(b3);
  await oldTick(); deliver(b3);
  b3.run('save("price-refresh");'); await b3.flush();
  // un flujo de B que aún no ha subido (sin red) y, después, otro tic de la pestaña antigua: el sello vuelve a ser A
  b3.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(flow('flow-b-local', 42)) + ']));');
  b3.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1"));');
  ok('S3.11 las reescrituras de B no BORRAN lo que no puede leer (lo escrito por la pestaña antigua de A sigue en el almacén)',
    hasAny(lsJson('aurixCapitalFlows'), ['flow-a2']) && hasAny(lsJson('aurix_ws_projects_v1'), ['proj-a']), String(MAP.get('aurixCapitalFlows')).slice(0, 160));
  await oldTick();
  const b3r2 = tab('s3-B-r2').boot(B, 'ok-row');
  ok('S3.9 al arrancar con el sello re-escrito por la pestaña antigua, B conserva en local su flujo sin subir (no se le aparca como de A)',
    hasAny(b3r2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-b-local']) && !hasAny(parkedUnder(b3r2, A), ['flow-b-local']),
    b3r2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f=>f.id))')); deliver(b3r2); await b3r2.flush();
  const bTabs = TABS.filter(x => x.label.indexOf('s3-B') === 0);
  ok('S3.1 sin bucle: ninguna pestaña de B se recarga por el sello re-escrito', bTabs.every(x => x.reloads === 0), bTabs.map(x => x.label + '=' + x.reloads).join(' '));
  ok('S3.2 B no pierde lo que escribe: su liquidez sigue en memoria y en su fila; su flujo y su proyecto en el servidor',
    b3Live.ids.indexOf('cash-b') >= 0 && !!DB.user_portfolios[B] && DB.user_portfolios[B].ids.indexOf('cash-b') >= 0 &&
    !!(DB.capital_flows[B] || {})['flow-b'] && !!(DB.workspace_documents[B] || {})['proj-b']);
  ok('S3.3 B nunca adopta lo de A: memoria, historial, flujos y proyectos leídos tras recargar',
    !hasAny(b3r2.ids(), A_IDS) && !hasAny(b3r2.run('JSON.stringify(portfolioHistory)'), ['190000', '191000', '191500']) &&
    !hasAny(b3r2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-a']) && !hasAny(b3r2.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), ['proj-a']),
    'flujos=' + b3r2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f=>f.id))') + ' proyectos=' + b3r2.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1").map(p=>p.id))'));
  b3r2.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw()); _wsDocsPush("aurix_ws_projects_v1"); save("price-refresh");'); await b3r2.flush();
  ok('S3.4 INVARIANTE P0: ninguna subida aceptada en cuentas de B lleva nada de A', leakToB().length === 0,
    JSON.stringify(leakToB().map(r => r.table + ':' + r.ids.filter(id => A_ALL.indexOf(id) >= 0).join(','))));
  const parkA = parkedUnder(b3r2, A);
  ok('S3.5 el aparcado no atribuye a A nada de B', !hasAny(parkA, B_ALL), Object.keys(parkA).join(', '));
  // A vuelve a entrar (pestaña nueva) mientras la antigua sigue ahí
  await signOutHere(b3r2);
  setSession(A);
  await oldTick();   // justo antes de que A entre, la pestaña antigua vuelve a escribir flujos y proyectos de A sin dueño
  const a3 = tab('s3-A-vuelve').boot(A, 'ok-row');
  const parkB = parkedUnder(a3, B);
  ok('S3.10 al aparcar lo de B (entra A), no se le atribuye nada de A escrito por la pestaña antigua', Object.keys(parkB).length > 0 && !hasAny(parkB, ['flow-a', 'proj-a']), JSON.stringify(parkB).slice(0, 200));
  ok('S3.6 A vuelve: no recibe nada de B', !hasAny(a3.run('JSON.stringify(_aurixLoadCapitalFlowsRaw()) + JSON.stringify(_wshReadStore("aurix_ws_projects_v1")) + JSON.stringify(assets)'), B_ALL));
  ok('S3.7 A vuelve: recupera su flujo aparcado sin subir y su proyecto', hasAny(a3.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-a']) &&
    hasAny(a3.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), ['proj-a']),
    a3.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f=>f.id))'));
  REQ.length = 0;
  a3.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw()); _wsDocsPush("aurix_ws_projects_v1");'); await a3.flush();
  ok('S3.8 fuga inversa: A no sube nada de B con su user_id', !REQ.some(r => r.accepted && r.user_id === A && r.ids.some(id => B_ALL.indexOf(id) >= 0)));

  // ═══ S4 · A→B→A en una sola pestaña cada vez (todo versión nueva) ═══
  console.log('\nS4 · A → B → A');
  resetWorld();
  setSession(A);
  const s4a = tab('s4-A').boot(A); seedA(s4a); s4a.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));'); await s4a.flush();
  await signOutHere(s4a);
  setSession(B);
  const s4b = tab('s4-B').boot(B, 'no-row');
  ok('S4.1 B no ve nada de A', !hasAny(s4b.run('JSON.stringify(assets) + JSON.stringify(_aurixLoadCapitalFlowsRaw()) + JSON.stringify(_wshReadStore("aurix_ws_projects_v1")) + JSON.stringify(portfolioHistory)'), A_ALL));
  bWorks(s4b); await s4b.flush();
  await signOutHere(s4b);
  setSession(A);
  const s4a2 = tab('s4-A-vuelve').boot(A, 'ok-row');
  const s4f = s4a2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f => f.id))');
  ok('S4.2 A vuelve con sus dos flujos (incluido el que no llegó a subir) y su proyecto', s4f.indexOf('flow-a') >= 0 && s4f.indexOf('flow-a2') >= 0 &&
    hasAny(s4a2.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), ['proj-a']), s4f);
  ok('S4.3 y sin nada de B', !hasAny(s4a2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw()) + JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), B_ALL));
  ok('S4.4 lo de B queda aparcado bajo B, sin nada de A', hasAny(parkedUnder(s4a2, B), ['flow-b']) && !hasAny(parkedUnder(s4a2, B), ['flow-a', 'proj-a']));
  ok('S4.5 ninguna subida aceptada en cuentas de B lleva nada de A', leakToB().length === 0);

  // ═══ S5/S6 · onAuthStateChange con otra cuenta (y recarga una vez) ═══
  console.log('\nS6 · onAuthStateChange con otra cuenta');
  resetWorld();
  setSession(A);
  const e1 = tab('s6-A').boot(A); seedA(e1); await e1.flush();
  setSession(B, 'otra-pestaña');       // B entra en otra pestaña (la sesión se comparte)
  await e1.run('__authHandler("SIGNED_IN", { user: { id: ' + JSON.stringify(B) + ' } })');
  ok('S6.1 el evento de auth con otra cuenta recarga la pestaña, una vez', e1.reloads === 1, 'recargas = ' + e1.reloads);
  e1.run('save("price-refresh"); _wshWriteStore("aurix_ws_projects_v1", [' + JSON.stringify(APROJ) + ']);');
  await e1.run('__authHandler("TOKEN_REFRESHED", { user: { id: ' + JSON.stringify(B) + ' } })');
  ok('S6.2 y a partir de ahí no escribe (ni se recarga dos veces)', e1.reloads === 1 && MAP.get('aurix_cache_owner') === A &&
    (lsJson('aurix_fp__aurix_assets') == null || String(MAP.get('aurix_fp__aurix_assets')).indexOf(A) === 0) && MAP.get('aurix_assets') === MAP.get('aurix_assets'));

  resetWorld();
  setSession(A);
  const e3 = tab('s6-A-out').boot(A); await e3.flush(); deliver(e3);
  clearSession('otra-pestaña');     // A cierra sesión en OTRA pestaña; aquí llega SIGNED_OUT antes que el storage event
  await e3.run('__authHandler("SIGNED_OUT", null)');
  ok('S6.3 el SIGNED_OUT de otra pestaña (sin sesión en el evento) recarga por la sesión compartida real', e3.reloads === 1, 'recargas = ' + e3.reloads);

  // ═══ S7 · storage event de la sesión ═══
  console.log('\nS7 · storage event de la sesión compartida');
  resetWorld();
  setSession(A);
  const f1 = tab('s7-A').boot(A); await f1.flush(); deliver(f1);
  setSession(B, 'otra-pestaña'); deliver(f1);
  ok('S7.1 el cambio de `sb-*-auth-token` a otra cuenta recarga la pestaña sin esperar a una escritura', f1.reloads === 1, 'recargas = ' + f1.reloads);
  resetWorld();
  setSession(A);
  const f2 = tab('s7-A-b').boot(A); deliver(f2);
  mapSet('otra-pestaña', 'aurix_cache_owner', B); deliver(f2);
  ok('S7.2 el storage event del SELLO ya no recarga (era el bucle de la v1)', f2.reloads === 0, 'recargas = ' + f2.reloads);

  // ═══ S8 · TOKEN_REFRESHED del mismo usuario ═══
  console.log('\nS8 · TOKEN_REFRESHED del mismo usuario');
  resetWorld();
  setSession(A);
  const g1 = tab('s8-A').boot(A); seedA(g1); await g1.flush(); deliver(g1);
  setSession(A, 'otra-pestaña-A'); deliver(g1);   // otra pestaña de A refresca el token
  await g1.run('__authHandler("TOKEN_REFRESHED", { user: { id: ' + JSON.stringify(A) + ' } })');
  g1.run('assets[0].qty = 999; save("edit-asset");'); await g1.flush();
  ok('S8.1 no recarga y sigue guardando', g1.reloads === 0 && (lsJson('aurix_assets') || []).length === 19 &&
    JSON.stringify(lsJson('aurix_holdings') || lsJson('portfolio_assets')).indexOf('999') >= 0);
  ok('S8.2 y sigue subiendo con su cuenta', REQ.some(r => r.tab === 's8-A' && r.accepted && r.user_id === A));

  // ═══ S9 · contrato ═══
  console.log('\nS9 · contrato: mismo usuario con varias pestañas, salir y volver, arranque normal, sin sello v2 previo');
  resetWorld();
  setSession(A);
  const c1 = tab('s9-A1').boot(A); seedA(c1); await c1.flush();
  const c2 = tab('s9-A2').boot(A);
  c2.run('assets.push({ id: "extra-a", name: "Extra", ticker: "X", type: "stock", qty: 1, price: 1, assetCurrency: "USD", costBasis: 1, transactions: [] }); save("add-asset");');
  c2.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));'); await c2.flush();
  c1.run('assets = load();');
  ok('S9.1 dos pestañas del mismo usuario: lo que guarda una lo ve la otra', c1.ids().indexOf('extra-a') >= 0 &&
    c1.run('_aurixLoadCapitalFlowsRaw().length') === 2 && c1.reloads + c2.reloads === 0);
  await signOutHere(c2);
  ok('S9.2 cerrar sesión en la misma pestaña purga lo recuperable (y conserva sello, flujos y Workspace)',
    MAP.get('aurix_assets') == null && MAP.get('portfolio_history') == null && MAP.get('aurix_cache_owner') === A &&
    hasAny(lsJson('aurixCapitalFlows'), ['flow-a2']) && hasAny(lsJson('aurix_ws_projects_v1'), ['proj-a']));
  setSession(A);
  const c3 = tab('s9-A3').boot(A, 'ok-row');
  ok('S9.3 A vuelve a entrar como A y conserva lo suyo (flujo sin subir incluido)', c3.run('_aurixLoadCapitalFlowsRaw().length') === 2 &&
    hasAny(c3.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), ['proj-a']));
  c3.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset"); portfolioHistory = ' + JSON.stringify(AHIST) + '; saveHistory();');
  const c4 = tab('s9-A4-recarga').boot(A, 'ok-row');
  ok('S9.4 arranque normal en una pestaña: recarga y ve su cartera y su historial', c4.ids().length === 19 && c4.run('portfolioHistory.length') === 2);
  // usuario existente de antes de la contención: hay sello clásico de A, no hay sello v2 ni huellas
  resetWorld();
  setSession(A);
  const lg = tab('s9-legacy-A', 'old').boot(A); seedA(lg); await lg.flush();
  const lg2 = tab('s9-legacy-A-nuevo').boot(A, 'ok-row');
  ok('S9.5 usuario de antes de la v2 (sello clásico propio): hereda su caché local completa',
    lg2.ids().length === 19 && lg2.run('portfolioHistory.length') === 2 && lg2.run('_aurixLoadCapitalFlowsRaw().length') === 1 &&
    hasAny(lg2.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), ['proj-a']));
  lg2.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
  const lg3 = tab('s9-legacy-A-recarga').boot(A, 'ok-row');
  const lgf = lsJson('aurixCapitalFlows') || [];
  ok('S9.5b la caché heredada sigue siendo suya tras recargar ya con el sello v2 (historial)', lg3.run('portfolioHistory.length') === 2 && lg3.ids().length === 19);
  ok('S9.6 lo heredado sin dueño NO se estampa a ciegas; lo nuevo sí', lg3.run('_aurixLoadCapitalFlowsRaw().length') === 2 &&
    (!HAS_V2 || (lgf.find(f => f.id === 'flow-a') || {}).uid === undefined && (lgf.find(f => f.id === 'flow-a2') || {}).uid === A), JSON.stringify(lgf.map(f => f.id + ':' + f.uid)));
  REQ.length = 0; lg3.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await lg3.flush();
  const lgPush = REQ.filter(r => r.table === 'capital_flows' && r.accepted).map(r => r.ids).flat();
  ok('S9.7 lo heredado sin confirmar no se sube (cuarentena); lo propio sí', lgPush.indexOf('flow-a') < 0 && lgPush.indexOf('flow-a2') >= 0, JSON.stringify(lgPush));
  // el servidor ya tenía flow-a en la cuenta de A (subido en su día por la pestaña antigua): el pull lo confirma
  DB.capital_flows[A] = Object.assign(DB.capital_flows[A] || {}, { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } });
  await lg3.run('_aurixCapitalFlowsPull()'); await lg3.flush();
  ok('S9.8 el pull confirma como propio lo heredado que el servidor ya tiene en la cuenta', (lsJson('aurixCapitalFlows') || []).every(f => f.uid === A) || !HAS_V2,
    JSON.stringify((lsJson('aurixCapitalFlows') || []).map(f => f.id + ':' + f.uid)));

  // ═══ S10 · legacyLocalNoStamp ═══
  console.log('\nS10 · legacyLocalNoStamp: cartera local de A SIN sello y B entra por primera vez');
  resetWorld();
  setSession(A);
  const l1 = tab('s10-A-old', 'old').boot(A); seedA(l1); await l1.flush();
  mapDel('x', 'aurix_cache_owner'); mapDel('x', 'aurix_owner_v2');
  mapDel('x', 'aurix_portfolio_events');   // datos de antes del diario: tampoco hay rastro de su dueño
  Array.from(MAP.keys()).filter(k => k.indexOf('aurix_fp__') === 0).forEach(k => mapDel('x', k));
  clearSession();
  setSession(B);
  const l2 = tab('s10-B').boot(B, 'no-row');
  ok('S10.1 B (cuenta nueva) no adopta NADA local: cartera, historial, flujos ni proyectos',
    !hasAny(l2.run('JSON.stringify(assets) + JSON.stringify(portfolioHistory) + JSON.stringify(_aurixLoadCapitalFlowsRaw()) + JSON.stringify(_wshReadStore("aurix_ws_projects_v1")) + JSON.stringify(getPortfolioData())'), A_ALL));
  REQ.length = 0; bWorks(l2); await l2.flush();
  ok('S10.2 y lo que sube B es sólo suyo', leakToB().length === 0 && bAccepted().length > 0, JSON.stringify(leakToB().map(r => r.table)));
  // sello sembrado ANTES de la purga: durante el cambio de cuenta el sello nunca desaparece
  resetWorld();
  setSession(A);
  const w1 = tab('s10-A').boot(A); seedA(w1); await w1.flush();
  setSession(B);
  SEALDROP.length = 0;
  const w2 = tab('s10-B-switch').boot(B, 'no-row');
  ok('S10.3 la purga USER_SWITCH no deja ninguna ventana sin sello', SEALDROP.length === 0 && MAP.get('aurix_cache_owner') === B, 'borrados del sello: ' + SEALDROP.length);
  ok('S10.4 y B no ve nada de A', !hasAny(w2.run('JSON.stringify(assets) + JSON.stringify(_aurixLoadCapitalFlowsRaw()) + JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))'), A_ALL));

  // ═══ S11 · premiumWorkspace ═══
  console.log('\nS11 · premiumWorkspace: temporizador pendiente en la pestaña de A que despierta');
  resetWorld();
  setSession(A);
  const p1 = tab('s11-A').boot(A); seedA(p1); await p1.flush();
  p1.ctx.setTimeout(() => p1.run('_wshWriteStore("aurix_ws_projects_v1", ' + JSON.stringify([APROJ]) + ');'));   // pendiente; la pestaña se congela
  const p2 = tab('s11-A2').boot(A); await signOutHere(p2);
  setSession(B);
  const p2b = tab('s11-B').boot(B, 'no-row');
  await p1.flush();   // despierta ANTES de recibir ningún evento: salta el temporizador
  ok('S11.1 la escritura del temporizador pendiente se bloquea con la sesión leída en ese instante',
    !hasAny(lsJson('aurix_ws_projects_v1'), ['proj-a']) && p1.reloads === 1, 'proyectos = ' + MAP.get('aurix_ws_projects_v1') + ' · recargas = ' + p1.reloads);
  REQ.length = 0;
  p2b.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(BPROJ) + ']));'); await p2b.flush();
  const wsB = REQ.filter(r => r.table === 'workspace_documents' && r.user_id === B && r.accepted);
  ok('S11.2 B sube sólo su proyecto a workspace_documents', wsB.length > 0 && wsB.every(r => r.ids.length === 1 && r.ids[0] === 'proj-b'), JSON.stringify(wsB.map(r => r.ids)));
  // variante: pestaña de VERSIÓN ANTIGUA de A
  resetWorld();
  setSession(A);
  const q1 = tab('s11-A-old', 'old').boot(A); seedA(q1); await q1.flush();
  const q2 = tab('s11-A2b').boot(A); await signOutHere(q2);
  setSession(B);
  const q2b = tab('s11-B-b').boot(B, 'no-row');
  q2b.run('_wshWriteStore("aurix_ws_projects_v1", [' + JSON.stringify(BPROJ) + ']);'); await q2b.flush();
  q1.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(APROJ) + ']));');
  REQ.length = 0;
  q2b.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([{ id: "proj-b2", name: "Otro de B", revision: 1 }]));'); await q2b.flush();
  const wsB2 = REQ.filter(r => r.table === 'workspace_documents' && r.user_id === B && r.accepted);
  ok('S11.3 con una pestaña ANTIGUA de A escribiendo Workspace, B no sube el proyecto de A', wsB2.length > 0 && wsB2.every(r => r.ids.indexOf('proj-a') < 0), JSON.stringify(wsB2.map(r => r.ids)));
  ok('S11.4 y B conserva sus proyectos', wsB2.some(r => r.ids.indexOf('proj-b') >= 0 && r.ids.indexOf('proj-b2') >= 0), JSON.stringify(wsB2.map(r => r.ids)));

  // ═══ X1–X5 · casos de la revisión independiente de ad3c49ad ═══
  console.log('\nX1 · el módulo se evaluó con la sesión de A y la pestaña arranca con la de B');
  resetWorld(); setSession(A);
  const xa = tab('x1-A').boot(A); seedA(xa); await xa.flush();
  const xr = tab('x1-lenta');                         // módulo evaluado con A: memoria de A
  const xo = tab('x1-sale').boot(A); await signOutHere(xo);
  setSession(B); tab('x1-B').boot(B, 'no-row');
  xr.boot(B, 'no-row');
  ok('X1.1 la pestaña que arranca como B vacía la memoria de módulo de A y se recarga (una vez) sin escribir',
    !hasAny(xr.run('JSON.stringify(portfolioHistory)+JSON.stringify(categoryHistory)'), ['190000', '191000']) && xr.reloads === 1, 'recargas=' + xr.reloads);
  xr.run('portfolioHistory = ' + JSON.stringify(AHIST) + '; saveHistory();');
  ok('X1.2 y B no adopta la serie de A al recargar', !hasAny(tab('x1-B-recarga').boot(B, 'ok-row').run('JSON.stringify(portfolioHistory)'), ['190000', '191000']));

  console.log('\nX2 · primera v2 con sello clásico de A y un depósito de B escrito por una pestaña antigua de B');
  resetWorld(); setSession(B);
  const x2b = tab('x2-B-old', 'old').boot(B);
  await signOutHere(tab('x2-B-out', 'old').boot(B));
  setSession(A);
  const x2a = tab('x2-A-old', 'old').boot(A, 'ok-row'); seedA(x2a); await x2a.flush();
  x2b.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(BFLOW) + ']));');
  x2b.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(BPROJ) + ']));');
  x2a.run('save("price-refresh");'); await x2a.flush();
  const x2n = tab('x2-A-v2').boot(A, 'ok-row');
  REQ.length = 0;
  x2n.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw()); _wsDocsPush("aurix_ws_projects_v1");'); await x2n.run('_aurixCapitalFlowsPull()'); await x2n.flush();
  ok('X2.1 A (primera v2) no sube el depósito ni el proyecto de B (cuarentena: el servidor de A no los tiene)',
    !REQ.some(r => r.accepted && r.user_id === A && (r.ids.indexOf('flow-b') >= 0 || r.ids.indexOf('proj-b') >= 0)), JSON.stringify(REQ.map(r => r.table + ':' + r.ids)));
  ok('X2.2 y no los estampa como de A, ni los borra', (lsJson('aurixCapitalFlows') || []).some(f => f.id === 'flow-b' && !f.uid) &&
    (lsJson('aurix_ws_projects_v1') || []).some(p => p.id === 'proj-b' && !p.uid), JSON.stringify((lsJson('aurixCapitalFlows') || []).map(f => f.id + ':' + f.uid)));
  // el proyecto de A, que el servidor SÍ tiene en la cuenta de A, se confirma y ya se puede subir
  x2n.run('typeof _aurixConfirmOwnedItems === "function" && _aurixConfirmOwnedItems("aurix_ws_projects_v1", ["proj-a"])');
  REQ.length = 0; x2n.run('_wsDocsPush("aurix_ws_projects_v1");'); await x2n.flush();
  const x2ws = REQ.filter(r => r.table === 'workspace_documents' && r.accepted).map(r => r.ids).flat();
  ok('X2.3 lo confirmado por el servidor se sube; lo no confirmado, no', !HAS_V2 || (x2ws.indexOf('proj-a') >= 0 && x2ws.indexOf('proj-b') < 0), JSON.stringify(x2ws));

  console.log('\nX2b · primera v2 con sello clásico de A, pero el diario delata que una pestaña antigua de B guardó aquí');
  resetWorld(); setSession(B);
  const y2b = tab('x2b-B-old', 'old').boot(B);
  await signOutHere(tab('x2b-B-out', 'old').boot(B));
  setSession(A);
  const y2a = tab('x2b-A-old', 'old').boot(A, 'ok-row');                                                                      // A entra (antigua), aún sin cartera
  y2b.run('portfolioHistory = [' + JSON.stringify(BHIST) + ']; saveHistory(); assets = [' + CASH_B + ']; save("add-asset");');   // la antigua de B guarda (diario con userId B)
  y2a.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset"); _aurixStampCacheOwner();'); await y2a.flush();        // A guarda y re-sella A (como su saveData); el historial sigue siendo el de B
  // (Sin rastro en el diario —p. ej. si el guardado de B lo bloquea el candado— no hay evidencia: riesgo residual.)
  const y2n = tab('x2b-A-v2').boot(A, 'ok-row');
  ok('X2b.1 A no hereda la caché local (el historial de B) aunque el sello clásico sea suyo', !hasAny(y2n.run('JSON.stringify(portfolioHistory)'), ['1250.5']), y2n.run('JSON.stringify(portfolioHistory)').slice(0, 120));
  ok('X2b.2 ni al recargar (no se le pone huella propia)', !hasAny(tab('x2b-A-recarga').boot(A, 'ok-row').run('JSON.stringify(portfolioHistory)'), ['1250.5']));

  console.log('\nX3 · hueco aparcado de A creado por main que contiene un flujo de B');
  resetWorld(); setSession(A);
  const x3t = tab('x3-A').boot(A);
  const tagA = x3t.run('_aurixParkedOwnerTag(' + JSON.stringify(A) + ')');
  MAP.clear(); setSession(B);
  MAP.set('aurix_cache_owner', B);
  MAP.set('aurixCapitalFlows__parked_' + tagA, JSON.stringify([AFLOW, BFLOW]));
  await signOutHere(tab('x3-B').boot(B, 'ok-row'));
  setSession(A);
  const x3a = tab('x3-A-v2').boot(A, 'ok-row');
  REQ.length = 0; x3a.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await x3a.flush();
  ok('X3.1 A no sube el flujo de B que main le aparcó (lo des-aparcado sin dueño queda en cuarentena)', !REQ.some(r => r.accepted && r.user_id === A && r.ids.indexOf('flow-b') >= 0), JSON.stringify(REQ.map(r => r.user_id + ':' + r.ids)));
  ok('X3.2 ni lo estampa como suyo', (lsJson('aurixCapitalFlows') || []).every(f => !f.uid), JSON.stringify(lsJson('aurixCapitalFlows')));

  console.log('\nX4 · mismo usuario con una pestaña antigua y otra nueva (transición)');
  resetWorld(); setSession(A);
  const z0 = tab('x4-old', 'old').boot(A); seedA(z0); await z0.flush();
  const z1 = tab('x4-new').boot(A, 'ok-row');
  z1.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
  z0.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(flow('flow-old-offline', 333)) + ']));');
  const z1seen = z1.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f=>f.id))');
  z1.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(flow('flow-new2', 9)) + ']));');
  ok('X4.1 la pestaña nueva ve el depósito local de la antigua (mismo usuario)', z1seen.indexOf('flow-old-offline') >= 0, z1seen);
  ok('X4.2 y no lo borra del almacén al escribir', hasAny(lsJson('aurixCapitalFlows'), ['flow-old-offline']));
  REQ.length = 0; z1.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await z1.flush();
  ok('X4.3 ni lo sube ella (lo sube su propia pestaña o lo confirma el pull)', !REQ.some(r => r.ids.indexOf('flow-old-offline') >= 0));
  z0.run('save("price-refresh");'); z0.run('assets.push({ id: "old-extra", name: "X", ticker: "X", type: "stock", qty: 1, price: 1, assetCurrency: "USD", costBasis: 1, transactions: [] }); save("add-asset");');
  const j0 = (lsJson('aurix_portfolio_events') || []).length;
  z1.run('assets = load(); assets.push(' + CASH_B.replace('cash-b', 'cash-a') + '); save("add-asset");');
  const j1 = lsJson('aurix_portfolio_events') || [];
  ok('X4.4 el diario no se trunca por lo que la pestaña nueva escribe', j1.length > j0, 'antes=' + j0 + ' después=' + j1.length);

  console.log('\nX5 · huella y valor no se escriben a la vez (dos setItem)');
  resetWorld(); setSession(A);
  const x5a = tab('x5-1').boot(A); seedA(x5a); await x5a.flush();
  const x5b = tab('x5-2').boot(A, 'ok-row');
  // estado intermedio de una escritura de x5b: la huella nueva ya está, el valor aún es el anterior
  const hist0 = MAP.get('portfolio_history');
  x5b.run('portfolioHistory.push(' + JSON.stringify(BHIST) + '); saveHistory();');
  const hist1 = MAP.get('portfolio_history');
  MAP.set('portfolio_history', hist0);
  ok('X5.1 con la huella nueva y el valor anterior, la otra pestaña del mismo usuario sigue leyendo su historial', x5a.run('loadHistory().length') === 2);
  MAP.set('portfolio_history', hist1);
  ok('X5.2 y con el valor nuevo, también', x5a.run('loadHistory().length') === 3);
  // el diario tiene dueño por evento: un evento escrito sin huella no lo vacía
  const ev = lsJson('aurix_portfolio_events'); ev.push({ eventId: 'x5', type: 'x', userId: A }); MAP.set('aurix_portfolio_events', JSON.stringify(ev));
  ok('X5.3 el diario no se lee vacío por un valor sin huella', x5a.run('_aurixJournalRead().length') > 0);

  console.log('\nX6 · la evidencia de «otra cuenta escribió» es de UNA sesión de cuenta');
  resetWorld(); setSession(B);
  const v6 = tab('x6-B').boot(B); v6.run('_aurixSaveCapitalFlows([' + JSON.stringify(BFLOW) + ']);');
  mapSet('antigua-A', 'aurix_cache_owner', A); v6.run('_aurixLoadCapitalFlowsRaw();');   // una pestaña antigua de A re-sella: evidencia para B
  await signOutHere(v6); setSession(A); await signOutHere(tab('x6-A').boot(A, 'ok-row'));
  setSession(B);
  const v6old = tab('x6-B-old', 'old').boot(B, 'ok-row');
  const v6n = tab('x6-B-vuelve').boot(B, 'ok-row');
  v6old.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(flow('flow-b-offline', 77)) + ']));');
  ok('X6.1 B vuelve: su pestaña antigua (misma cuenta) deja un depósito sin red y la nueva lo ve', hasAny(v6n.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-b-offline']));

  // ═══ S12 · preferencias y pago ═══
  console.log('\nS12 · preferencias sin dueño y llamadas con el token compartido');
  resetWorld(); setSession(A);
  const pr = tab('s12-A').boot(A);
  mapSet('login.html', 'portfolio_base_currency', 'CHF');     // escrita sin envoltorio (otra página / pestaña antigua)
  ok('S12.1 la subida de preferencias se omite si no son de esta cuenta ni las cambió esta pestaña', !HAS_V2 || pr.run('typeof _aurixPrefsUploadable === "function" ? _aurixPrefsUploadable() : true') === false);
  pr.run('localStorage.setItem("portfolio_base_currency", "EUR"); localStorage.setItem("aurix_prefs_updated_at", String(Date.now()));');
  ok('S12.2 y vuelve a subirse en cuanto esta pestaña las cambia', !HAS_V2 || pr.run('typeof _aurixPrefsUploadable === "function" ? _aurixPrefsUploadable() : true') === true);
  ok('S12.3 el mapa y el linaje de clasificación tienen compuerta (escritos por otra cuenta se leen vacíos)', (() => {
    mapSet('old', 'aurix_asset_lineage_v1', JSON.stringify([{ assetId: 'a01-founder' }]));
    return pr.run('localStorage.getItem("aurix_asset_lineage_v1")') == null; })());
  setSession(B, 'otra');
  const tok = await pr.run('_aurixBillingAccessToken()');
  ok('S12.4 una pestaña obsoleta no obtiene el token (de B) para pago, portal o prueba', tok == null, 'token=' + tok);

  // Mutaciones que NO se pueden matar con ninguna secuencia (segundas barreras), y por qué:
  //  · guarda de saveData: todo lo que saveData escribe pasa por setItem, que ya bloquea a la pestaña obsoleta; y
  //    saveData no habla con el servidor. Sin la guarda, la misma secuencia no cambia ni un byte del almacén.
  //  · _aurixJournalForeign: con el envoltorio instalado el diario ya se lee filtrado por userId (dueño por evento);
  //    la guarda sólo actúa donde el envoltorio no se pudo instalar (Storage inaccesible).
  //  · la comprobación del sid del evento en onAuthStateChange: Supabase guarda la sesión (setItem) antes de
  //    notificar, así que `_aurixStaleBlocks('auth-session')`, que lee la sesión compartida, ya la detecta.
  //  · autoSaveToBackend / _wsDocsPush / ledger local: detrás de la red de from()/rpc() y del envoltorio de setItem.
  //  · filtro de uid AJENO en la subida de Workspace: un documento con uid de otra cuenta no se lee nunca
  //    (`_aurixFilterOwnedItems`), así que no llega a `_wsDocRows`; el filtro sólo actúa sin envoltorio.
  //  · la comprobación del sid y la de la sesión compartida en onAuthStateChange se cubren la una a la otra
  //    (S6.1 y S6.3 matan la combinación; cada una sola la cubre la otra).

  console.log('\n' + pass + ' ok · ' + fail + ' fallos');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERROR DEL HARNESS', e); process.exit(2); });
