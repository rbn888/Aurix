'use strict';
// AURIX-DEMO-DATES-harness — v876 · P1-20: el ejemplo de Control de cobros no nace «Vencido».
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-DEMO-DATES — v876 · P1-20\n');
const c = { Date, String }; vm.createContext(c); vm.runInContext(fnSrc('_wsRecvDemo'), c);
const due = c._wsRecvDemo().find(x => x.id === 'rc_d3').dueDate;
const t = new Date(due + 'T12:00:00').getTime();
ok('a el vencimiento de ejemplo es una fecha ISO futura (≈ +15 días)', /^\d{4}-\d{2}-\d{2}$/.test(due) && t > Date.now() + 13 * 864e5 && t < Date.now() + 17 * 864e5, due);
ok('b ya no queda la fecha fija de 2024', !/dueDate: '2024-01-15'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
