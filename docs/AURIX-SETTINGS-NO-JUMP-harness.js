'use strict';
// AURIX-SETTINGS-NO-JUMP-harness — v880 · P1-14
// CONTRATO: en móvil Ajustes (Membresía incluida) se ancla ARRIBA: si su contenido crece (llega «Gestionar mi
// plan» o se cambia de sección) crece hacia abajo y la ✕ no se mueve. Alto máximo descontando ese margen.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const i = css.indexOf('v880 · MEMBRESÍA SIN SALTO'), blk = i < 0 ? '' : css.slice(i, i + 1200);
console.log('AURIX-SETTINGS-NO-JUMP\n');
ok('1 · regla posterior a la de «centrado» (gana por orden)', i > css.indexOf('Centered-safe modals: preview, settings, reset.'));
ok('2 · overlay de Ajustes anclado arriba en móvil', /@media \(max-width: 768px\) \{\s*#settingsOverlay \{ align-items: flex-start; \}/.test(blk));
ok('3 · la tarjeta arriba con margen fijo y alto máximo coherente', /align-self: flex-start;\s*margin-top: calc\(env\(safe-area-inset-top, 0px\) \+ 64px\);\s*max-height: calc\(100dvh - env\(safe-area-inset-top, 0px\) - 64px - var\(--aurix-modal-safe-bottom\) - 16px\);/.test(blk));
ok('4 · las otras ventanas centradas (Mercado, reinicio) no cambian', /#marketPreviewOverlay,\s*#settingsOverlay,\s*#resetConfirmOverlay \{\s*align-items: center;/.test(css) && !/#resetConfirmOverlay|#marketPreviewOverlay/.test(blk));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
