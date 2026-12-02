'use strict';
// AURIX-CALC-VALIDATION-harness — v875 · P0-06 (ESP-M-03, ESP-M-07, ESP-M-10, D-04).
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n + (info ? '  [' + info + ']' : '')); } else { fail++; console.log('  ✗ ' + n + (info ? '  [' + info + ']' : '')); } }
console.log('AURIX-CALC-VALIDATION — v875 · P0-06\n');
const sb = { lang: 'es', String, Number, Math, parseFloat, isFinite, isNaN };
vm.createContext(sb);
['_wsNum', '_wsNumOrNull', '_wsNumIssue'].forEach(n => vm.runInContext(fn(n), sb));
const el = (v, unit) => ({ value: v, parentNode: { querySelector: () => (unit ? { textContent: unit } : null) } });
const I = (v, unit) => { sb.__e = el(v, unit); return JSON.stringify(vm.runInContext('_wsNumIssue(__e)', sb)); };
ok('es: «3,268,5» ⇒ número mal escrito', I('3,268,5', '%') === '{"block":"malformed"}');
ok('es: «1.000.000» y «1.000.000,5» ⇒ válidos', I('1.000.000', '€') === 'null' && I('1.000.000,5', '€') === 'null');
ok('es: «68,5» % ⇒ calcula con aviso', I('68,5', '%') === '{"warn":"unrealistic"}');
ok('es: «668,5» % ⇒ bloquea', I('668,5', '%') === '{"block":"over100"}');
ok('es: «30» % ⇒ sin aviso; «5» ⇒ sin aviso', I('30', '%') === 'null' && I('5', '%') === 'null');
ok('negativo ⇒ bloquea (importe o %)', I('-1000', '€') === '{"block":"negative"}' && I('-2', '%') === '{"block":"negative"}');
ok('vacío ⇒ nada', I('', '%') === 'null');
sb.lang = 'en';
ok('en: «3.268.5» ⇒ mal escrito; «1,000,000.5» ⇒ válido', I('3.268.5', '%') === '{"block":"malformed"}' && I('1,000,000.5', '$') === 'null');
ok('en: «68.5» % ⇒ aviso', I('68.5', '%') === '{"warn":"unrealistic"}');
ok('en captura, antes del despachador: lo que bloquea NO llega al cálculo', /document\.addEventListener\('input', e => \{\n    const el = e\.target;\n    if \(!_wsFmtTarget\(el\)\) return;\n    const v = _wsNumIssue\(el\);\n    _wsNumIssueHint\(el, v\);\n    if \(v && v\.block\) e\.stopImmediatePropagation\(\);\n  \}, true\);/.test(src));
ok('un número mal escrito no se «formatea» al salir', /if \(v && v\.block\) e\.stopImmediatePropagation\(\);   \/\/ no se «formatea»/.test(src));
ok('avisos bajo la rejilla, con el nombre del campo (no descolocan las celdas)', /ws4-num-hints/.test(fn('_wsNumIssueHint')) && /name \+ ': '/.test(fn('_wsNumIssueHint')));
ok('textos es/en', /wsnum_over100:     'Debe estar entre 0 y 100 %\.'/.test(src) && /wsnum_over100:     'Must be between 0 and 100%\.'/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
