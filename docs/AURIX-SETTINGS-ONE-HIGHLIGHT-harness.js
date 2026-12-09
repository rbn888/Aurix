'use strict';
// AURIX-SETTINGS-ONE-HIGHLIGHT-harness — v917 · L1: en Ajustes sólo se resalta la opción activa.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-SETTINGS-ONE-HIGHLIGHT\n');
ok('tarjetas de sección con filo neutro (no el azul de «elegido»)', /#settingsOverlay \.settings-section \{ border-color: rgba\(255,255,255,0\.08\) !important; \}/.test(css));
ok('el foco inicial va al diálogo, sin aro', /d\.focus\(\{ preventScroll: true \}\)/.test(app) && /#settingsOverlay \.modal--settings:focus \{ outline: none; \}/.test(css));
ok('la «✕» ya no recibe el foco al abrir', !/getElementById\('settingsClose'\); if \(c\) setTimeout\(\(\) => c\.focus\(\), 0\)/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
