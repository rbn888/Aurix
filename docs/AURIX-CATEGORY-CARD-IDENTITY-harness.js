'use strict';
// AURIX-CATEGORY-CARD-IDENTITY-harness — v912 · diseño · cada tarjeta de categoría con su color (sin datos nuevos)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8'), css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-CATEGORY-CARD-IDENTITY — tarjetas de categoría\n');
ok('la tarjeta publica su color como variable (--cat) desde TYPE_META', /data-type="\$\{type\}" style="--cat:\$\{m\.color\}"/.test(app));
// RE-DECIDIDO (17M, 29-12): misma receta, con un tono de HALO propio (--cat-halo) que cae al color de la
// categoría; sólo Acciones lo cambia (ámbar en vez del naranja-600 que se leía rojizo).
ok('halo y borde teñidos con mesura, con color-mix (sin él, la tarjeta de siempre)', /color-mix\(in srgb, var\(--cat-halo, var\(--cat, #4a82f0\)\) 12%, transparent\)/.test(css) && /color-mix\(in srgb, var\(--cat-halo, var\(--cat, #4a82f0\)\) 18%, rgba\(74,130,240,0\.14\)\)/.test(css));
ok('la cifra principal crece sólo en escritorio', /@media \(min-width: 769px\) \{\s*\.categories-grid \.cat-card \.cat-card-value \{ font-size: 28px;/.test(css));
ok('la rentabilidad aprobada (v889) no se toca en este bloque', !/v912[\s\S]{0,2000}\.cat-card-return\b/.test(css.slice(css.indexOf('v912 · DISEÑO · TARJETAS DE CATEGORÍA'))));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
