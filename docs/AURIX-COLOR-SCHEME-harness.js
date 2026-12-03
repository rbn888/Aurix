'use strict';
// AURIX-COLOR-SCHEME-harness — v876 · P2-10: controles nativos en oscuro y un solo negro de arranque.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const login = fs.readFileSync(path.join(__dirname, '..', 'login.html'), 'utf8');
const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-COLOR-SCHEME — v876 · P2-10\n');
const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
const elev0 = (css.match(/--elev-0:\s*(#[0-9a-fA-F]{6});/) || [])[1];
ok('1 :root declara color-scheme: dark', /color-scheme:\s*dark;/.test(root));
const loginFirst = (login.match(/html, body \{ background:(#[0-9a-fA-F]{6});/) || [])[1];
const indexFirst = (index.match(/html, body \{ background:(#[0-9a-fA-F]{6});/) || [])[1];
ok('2 el primer fotograma del login es el mismo negro que el lienzo (--elev-0)', loginFirst && elev0 && loginFirst.toLowerCase() === elev0.toLowerCase(), [loginFirst, elev0]);
ok('3 …y el mismo que el de la app', loginFirst && indexFirst && loginFirst.toLowerCase() === indexFirst.toLowerCase(), [loginFirst, indexFirst]);
ok('4 el primer fotograma del login ya pide controles oscuros', /html, body \{[^}]*color-scheme:dark/.test(login));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
