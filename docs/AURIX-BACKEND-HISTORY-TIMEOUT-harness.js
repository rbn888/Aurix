'use strict';
// AURIX-BACKEND-HISTORY-TIMEOUT-harness — v918 · el gráfico del founder decía «Recopilando datos» (pocos puntos,
// 30D/1A atenuados) en una cuenta con historia completa en el servidor (26 cuentas · 95–96 fotos/24 h, vigilante
// HEALTHY). Causa encontrada: la lectura paginada de `portfolio_snapshots` no tenía tiempo límite; una petición
// colgada dejaba `_aurixBackendHydrateInFlight` a true PARA SIEMPRE y el deduplicado bloqueaba todo reintento
// (también los de visibilidad/foco/online). Ahora cada página tiene 15 s: agotarlo es un FALLO (null ⇒ reintento).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const fnSrc = n => braceSlice(app, app.indexOf('function ' + n + '('));
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-BACKEND-HISTORY-TIMEOUT\n');
(async () => {
  const c = { Promise, setTimeout, clearTimeout, Error };
  vm.createContext(c);
  vm.runInContext('const _AURIX_BACKEND_PAGE_TIMEOUT_MS = 60;\n' + fnSrc('_aurixBackendPageWithTimeout') + '; this.T = _aurixBackendPageWithTimeout;', c);
  const t0 = Date.now(); let err = null;
  try { await c.T(new Promise(() => {})); } catch (e) { err = e; }
  ok('una página que nunca responde acaba en error (no cuelga)', !!err && /timeout/.test(err.message) && Date.now() - t0 < 1000);
  const v = await c.T(Promise.resolve({ data: [1], error: null }));
  ok('una página que responde pasa intacta', v && v.data && v.data[0] === 1);
  const f = fnSrc('_aurixFetchBackendSnapshots');
  ok('la lectura paginada usa el tiempo límite', /_aurixBackendPageWithTimeout\(_q\.order\('ts', \{ ascending: false \}\)\.limit\(_PAGE\)\)/.test(f));
  ok('un error en la lectura devuelve null (reintentable, nunca historia a medias)', /\} catch \(_\) \{ return null; \}\s*\}$/.test(f));
  ok('null ⇒ estado failed + reintento programado', /null ⇒ transient failure[\s\S]{0,120}_aurixSetBackendSnapshotsState\('failed'\);\s*_aurixBackendHydrateAttempts\+\+;\s*_aurixScheduleBackendHydrateRetry\('fetch_failed'\);/.test(fnSrc('_aurixHydrateBackendSnapshots')));
  ok('15 s por página', /const _AURIX_BACKEND_PAGE_TIMEOUT_MS = 15000;/.test(app));
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
