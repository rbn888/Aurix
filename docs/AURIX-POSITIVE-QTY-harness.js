'use strict';
// AURIX-POSITIVE-QTY-harness — v875 · P0-05 (ALT-01): cantidades e importes de cartera sólo > 0.
const fs = require('fs'), path = require('path');
const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-POSITIVE-QTY — v875 · P0-05\n');
const reg = src.slice(src.indexOf('// v875 · P0-05'), src.indexOf('// v875 · P0-05') + 700);
['qtyInput', 'reduceQtyInput', 'addQtyInput', 'liquidityQtyInput', "'txQty'", "'txPrice'", "'manualPrice'", "'assetPurchasePrice'"]
  .forEach(k => ok('campo positivo: ' + k, reg.indexOf(k) >= 0));
ok('la renta del inmueble NO se marca (puede ser 0)', reg.indexOf('reRent') < 0 || /fuera/.test(reg));
ok('el signo menos no se puede teclear en un campo positivo', /input\.dataset\.numPositive === '1' && \/-\/\.test\(input\.value\)\) \{ input\.value = input\.value\.replace\(\/-\/g, ''\);/.test(src));
// v876 · P0-11 — lo que se quita se dice; demasiadas cifras es «máximo», no «no válido».
ok('v876 quitar «−» o letras deja aviso (no en silencio)', /input\.dataset\.numStripped = 'neg'/.test(src) && /if \(clean !== v\) input\.dataset\.numStripped = 'chars'/.test(src)
  && /_strip === 'neg'\) return _aurixNumHint\(el, t\('numHintStrippedNeg'\), true\)/.test(src) && /_strip === 'chars'\) return _aurixNumHint\(el, t\('numHintStrippedChars'\), true\)/.test(src));
ok('v876 más de 15 cifras ⇒ «Máximo superado»', /numHintMax:           'Máximo superado: demasiadas cifras\.'/.test(src) && /if \(_aurixNumTooLong\(el\)\) return _aurixNumHint\(el, t\('numHintMax'\), true\)/.test(src) && (src.match(/qty <= 0 \|\| _aurixNumTooLong\(qtyInput\)|value <= 0 \|\| _aurixNumTooLong\(qtyInput\)/g) || []).length === 3);
ok('v876 placeholders de precio según idioma (0,00 / 0.00)', (html.match(/data-i18n-ph="numPh2"/g) || []).length === 3 && /numPh2:               '0,00'/.test(src) && /numPh2:               '0\.00'/.test(src));
ok('0 o menos ⇒ aviso en el campo', /el\.dataset\.numPositive === '1' && !\(r\.value > 0\)\) return _aurixNumHint\(el, t\('numHintPositive'\), true\)/.test(src));
ok('textos es/en', /numHintPositive:   'Debe ser mayor que 0\.'/.test(src) && /numHintPositive:   'Must be greater than 0\.'/.test(src));
ok('el envío rechazado dice por qué (alta ×3 + liquidez)', (src.match(/_aurixNumSubmitReject\(qtyInput\)/g) || []).length === 3 && /_aurixNumSubmitReject\(liquidityQtyInput\)/.test(src));
ok('los envíos siguen bloqueando ≤ 0 (y, v876, más de 15 cifras)', (src.match(/qty <= 0 \|\| _aurixNumTooLong\((qtyInput|liquidityQtyInput)\)\) \{ _aurixNumSubmitReject/g) || []).length === 3 && /value <= 0 \|\| _aurixNumTooLong\(qtyInput\)\) \{ _aurixNumSubmitReject\(qtyInput\)/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
