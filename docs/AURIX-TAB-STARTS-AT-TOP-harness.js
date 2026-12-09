'use strict';
// AURIX-TAB-STARTS-AT-TOP-harness — v916 · founder (móvil): al cambiar de sección desde la barra, la nueva
// aparecía «ya bajada» (conservaba el desplazamiento de la anterior). Ahora cada sección empieza arriba.
// Sólo al CAMBIAR de pestaña y ANTES de montar; las vueltas que restauran un sitio (desde «Tus planes», o una
// página de vuelta) ocurren después en la misma función y siguen ganando.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const at = braceSlice(app, app.indexOf('function _applyTab('));
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-TAB-STARTS-AT-TOP\n');
const top = at.indexOf('if (tab !== currentTab) {'), set = at.indexOf('currentTab = tab;');
ok('sube arriba sólo al cambiar de sección', top > 0 && /if \(tab !== currentTab\) \{\s*try \{ window\.scrollTo\(\{ top: 0, left: 0, behavior: 'instant' \}\)/.test(at));
ok('…antes de fijar la pestaña nueva (si no, la comparación siempre sería falsa)', top > 0 && top < set);
ok('ventana y body (WebKit puede desplazar el body)', /\[document\.scrollingElement, document\.documentElement, document\.body\]\.forEach/.test(at.slice(top, set)));
const restore = at.indexOf('_wsDashRestorePending = false; const y = _wsDashReturnY;');
ok('la vuelta desde «Tus planes» restaura DESPUÉS (sigue ganando)', restore > set);
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
