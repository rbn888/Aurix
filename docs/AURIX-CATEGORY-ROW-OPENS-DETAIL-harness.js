'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-CATEGORY-ROW-OPENS-DETAIL-harness — v914 · M5
// ═════════════════════════════════════════════════════════════════
// Pulsar una fila de la categoría abre el DETALLE del activo (su gráfico e historia); «Gestionar» sigue
// siendo la acción aparte y «Eliminar activo» queda separado del resto. Inmuebles no se abren (su ficha
// es la de edición). Re-decide AURIX-HOLDINGS-PREMIUM-UI-1 («la fila no hace nada»): abrir un detalle
// no cambia ningún dato, así que el blindaje contra toques accidentales ya no tiene objeto.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-CATEGORY-ROW-OPENS-DETAIL\n');
const i = app.indexOf("assetsListEl.addEventListener('click', e => {");
const disp = app.slice(i, app.indexOf("assetsListEl.addEventListener('keydown'", i) + 400);
ok('«Gestionar» se atiende ANTES que la fila (sigue abriendo su panel)', disp.indexOf(".dar-manage") < disp.indexOf(".detail-asset-row.is-openable"));
ok('la fila abre el detalle, salvo si el toque cae en un botón o enlace', /closest\('\.detail-asset-row\.is-openable'\);\s*if \(darRow && !e\.target\.closest\('button, a, input, select, textarea'\)\) openAssetDetail\(darRow\.dataset\.assetId\);/.test(disp));
ok('la rama de borrar termina con return (no abre además el detalle)', /commit\(\);\s*\}\s*\}\);\s*return;\s*\}/.test(disp));
ok('teclado: Enter o espacio sobre la fila', /e\.key !== 'Enter' && e\.key !== ' '/.test(disp));
ok('inmuebles: sin is-openable; el resto, foco y rol de enlace', /'detail-asset-row' \+ \(isRE \? '' : ' is-openable'\)/.test(app) && /if \(!isRE\) \{ row\.tabIndex = 0; row\.setAttribute\('role', 'link'\)/.test(app));
ok('nombre accesible en los dos idiomas', /'ad\.openDetail': n => 'Ver ' \+ n/.test(app) && /'ad\.openDetail': n => 'Open ' \+ n/.test(app));
ok('se lee como tocable (cursor) y con foco visible', /\.detail-asset-row\.is-openable \{ cursor: pointer; \}/.test(css) && /\.detail-asset-row\.is-openable:focus-visible/.test(css));
ok('«Eliminar activo» separado (aire + línea)', /\.manage-actions \.manage-act--danger \{ margin-top: 8px;/.test(css) && /\.manage-actions \.manage-act--danger::before/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
