'use strict';
// AURIX-DASH-PLANS-NOCOVER-harness — v879 (decisión del founder)
// CONTRATO: en el Panel, las tarjetas de «Tus planes» no llevan portada ilustrada: son el resumen del plan
// (nombre, cifra principal, proporción, métricas, «Continuar»). Los accesos fijados conservan su portada.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const f = braceSlice(app, app.indexOf('function _renderDashboardPlans('));
console.log('AURIX-DASH-PLANS-NOCOVER\n');
ok('1 · la tarjeta del plan no pinta portada', !/wspl-cover/.test(f) && !/_wsCapCoverHtml|_wsCapCoverBgHtml/.test(f) && !/has-cover/.test(f));
ok('2 · sigue publicando su cifra principal, proporción, métricas y «Continuar»', /wspl-slot-hero/.test(f) && /wspl-slot-viz/.test(f) && /wspl-slot-m/.test(f) && /data-wspl-open/.test(f));
ok('3 · sin portada, la rejilla de cinco franjas alinea las tarjetas', /\.wspl-card \{ display: grid; grid-row: span 5; grid-template-rows: subgrid;/.test(css));
const pin = braceSlice(app, app.indexOf('function _renderDashboardPinned('));
ok('4 · los accesos fijados (herramientas) conservan su portada', /cover/i.test(pin));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
