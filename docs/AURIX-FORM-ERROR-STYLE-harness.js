'use strict';
// AURIX-FORM-ERROR-STYLE-harness — v876 · P1-01: el error de un campo se ve como error (rojo, borde rojo)
// y no desaparece al salir del campo.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-FORM-ERROR-STYLE — v876 · P1-01\n');
ok('a el aviso de error usa un rojo REAL (antes var(--danger), que no existía ⇒ blanco)', /\.num-hint\.is-warn \{ color: (?:#f0897f|var\(--status-negative-text\)); \}/.test(css) && /--status-negative-text: #f0897f;/.test(css) /* v876 · P2-09: mismo rojo, ahora token */ && !/var\(--danger\)/.test(css));
ok('b el campo con error lleva aria-invalid y borde rojo', /if \(warn\) el\.setAttribute\('aria-invalid', 'true'\); else el\.removeAttribute\('aria-invalid'\);/.test(app) && /input\[aria-invalid="true"\] \{ border-color: rgba\(240,137,127,0\.75\) !important; \}/.test(css));
ok('c al resolverse, se desmarca', /h\.classList\.remove\('is-warn'\); \} try \{ el\.removeAttribute\('aria-invalid'\); \} catch \(_\) \{\} return; \}/.test(app));
ok('d al salir del campo con 0 se conserva «Debe ser mayor que 0»', /else if \(input\.dataset\.numPositive === '1' && !\(r\.value > 0\)\) _aurixNumHint\(input, t\('numHintPositive'\), true\);/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
