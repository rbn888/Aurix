'use strict';
// AURIX-PLANS-CARDS-harness — v875 · P0-07 (PAN-W-13): «Tus planes» sin tocar los datos guardados.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-PLANS-CARDS — v875 · P0-07\n');
ok('a ninguna semilla de prueba en el código («Test R9», «QA Interés compuesto»)', !/Test R9|QA Interés compuesto/.test(src));
ok('b el nombre se MUESTRA con mayúscula inicial; el guardado no se reescribe', /const nmShow = nm \? String\(nm\)\.charAt\(0\)\.toLocaleUpperCase\(\) \+ String\(nm\)\.slice\(1\) : nm;/.test(src) && /<span class="wspl-name" title="\$\{esc\(nmShow\)\}">\$\{esc\(nmShow\)\}<\/span>/.test(src));
ok('c moneda propia del plan dicha cuando no es la del Panel', /String\(dc\)\.toUpperCase\(\) !== String\(baseCurrency\)\.toUpperCase\(\)/.test(src) && /wspl_in_ccy:          c => `en \$\{c\}`/.test(src) && /wspl_in_ccy:          c => `in \$\{c\}`/.test(src));
ok('d «% invertido» explicado (es/en)', /wspl_share_invested_help: 'Lo que pusiste tú/.test(src) && /wspl_share_invested_help: 'What you put in/.test(src) && /t\(sh\.ka \+ '_help'\)/.test(src));
ok('e tarjetas de igual altura por fila', /\.wspl-grid \{ align-items: stretch; \}/.test(css));
// v934 (founder 16-12: «Tu espacio» en una sola línea) movió el botón dentro de la cabecera, delante de la nota de la «?».
// El contrato no cambia: existe el botón, su clic abre las PLANTILLAS y los textos están en los dos idiomas.
ok('v876 · P1-21 «+ Nuevo plan» con planes guardados: lleva a las plantillas (es/en)', /const headNew = head\.replace\([^,]+, `<button type="button" class="wspl-new" data-wspl-templates>\$\{esc\(t\('wspl_new'\)\)\}<\/button>/.test(src) && /if \(el\.hasAttribute\('data-wspl-templates'\)\)/.test(src) && /wspl_new:             '\+ Nuevo plan'/.test(src) && /wspl_new:             '\+ New plan'/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
