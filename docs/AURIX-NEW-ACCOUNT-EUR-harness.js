'use strict';
// AURIX-NEW-ACCOUNT-EUR-harness — v886
// CONTRATO: una cuenta NUEVA (onboarding estrenado, sin moneda guardada) arranca en EUR en cualquier idioma,
// porque Aurix cobra en euros (revisión 04-12: en inglés arrancaba en USD). Nunca cambia una moneda guardada.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-NEW-ACCOUNT-EUR — v886\n');
const i = app.indexOf("let savedBase = null; try { savedBase = localStorage.getItem(BASE_KEY); } catch (_) {}");
const blk = i >= 0 ? app.slice(i, i + 600) : '';
ok('1 · sin moneda guardada, la cuenta nueva pasa a EUR (sin condición de idioma)', /if \(baseCurrency === 'USD' && savedBase == null\) _applyCurrencyChange\('EUR'\);/.test(blk));
ok('2 · ya no depende de que el idioma sea español', !/lang === 'es' && baseCurrency === 'USD' && savedBase == null/.test(app));
ok('3 · sigue dentro del estreno del onboarding (cuenta nueva), justo tras startOnboarding', i > app.indexOf('Eng.startOnboarding();') && i - app.indexOf('Eng.startOnboarding();') < 1500);
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
