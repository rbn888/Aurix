'use strict';
// AURIX-MEMBERSHIP-ONE-STATE-harness — v875 · P0-09 (MEM-01): un solo plan visible como actual.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-MEMBERSHIP-ONE-STATE — v875 · P0-09\n');
ok('a ningún texto dice «tu plan contratado es Free» junto a Premium (es/en)', !/Tu plan contratado es Free|Your contracted plan is Free/.test(src));
ok('b acceso concedido: «sin fecha de fin» o «hasta el …»', /settingsPlanDescGranted:'Acceso Premium concedido, sin fecha de fin\./.test(src) && /settingsPlanDescGrantedUntil: d => `Acceso Premium concedido hasta el \$\{d\}\./.test(src) && /settingsPlanDescGrantedUntil: d => `Premium access granted until \$\{d\}\./.test(src));
ok('c la fecha sale del derecho cargado (validUntil), nunca inventada', /_aurixEnt\.validUntil/.test(src) && /function _aurixGrantedUntilText\(\)/.test(src));
ok('d Ajustes y la ventana de Premium dicen lo mismo', /descKey === 'settingsPlanDescGranted'\) \? _aurixGrantedUntilText\(\)/.test(src) && /_aurixGrantedUntilText\(\)\) \? t\('settingsPlanDescGrantedUntil'\)\(_aurixGrantedUntilText\(\)\) : t\('pw_granted_note'\)/.test(src));
ok('e quien paga sigue teniendo «Gestionar mi plan» (portal: cambiar tarjeta, facturas, cancelar)', /data-premium-portal="1">\$\{esc\(t\('pw_manage'\)\)\}/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
