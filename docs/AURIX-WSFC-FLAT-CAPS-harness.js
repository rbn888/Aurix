'use strict';
// AURIX-WSFC-FLAT-CAPS-harness — v886
// CONTRATO: en la portada Free de Workspace las capacidades son CONTENIDO, no cajas: sin fondo ni borde
// (revisión 04-12: «las 9 tarjetas parecen botones y no hacen nada»). El único accionable sigue siendo el CTA.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-WSFC-FLAT-CAPS — v886\n');
const m = /\.wsfc \.wsfc-cap \{([^}]*)\}/.exec(css);
ok('1 · la regla plana existe y va DESPUÉS de las de cada ancho (gana por especificidad y orden)', !!m && css.lastIndexOf('.wsfc .wsfc-cap {') > Math.max(...[...css.matchAll(/(^|\n)\s*\.wsfc-cap \{/g)].map(x => x.index)));
ok('2 · sin fondo, sin borde visible y sin cursor de enlace', !!m && /background:\s*transparent/.test(m[1]) && /border-color:\s*transparent/.test(m[1]) && /cursor:\s*default/.test(m[1]));
ok('3 · siguen siendo <li> sin data-premium-cta: el único accionable es el CTA', /<li class="wsfc-cap" data-ws-accent=/.test(app) && !/<li class="wsfc-cap"[^>]*data-premium-cta/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
