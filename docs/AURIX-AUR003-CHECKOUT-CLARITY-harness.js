'use strict';
// AURIX-AUR003-CHECKOUT-CLARITY-harness — recorrido de compra (AUR-003)
// CONTRATO: la oferta de bienvenida es breve (hoy 0 €, cancelable) y ya no dice «sin coste» ni «sin compromiso»; en la pantalla de planes el aviso de la tarjeta va junto a los botones de la prueba y no
// se repite al pie; el paso de activación del onboarding ofrece importar Excel/CSV (aplaza, no completa, y
// abre la importación existente); ningún texto comercial dice «qué te conviene vigilar».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const keyLines = k => (app.match(new RegExp('^\\s*' + k + ':.*$', 'gm')) || []);
console.log('AURIX-AUR003-CHECKOUT-CLARITY\n');
const reas = keyLines('wo_reassure'), offer = keyLines('wo_offer');
ok('1 · la oferta es breve y honesta: hoy 0 €, cancelable (la tarjeta se dice en letra pequeña junto a los planes)', reas.length === 2 && /0 €/.test(reas[0]) && /€0/.test(reas[1]), reas.join(' || '));
ok('2 · la oferta ya no dice «sin coste» ni «sin compromiso»', ![...reas, ...offer].some(l => /sin coste|sin compromiso|at no cost|no commitment/i.test(l)));
ok('3 · el aviso de la tarjeta se pinta junto a los planes', /\$\{plans\}[\s\S]{0,400}is-near-plans[\s\S]{0,80}pw_trial_micro/.test(app));
ok('4 · y no se repite en el pie', !/aurix-premium-microcopy">\$\{esc\(\(!managed && _pwTrialDays\(\)\) \? t\('pw_trial_micro'\)/.test(app));
ok('5 · el paso de activación ofrece importar (botón en el HTML)', /data-onb-step="ACTIVATION"[\s\S]{0,1400}id="onbImportBtn"[^>]*data-i18n="imp_guide_cta"/.test(idx));
ok('6 · importar desde el onboarding aplaza (no completa) y abre la importación existente',
  /closest\('#onbImportBtn'\)[\s\S]{0,300}deferOnboarding\(\)[\s\S]{0,300}aurixOpenImport\(\)/.test(app));
ok('7 · ningún texto comercial dice «qué te conviene vigilar»', !/te conviene vigilar|and what to watch\./.test(app));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
