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
  'loadHistory', 'saveHistory', 'loadCategoryHistory', 'saveCategoryHistory', '_mergeHistoryByTs', '_mergeCategoryByTs', '_aurixCategoryPointValid', '_aurixPointValuationIncomplete',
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
            maybeSingle: () => Promise.resolve({ data: (table === 'user_portfolios' && DB.rows && DB.rows[jwt()]) || null, error: null }), then: (a, b) => Promise.resolve(table === 'user_portfolios' ? { data: [], error: null } : res()).then(a, b) };
          return ch;
        },
      };
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
  };
}

const SS = Object.create(null);   // sessionStorage por «pestaña física» (una recarga conserva la suya)
let TOASTS = 0;
function tab(label, version, ssName) {
  const S = SRC[version === 'old' ? 'old' : 'neu'];
  const timers = [], listeners = [];
  const st = makeStorage(label);
  const ctx = {
    console: { log() {}, warn() {}, error() {}, debug() {} },
    Storage: st.Storage, localStorage: st.ls, sessionStorage: ssName ? (SS[ssName] = SS[ssName] || makeStorage(ssName + ':ss').ls) : makeStorage(label + ':ss').ls,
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
    'function _aurixShowToast(m) { __toast(m); }', 'var document = { body: {} };',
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
  ctx.__toast = (m) => { if (/navegador hay datos|browser holds saved data|movimientos guardados en este navegador|entries saved in this browser/.test(String(m))) TOASTS++; };   // sólo el aviso de datos sin atribuir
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
// v6 · «este navegador ya vio otra cuenta» (registro de procedencia), para las variantes de navegador compartido.
function markShared(tb, uid) { tb.run('typeof _aurixSeenAdd === "function" && _aurixSeenAdd(' + JSON.stringify(uid) + ')'); }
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
  // v4 (revisión de be7e5231): en un dispositivo que NUNCA tuvo otra cuenta, lo legado sin dueño es de esta cuenta y
  // se ADOPTA al poner el sello v2 (estampado y subido): un depósito hecho sin red con la versión anterior no puede
  // quedarse fuera del servidor para siempre. En un dispositivo compartido queda en cuarentena (X2, X3, L3).
  ok('S9.6 dispositivo de una sola cuenta: lo heredado sin dueño se adopta como suyo (y lo nuevo también)', lg3.run('_aurixLoadCapitalFlowsRaw().length') === 2 &&
    (!HAS_V2 || lgf.every(f => f.uid === A)), JSON.stringify(lgf.map(f => f.id + ':' + f.uid)));
  REQ.length = 0; lg3.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await lg3.flush();
  const lgPush = REQ.filter(r => r.table === 'capital_flows' && r.accepted).map(r => r.ids).flat();
  ok('S9.7 y se sube (el depósito legado llega al servidor)', lgPush.indexOf('flow-a') >= 0 && lgPush.indexOf('flow-a2') >= 0, JSON.stringify(lgPush));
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
  await signOutHere(l2); setSession(A);
  const l2a = tab('s10-A-vuelve').boot(A, 'ok-row');
  ok('S10.5 al salir B, lo sin dueño (de A) no se aparca como de B', !hasAny(parkedUnder(l2a, B), ['flow-a', 'proj-a']), Object.keys(parkedUnder(l2a, B)).join(','));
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
  x2b.run('_aurixSaveCapitalFlows([' + JSON.stringify(flow('flow-b0', 11)) + ']);');   // B usó este navegador: al entrar A, main le aparca lo suyo (rastro)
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
  // v6: navegador que sólo ha visto esta cuenta ⇒ lo que escribe la pestaña antigua es suyo (como en main).
  // v8: lo que una pestaña antigua escribe SIN dueño DESPUÉS del sello v2 no se adopta ni se sube desde la nueva: se ve
  // cuando el pull lo confirma (la antigua, con su token y su user_id, lo sube ella; si fuera de otra cuenta, RLS lo
  // rechazaría y nunca se confirmaría).
  ok('X4.1 la pestaña nueva NO lee el depósito sin dueño que escribió la antigua después del sello', z1seen.indexOf('flow-old-offline') < 0, z1seen);
  ok('X4.2 y no lo borra del almacén al escribir', hasAny(lsJson('aurixCapitalFlows'), ['flow-old-offline']));
  REQ.length = 0; z1.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await z1.flush();
  ok('X4.3 ni lo sube ella', !REQ.some(r => r.ids.indexOf('flow-old-offline') >= 0));
  z0.run('_aurixCapitalFlowsPush([' + JSON.stringify(flow('flow-old-offline', 333)) + ']);'); await z0.flush();   // la antigua lo sube al recuperar la red
  await z1.run('_aurixCapitalFlowsPull()'); await z1.flush();
  ok('X4.3b y la ve en cuanto el servidor de su cuenta lo confirma (pull)', !HAS_V2 || hasAny(z1.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-old-offline']),
    z1.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f=>f.id))'));
  z0.run('save("price-refresh");'); z0.run('assets.push({ id: "old-extra", name: "X", ticker: "X", type: "stock", qty: 1, price: 1, assetCurrency: "USD", costBasis: 1, transactions: [] }); save("add-asset");');
  const j0 = (lsJson('aurix_portfolio_events') || []).length;
  z1.run('assets = load(); assets.push(' + CASH_B.replace('cash-b', 'cash-a') + '); save("add-asset");');
  const j1 = lsJson('aurix_portfolio_events') || [];
  ok('X4.4 el diario no se trunca por lo que la pestaña nueva escribe', j1.length > j0, 'antes=' + j0 + ' después=' + j1.length);

  console.log('\nX5 · huella y valor no se escriben a la vez (dos setItem)');
  resetWorld(); setSession(A);
  const x5a = tab('x5-1').boot(A); markShared(x5a, B); seedA(x5a); await x5a.flush();   // navegador compartido: la huella decide
  const x5b = tab('x5-2').boot(A, 'ok-row');
  // estado intermedio de una escritura de x5b: la huella nueva ya está, el valor aún es el anterior
  const hist0 = MAP.get('portfolio_history');
  x5b.run('portfolioHistory.push(' + JSON.stringify(BHIST) + '); saveHistory();');
  const hist1 = MAP.get('portfolio_history');
  MAP.set('portfolio_history', hist0);
  ok('X5.1 con la huella nueva y el valor anterior, la otra pestaña del mismo usuario sigue leyendo su historial', x5a.run('loadHistory().length') === 2);
  MAP.set('portfolio_history', hist1);
  ok('X5.2 y con el valor nuevo, también', x5a.run('loadHistory().length') === 3);
  // y el ORDEN real: la otra pestaña lee justo cuando aterriza CADA una de las dos escrituras (huella y valor)
  const seenMid = [], mset = MAP.set.bind(MAP);
  MAP.set = function (k, v) { const r = mset(k, v); if (k === 'portfolio_history' || k === 'aurix_fp__portfolio_history') seenMid.push(x5a.run('loadHistory().length')); return r; };
  x5b.run('portfolioHistory.push({ ts: 1769100000000, value: 1300 }); saveHistory();');
  MAP.set = mset;
  ok('X5.4 en ningún instante de la escritura la otra pestaña ve su historial vacío', seenMid.length === 2 && seenMid.every(n => n >= 3), JSON.stringify(seenMid));
  // el diario tiene dueño por evento: un evento escrito sin huella no lo vacía
  const ev = lsJson('aurix_portfolio_events'); ev.push({ eventId: 'x5', type: 'x', userId: A }); MAP.set('aurix_portfolio_events', JSON.stringify(ev));
  ok('X5.3 el diario no se lee vacío por un valor sin huella', x5a.run('_aurixJournalRead().length') > 0);

  // ═══ L1–L3, C1 y Q · revisión de be7e5231 ═══
  const flowsOf = tb => tb.run('JSON.stringify(_aurixLoadCapitalFlowsLive())');
  const wsOf = tb => tb.run('JSON.stringify(_wshReadStore("aurix_ws_projects_v1"))');
  const AF3 = flow('flow-a3', 3333), APROJ2 = { id: 'proj-a2', name: 'Secreto de A', revision: 1 };
  console.log('\nL1 · pestaña antigua de A escribe SIN re-sellar mientras B usa la nueva');
  resetWorld(); setSession(A);
  const la0 = tab('l1-A-new').boot(A); seedA(la0); await la0.flush();
  const lao = tab('l1-A-old', 'old').boot(A);
  await signOutHere(tab('l1-out').boot(A));
  setSession(B); const lb = tab('l1-B').boot(B, 'no-row'); await lb.flush();
  lao.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AF3) + ']));');
  lao.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(APROJ2) + ']));'); await lao.flush();
  ok('L1.1 B no valora ni ve lo que la pestaña antigua de A escribe sin dueño (sin re-sellado que lo delate)', flowsOf(lb).indexOf('flow-a3') < 0 && wsOf(lb).indexOf('proj-a2') < 0, flowsOf(lb) + wsOf(lb));
  lb.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(BPROJ) + ']));'); await lb.flush();
  ok('L1.2 la edición de B no lo estampa como de B ni lo borra', (lsJson('aurix_ws_projects_v1') || []).some(x => x.id === 'proj-a2' && !x.uid));
  console.log('\nL2 · primer arranque con contención en el navegador con B, pestaña antigua de A viva');
  resetWorld(); setSession(A);
  const l2o = tab('l2-A-old', 'old').boot(A); seedA(l2o); await l2o.flush();
  await signOutHere(tab('l2-out', 'old').boot(A));
  setSession(B); const l2b = tab('l2-B').boot(B, 'no-row'); await l2b.flush();
  l2o.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AF3) + ']));');
  l2o.run('_wshWriteStore("aurix_ws_projects_v1", _wshReadStore("aurix_ws_projects_v1").concat([' + JSON.stringify(APROJ2) + ']));');
  const l2r = tab('l2-B-recarga').boot(B, 'ok-row');
  ok('L2.1 B no lo ve, ni tras recargar', !hasAny(flowsOf(l2b) + wsOf(l2b) + flowsOf(l2r) + wsOf(l2r), ['flow-a3', 'proj-a2']));
  console.log('\nL3 · primer arranque de B con contención, almacén contaminado por A en un dispositivo que YA tuvo a A');
  resetWorld(); setSession(A);
  const l3a = tab('l3-A-old', 'old').boot(A); l3a.run('_aurixSaveCapitalFlows([' + JSON.stringify(AFLOW) + ']);'); await signOutHere(l3a);
  setSession(B);
  const l3bo = tab('l3-B-old', 'old').boot(B, 'no-row'); bWorks(l3bo); await l3bo.flush();   // main aparca lo de A bajo A: rastro
  MAP.set('aurixCapitalFlows', JSON.stringify(JSON.parse(MAP.get('aurixCapitalFlows') || '[]').concat([AF3])));
  MAP.set('aurix_ws_projects_v1', JSON.stringify(JSON.parse(MAP.get('aurix_ws_projects_v1') || '[]').concat([APROJ2])));
  const l3b = tab('l3-B-v4').boot(B, 'ok-row'); REQ.length = 0;
  l3b.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw()); _wsDocsPush("aurix_ws_projects_v1");'); await l3b.flush();
  ok('L3.1 B no hereda ni sube el depósito ni el proyecto de A', flowsOf(l3b).indexOf('flow-a3') < 0 && wsOf(l3b).indexOf('proj-a2') < 0 &&
    !REQ.some(r => r.ids.indexOf('flow-a3') >= 0 || r.ids.indexOf('proj-a2') >= 0), flowsOf(l3b) + wsOf(l3b));
  ok('L3.2 ni lo borra (cuarentena)', hasAny(lsJson('aurixCapitalFlows'), ['flow-a3']) && hasAny(lsJson('aurix_ws_projects_v1'), ['proj-a2']));
  // Sin NINGÚN rastro de A en el dispositivo (A nunca dejó hueco ni diario aquí) este estado es indistinguible,
  // clave a clave, de C1 (un depósito propio hecho sin red): se adopta. Riesgo residual documentado.
  console.log('\nC1 · usuario de una sola cuenta con un depósito sin red hecho con la versión anterior');
  resetWorld(); setSession(A);
  const c1m = tab('c1-A-main', 'old').boot(A); seedA(c1m); await c1m.flush();
  c1m.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AF3) + ']));');
  const c1n = tab('c1-A-v4').boot(A, 'ok-row'); REQ.length = 0;
  await c1n.run('_aurixCapitalFlowsPull()'); await c1n.flush();
  ok('C1.1 conserva cartera, historial y sus dos flujos', c1n.ids().length === 19 && c1n.run('portfolioHistory.length') === 2 &&
    flowsOf(c1n).indexOf('flow-a3') >= 0 && flowsOf(c1n).indexOf('"flow-a"') >= 0);
  ok('C1.2 y el depósito sin red llega al servidor (onlyLocal del pull)', REQ.some(r => r.table === 'capital_flows' && r.accepted && r.user_id === A && r.ids.indexOf('flow-a3') >= 0));
  console.log('\nQ · cuota llena al escribir el historial');
  resetWorld(); setSession(A);
  const qa = tab('q-A').boot(A); markShared(qa, B); seedA(qa); await qa.flush();   // navegador compartido: la huella decide
  qa.run('portfolioHistory = []; for (let i = 0; i < 3000; i++) portfolioHistory.push({ ts: 1760000000000 + i * 900000, value: 190000 + i }); saveHistory();');
  const v0len = MAP.get('portfolio_history').length, origSet = MAP.set.bind(MAP);
  MAP.set = function (k, v) { if (k === 'portfolio_history' && String(v).length > v0len) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return origSet(k, v); };
  for (let i = 0; i < 2; i++) { try { qa.run('portfolioHistory.push({ ts: 1790000000000 + ' + i + ' * 900000, value: 200000 }); saveHistory();'); } catch (_) {} }
  const qr = tab('q-A-recarga').boot(A, 'ok-row');
  ok('Q1 tras dos escrituras fallidas por cuota, la recarga sigue leyendo el historial guardado', qr.run('portfolioHistory.length') === 3000, 'lee ' + qr.run('portfolioHistory.length'));
  MAP.set = origSet;
  qr.run('portfolioHistory.push({ ts: 1800000000000, value: 201000 }); saveHistory();');
  ok('Q2 y la siguiente escritura no lo sustituye', JSON.parse(MAP.get('portfolio_history')).length >= 3000);

  console.log('\nX6 · la evidencia de «otra cuenta escribió» es de UNA sesión de cuenta');
  resetWorld(); setSession(B);
  const v6 = tab('x6-B').boot(B); v6.run('_aurixSaveCapitalFlows([' + JSON.stringify(BFLOW) + ']);');
  mapSet('antigua-A', 'aurix_cache_owner', A); v6.run('_aurixLoadCapitalFlowsRaw();');         // evidencia en la sesión 1 de B
  await signOutHere(v6); setSession(A); await signOutHere(tab('x6-A').boot(A, 'ok-row'));      // entra A: la evidencia de B se retira
  setSession(B); const v6b = tab('x6-B-2').boot(B, 'ok-row');
  const v6old = tab('x6-B-old', 'old').boot(B, 'ok-row');
  v6old.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(flow('flow-b-offline', 77)) + '])); _aurixCapitalFlowsPush([' + JSON.stringify(flow('flow-b-offline', 77)) + ']);');
  await v6old.flush();
  await signOutHere(v6b); setSession(A); await signOutHere(tab('x6-A-2').boot(A, 'ok-row'));   // B sale: lo suyo sin dueño va a SU hueco
  setSession(B); const v6c = tab('x6-B-3').boot(B, 'ok-row');
  await v6c.run('_aurixCapitalFlowsPull()'); await v6c.flush();
  ok('X6.1 en la sesión 2 de B (sin evidencia) lo suyo sin dueño se aparca con B y, al volver, el servidor lo confirma', !HAS_V2 || hasAny(v6c.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-b-offline']),
    v6c.run('JSON.stringify(_aurixLoadCapitalFlowsRaw().map(f=>f.id))'));

  console.log('\nJ · diario: lo añadido sin dueño por esta misma pestaña (antes de tener usuario) no pasa por propio');
  resetWorld(); setSession(A);
  const ja = tab('j-A').boot(A); seedA(ja); await ja.flush();
  const jn0 = ja.run('_aurixJournalRead().length');
  ja.run('const __cu = currentUser; currentUser = null; _aurixJournalAppend("x", null, null, null); currentUser = __cu;');
  ok('J.1 un evento sin userId posterior al sello no se lee (y no se pierde)', !HAS_V2 || (ja.run('_aurixJournalRead().length') === jn0 && (lsJson('aurix_portfolio_events') || []).length === jn0 + 1));
  markShared(ja, B);
  ja.run('const __cu2 = currentUser; currentUser = null; _aurixJournalAppend("y", null, null, null); currentUser = __cu2;');
  ok('J.2 navegador compartido: lo sin userId no se lee (y no se pierde)', !HAS_V2 || (ja.run('_aurixJournalRead().length') === 0 || ja.run('_aurixJournalRead().every(e => e.userId === ' + JSON.stringify(A) + ')')) && (lsJson('aurix_portfolio_events') || []).length === jn0 + 2,
    'leídos=' + ja.run('_aurixJournalRead().length') + ' guardados=' + (lsJson('aurix_portfolio_events') || []).length);

  // ═══ V5 · revisión de 7c172331: fallo cerrado VISIBLE ═══
  const quota = (limitExtra) => { const total = () => { let n = 0; MAP.forEach((v, k) => { n += k.length + v.length; }); return n; };
    const LIMIT = total() + limitExtra, o = Map.prototype.set;
    MAP.set = function (k, v) { const prev = this.has(k) ? (k.length + this.get(k).length) : 0; if (total() - prev + k.length + String(v).length > LIMIT) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return o.call(this, k, v); };
    return () => { MAP.set = o; }; };
  console.log('\nV5.1 · herencia con el almacén lleno: no se sella a medias');
  resetWorld(); setSession(A);
  const FL = Array.from({ length: 60 }, (_, i) => flow('flow-m' + i, 100 + i));
  const qo = tab('v51-old', 'old').boot(A); qo.run('_aurixSaveCapitalFlows(' + JSON.stringify(FL) + ');'); seedA(qo); qo.run('_aurixSaveCapitalFlows(' + JSON.stringify(FL) + ');'); await qo.flush();
  DB.capital_flows[A] = {}; FL.slice(0, 30).forEach(f => { DB.capital_flows[A][f.id] = { flow_id: f.id, ts: new Date(f.ts).toISOString(), kind: 'deposit', amount: f.amount, currency: 'USD', amount_usd: f.amountUSD, revision: 1 }; });
  let unq = quota(600);
  const qn = tab('v51-new').boot(A, 'ok-row'); await qn.flush();
  ok('V5.1a sin sitio para huellas/estampados el sello v2 NO se pone (se reintenta)', !HAS_V2 || !MAP.get('aurix_owner_v2'));
  await qn.run('_aurixCapitalFlowsPull()'); await qn.flush();
  ok('V5.1b y mientras tanto los 60 flujos se leen y los 30 sin red llegan al servidor', qn.run('_aurixLoadCapitalFlowsLive().length') === 60 && Object.keys(DB.capital_flows[A]).length === 60,
    qn.run('_aurixLoadCapitalFlowsLive().length') + ' / ' + Object.keys(DB.capital_flows[A]).length);
  unq();
  resetWorld(); setSession(A);
  const q0o = tab('v51d-old', 'old').boot(A); seedA(q0o); q0o.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));'); await q0o.flush();
  unq = quota(0);
  const q0n = tab('v51d-new').boot(A, 'ok-row'); await q0n.flush();
  ok('V5.1d almacén lleno del todo (ni el registro cabe): una sola cuenta sigue leyendo lo suyo', q0n.run('_aurixLoadCapitalFlowsLive().length') === 2 && q0n.ids().length === 19 && q0n.run('portfolioHistory.length') === 2,
    q0n.run('_aurixLoadCapitalFlowsLive().length') + ' flujos, ' + q0n.ids().length + ' activos');
  unq();
  // confirmación del pull que no se puede guardar ⇒ ledger incompleto
  resetWorld(); setSession(A);
  const qc = tab('v51-c').boot(A); await qc.flush();
  mapSet('antigua', 'aurixCapitalFlows', JSON.stringify([AFLOW]));                  // sin dueño, escrito por código antiguo
  DB.capital_flows[A] = { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } };
  unq = quota(0);
  await qc.run('_aurixCapitalFlowsPull()'); await qc.flush(); unq();
  ok('V5.1c si la confirmación no cabe, el ledger NO se declara completo', qc.run('_aurixCapitalFlowsIncomplete') === true);

  console.log('\nV5.2 · dispositivo que tuvo otra cuenta: lo sin dueño deja el ledger incompleto (no se publica rentabilidad)');
  resetWorld(); setSession(B);
  const sb = tab('v52-oldB', 'old').boot(B); sb.run('_aurixSaveCapitalFlows(' + JSON.stringify([BFLOW]) + ');'); await sb.flush();
  setSession(A);
  const sa = tab('v52-oldA', 'old').boot(A); seedA(sa); sa.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));'); await sa.flush();
  DB.capital_flows[A] = { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } };
  const sn = tab('v52-newA').boot(A, 'ok-row'); await sn.run('_aurixCapitalFlowsPull()'); await sn.flush();
  ok('V5.2a flow-a (confirmado por el servidor) se lee; flow-a2 (sin confirmar) no, y no se borra', flowsOf(sn).indexOf('"flow-a"') >= 0 && flowsOf(sn).indexOf('flow-a2') < 0 && hasAny(lsJson('aurixCapitalFlows'), ['flow-a2']));
  ok('V5.2b el ledger queda INCOMPLETO y, en la primera carga, sin aviso', sn.run('_aurixCapitalFlowsIncomplete') === true && (!HAS_V2 || sn.run('typeof _aurixUnattributedShown !== "undefined" && _aurixUnattributedShown') === false));
  const sn2 = tab('v52-newA-2').boot(A, 'ok-row'); await sn2.run('_aurixCapitalFlowsPull()'); await sn2.flush();
  ok('V5.2b2 y si persiste tras el pull de una carga posterior, aviso visible', !HAS_V2 || (sn2.run('_aurixCapitalFlowsIncomplete') === true && sn2.run('typeof _aurixUnattributedShown !== "undefined" && _aurixUnattributedShown') === true));
  ok('V5.2c el Workspace sin dueño no se borra', hasAny(lsJson('aurix_ws_projects_v1'), ['proj-a']));

  console.log('\nV5.3 · historial de una pestaña antigua de la MISMA cuenta (una cuenta vista): se adopta y no se pierde nada');
  resetWorld(); setSession(A);
  const ho = tab('v53-old', 'old').boot(A); seedA(ho); await ho.flush();
  tab('v53-new').boot(A, 'ok-row');
  ho.run('for (let i = 0; i < 43; i++) portfolioHistory.push({ ts: 1761000000000 + i * 900000, value: 192000 + i }); saveHistory();');
  const hr = tab('v53-new-recarga').boot(A, 'ok-row');
  hr.run('portfolioHistory = [...portfolioHistory, { ts: 1769999999999, value: 1 }]; saveHistory();');
  ok('V5.3a la nueva no adopta los 43 de la antigua (llegan por el servidor), no los pisa y guarda lo suyo aparte, sin aviso', !HAS_V2 || (JSON.parse(MAP.get('portfolio_history')).length === 45 &&
    hasAny(tab('v53-new-r2').boot(A, 'ok-row').run('JSON.stringify(portfolioHistory)'), ['1769999999999']) && hr.run('typeof _aurixUnattributedShown === "undefined" || !_aurixUnattributedShown')), JSON.parse(MAP.get('portfolio_history')).length + ' puntos');
  console.log('\nV5.3m · lo mismo en un navegador que YA vio otra cuenta: no se adopta, pero lo propio no se pierde');
  resetWorld(); setSession(A);
  const hmo = tab('v53m-old', 'old').boot(A); seedA(hmo); await hmo.flush();
  const hm0 = tab('v53m-new').boot(A, 'ok-row'); markShared(hm0, B);
  hmo.run('for (let i = 0; i < 43; i++) portfolioHistory.push({ ts: 1761000000000 + i * 900000, value: 192000 + i }); saveHistory();');
  const hmr = tab('v53m-recarga').boot(A, 'ok-row');
  hmr.run('portfolioHistory = [...portfolioHistory, { ts: 1769999999999, value: 1 }]; saveHistory();');
  ok('V5.3b lo escrito sin huella no se pisa (45 puntos en la clave compartida)', JSON.parse(MAP.get('portfolio_history')).length === 45);
  const hmr2 = tab('v53m-recarga2').boot(A, 'ok-row');
  ok('V5.3c y lo propio se conserva al recargar (copia aparte), sin aviso', hasAny(hmr2.run('JSON.stringify(portfolioHistory)'), ['1769999999999']) &&
    hmr2.run('typeof _aurixUnattributedShown === "undefined" || !_aurixUnattributedShown'));
  ok('V5.3d el flush sube la memoria propia (no se omite: la copia local propia es legible)', !HAS_V2 || hmr2.run('typeof _aurixGateUnreadable === "function" ? _aurixGateUnreadable("portfolio_history") : true') === false);

  console.log('\nV5.4 · cuota sin margen: la huella no crece');
  resetWorld(); setSession(A);
  const zo = tab('v54-old', 'old').boot(A); seedA(zo); await zo.flush();
  { const z0n = tab('v54-new0').boot(A, 'ok-row'); markShared(z0n, B); await z0n.flush(); }
  unq = quota(0);
  const zt = tab('v54-new').boot(A, 'ok-row'); let zerr = null;
  try { zt.run('portfolioHistory = portfolioHistory.map(p => Object.assign({}, p, { value: p.value + 1 })); saveHistory();'); } catch (e) { zerr = e && e.name; }
  unq();
  ok('V5.4 una reescritura del mismo tamaño cabe (huella de tamaño fijo) y se lee al recargar', zerr == null && tab('v54-rl').boot(A, 'ok-row').run('JSON.stringify(portfolioHistory.map(p => p.value))') === '[190001,191001]', 'err=' + zerr);

  console.log('\nV5.5 · diario con un evento sin dueño: la caché no cae al camino lento');
  resetWorld(); setSession(A);
  const pj = tab('v55-A').boot(A); await pj.flush();
  pj.run('var __ev = []; for (let i = 0; i < 200; i++) __ev.push({ eventId: "e" + i, userId: (i === 0 ? null : currentUser.id), type: "update" });');
  mapSet('otra', 'aurix_portfolio_events', pj.run('JSON.stringify(__ev)'));
  pj.run('_aurixJournalRead(); _aurixJournalAppend("update", null, null, null); _aurixJournalAppend("update", null, null, null);');
  ok('V5.5 tras anexar, la caché sigue describiendo el almacén (vía rápida) y lo sin dueño no se lee ni se pierde', !HAS_V2 ||
    (pj.run('typeof _aurixItemMemo !== "undefined" && _aurixItemMemo["aurix_portfolio_events"] && _aurixItemMemo["aurix_portfolio_events"].raw') === MAP.get('aurix_portfolio_events') &&
     pj.run('_aurixJournalRead().length') === 201 && (lsJson('aurix_portfolio_events') || []).length === 202));
  markShared(pj, B);
  pj.run('_aurixJournalAppend("update", null, null, null);');
  ok('V5.5b en un navegador compartido, igual', !HAS_V2 || (pj.run('_aurixJournalRead().length') === 202 && (lsJson('aurix_portfolio_events') || []).length === 203),
    pj.run('_aurixJournalRead().length') + '/' + (lsJson('aurix_portfolio_events') || []).length);

  // ═══ Fiabilidad v5 · misma cuenta con una pestaña main y otra nueva ═══
  async function sameUserOldTabHistory(shared) {
    resetWorld(); setSession(A);
    const o = tab('su-old', 'old').boot(A); seedA(o); await o.flush();
    const n = tab('su-new').boot(A, 'ok-row'); if (shared) markShared(n, B);
    const mine = [];
    for (let r = 0; r < 3; r++) {
      const base = 1762000000000 + r * 100000000;
      o.run('for (let i = 0; i < 5; i++) portfolioHistory.push({ ts: ' + base + ' + i * 1000, value: 33333 }); saveHistory();');
      n.run('for (let i = 0; i < 5; i++) portfolioHistory.push({ ts: ' + (base + 50000000) + ' + i * 1000, value: 44444 }); saveHistory();');
      for (let i = 0; i < 5; i++) mine.push(base + 50000000 + i * 1000);
    }
    // la nueva escribe después de la antigua: la tanda de la antigua NO se pisa (unión por ts)
    n.run('portfolioHistory.push({ ts: 1769800000000, value: 44444 }); saveHistory();'); mine.push(1769800000000);
    const oldBatchKept = JSON.parse(MAP.get('portfolio_history') || '[]').filter(p => p.value === 33333).length;
    o.run('portfolioHistory.push({ ts: 1769900000000, value: 33333 }); saveHistory();');   // la antigua escribe la última
    const rl = tab('su-reload').boot(A, 'ok-row');
    const got = rl.run('JSON.stringify(portfolioHistory.map(p => p.ts))');
    return { lost: mine.filter(ts => got.indexOf(String(ts)) < 0).length, n: rl, oldKept: oldBatchKept };
  }
  console.log('\nFB1 · sameUserOldTabHistory (una cuenta vista)');
  let fb = await sameUserOldTabHistory(false);
  ok('FB1.1 cero puntos propios perdidos al recargar, y la escritura de la nueva no pisa los 15 de la antigua', fb.lost === 0 && fb.oldKept === 15, 'perdidos=' + fb.lost + ' antigua=' + fb.oldKept);
  ok('FB1.2 sin aviso y el flush sube la serie (no se omite)', fb.n.run('typeof _aurixUnattributedShown === "undefined" || !_aurixUnattributedShown') &&
    (!HAS_V2 || fb.n.run('typeof _aurixGateUnreadable === "function" ? _aurixGateUnreadable("portfolio_history") : true') === false));
  console.log('\nFB1m · sameUserOldTabHistory en un navegador que ya vio otra cuenta');
  fb = await sameUserOldTabHistory(true);
  ok('FB1m.1 cero puntos propios perdidos al recargar (copia aparte), sin adoptar lo no atribuible', fb.lost === 0, 'perdidos=' + fb.lost);
  ok('FB1m.2 y el flush sube la serie propia', !HAS_V2 || fb.n.run('typeof _aurixGateUnreadable === "function" ? _aurixGateUnreadable("portfolio_history") : true') === false);
  console.log('\nFB2 · sameUserMixedEdit: vender, añadir y borrar en la nueva con la antigua viva');
  resetWorld(); setSession(A);
  const mo = tab('me-old', 'old').boot(A); seedA(mo); await mo.flush();
  DB.capital_flows[A] = { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } };
  const mn = tab('me-new').boot(A, 'ok-row'); await mn.run('_aurixCapitalFlowsPull()'); await mn.flush();
  mo.run('assets[0].price = 111; save("live-price"); _aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + '])); _aurixCapitalFlowsPush([' + JSON.stringify(AFLOW2) + ']);'); await mo.flush();   // la antigua lo sube ella (token y user_id de A)
  mn.run('assets = load(); assets[4].qty = 1; assets[4].transactions.push({ type: "sell", qty: 13, price: 104, ts: Date.now() }); save("sell");');
  mn.run('assets.push({ id: "me-add", name: "Alta", ticker: "ALT", type: "stock", qty: 2, price: 10, assetCurrency: "USD", costBasis: 20, transactions: [{ type: "buy", qty: 2, price: 10, ts: Date.now() }] }); save("add-asset");');
  mn.run('assets = assets.filter(a => a.id !== "a02-founder"); save("delete-asset");'); await mn.flush();
  const mr = tab('me-recarga').boot(A, 'ok-row'); await mr.run('_aurixCapitalFlowsPull()'); await mr.flush();
  ok('FB2.1 la venta, el alta y el borrado persisten', mr.ids().indexOf('me-add') >= 0 && mr.ids().indexOf('a02-founder') < 0 && mr.run('(assets.find(a => a.id === "a05-founder") || {}).qty') === 1);
  ok('FB2.2 sin aviso y, tras el pull que lo confirma, el ledger está completo (el % se publica)', mr.run('typeof _aurixUnattributedShown === "undefined" || !_aurixUnattributedShown') && mr.run('_aurixCapitalFlowsIncomplete') === false,
    'incompleto=' + mr.run('_aurixCapitalFlowsIncomplete'));
  ok('FB2.3 el depósito de la antigua está en el servidor (lo subió ella) y la nueva lo ve confirmado', !!(DB.capital_flows[A] || {})['flow-a2'] && mr.run('_aurixLoadCapitalFlowsLive().some(f => f.id === "flow-a2")'));
  console.log('\nFB3 · el incidente sigue cerrado: con A antigua viva y B nueva el registro ya tiene dos cuentas');
  resetWorld(); setSession(A);
  const io = tab('in-oldA', 'old').boot(A); seedA(io); await io.flush();
  await signOutHere(tab('in-out', 'old').boot(A)); setSession(B);
  const ib = tab('in-B').boot(B, 'no-row');
  io.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + '])); portfolioHistory.push({ ts: 1769999000000, value: 191500 }); saveHistory(); save("price-refresh");'); await io.flush();
  const ibr = tab('in-B-recarga').boot(B, 'ok-row');
  ok('FB3.0 la serie que escribió la antigua de A no es legible para B (no entra en su memoria, que es lo que sube el flush)', !HAS_V2 || (ibr.run('typeof _aurixGateUnreadable === "function" && _aurixGateUnreadable("portfolio_history")') === true &&
    !hasAny(ibr.run('JSON.stringify(portfolioHistory)'), ['191500'])));
  REQ.length = 0;
  ibr.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw()); save("price-refresh");'); await ibr.flush();
  ok('FB3.1 B no es «navegador de una sola cuenta» y no adopta nada de A', !HAS_V2 || (ibr.run('typeof _aurixDeviceSingle === "function" ? _aurixDeviceSingle(' + JSON.stringify(B) + ') : false') === false &&
    !hasAny(ibr.run('JSON.stringify(assets) + JSON.stringify(portfolioHistory) + JSON.stringify(_aurixLoadCapitalFlowsRaw())'), A_ALL.concat(['191500'])) && leakToB().length === 0));

  console.log('\nFB4 · navegador compartido: la copia propia de A (Workspace local) viaja con A al cambiar de cuenta');
  resetWorld(); setSession(A);
  const w4o = tab('fb4-oldA', 'old').boot(A); seedA(w4o); await w4o.flush();
  const w4n = tab('fb4-newA').boot(A, 'ok-row'); markShared(w4n, B);
  w4o.run('localStorage.setItem("aurix_ws_pinned_v1", JSON.stringify(["de-la-antigua"]));');
  w4n.run('localStorage.setItem("aurix_ws_pinned_v1", JSON.stringify(["mio-nuevo"]));');
  ok('FB4.1 lo propio se guarda aparte y se lee', w4n.run('localStorage.getItem("aurix_ws_pinned_v1")') === '["mio-nuevo"]' && MAP.get('aurix_ws_pinned_v1') === '["de-la-antigua"]');
  await signOutHere(w4n); setSession(B); const w4b = tab('fb4-B').boot(B, 'no-row');
  ok('FB4.2 B no ve nada de A', w4b.run('localStorage.getItem("aurix_ws_pinned_v1")') == null);
  await signOutHere(w4b); setSession(A); const w4a = tab('fb4-A-vuelve').boot(A, 'ok-row');
  ok('FB4.3 y A, al volver, recupera lo suyo', w4a.run('localStorage.getItem("aurix_ws_pinned_v1")') === '["mio-nuevo"]', w4a.run('localStorage.getItem("aurix_ws_pinned_v1")'));
  console.log('\nFB5 · f1: depósito sin red en la pestaña antigua (una cuenta); la nueva sólo recarga y hace pull');
  resetWorld(); setSession(A);
  TOASTS = 0;
  const f5o = tab('fb5-old', 'old').boot(A); seedA(f5o); await f5o.flush();
  DB.capital_flows[A] = { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } };
  const f5n = tab('fb5-new').boot(A, 'ok-row'); await f5n.run('_aurixCapitalFlowsPull()'); await f5n.flush();
  f5o.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
  const f5r = tab('fb5-recarga').boot(A, 'ok-row'); await f5r.run('_aurixCapitalFlowsPull()'); await f5r.flush();
  // RESIDUAL aceptado (atk8/f1): el depósito SIN RED de una pestaña antigua de la misma cuenta que se cierra antes de
  // subirlo queda local, sin perderse, sin subirse y visible como incompleto («Calculando…»). No es un caso verde.
  ok('FB5.1 (residual f1) no se pierde, no lo sube la nueva y el ledger queda incompleto', hasAny(lsJson('aurixCapitalFlows'), ['flow-a2']) && (!HAS_V2 || (!(DB.capital_flows[A] || {})['flow-a2'] && f5r.run('_aurixCapitalFlowsIncomplete') === true)));
  console.log('  · RESIDUAL f1 documentado: depósito sin red de una pestaña antigua cerrada antes de subirlo → local e incompleto');
  console.log('\nFB6 · el aviso (navegador compartido, ledger incompleto) sale una vez por sesión, no en cada carga');
  resetWorld(); setSession(B); TOASTS = 0;
  const f6b = tab('fb6-oldB', 'old').boot(B); f6b.run('_aurixSaveCapitalFlows(' + JSON.stringify([BFLOW]) + ');'); await f6b.flush();
  setSession(A);
  const f6a = tab('fb6-oldA', 'old').boot(A); seedA(f6a); f6a.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));'); await f6a.flush();
  const f61 = tab('fb6-p1', 'neu', 'fisica-1').boot(A, 'ok-row'); await f61.run('_aurixCapitalFlowsPull()'); await f61.flush();
  const f62 = tab('fb6-p2', 'neu', 'fisica-1').boot(A, 'ok-row'); await f62.run('_aurixCapitalFlowsPull()'); await f62.flush();
  const f63 = tab('fb6-p3', 'neu', 'fisica-1').boot(A, 'ok-row'); await f63.run('_aurixCapitalFlowsPull()'); await f63.flush();
  ok('FB6.1 tres cargas en la misma pestaña: ninguno en la primera, uno después y no más (una vez por sesión); ledger incompleto en todas', !HAS_V2 || (TOASTS === 1 && f61.run('_aurixUnattributedShown') === false && f63.run('_aurixCapitalFlowsIncomplete') === true), 'toasts=' + TOASTS);

  // ═══ v7 · revisión de 6e9b31bf ═══
  console.log('\nFB7 · b2: el hueco «sin dueño» que ya existía no se pisa al cambiar de cuenta');
  resetWorld(); setSession(A);
  const K7 = 'aurix_ws_tool_state_v1';
  const b7 = tab('fb7-A').boot(A, 'ok-row'); await b7.flush();
  const slot7 = K7 + '__parked_' + b7.run('_aurixParkedOwnerTag("\\u0000sin-dueño")');
  MAP.set(slot7, JSON.stringify({ diario: { ops: [{ id: 'OLD-unattributed' }] } }));
  markShared(b7, 'user-C');
  tab('fb7-oldA', 'old').boot(A).run('localStorage.setItem("' + K7 + '", JSON.stringify({ diario: { ops: [{ id: "MAIN-X" }] } }));');
  b7.run('localStorage.setItem("' + K7 + '", JSON.stringify({ diario: { ops: [{ id: "V6-OWN" }] } }));');
  await signOutHere(b7); setSession(B); tab('fb7-B').boot(B, 'ok-row');
  const all7 = Array.from(MAP.values()).join('|');
  ok('FB7.1 lo que había en el hueco sin dueño, lo de la antigua y lo propio siguen en algún sitio', all7.indexOf('OLD-unattributed') >= 0 && all7.indexOf('MAIN-X') >= 0 && all7.indexOf('V6-OWN') >= 0);
  ok('FB7.2 y lo de la antigua (sin huella, navegador compartido) no queda aparcado bajo A', !hasAny(parkedUnder(b7, A), ['MAIN-X']));
  setSession(A); const b7a = tab('fb7-A-vuelve').boot(A, 'ok-row');
  ok('FB7.3 A, al volver, lee lo suyo', (b7a.run('localStorage.getItem("' + K7 + '")') || '').indexOf('V6-OWN') >= 0, b7a.run('localStorage.getItem("' + K7 + '")'));

  console.log('\nFB8 · la cuarentena no cabe: lo no atribuible se queda donde está y NO se aparca bajo el que sale');
  resetWorld(); setSession(A);
  const b8 = tab('fb8-A').boot(A, 'ok-row'); await b8.flush(); markShared(b8, 'user-C');
  tab('fb8-oldA', 'old').boot(A).run('localStorage.setItem("' + K7 + '", JSON.stringify({ big: "' + 'x'.repeat(2000) + '" }));');
  b8.run('localStorage.setItem("' + K7 + '", JSON.stringify({ mine: 1 }));');
  await signOutHere(b8); setSession(B);
  unq = quota(500);
  tab('fb8-B').boot(B, 'ok-row'); unq();
  ok('FB8.1 sin sitio para la cuarentena: la clave ajena sigue viva y nada de ella queda aparcado bajo A', (MAP.get(K7) || '').indexOf('xxxx') >= 0 && !hasAny(parkedUnder(b8, A), ['xxxx']));
  setSession(A); const b8a = tab('fb8-A-vuelve').boot(A, 'ok-row');
  ok('FB8.2 y la copia propia de A sigue intacta', b8a.run('localStorage.getItem("' + K7 + '")') === '{"mine":1}', b8a.run('localStorage.getItem("' + K7 + '")'));

  console.log('\nFB9 · a2: el registro no pierde una cuenta vista aunque el almacén esté lleno en el primer arranque');
  for (const H of [0, 20]) {
    resetWorld(); setSession(A);
    const a9 = tab('fb9-oldA-' + H, 'old').boot(A); a9.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset"); portfolioHistory = ' + JSON.stringify(AHIST) + '; saveHistory();'); await a9.flush();
    mapSet('main-A', 'aurix_chart_cache', 'x'.repeat(300));   // caché regenerable que se puede sacrificar por el registro
    setSession(B);
    unq = quota(H);
    tab('fb9-B-' + H).boot(B, 'ok-row'); unq();
    a9.run('portfolioHistory.push({ ts: 1761000000000, value: 195555 }); saveHistory(); _aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
    const r9 = tab('fb9-B-r-' + H).boot(B, 'ok-row'); REQ.length = 0;
    r9.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(BFLOW) + '])); _aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await r9.flush();
    ok('FB9.' + H + ' H=' + H + ': tras recargar el navegador sigue siendo compartido y B no adopta nada de A', !HAS_V2 || (r9.run('typeof _aurixDeviceSingle === "function" ? _aurixDeviceSingle(' + JSON.stringify(B) + ') : false') === false &&
      !hasAny(r9.run('JSON.stringify(portfolioHistory) + JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['195555', 'flow-a2']) && leakToB().length === 0));
  }

  console.log('\nFB10 · d3: historial grande con la cuota real y una pestaña antigua de la misma cuenta');
  for (const N of [40000, 70000]) {
    resetWorld(); setSession(A);
    const o10 = tab('fb10-old-' + N, 'old').boot(A); seedA(o10);
    o10.run('portfolioHistory = Array.from({length:' + N + '}, (_, i) => ({ ts: 1730000000000 + i * 300000, value: 190000 + (i % 997) + 0.123456 })); saveHistory();'); await o10.flush();
    const total10 = () => { let n = 0; MAP.forEach((v, k) => { n += k.length + v.length; }); return n; };
    const oset = Map.prototype.set; MAP.set = function (k, v) { const prev = this.has(k) ? (k.length + this.get(k).length) : 0; if (total10() - prev + k.length + String(v).length > 5242880) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return oset.call(this, k, v); };
    const n10 = tab('fb10-new-' + N).boot(A, 'ok-row');
    o10.run('portfolioHistory.push({ ts: 1730000000000 + ' + N + ' * 300000, value: 200001 }); saveHistory();');
    let thrown = 0; for (let j = 1; j <= 3; j++) { try { n10.run('portfolioHistory.push({ ts: 1730000000000 + (' + N + ' + ' + j + ') * 300000, value: 210000 + ' + j + ' }); saveHistory();'); } catch (_) { thrown++; } }
    const ownBig = Array.from(MAP.keys()).filter(k => k.indexOf('aurix_own__') === 0).some(k => MAP.get(k).length > 100000);
    MAP.set = oset;
    const last10 = tab('fb10-r-' + N).boot(A, 'ok-row').run('portfolioHistory.slice(-4).map(p => p.value).join(",")');
    const mem10 = n10.run('portfolioHistory.slice(-3).map(p => p.value).join(",")');
    // v8: lo de la antigua (sin huella, posterior al sello) no se adopta ni se pisa; lo propio va a su copia. Si cabe,
    // sobrevive a la recarga; si no cabe, no se lanza y sigue en memoria (el flush lo sube al servidor).
    ok('FB10.' + N + ' cero snapshots propios perdidos: saveHistory no lanza, la memoria los tiene' + (N <= 40000 ? ' y la recarga también' : ''),
      thrown === 0 && mem10 === '210001,210002,210003' && (N > 40000 || /210001,210002,210003$/.test(last10)), 'memoria=' + mem10 + ' recarga=' + last10 + ' · lanzó=' + thrown);
  }

  console.log('\nFB11 · A→B→A con la pestaña antigua de A viva: lo que escribe en la sesión de B no se aparca como de B');
  resetWorld(); setSession(A);
  const e11 = tab('fb11-A').boot(A, 'ok-row'); e11.run('localStorage.setItem("aurix_ws_pinned_v1", JSON.stringify(["de-A"]));');
  const o11 = tab('fb11-oldA', 'old').boot(A);
  await signOutHere(e11); setSession(B);
  const b11 = tab('fb11-B').boot(B, 'ok-row'); b11.run('localStorage.setItem("aurix_ws_pinned_v1", JSON.stringify(["de-B"]));');
  o11.run('localStorage.setItem("aurix_ws_pinned_v1", JSON.stringify(["antigua-de-A"]));');   // la antigua escribe en la sesión de B
  await signOutHere(b11); setSession(A); const a11 = tab('fb11-A-vuelve').boot(A, 'ok-row');
  ok('FB11.1 lo escrito por la antigua de A no queda aparcado bajo B', !hasAny(parkedUnder(a11, B), ['antigua-de-A']) && Array.from(MAP.values()).some(v => v.indexOf('antigua-de-A') >= 0));

  console.log('\nFB12 · almacén lleno sin otra pestaña: saveHistory no lanza y la serie sigue en memoria');
  resetWorld(); setSession(A);
  const q12 = tab('fb12-A').boot(A, 'ok-row'); seedA(q12); await q12.flush();
  unq = quota(0); let thr12 = false;
  try { q12.run('portfolioHistory.push({ ts: 1769999990000, value: 1234 }); saveHistory();'); } catch (_) { thr12 = true; }
  unq();
  ok('FB12.1 no lanza y la memoria conserva el punto', !thr12 && q12.run('portfolioHistory.some(p => p.value === 1234)'));

  console.log('\nFB13 · un hueco aparcado con otro formato no se pisa al aparcar elementos de su dueño');
  resetWorld(); setSession(A);
  const c13 = tab('fb13-A').boot(A, 'ok-row'); markShared(c13, 'user-C');
  const tagC = c13.run('_aurixParkedOwnerTag("user-C")');
  MAP.set('aurixCapitalFlows__parked_' + tagC, '{"corrupto":1}');
  mapSet('otra', 'aurixCapitalFlows', JSON.stringify([Object.assign({}, AFLOW, { uid: A }), Object.assign({}, flow('flow-c', 9), { uid: 'user-C' })]));
  await signOutHere(c13); setSession(B); tab('fb13-B').boot(B, 'ok-row');
  ok('FB13.1 el contenido previo del hueco sigue ahí y el flujo de C no se pierde', Array.from(MAP.values()).some(v => v.indexOf('corrupto') >= 0) && Array.from(MAP.values()).some(v => v.indexOf('flow-c') >= 0));

  console.log('\nFB14 · o1: la copia propia de B (trabajo local) sobrevive a un cambio A→B que aparca lo de A');
  resetWorld(); setSession(B);
  const K14 = 'aurix_ws_planning_v1';
  const b14 = tab('fb14-B').boot(B, 'ok-row'); markShared(b14, A);
  mapSet('antigua', K14, JSON.stringify({ plan: 'de una antigua' }));
  b14.run('localStorage.setItem("' + K14 + '", JSON.stringify({ plan: "plan de B" }));');
  await signOutHere(b14); setSession(A);
  const a14 = tab('fb14-A').boot(A, 'ok-row'); a14.run('localStorage.setItem("' + K14 + '", JSON.stringify({ plan: "plan de A" }));');
  await signOutHere(a14); setSession(B);
  ok('FB14.1 B vuelve y lee su plan', (tab('fb14-B2').boot(B, 'ok-row').run('localStorage.getItem("' + K14 + '")') || '').indexOf('plan de B') >= 0);

  console.log('\nFB15 · e1: el cofre de cuarentena no se desaloja por el tope de aparcados');
  resetWorld(); setSession(A);
  const a15 = tab('fb15-A').boot(A, 'ok-row'); markShared(a15, 'user-C');
  mapSet('antigua', 'aurixCapitalFlows', JSON.stringify([Object.assign({}, AFLOW, { uid: A }), flow('flow-UNOWNED', 4242)]));
  MAP.set('aurix_alien_seen_v1', A);
  await signOutHere(a15); setSession(B);
  const b15 = tab('fb15-B').boot(B, 'ok-row');
  const tagC15 = b15.run('_aurixParkedOwnerTag("user-C")');
  for (let i = 0; i < 29; i++) MAP.set('aurix_ws2_c' + String(i).padStart(2, '0') + '__parked_' + tagC15, '{"c":' + i + '}');
  bWorks(b15); await b15.flush(); await signOutHere(b15); setSession(A); tab('fb15-A2').boot(A, 'ok-row');
  ok('FB15.1 el depósito en cuarentena sigue en el navegador tras desalojar aparcados', Array.from(MAP.values()).some(v => v.indexOf('flow-UNOWNED') >= 0));

  console.log('\nFB16 · h1: una copia DELTA no se devuelve como serie entera si falta la compartida');
  resetWorld(); setSession(A);
  const t16 = tab('fb16-A1').boot(A, 'ok-row'); const H16 = []; for (let i = 0; i < 50; i++) H16.push({ ts: 1760000000000 + i * 900000, value: 190000 + i });
  t16.run('portfolioHistory = ' + JSON.stringify(H16) + '; saveHistory();');
  const u16 = tab('fb16-A2').boot(A, 'ok-row');   // otra pestaña NUEVA de la misma cuenta (lo compartido es legible)
  u16.run('portfolioHistory.push({ ts: 1769000000000, value: 201000 }); saveHistory();');
  t16.run('portfolioHistory.push({ ts: 1769000900000, value: 202000 }); saveHistory();');   // t16 entra en la vía delta
  ok('FB16.0 (se usa la vía delta) y lo compartido es la UNIÓN de las dos pestañas', !HAS_V2 || (Array.from(MAP.keys()).some(k => k.indexOf('aurix_own__') === 0 && MAP.get(k).indexOf('__aurixDelta') >= 0) &&
    hasAny(lsJson('portfolio_history'), ['201000']) && hasAny(lsJson('portfolio_history'), ['202000'])));
  u16.run('portfolioHistory.push({ ts: 1769001800000, value: 203000 }); saveHistory();');   // la otra pisa lo compartido (su memoria no tiene 202000)
  ok('FB16.0b al recargar, lo propio sigue por la unión con el delta', !HAS_V2 || hasAny(tab('fb16-A2b').boot(A, 'ok-row').run('JSON.stringify(portfolioHistory)'), ['202000']));
  // si la unión no cabe en lo compartido, basta la copia propia (delta) y la lectura la une
  { const big = tab('fb16-A4').boot(A, 'ok-row'); big.run('portfolioHistory.push({ ts: 1769002700000, value: 204000 }); saveHistory();');   // otro escritor más
    const totalX = () => { let n = 0; MAP.forEach((v, k) => { n += k.length + v.length; }); return n; };
    const lim = totalX() + 400, os = Map.prototype.set;
    MAP.set = function (k, v) { if (k === 'portfolio_history' || k === 'aurix_fp__portfolio_history') { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } const prev = this.has(k) ? (k.length + this.get(k).length) : 0; if (totalX() - prev + k.length + String(v).length > lim) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return os.call(this, k, v); };
    try { t16.run('portfolioHistory.push({ ts: 1769003600000, value: 205000 }); saveHistory();'); } catch (_) {}
    MAP.set = os;
    ok('FB16.0c sin sitio para la unión, el punto propio queda en la copia propia y se lee al recargar', !HAS_V2 || hasAny(tab('fb16-A5').boot(A, 'ok-row').run('JSON.stringify(portfolioHistory)'), ['205000'])); }
  MAP.delete('portfolio_history');   // purga en crudo desde otra pestaña
  const r16 = tab('fb16-A3').boot(A, 'ok-row');
  ok('FB16.1 sin la compartida, el delta no pasa por serie completa (se completa con el pull)', r16.run('(loadHistory() || []).length') === 0, 'lee ' + r16.run('(loadHistory() || []).length'));

  console.log('\nFB18 · el cofre tiene su propio tope: lo que no cabe se queda donde está (y no se aparca bajo el que sale)');
  resetWorld(); setSession(A);
  const a18 = tab('fb18-A').boot(A, 'ok-row'); markShared(a18, 'user-C');
  tab('fb18-old', 'old').boot(A).run('localStorage.setItem("aurix_ws_tool_state_v1", JSON.stringify({ big: "' + 'z'.repeat(600 * 1024) + '" }));');
  await signOutHere(a18); setSession(B); tab('fb18-B').boot(B, 'ok-row');
  ok('FB18.1 600 KB ajenos: ni al cofre ni bajo A; siguen en su clave', (MAP.get('aurix_ws_tool_state_v1') || '').length > 600000 && !hasAny(parkedUnder(a18, A), ['zzzz']) &&
    !Array.from(MAP.keys()).some(k => k.indexOf('aurix_ws_tool_state_v1__parked_') === 0 && MAP.get(k).length > 600000));

  console.log('\nFB17 · c1: la vía delta se abandona en cuanto deja de haber otro escritor');
  resetWorld(); setSession(A);
  const t17 = tab('fb17-A1').boot(A, 'ok-row'); t17.run('portfolioHistory = ' + JSON.stringify(H16) + '; saveHistory();');
  tab('fb17-A2').boot(A, 'ok-row').run('portfolioHistory.push({ ts: 1769000000000, value: 1 }); saveHistory();');
  t17.run('portfolioHistory.push({ ts: 1769000900000, value: 2 }); saveHistory();');
  t17.run('portfolioHistory.push({ ts: 1769001800000, value: 3 }); saveHistory();');
  ok('FB17.1 en la escritura siguiente sin escritor ajeno sale de la vía delta y retira la copia', !HAS_V2 || (t17.run('typeof _aurixSeriesDelta !== "undefined" && !_aurixSeriesDelta.portfolio_history') && !Array.from(MAP.keys()).some(k => k.indexOf('aurix_own__') === 0)));

  console.log('\nA1 · (documentado) la antigua de A escribe ANTES del primer arranque con contención de B, sin dejar rastro');
  // Lo escrito antes del primer sello v2 es LEGADO y se adopta por procedencia (C1). Sin ningún rastro de A (ni sello,
  // ni hueco, ni diario), este estado es idéntico, clave a clave, al de C1 (un depósito propio hecho sin red). No es
  // un caso verde: ver el informe.
  {
    resetWorld(); setSession(A);
    const p1o = tab('a1-oldA', 'old').boot(A); p1o.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset");'); await p1o.flush();
    setSession(B); const p1m = tab('a1-mainB', 'old').boot(B); p1m.run('assets.push(' + CASH_B + '); save();'); await p1m.flush();
    p1o.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
    const p1n = tab('a1-newB').boot(B, 'ok-row');
    console.log('  · RESIDUAL a1: B adopta el flujo de A escrito antes de su primer sello = ' + hasAny(p1n.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-a2']) + ' (documentado, no verde)');
  }

  console.log('\nFB21 · s1: la unión con otra pestaña nueva no se deshace en la escritura siguiente');
  resetWorld(); setSession(A);
  { const o21 = tab('fb21-old', 'old').boot(A); seedA(o21); await o21.flush(); }
  const X21 = tab('fb21-X').boot(A, 'ok-row'), Y21 = tab('fb21-Y').boot(A, 'ok-row');
  Y21.run('portfolioHistory.push({ ts: 1762000000000, value: 111 }); saveHistory();');
  X21.run('portfolioHistory.push({ ts: 1762000300000, value: 222 }); saveHistory();');
  X21.run('portfolioHistory.push({ ts: 1762000600000, value: 333 }); saveHistory();');
  ok('FB21.1 el punto de la otra pestaña sigue en lo compartido, en la memoria y al recargar', (lsJson('portfolio_history') || []).some(p => p.value === 111) &&
    X21.run('portfolioHistory.some(p => p.value === 111)') && tab('fb21-R').boot(A, 'ok-row').run('portfolioHistory.some(p => p.value === 111)'));

  console.log('\nFB22 · r3: el aviso, una vez por sesión de inicio (no por pestaña) y sólo tras agotar los reintentos');
  resetWorld(); setSession(B); TOASTS = 0;
  { const bb = tab('fb22-oldB', 'old').boot(B); bb.run('_aurixSaveCapitalFlows(' + JSON.stringify([BFLOW]) + ');'); await bb.flush(); }
  setSession(A);
  { const aa = tab('fb22-oldA', 'old').boot(A); seedA(aa); aa.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));'); await aa.flush(); }
  for (let i = 1; i <= 4; i++) { const t22 = tab('fb22-' + i, 'neu', i <= 2 ? 'S1' : 'S2').boot(A, 'ok-row'); await t22.run('_aurixCapitalFlowsPull()'); await t22.flush(); }
  ok('FB22.1 cuatro cargas en dos pestañas de la misma sesión: un solo aviso', !HAS_V2 || TOASTS === 1, 'avisos=' + TOASTS);

  console.log('\nSU1 · sameUserOldTabHistory con el servidor: la nueva no pisa lo que la vieja subió');
  async function suServer(N) {
    resetWorld(); setSession(A); DB.rows = {};
    const o = tab('su-old-' + N, 'old').boot(A); seedA(o);
    if (N) o.run('portfolioHistory = Array.from({length:' + N + '}, (_, i) => ({ ts: 1700000000000 + i * 60000, value: 190000 + (i % 997) })); saveHistory();');
    await o.flush();
    const n = tab('su-new-' + N).boot(A, 'ok-row');
    const mem = tb => tb.run('JSON.stringify(portfolioHistory)');
    const flushOld = () => { DB.rows[A] = Object.assign(DB.rows[A] || {}, { portfolio_history: JSON.parse(mem(o)) }); };   // el flush de main (misma cuenta: aceptado)
    const flushNew = async () => { await n.run('typeof _aurixUnionRemoteSeriesBeforeFlush === "function" ? _aurixUnionRemoteSeriesBeforeFlush() : null'); DB.rows[A] = Object.assign(DB.rows[A] || {}, { portfolio_history: JSON.parse(mem(n)) }); };
    o.run('for (let i = 0; i < 5; i++) portfolioHistory.push({ ts: 1762000000000 + i * 1000, value: 11111 }); saveHistory();'); flushOld();
    n.run('for (let i = 0; i < 5; i++) portfolioHistory.push({ ts: 1763000000000 + i * 1000, value: 22222 }); saveHistory();'); await flushNew();
    o.run('for (let i = 0; i < 5; i++) portfolioHistory.push({ ts: 1764000000000 + i * 1000, value: 33333 }); saveHistory();'); flushOld();
    n.run('for (let i = 0; i < 5; i++) portfolioHistory.push({ ts: 1765000000000 + i * 1000, value: 44444 }); saveHistory();'); await flushNew();
    const srv = (DB.rows[A].portfolio_history || []).map(p => p.value);
    const cnt = v => srv.filter(x => x === v).length;
    return { srv: [11111, 22222, 33333, 44444].map(cnt), local: n.run('[11111,22222,33333,44444].map(v => portfolioHistory.filter(p => p.value === v).length)') };
  }
  for (const N of [0, 50000]) {
    const r = await suServer(N);
    ok('SU1.' + (N ? 'big' : '1') + ' ' + (N ? '50.000 puntos: ' : '') + 'cero puntos perdidos de la vieja y de la nueva en el servidor y en la memoria de la nueva (tras su flush)',
      !HAS_V2 || (r.srv.every(x => x === 5) && r.local.every(x => x === 5)), 'servidor=' + JSON.stringify(r.srv) + ' nueva=' + JSON.stringify(r.local));
  }

  console.log('\nSU3 · sameUserMixedEdit: la vieja hace un depósito (lo sube ella) y se cierra; la nueva lo confirma sin recargar');
  resetWorld(); setSession(A); TOASTS = 0;
  const so3 = tab('su3-old', 'old').boot(A); seedA(so3); await so3.flush();
  DB.capital_flows[A] = { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } };
  const sn3 = tab('su3-new').boot(A, 'ok-row'); await sn3.run('_aurixCapitalFlowsPull()'); await sn3.flush(); deliver(sn3);
  so3.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + '])); _aurixCapitalFlowsPush([' + JSON.stringify(AFLOW2) + ']);'); await so3.flush();
  TABS.splice(TABS.indexOf(so3), 1);
  deliver(sn3); await sn3.flush();   // evento storage sobre aurixCapitalFlows ⇒ la nueva repite el pull
  ok('SU3.1 sin recargar: el depósito queda confirmado, el ledger completo y sin aviso', !HAS_V2 || (sn3.run('_aurixLoadCapitalFlowsLive().some(f => f.id === "flow-a2")') && sn3.run('_aurixCapitalFlowsIncomplete') === false && TOASTS === 0),
    'incompleto=' + sn3.run('_aurixCapitalFlowsIncomplete') + ' avisos=' + TOASTS);

  console.log('\nSU3b · la subida de la vieja llega DESPUÉS del pull de la nueva (sin evento): la confirma un reintento');
  resetWorld(); setSession(A); TOASTS = 0;
  const so3b = tab('su3b-old', 'old').boot(A); seedA(so3b); await so3b.flush();
  DB.capital_flows[A] = { 'flow-a': { flow_id: 'flow-a', ts: new Date(AFLOW.ts).toISOString(), kind: 'deposit', amount: 5000, currency: 'USD', amount_usd: 5000, revision: 1 } };
  const sn3b = tab('su3b-new').boot(A, 'ok-row'); await sn3b.run('_aurixCapitalFlowsPull()'); await sn3b.flush();
  so3b.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
  await sn3b.run('_aurixCapitalFlowsPull()');                     // todavía no está en el servidor: queda un reintento programado
  so3b.run('_aurixCapitalFlowsPush([' + JSON.stringify(AFLOW2) + ']);'); await so3b.flush();
  await sn3b.flush();
  ok('SU3b.1 el reintento del pull lo confirma sin recargar y sin aviso', !HAS_V2 || (sn3b.run('_aurixCapitalFlowsIncomplete') === false && TOASTS === 0), 'incompleto=' + sn3b.run('_aurixCapitalFlowsIncomplete'));

  console.log('\nLA · legacyAfterAB: el aviso se aplaza a la carga siguiente y sale una vez');
  resetWorld(); setSession(A); TOASTS = 0;
  const laOld = tab('la-oldA', 'old').boot(A); seedA(laOld); await laOld.flush();
  await signOutHere(tab('la-out', 'old').boot(A)); setSession(B);
  { const lb0 = tab('la-B0').boot(B, 'no-row'); await lb0.flush(); }
  laOld.run('_aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(flow('flow-legado', 77)) + ']));');   // la antigua de A escribe tras el sello de B
  const lb1 = tab('la-B1', 'neu', 'LS').boot(B, 'ok-row'); await lb1.run('_aurixCapitalFlowsPull()'); await lb1.flush();
  const laT1 = TOASTS;
  const lb2 = tab('la-B2', 'neu', 'LS').boot(B, 'ok-row'); await lb2.run('_aurixCapitalFlowsPull()');
  ok('LA.0 mientras queden reintentos (la confirmación aún es posible), no hay aviso', !HAS_V2 || lb2.run('_aurixUnattributedShown') === false);
  await lb2.flush();
  ok('LA.1 primera carga sin aviso; en la segunda, un aviso; B no ve, no borra ni sube lo legado', !HAS_V2 || (laT1 === 0 && TOASTS === 1 && !hasAny(lb2.run('JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['flow-legado']) &&
    Array.from(MAP.values()).some(v => v.indexOf('flow-legado') >= 0) && !REQ.some(r => r.accepted && r.ids.indexOf('flow-legado') >= 0)), 'avisos=' + laT1 + '/' + TOASTS);

  console.log('\nR1 · (residual documentado) Free con una pestaña vieja de la MISMA cuenta que edita el Workspace tras el sello');
  // Lo editado en la vieja se conserva en disco (no se pierde) pero la nueva no lo ve: es el precio de fallar cerrado
  // frente a a4 y k5 (en un navegador sin rastros no se distingue de la escritura de OTRA cuenta). No es un caso verde.
  {
    resetWorld(); setSession(A);
    const r1o = tab('r1-old', 'old').boot(A); seedA(r1o); await r1o.flush();
    tab('r1-new').boot(A, 'ok-row');
    r1o.run('localStorage.setItem("aurix_ws_planning_v1", JSON.stringify({ plan: "jubilación" }));');
    const r1r = tab('r1-recarga').boot(A, 'ok-row');
    console.log('  · RESIDUAL r1: en disco=' + ((MAP.get('aurix_ws_planning_v1') || '').indexOf('jubilación') >= 0) + ' · visible en la nueva=' + (r1r.run('localStorage.getItem("aurix_ws_planning_v1")') != null));
  }

  console.log('\nA4 · B entra con la versión ANTERIOR mientras A (antigua) sigue viva, y después llega la nueva');
  // v8: lo que la antigua de A escribe DESPUÉS del primer sello de B no se adopta ni se sube: sólo se vería si el pull lo
  // confirmara en la cuenta de B, y la antigua de A no puede ponerlo allí (sube con su user_id ⇒ RLS lo rechaza).
  for (const withTrace of [false, true]) {
    resetWorld(); setSession(A);
    const r4o = tab('a4-oldA-' + withTrace, 'old').boot(A); r4o.run('assets = ' + JSON.stringify(A_ASSETS) + '; save("add-asset"); portfolioHistory = ' + JSON.stringify(AHIST) + '; saveHistory();'); await r4o.flush();
    setSession(B);
    const r4m = tab('a4-mainB-' + withTrace, 'old').boot(B); r4m.run('assets.push(' + CASH_B + '); save();'); await r4m.flush();
    tab('a4-newB-' + withTrace).boot(B, 'ok-row');
    r4o.run('portfolioHistory.push({ ts: 1761000000000, value: 195555 }); saveHistory(); _aurixSaveCapitalFlows(_aurixLoadCapitalFlowsRaw().concat([' + JSON.stringify(AFLOW2) + ']));');
    const r4r = tab('a4-newB-r-' + withTrace).boot(B, 'ok-row'); REQ.length = 0;
    r4r.run('_aurixCapitalFlowsPush(_aurixLoadCapitalFlowsRaw());'); await r4r.flush();
    const adopted = hasAny(r4r.run('JSON.stringify(portfolioHistory) + JSON.stringify(_aurixLoadCapitalFlowsRaw())'), ['195555', 'flow-a2']);
    ok('A4.' + (withTrace ? 2 : 1) + ' B no adopta ni sube nada de lo que la antigua de A escribe tras el sello', !HAS_V2 || (!adopted && leakToB().length === 0));
  }

  // ═══ S12 · preferencias y pago ═══
  console.log('\nS12 · preferencias sin dueño y llamadas con el token compartido');
  resetWorld(); setSession(A);
  const pr = tab('s12-A').boot(A); markShared(pr, B);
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
  //  · (v4) filtros de la SUBIDA de flujos (dueño en el almacén) y de Workspace (sin uid): con el sello v2 lo sin
  //    dueño ya no se lee nunca y lo heredado de un dispositivo limpio se estampó al sellar, así que a la subida sólo
  //    llega lo propio; son la barrera donde el envoltorio no está. Igual la regla «lo ambiguo de antes no se estampa al
  //    reescribir»: el llamador no puede traer lo que no ha leído (el pull lo confirma aparte).
  //  · (v4) retirar la evidencia al cambiar de cuenta: sólo decide en qué hueco (el del que sale o el «sin dueño")
  //    queda algo que en ambos casos sigue sin leerse hasta que el servidor lo confirme.
  //  · (v5) comprobar la escritura de la confirmación del pull: si falla, lo confirmado sigue sin dueño y la regla
  //    «lo sin dueño deja el ledger incompleto» ya lo marca (V5.1c muere si se quitan las dos).
  //  · (v6) registro de procedencia: la identidad al arrancar, la sesión compartida y el sello propio lo alimentan las
  //    tres con la misma cuenta (se cubren entre sí: W4+W8+W9 muere); «sin sello propio ⇒ no heredable» lo
  //    cubre también la marca '?' de datos sin sello (M07+W7 muere); la adopción en la confirmación del pull y en la
  //    subida se cubren entre sí (W15+W16 muere); sin sello v2, la subida ya admite lo legible (V1d).
  //  · (v7) el registro se persiste antes y después de la purga, liberando cachés regenerables si hace falta: cada
  //    paso cubre al otro (X1+X3 y X2+X3 mueren; por separado, la purga ya deja sitio).
  //  · (v8) el delta de una serie tiene un formato que ningún lector toma por serie (`{"__aurixDelta":…}`), así que
  //    devolverlo sin la compartida (Y9) no cambia lo leído; el cofre fuera del presupuesto (Y6) sólo importa si además
  //    se pudiera desalojar (Y6+Y7 muere); la copia propia de serie sin sitio no lanza y saveHistory tampoco (Y11+X10
  //    muere); «datos sin sello ⇒ ?» lo cubre también «sin sello propio no se hereda» (M07+W7 muere); comprobar la
  //    escritura de la confirmación lo cubre «lo sin dueño deja el ledger incompleto» (V1b+V2 muere); el registro lo
  //    alimentan además del arranque, la sesión y el sello, el recorrido de rastros (W4+W8+W9 sobrevive por eso).
  //  · la comprobación del sid y la de la sesión compartida en onAuthStateChange se cubren la una a la otra
  //    (S6.1 y S6.3 matan la combinación; cada una sola la cubre la otra).

  console.log('\n' + pass + ' ok · ' + fail + ' fallos');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERROR DEL HARNESS', e); process.exit(2); });
