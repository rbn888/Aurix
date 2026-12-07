'use strict';
// AURIX-WS-SOBER-harness — v891 (founder 07-12): «Tu espacio» con el material de las tarjetas de categoría
// (sin halo de color por capacidad) y la herramienta fijada como acceso compacto (sin portada) en el Panel.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-WS-SOBER — v891\n');
const i = css.indexOf('v891 · «TU ESPACIO» CON EL MISMO LENGUAJE QUE EL PANEL'); const blk = i >= 0 ? css.slice(i) : '';
ok('1 · tarjetas de plan con el material de la categoría, sin halo de color', /#wsPlansSection \.wspl-card \{\n  background:\n    radial-gradient\(130% 130% at 12% 0%, rgba\(74,130,240,0\.10\), transparent 58%\),\n    linear-gradient\(165deg, rgba\(30,44,74,0\.46\), rgba\(15,21,37,0\.54\)\);\n  border: 1px solid rgba\(74,130,240,0\.16\);/.test(blk));
ok('2 · el acento sólo en un filo discreto', /#wsPlansSection \.wspl-card::before \{ height: 2px; opacity: \.55;/.test(blk));
ok('3 · herramienta fijada compacta: sin portada en el Panel', /#wsPlansSection \.wspin-card > \.wspin-cover \{ display: none; \}/.test(blk) && /grid-template-areas: "id go menu"/.test(blk));
ok('4 · sólo dentro de la sección del Panel (el Espacio no cambia)', !/\n\.wspl-card \{[^}]*rgba\(30,44,74,0\.46\)/.test(blk));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
