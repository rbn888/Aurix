'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-INTEL-SCENARIO-GRAMMAR-harness — v876 · P1-16
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: las frases de «Dependencias y escenarios» concuerdan en español: una
// hipótesis con condicional («bajaría») va en subjuntivo («cayera/cayeran»), como la
// pregunta de Explora. No se mezcla «cae … bajaría».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const line = k => (app.match(new RegExp(k + ': [^\\n]*')) || [''])[0];

console.log('AURIX-INTEL-SCENARIO-GRAMMAR — concordancia de los escenarios\n');
ok('1 · mayor posición: «cayera … bajaría»', /Si \$\{n\} cayera un 10(?: |\\u202f)%, tu cartera bajaría/.test(line('intv21_scn_lead_top1')));
ok('2 · tres mayores: «cayeran … bajaría»', /cayeran un 10(?: |\\u202f)%, tu cartera bajaría/.test(line('intv21_scn_lead_top3')));
ok('3 · mayor clase: «cayera … bajaría»', /cayera un 10(?: |\\u202f)%, tu cartera bajaría/.test(line('intv21_scn_lead_class')));
ok('4 · ninguna frase de escenario mezcla «cae(n) un 10 %» con «bajaría»', !/\bcaen? un 10(?: |\\u202f)%, tu cartera bajaría/.test(app));
ok('5 · la pregunta de Explora sigue en el mismo tiempo', /intv21_xq_top3: '¿Qué ocurriría si mis tres mayores posiciones cayeran un 10(?: |\\u202f)%\?'/.test(app));   // «%» con espacio fino en ES (F3)
ok('6 · inglés intacto', /If \$\{n\} falls 10%, your portfolio would drop by roughly:/.test(app));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
