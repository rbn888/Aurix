'use strict';
// AURIX-POSITIVE-QTY-harness — v875 · P0-05 (ALT-01): cantidades e importes de cartera sólo > 0.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-POSITIVE-QTY — v875 · P0-05\n');
const reg = src.slice(src.indexOf('// v875 · P0-05'), src.indexOf('// v875 · P0-05') + 700);
['qtyInput', 'reduceQtyInput', 'addQtyInput', 'liquidityQtyInput', "'txQty'", "'txPrice'", "'manualPrice'", "'assetPurchasePrice'"]
  .forEach(k => ok('campo positivo: ' + k, reg.indexOf(k) >= 0));
ok('la renta del inmueble NO se marca (puede ser 0)', reg.indexOf('reRent') < 0 || /fuera/.test(reg));
ok('el signo menos no se puede teclear en un campo positivo', /input\.dataset\.numPositive === '1' && \/-\/\.test\(input\.value\)\) input\.value = input\.value\.replace\(\/-\/g, ''\)/.test(src));
ok('0 o menos ⇒ aviso en el campo', /el\.dataset\.numPositive === '1' && !\(r\.value > 0\)\) return _aurixNumHint\(el, t\('numHintPositive'\), true\)/.test(src));
ok('textos es/en', /numHintPositive:   'Debe ser mayor que 0\.'/.test(src) && /numHintPositive:   'Must be greater than 0\.'/.test(src));
ok('el envío rechazado dice por qué (alta ×3 + liquidez)', (src.match(/_aurixNumSubmitReject\(qtyInput\)/g) || []).length === 3 && /_aurixNumSubmitReject\(liquidityQtyInput\)/.test(src));
ok('los envíos siguen bloqueando ≤ 0', (src.match(/qty <= 0\) \{ _aurixNumSubmitReject/g) || []).length === 3 && /value <= 0\) \{ _aurixNumSubmitReject\(qtyInput\)/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
