'use strict';
// AURIX-HEALTH-READABLE-V902-harness — la Salud se lee como puntuación «30/100» (un % se confundía con
// rentabilidad), su explicación dice qué mide en palabras llanas y la pregunta de concentración responde
// «Sí, es mi estrategia».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-HEALTH-READABLE-V902\n');
ok('a la Salud se pinta sobre 100, no en %', /<span class="intcc-score-suffix">\$\{score\.score != null \? '\/100' : ''\}<\/span>/.test(app));
ok('b qué mide, en palabras llanas (es/en)', /intv18_health_measures: 'La puntuación, de 0 a 100, mide cómo se reparte el peso entre tus posiciones: cuanto más alta, mejor repartido\.'/.test(app) && /intv18_health_measures: 'The score, from 0 to 100/.test(app));
ok('c el perímetro sigue nombrándose «cartera financiera» (con inmueble, «patrimonio» sobreafirmaría)', /que pesa el \$\{pct\} de tu cartera financiera/.test(app));
ok('d «Es mi estrategia» en la pregunta de concentración (es/en)', /intel_opt_deliberate:  'Sí, es mi estrategia'/.test(app) && /intel_opt_not_deliberate: 'No, quiero revisarlo'/.test(app) && /intel_opt_deliberate:  'Yes, it is my strategy'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
