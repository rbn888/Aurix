'use strict';
// AURIX-RESET-WORKSPACE-harness — v884
// CONTRATO: resetear la cuenta vacía también Workspace. En el servidor, cada documento VIVO recibe una
// lápida (revisión +1, cuerpo vaciado, deleted_at) — nunca un DELETE —; si el servidor falla, el reset
// se para antes de tocar nada. En local se borran los documentos, preferencias y estados de herramienta
// de ESTA cuenta, sin tocar el flujo de capital ni lo aparcado de otras cuentas.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
function constSrc(n) { const i = app.indexOf('const ' + n + ' ='); if (i < 0) throw new Error('missing ' + n); return app.slice(i, app.indexOf(';\n', i) + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
function mkLS(init) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: i => Array.from(m.keys())[i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}
function mkSupa(opts) {
  const log = { upserts: [], deletes: 0 };
  const api = { from(t) {
    const q = { _t: t, select() { return q; }, eq() { return q; }, is() { return q; },
      then(res) { return Promise.resolve(opts.readErr ? { data: null, error: opts.readErr } : { data: opts.rows, error: null }).then(res); },
      upsert(rows) { log.upserts.push(rows); return Promise.resolve({ error: opts.writeErr || null }); },
      delete() { log.deletes++; return q; } };
    return q; } };
  return { api, log };
}
const keysArr = app.slice(app.indexOf('const USER_SCOPED_WORK_KEYS = ['), app.indexOf('];', app.indexOf('const USER_SCOPED_WORK_KEYS = [')) + 2);
const base = [constSrc('_WS_DOC_TABLE'), keysArr, constSrc('USER_SCOPED_WORK_PREFIXES'), constSrc('_AURIX_PARKED_SUFFIX'),
  'const _wsDocSync = Object.create(null); const _wsDocTimers = Object.create(null); var _wsToolInputs, _wsToolEditId, _wsToolDirty, _wsToolFromDefaults, _wsJrnDraft, _wsJrnEditId, _wsReDraft, _wsReEditId, _wsReDetailId, _wsRecvDraft, _wsRecvEditId, _wsApDraft, _wsApEditId, _wsgWorking, _wsgDirty, _ws4Draft, _ws4ActiveId, _wsbEditId, _wshView;', fnSrc('_wsDocErrPermanent'), 'async ' + fnSrc('_aurixResetWorkspaceRemote'), fnSrc('_aurixResetWorkspaceLocal')].join('\n');
function ctx(supa, ls) {
  const cx = { console: { warn() {}, log() {} }, Date, Number, String, Array, Object, Promise, JSON, Math, clearTimeout,
    supabaseClient: supa ? supa.api : null, currentUser: { id: 'u1' }, localStorage: ls || mkLS({}) };
  vm.createContext(cx); vm.runInContext(base, cx); return cx;
}
console.log('AURIX-RESET-WORKSPACE\n');
(async () => {
  {
    const s = mkSupa({ rows: [{ doc_id: 'p1', kind: 'ws_project', revision: 3, currency: 'USD' }, { doc_id: 'pref:aurix_ws_pinned_v1', kind: 'ws_pref', revision: 1700000000 }] });
    const r = await vm.runInContext('_aurixResetWorkspaceRemote()', ctx(s));
    const rows = s.log.upserts[0] || [];
    ok('1 · confirmado por el servidor → true', r === true);
    ok('2 · el documento recibe una lápida con revisión +1', rows.length === 2 && rows[0].revision === 4 && !!rows[0].deleted_at, JSON.stringify(rows.map(x => x.revision)));
    ok('3 · cuerpo vaciado (sin contenido del usuario)', Object.keys(rows[0].body).sort().join() === 'deletedAt,id,updatedAt' && rows[0].title === null);
    // Revisión de la revisión financiera: otro dispositivo IGNORA una lápida de preferencia, así que los
    // fijados viajan VIVOS con `[]` y una revisión más nueva que la de cualquier subida anterior.
    ok('3b · los fijados se suben vivos y VACÍOS, con revisión más nueva', rows[1].deleted_at === null && rows[1].body.key === 'aurix_ws_pinned_v1'
      && Array.isArray(rows[1].body.value) && rows[1].body.value.length === 0 && rows[1].revision >= Math.floor(Date.now() / 1000) && rows[1].revision > 1700000000, JSON.stringify(rows[1]));
    ok('4 · nunca un DELETE físico', s.log.deletes === 0);
    ok('5 · conserva la moneda de la fila', rows[0].currency === 'USD');
  }
  {
    const s = mkSupa({ rows: [] });
    ok('6 · sin documentos: true y sin escrituras', (await vm.runInContext('_aurixResetWorkspaceRemote()', ctx(s))) === true && s.log.upserts.length === 0);
  }
  {
    const s = mkSupa({ rows: [{ doc_id: 'p1', kind: 'ws_project', revision: 1 }], writeErr: { message: 'network' } });
    ok('7 · fallo al escribir → false (el reset se para)', (await vm.runInContext('_aurixResetWorkspaceRemote()', ctx(s))) === false);
    const s2 = mkSupa({ readErr: { message: 'fetch failed' } });
    ok('8 · fallo transitorio al leer → false', (await vm.runInContext('_aurixResetWorkspaceRemote()', ctx(s2))) === false);
    const s3 = mkSupa({ readErr: { message: 'PGRST205 relation does not exist' } });
    ok('9 · tabla inexistente → true (nada remoto que vaciar)', (await vm.runInContext('_aurixResetWorkspaceRemote()', ctx(s3))) === true);
  }
  {
    const ls = mkLS({ aurix_ws_projects_v1: '[1]', aurix_ws_goals_v1: '[1]', aurix_ws_pinned_v1: '[1]', aurix_ws_dash_tools_v1: '[1]',
      'aurix_ws2_tpl_budget': '{}', 'aurix_ws_prefrev_aurix_ws_pinned_v1': '1', aurixCapitalFlows: '[1]', aurixFlowLedgerRevision: '2',
      'aurix_ws_projects_v1__parked_abc': '[9]', aurix_lang: 'es' });
    vm.runInContext('_aurixResetWorkspaceLocal()', ctx(null, ls));
    const left = Array.from(ls._m.keys()).sort();
    ok('10 · borra documentos, fijados, accesos del Panel y estado de cada herramienta',
      !['aurix_ws_projects_v1', 'aurix_ws_goals_v1', 'aurix_ws_pinned_v1', 'aurix_ws_dash_tools_v1', 'aurix_ws2_tpl_budget', 'aurix_ws_prefrev_aurix_ws_pinned_v1'].some(k => ls._m.has(k)), left.join());
    ok('11 · NO toca el flujo de capital, lo aparcado de otra cuenta ni el idioma',
      ls._m.has('aurixCapitalFlows') && ls._m.has('aurixFlowLedgerRevision') && ls._m.has('aurix_ws_projects_v1__parked_abc') && ls._m.has('aurix_lang'), left.join());
  }
  const orch = fnSrc('performAtomicFreshStartReset');
  ok('12 · el orquestador vacía Workspace ANTES que la cartera y exige ambos', /const wsOk = await _aurixResetWorkspaceRemote\(\);\s*const remoteOk = wsOk && await _pushEmptyPortfolioToBackend\(\);/.test(orch));
  ok('13 · el borrado local corre dentro del reset local', /_aurixResetWorkspaceLocal\(\)/.test(fnSrc('performSafeReset')));
  ok('13b · también vacía la MEMORIA: subidas pendientes, herramienta abierta y borradores',
    (() => { const f = fnSrc('_aurixResetWorkspaceLocal'); return /clearTimeout\(_wsDocTimers\[k\]\)/.test(f) && /_wsToolInputs = null; _wsToolEditId = null;/.test(f)
      && /_wsgWorking = \{\}; _wsgDirty = \{\}; _ws4Draft = null;/.test(f) && /_wshView = 'home';/.test(f); })());
  ok('13c · si Workspace quedó vacío en el servidor y falló la cartera, lo local de Workspace se alinea',
    /if \(wsOk && !remoteOk\) \{ try \{ _aurixResetWorkspaceLocal\(\); \} catch \(_\) \{\} \}/.test(orch));
  ok('14 · la confirmación lo dice (es/en y marcado)', /resetItemWorkspace:\s*'Planes, plantillas y herramientas de Espacio'/.test(app) && /resetItemWorkspace:\s*'Workspace plans, templates and tools'/.test(app) && /data-i18n="resetItemWorkspace"/.test(idx));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();
