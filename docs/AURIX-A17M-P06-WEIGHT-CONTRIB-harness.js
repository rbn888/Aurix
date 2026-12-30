'use strict';
// AURIX-A17M-P06-WEIGHT-CONTRIB-harness — 17M · P06: periodo por bloque y «Peso actual» frente a
// «Contribución al resultado» (no mezclar atribución, peso y rendimiento).
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-A17M-P06 — peso actual frente a contribución\n');
ok('«Lo que importa hoy»: el peso se rotula «Peso actual» (ES/EN, también el diminuto)',
  /intv51_today_weight: p => `Peso actual: \$\{p\} de tu cartera\.`/.test(app) && /intv51_today_weight: p => `Current weight: \$\{p\} of your portfolio\.`/.test(app)
  && /intv51_today_weight_tiny: 'Peso actual: menos del 0,1\\u202f% de tu cartera\.'/.test(app) && /intv51_today_weight_tiny: 'Current weight: less than 0\.1% of your portfolio\.'/.test(app));
ok('«Qué movió tu patrimonio»: su periodo dice que son contribuciones al resultado (ES/EN)',
  /intv21_mv_period: \(w, a, b\) => `\$\{w\} · \$\{a\} – \$\{b\} · contribución al resultado`/.test(app) && /intv21_mv_period: \(w, a, b\) => `\$\{w\} · \$\{a\} – \$\{b\} · contribution to the result`/.test(app));
ok('los hechos de 24 h dicen su periodo en el propio texto', /intv21_today_driver_up: \(n\) => `\$\{n\} fue lo que más sumó a tu cartera en 24 h\.`/.test(app));
console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
