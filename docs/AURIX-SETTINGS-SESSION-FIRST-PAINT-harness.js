'use strict';
// AURIX-SETTINGS-SESSION-FIRST-PAINT-harness — v885 (informe 05-12 §1.6)
// CONTRATO: Ajustes describe la sesión real desde que se resuelve, no sólo al abrirse. Con sesión Premium
// el panel oculto decía «Local · sin sesión» y el email vacío (lector de pantalla, captura, render lento).
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-SETTINGS-SESSION-FIRST-PAINT — v885\n');
ok('1 · al resolverse el derecho (sesión + plan) se rellena Ajustes', /_settingsPopulate\(\)/.test(fnSrc('_aurixEntApplyToUi')));
ok('2 · y al quedar lista la cartera de la sesión', /dispatchEvent\(new CustomEvent\('aurix:portfolio-ready'\)\); \} catch \(_\) \{\}\n\s*try \{ if \(typeof _settingsPopulate === 'function'\) _settingsPopulate\(\); \} catch \(_\) \{\}/.test(app));
ok('3 · rellenar Ajustes sólo pinta: ni red, ni escritura, ni listeners', !/fetch\(|supabase|await |localStorage\.setItem|addEventListener/.test(fnSrc('_settingsPopulate')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
