'use strict';
// AURIX-TOOLS-NOT-PLANS-harness — v891 (founder 07-12)
// CONTRATO: en «Tus planes» del Panel sólo PLANTILLAS con datos vivos. Un cálculo guardado de una HERRAMIENTA
// (interés compuesto, préstamo, escenarios) nunca se publica como plan —aunque tenga la marca antigua
// `dashPinned`— ni se ofrece «Añadir al Panel» sobre él: la herramienta se FIJA como acceso directo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-TOOLS-NOT-PLANS — v891\n');
const i0 = app.indexOf('const _WSPL_TYPES = Object.freeze({'), i1 = app.indexOf('\n});', i0) + 4;
const cx = { Object }; vm.createContext(cx);
vm.runInContext(app.slice(i0, i1) + '\n' + fnSrc('_wsDocDashable') + '\n' + fnSrc('_wsPlanOnDash'), cx);
ok('1 · una herramienta con la marca antigua `dashPinned` ya no sale en «Tus planes»', ['compound_growth', 'loan_simulation', 'scenario_compare'].every(ty => cx._wsPlanOnDash({ type: ty, dashPinned: true }) === false));
ok('2 · ni se ofrece «Añadir al Panel» sobre ella', ['compound_growth', 'loan_simulation', 'scenario_compare'].every(ty => cx._wsDocDashable({ type: ty }) === false));
ok('3 · las plantillas siguen igual (presupuesto, cobros, diario, inmobiliario)', ['monthly_budget', 'receivables_app', 'trade_journal', 'real_estate_portfolio'].every(ty => cx._wsDocDashable({ type: ty }) === true && cx._wsPlanOnDash({ type: ty }) === true && cx._wsPlanOnDash({ type: ty, dashHidden: true }) === false));
ok('4 · los menús preguntan a la regla única (no a _WSPL_TYPES a pelo)', (app.match(/_wsDocDashable\(/g) || []).length >= 5 && /const _dashItem = _wsDocDashable\(_openDoc\)/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
