'use strict';
// AURIX-HEALTH-WORD-harness — v875 · P0-08 (INT-01): número, color, palabra y chip del Panel no se contradicen.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-HEALTH-WORD — v875 · P0-08\n');
ok('a el tramo 40–60 (ámbar) se llama «Mejorable» / «Could improve»', /intel_h_v_stable:      'Mejorable'/.test(src) && /intel_h_v_stable:      'Could improve'/.test(src));
ok('b mismos tramos fijos (mismo número ⇒ misma palabra)', /_AURIX_INTEL_HEALTH_BANDS = Object\.freeze\(\{ few: 40, spread: 60 \}\)/.test(src));
ok('c el color sale de los mismos cortes: 40–60 es ámbar', /s >= 40 \? 'amber'/.test(src));
ok('d el chip del Panel lee la MISMA palabra (owner único)', /h2 = \(typeof _intccHealthScore === 'function'\) \? _intccHealthScore\(snap\) : null;/.test(src) && /t\('teaserHealthState'\)\(h2\.label\)/.test(src));
// RE-DECIDIDO (Salud V3, 23-12): la etiqueta de dos inversiones ya no es una frase («Todo depende de
// dos posiciones») sino una palabra («Dos inversiones»), así que vuelve a llevar «Salud:» delante.
ok('f V3 · «Dos inversiones» lleva «Salud:» como las demás palabras', /\? t\('teaserHealthState'\)\(h2\.label\)   \/\/ SALUD V3/.test(src) && !/h2\.band === 'two_positions' \? h2\.label/.test(src));
ok('e ya no queda «Estable» como palabra de Salud', !/intel_h_v_\w+:\s+'Estable'/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
