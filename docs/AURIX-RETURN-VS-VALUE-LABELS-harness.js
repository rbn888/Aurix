'use strict';
// AURIX-RETURN-VS-VALUE-LABELS-harness — v896 (founder 07-12, opción 1)
// CONTRATO: el gráfico del Panel NO se toca; Inteligencia rotula A LA VISTA sus dos medidas: «Rentabilidad» (sin
// aportaciones ni retiradas) y «Variación del valor» (aportaciones incluidas), para que se entienda por qué pueden
// no coincidir. Ningún texto afirma que sean la misma cifra.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-RETURN-VS-VALUE-LABELS — v896\n');
ok('1 · «Valor» pasa a «Variación del valor» (ES/EN)', /intv22_m_value: 'Variación del valor'/.test(app) && /intv22_m_value: 'Value change'/.test(app));
ok('2 · rótulo visible bajo los botones para las dos medidas', /\(sel\.metric === 'return' \|\| sel\.metric === 'value'\) \? `<p class="intv22-metric-cap">\$\{esc\(_intv4T\('intv22_cap_' \+ sel\.metric\)\)\}<\/p>` : ''/.test(app));
ok('3 · la rentabilidad dice que excluye aportaciones; la variación, que las incluye', /intv22_cap_return: 'Rentabilidad sin contar tus aportaciones ni retiradas/.test(app) && /intv22_cap_value: 'Variación del valor: cuánto ha crecido tu cartera, aportaciones incluidas\.'/.test(app));
ok('4 · ningún rótulo afirma que coincida con el gráfico (no es cierto en 24 h)', !/misma medida que el gráfico del Panel|same measure as the Panel chart/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
