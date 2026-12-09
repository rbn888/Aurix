'use strict';
// AURIX-MODALS-ESC-HEIGHT-harness — v917 · L3/L4: Esc cierra la hoja de aportación periódica (como Comprar, Vender
// y Gestionar), la hoja no cambia de alto al validar (el aviso vive en la fila de «Guardar», con alto fijo) y
// Comprar/Vender ya no dejan un hueco de 96 px bajo «Confirmar» en móvil.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-MODALS-ESC-HEIGHT\n');
ok('Esc cierra la última hoja de aportación abierta (un solo oyente)', /let _aurixRecEscWired = false;[\s\S]{0,400}if \(e\.key !== 'Escape'\) return;\s*const open = \[\.\.\.document\.querySelectorAll\('\.rec-overlay\.open'\)\];[\s\S]{0,120}_aurixRecClose\(open\[open\.length - 1\]\.id\);/.test(app));
ok('el aviso vive en la fila de acciones', /<div class="rec-actions">\s*<p class="rec-err" role="alert"><\/p>/.test(app));
ok('fila de alto fijo y aviso que no empuja', /\.rec-actions \{ align-items: center; min-height: 50px; \}/.test(css) && /\.rec-actions > \.rec-err:empty \{ display: block; visibility: hidden; \}/.test(css));
ok('Comprar / Vender sin el hueco de 96 px en móvil', /#addOverlay \.modal-body, #reduceOverlay \.modal-body \{ padding-bottom: calc\(20px \+ env\(safe-area-inset-bottom, 0px\)\); \}/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
