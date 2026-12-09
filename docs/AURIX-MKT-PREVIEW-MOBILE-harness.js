'use strict';
// AURIX-MKT-PREVIEW-MOBILE-harness — v917: la ficha de Mercado en móvil, en UNA columna (founder: «cifras que se
// salen… gráfico descolocado»). La rejilla móvil ponía el precio en la fila 1 por su clase `.mkt-prv-stats`, y las
// cifras del periodo (que comparten esa clase) caían también ahí: segunda columna, todo apretado. Y el recuadro del
// gráfico ya no se corta por arriba (las dos rutas del motor cuentan los 8 px del estilo), con piel premium.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const core = fs.readFileSync(path.join(root, 'services/aurix-chart-core.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-MKT-PREVIEW-MOBILE\n');
ok('móvil: una columna y cada bloque en su fila', /#marketPreviewOverlay \.modal--mkt-preview \.modal-body \{ grid-template-columns: minmax\(0, 1fr\); grid-template-rows: none; grid-auto-rows: auto; \}/.test(css) && /#marketPreviewOverlay \.modal--mkt-preview \.modal-body > \* \{ grid-column: 1; grid-row: auto; min-width: 0; \}/.test(css));
ok('gráfico a todo el ancho con alto propio', /\.mkt-prv-mount \{ height: 220px; min-height: 220px; \}/.test(css));
ok('rangos con su alto (antes 4 px)', /\.mkt-prv-ranges \{ min-height: 40px; align-items: center; \}/.test(css));
ok('«Desde tu compra» a fila completa', /\.mkt-prv-pos dl\.mkt-prv-stats > \.mkt-prv-stat:nth-child\(n\+3\) \{ grid-column: 1 \/ -1; \}/.test(css));
ok('recuadro: las dos rutas cuentan los 8 px', /Math\.max\(ttH \+ 14, yClient - hostRect\.top\)/.test(core) && /Math\.max\(\(tooltip\.offsetHeight \|\| 56\) \+ 14, param\.point\.y\)/.test(core) && !/Math\.max\(60, param\.point\.y\)/.test(core));
ok('motor con cache-bust nuevo', /aurix-chart-core\.js\?v=26/.test(html));
ok('piel premium del recuadro', /\.aurix-chart-host \.aurix-chart-tooltip \{[\s\S]{0,200}linear-gradient\(180deg, rgba\(36,52,90,0\.97\)/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
