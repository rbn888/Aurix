'use strict';
// AURIX-NAV-ALIGN-harness — v876 · P1-22: la etiqueta de «Buscar» alineada con las demás sin achicar la lupa.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-NAV-ALIGN — v876 · P1-22\n');
ok('a la lupa conserva su tamaño (25 px)', /\.bottom-nav \.item\[data-tab="search"\] svg \{\n  width: 25px;\n  height: 25px;/.test(css));
ok('b su altura extra (3 px) se compensa: la etiqueta queda a la altura de las demás', /\.bottom-nav \.item\[data-tab="search"\] svg \{ margin-top: -1\.5px; margin-bottom: -1\.5px; \}/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
