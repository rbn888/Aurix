'use strict';
// AURIX-AUR003-CHECKOUT-CLARITY-harness — recorrido de compra (AUR-003)
// CONTRATO: la oferta y el aviso de la tarjeta quedan como decidió el fundador (sutil, al pie); el paso de activación del onboarding ofrece importar Excel/CSV (aplaza, no completa, y
// abre la importación existente); ningún texto comercial dice «qué te conviene vigilar».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const keyLines = k => (app.match(new RegExp('^\\s*' + k + ':.*$', 'gm')) || []);
console.log('AURIX-AUR003-CHECKOUT-CLARITY\n');
const reas = keyLines('wo_reassure'), offer = keyLines('wo_offer');
ok('1 · la oferta y el aviso de la tarjeta siguen como decidió el fundador (letra pequeña al pie; «sin compromiso»)', /wo_reassure:\s*'Cancela cuando quieras, sin compromiso'/.test(app) && /\(!managed && _pwTrialDays\(\)\) \? t\('pw_trial_micro'\) : t\('pw_micro'\)/.test(app));
ok('5 · el paso de activación ofrece importar (botón en el HTML)', /data-onb-step="ACTIVATION"[\s\S]{0,1400}id="onbImportBtn"[^>]*data-i18n="onbImportLink"/.test(idx));
ok('6 · importar desde el onboarding aplaza (no completa) y abre la importación existente',
  /closest\('#onbImportBtn'\)[\s\S]{0,300}deferOnboarding\(\)[\s\S]{0,300}aurixOpenImport\(\)/.test(app));
ok('7b · texto del onboarding: «Importa tus inversiones desde un archivo» (es/en)', /onbImportLink:\s*'Importa tus inversiones desde un archivo'/.test(app) && /onbImportLink:\s*'Import your investments from a file'/.test(app));
ok('7c · importar cierra en silencio un onboarding a medias ANTES de guardar (sin hoja de éxito encadenada)', /Eng\.completeOnboarding\(\{ silent: true \}\);[\s\S]{0,260}\n  save\(\);\n  render\(true\);\n  _aurixImpClose\(\);/.test(app));
ok('7 · ningún texto comercial dice «qué te conviene vigilar»', !/te conviene vigilar|and what to watch\./.test(app));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
