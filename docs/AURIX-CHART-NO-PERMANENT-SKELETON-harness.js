'use strict';
// AURIX-CHART-NO-PERMANENT-SKELETON-harness — v967 · el esqueleto estático del gráfico (index.html `.perf-skel`) nunca
// se queda para siempre: al terminar el arranque (camino normal o tope de 9 s) el pintor corre una vez y publica su
// propio estado. Aviso de Pulir (A100-01/02): cuenta vacía a 1440 px con esqueleto a los 20 s.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(i) { let k = app.indexOf('{', i), d = 0; for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return app.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(i); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-CHART-NO-PERMANENT-SKELETON — el pintor corre al terminar el arranque\n');
function world() {
  const c = { window: { __aurixBootReady: { auth: false, portfolio: false, fx: false, dashboard: false, chart: false, icons: false } }, setTimeout() {}, paints: 0, hides: 0 };
  c._aurixHideLoader = () => { c.hides++; }; c._aurixRestoreTabAfterBoot = () => {}; c.renderWealthCurve = () => { c.paints++; };
  vm.createContext(c); vm.runInContext('var _aurixBootFinished = false;\n' + fnSrc('_aurixMaybeFinishBoot'), c); return c;
}
{ const c = world(); c._aurixMaybeFinishBoot(false);
  ok('1 · sin todas las señales y sin forzar, el arranque sigue abierto (no pinta ni oculta)', c.paints === 0 && c.hides === 0); }
{ const c = world(); c._aurixMaybeFinishBoot(true);
  ok('2 · por el TOPE de 9 s: se oculta la pantalla de arranque Y el pintor corre (el esqueleto no se queda)', c.hides === 1 && c.paints === 1); }
{ const c = world(); Object.keys(c.window.__aurixBootReady).forEach(k => { c.window.__aurixBootReady[k] = true; }); c._aurixMaybeFinishBoot(false);
  ok('3 · por el camino normal: también corre el pintor', c.hides === 1 && c.paints === 1);
  c._aurixMaybeFinishBoot(true); ok('3b · una sola vez (idempotente)', c.paints === 1); }
ok('4 · el tope de 9 s sigue existiendo', /setTimeout\(\(\) => \{ try \{ _aurixMaybeFinishBoot\(true\); \} catch \(_\) \{\} \}, 9000\);/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
