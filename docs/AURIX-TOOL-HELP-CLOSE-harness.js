'use strict';
// AURIX-TOOL-HELP-CLOSE-harness — v876 · P1-17: la ayuda «?» de las herramientas se cierra al tocar fuera y con Escape.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-TOOL-HELP-CLOSE — v876 · P1-17\n');
ok('a tocar fuera de una ayuda abierta la cierra (tocar dentro no)', /document\.querySelectorAll\('details\.wsh-bar-help\[open\]'\)\.forEach\(d => \{ if \(!d\.contains\(e\.target\)\) d\.open = false; \}\);/.test(app));
ok('b Escape la cierra y devuelve el foco a «?»', /d\.open = false; const s = d\.querySelector\('summary'\); if \(s\) s\.focus\(\);/.test(app));
ok('c se cablea una sola vez', /if \(typeof document !== 'undefined' && !window\.__aurixWshHelpWired\) \{\n  window\.__aurixWshHelpWired = true;/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
