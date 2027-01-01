'use strict';
// ═══════════════════════════════════════════════════════════════════════════════════════════
// AURIX-APP-ACTION-harness — A100-01 §15 · «acción significativa» (`app_action`) para la métrica principal de
// Dirección. Se EJECUTA la función del bundle con el servidor simulado:
//   · como mucho un envío por cuenta y día de Madrid; la marca, sólo cuando el servidor confirma;
//   · sin cuenta no se envía; un fallo no marca (se reintenta); dos llamadas seguidas no envían dos veces;
//   · el paso no lleva importe, activo ni correo (la fila es sólo { step });
//   · lo emiten los guardados del USUARIO y abrir Intelligence/Workspace con un gesto; nunca las rutas automáticas.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path'), vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  → ' + x : '')); } };
function fnSource(name) {
  const i = app.indexOf('\nfunction ' + name + '(');
  if (i < 0) return null;
  let d = 0, s = false;
  for (let k = i + 1; k < app.length; k++) {
    if (app[k] === '{') { d++; s = true; } else if (app[k] === '}') { d--; if (s && !d) return app.slice(i + 1, k + 1); }
  }
  return null;
}
console.log('AURIX-APP-ACTION — acción significativa, ejecutada\n');
const re = /^const _AURIX_FUNNEL_REMOTE = (\/.*\/);$/m.exec(app);
ok('0.1 `app_action` está en la lista cerrada de pasos remotos', re && new RegExp(eval(re[1])).test('app_action'));
const src = ['_aurixMadridDay', '_aurixFunnelRemote', '_aurixAppAction'].map(fnSource);
ok('0.2 las funciones se extraen del bundle', src.every(Boolean));

function env() {
  const store = new Map(), rows = [];
  let mode = 'ok';
  const sb = {
    console, Date, JSON, Promise,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    supabaseClient: { from: t => ({ insert: row => { rows.push({ t, row }); return mode === 'ok' ? Promise.resolve({}) : Promise.resolve({ error: { message: 'x' } }); } }) },
    currentUser: { id: 'u1' },
  };
  vm.createContext(sb);
  vm.runInContext('var _aurixActiveUserId = "u1"; ' + re[0].replace(/^const /, 'var ') + '\nvar _aurixFunnelRemoteOff = false; var _aurixAppActionBusy = false;\n' + src.join('\n'), sb);
  return { sb, store, rows, setMode: m => { mode = m; }, run: c => vm.runInContext(c, sb) };
}
const tick = () => new Promise(r => setImmediate(r));

(async () => {
  console.log('\n1 — Uno al día, con la marca sólo si el servidor confirma:');
  {
    const e = env();
    e.run('_aurixAppAction()'); e.run('_aurixAppAction()');
    ok('1.1 dos llamadas seguidas (antes de la respuesta) envían UNA fila', e.rows.length === 1, e.rows.length);
    await tick(); await tick();
    const day = e.run('_aurixMadridDay(Date.now())');
    ok('1.2 confirmado ⇒ marca del día de Madrid', e.store.get('aurix_app_action_u1') === day);
    e.run('_aurixAppAction()'); await tick();
    ok('1.3 el mismo día no se repite', e.rows.length === 1);
    ok('1.4 la fila es sólo el paso: sin importe, activo ni correo', JSON.stringify(e.rows[0]) === '{"t":"funnel_events","row":{"step":"app_action"}}', JSON.stringify(e.rows[0]));
    e.store.set('aurix_app_action_u1', '2000-01-01'); e.run('_aurixAppAction()'); await tick();
    ok('1.5 otro día ⇒ otra fila', e.rows.length === 2);
  }
  {
    const e = env(); e.setMode('err');
    e.run('_aurixAppAction()'); await tick(); await tick();
    ok('1.6 si el servidor falla NO se marca (se reintenta en otra carga)', !e.store.has('aurix_app_action_u1') && e.rows.length === 1);
  }
  {
    const e = env(); e.run('_aurixActiveUserId = null; _aurixAppAction()'); await tick();
    ok('1.7 sin cuenta no se envía nada', e.rows.length === 0);
  }

  console.log('\n2 — Quién lo emite:');
  const hooks = [...app.matchAll(/typeof _aurixAppAction === 'function'\) _aurixAppAction\(\);   \/\/ A100-01/g)].length;
  ok('2.1 17 guardados del usuario (alta, venta, edición, liquidez, importación, borrado)', hooks === 17, hooks);
  const AUTO = ['getFallbackData', '_refreshPricesImpl', '_aurixDoctorScanModel', '_aurixRecAfterWrite', 'autoSaveToBackend', '_aurixSyncUnion', 'save'];
  const inAuto = AUTO.filter(n => { const s = fnSource(n); return s && /_aurixAppAction\(/.test(s); });
  ok('2.2 ninguna ruta automática (migración, precios, reparación, periódicas, sincronización, save) lo emite', !inAuto.length, inAuto.join(','));
  const sw = fnSource('switchTab') || '';
  ok('2.3 abrir Intelligence/Workspace sólo cuenta con gesto del usuario (userActivation.isActive)',
    /\(tab === 'intelligence' \|\| tab === 'workspace'\) && navigator\.userActivation && navigator\.userActivation\.isActive\) _aurixAppAction\(\)/.test(sw));
  // Cuerpo hasta la siguiente función de nivel superior (contar llaves falla con las que van dentro de textos).
  const body = n => { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) return ''; const j = app.indexOf('\nfunction ', i + 1); return app.slice(i, j < 0 ? app.length : j); };
  for (const n of ['_impCommit', 'aurixImportRevert', 'addTransaction', 'closeLiquidityModal', 'updateAddPreview', 'updateReducePreview']) {
    ok(`2.4 ${n} lo emite`, /_aurixAppAction\(\)/.test(body(n)));
  }

  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
