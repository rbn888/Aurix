'use strict';
// AURIX-ACCENT-CLIP-harness — v876 · P2-07: las versalitas con tilde («EVOLUCIÓN», «DISTRIBUCIÓN»)
// no pueden quedar cortadas por el borde superior del carrusel móvil (overflow:hidden, línea de 11 px).
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-ACCENT-CLIP — v876 · P2-07\n');
const pad = sel => { const m = css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{\\s*padding-top:\\s*(\\d+)px;\\s*\\}')); return m ? Number(m[1]) : null; };
const a = pad('.portfolio-mobile-slider .mobile-slide-chart .chart-title');
const b = pad('.portfolio-mobile-slider .mobile-slide-donut .section-title.card-title');
ok('1 «EVOLUCIÓN» conserva su aire sobre el borde del carrusel', a >= 3, a);
ok('2 «DISTRIBUCIÓN» tiene el mismo aire', b >= 3, b);
ok('3 los dos títulos siguen empezando a la misma altura', a === b, [a, b]);
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
