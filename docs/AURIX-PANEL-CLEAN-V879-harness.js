'use strict';
// AURIX-PANEL-CLEAN-V879-harness — decisión del founder (v879)
// CONTRATO: bajo el patrimonio ya no se pinta la línea 24 h (repetía «Evolución del patrimonio»), aunque se
// sigue calculando; en móvil la tarjeta tiene el mismo aire arriba y abajo y el «+» el mismo margen que el texto.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const up = braceSlice(app, app.indexOf('function updatePerformance('));
console.log('AURIX-PANEL-CLEAN-V879\n');
ok('1 · la línea 24 h no se muestra nunca bajo el total', !/summaryPerfEl\.style\.display = ''/.test(up) && (up.match(/summaryPerfEl\.style\.display = 'none'/g) || []).length >= 2);
ok('2 · la cifra se sigue calculando y guardando (el título del gráfico en 24H la usa)', /_aurixPanelRet24\(\)/.test(up) && /setAttribute\('data-ret24'/.test(up) && /_aurixPaintReturnBadge/.test(up));
const blk = css.slice(css.indexOf('v879 · PANEL MÓVIL ORDENADO'));
ok('3 · móvil: 14 px bajo la cápsula de Salud (igual que arriba)', /\.dashboard-top \.hero-left \{ padding-bottom: 14px !important; \}/.test(blk));
ok('4 · móvil: el «+» sin margen extra a la derecha', /\.dashboard-top \.portfolio-actions-mobile \.fab-trigger \{ margin-right: 0; \}/.test(blk));
ok('5 · sólo en móvil', /@media \(max-width: 768px\) \{\s*\.dashboard-top \.hero-left/.test(blk));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
