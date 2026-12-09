'use strict';
// AURIX-REAL-ESTATE-CLARITY-harness — v914 · M7: por qué los inmuebles no suman, sin rótulos ni avatares de relleno.
// No cambia el criterio de exclusión (decisión de producto), sólo lo explica.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-REAL-ESTATE-CLARITY\n');
ok('explicación en los dos idiomas', (app.match(/reWhyExcluded:\s+'/g) || []).length === 2);
ok('la línea se pinta en la vista de inmuebles', /const reWhy = `<p class="re-why">\$\{t\('reWhyExcluded'\)\}<\/p>`;/.test(app) && /assetsListEl\.insertAdjacentHTML\('beforeend', reWhy\);/.test(app));
ok('«Ingresos mensuales» sólo cuando hay renta', /if \(totalRentBase > 0\) assetsListEl\.appendChild\(bannerEl\);/.test(app));
ok('avatar de inmueble = casa, no letras del nombre («PRUE»)', /: asset\.type === 'real_estate' \? '⌂'/.test(app));
ok('el criterio de exclusión no cambia', /function isInvestableAsset\(a\) \{ return _aurixCategoryBucket\(a\) !== 'real_estate'; \}/.test(app));
ok('estilos de la línea y del icono', /\.re-why \{/.test(css) && /\.detail-asset-row\[data-type="real_estate"\] \.dar-badge/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
