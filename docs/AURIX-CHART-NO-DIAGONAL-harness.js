'use strict';
// AURIX-CHART-NO-DIAGONAL-harness — v899 · con muy pocos puntos (cuenta nueva, venta o aportación
// grande) el gráfico NO dibuja una recta entre dos fotos: muestra «Actualizando tu evolución».
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-CHART-NO-DIAGONAL — v899\n');
const ctx = {}; vm.createContext(ctx);
vm.runInContext((app.match(/\nconst _AURIX_CHART_MIN_DRAW_POINTS = \d+;/) || [''])[0] + '\n' + fnSrc('_aurixChartTooThin'), ctx);
const pts = n => Array.from({ length: n }, (_, i) => ({ time: i, value: 100 + i }));
ok('a dos puntos (antes/después de una venta) no se dibujan como línea', ctx._aurixChartTooThin(pts(2)) === true);
ok('b cinco puntos tampoco', ctx._aurixChartTooThin(pts(5)) === true);
ok('c seis o más: la curva real', ctx._aurixChartTooThin(pts(6)) === false && ctx._aurixChartTooThin(pts(96)) === false);
ok('d sin serie: no se dibuja', ctx._aurixChartTooThin(null) === true && ctx._aurixChartTooThin([]) === true);
const desk = fnSrc('_wscPaintEmergency'), mob = fnSrc('renderAurixMobileLiteChart');
const iD = desk.indexOf('_aurixChartTooThin(_frc.renderPoints)'), pD = desk.indexOf('_aurixMarkChartPublished(emg);\n    if (_frc.badgeEligible)');
ok('e escritorio: la comprobación va ANTES de publicar el frame y guardar el LKG', iD > 0 && pD > iD);
const iM = mob.indexOf('_aurixChartTooThin(_frcM.renderPoints)'), aM = mob.indexOf('emg.points = _frcM.renderPoints');
ok('f móvil: la misma comprobación, en el mismo sitio', iM > 0 && iM < aM);
ok('g el estado muestra el esqueleto premium con su etiqueta', /wsc-updating-label/.test(fnSrc('_aurixChartRenderUpdating')) && /chart-loading-skin wsc-hold wsc-updating/.test(app));
ok('h textos en los dos idiomas', /chartUpdating: 'Actualizando tu evolución'/.test(app) && /chartUpdating: 'Updating your evolution'/.test(app));
ok('i animación sólo de opacidad y respeta reduced-motion', /@keyframes wscUpdatingDot \{ 0%, 100% \{ opacity: \.35; \} 50% \{ opacity: 1; \} \}/.test(css) && /prefers-reduced-motion: reduce\) \{ \.wsc-updating-label i \{ animation: none/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
