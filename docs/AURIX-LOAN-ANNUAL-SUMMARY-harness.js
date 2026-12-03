'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-LOAN-ANNUAL-SUMMARY-harness — v876 · P1-18
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: la amortización de Préstamos se publica por AÑO (desplegable en sus meses).
// Cada cifra anual es la SUMA de las mensuales de la misma tabla y el saldo es el del último
// mes del año; un último año parcial agrupa sólo sus meses; no hay segundo cálculo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }

let pass = 0, fail = 0;
function ok(n, c, extra) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } }
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

const ctx = { Number, Math, Object, Array, String, console };
vm.createContext(ctx);
// Entradas numéricas: el parser tolerante no es lo que se certifica aquí.
vm.runInContext('function _wsNum(v){ return Number(v) || 0; } var lang = "es";', ctx);
['calculateLoan', '_wsLoanAmortYears'].forEach(fn => vm.runInContext(fnSrc(fn), ctx));
const G = n => vm.runInContext(n, ctx);

console.log('AURIX-LOAN-ANNUAL-SUMMARY — amortización por año\n');

{
  const res = G('calculateLoan')({ principal: 180000, rate: 3.25, years: 30 });
  const ys = G('_wsLoanAmortYears')(res.table);
  ok('1 · 30 años ⇒ 30 filas anuales (no 360)', ys.length === 30 && res.table.length === 360, ys.length);
  let allOk = true;
  ys.forEach(y => {
    const ms = res.table.filter(x => Math.floor((x.month - 1) / 12) === y.year - 1);
    const sum = k => ms.reduce((s, x) => s + x[k], 0);
    if (!(near(y.payment, sum('payment')) && near(y.principal, sum('principal')) && near(y.interest, sum('interest')) && y.balance === ms[ms.length - 1].balance && y.months.length === 12)) allOk = false;
  });
  ok('2 · cada año = suma de sus 12 meses; saldo = el del mes 12', allOk);
  const tp = ys.reduce((s, y) => s + y.principal, 0), ti = ys.reduce((s, y) => s + y.interest, 0);
  ok('3 · capital de todos los años = principal; intereses = total del préstamo', near(tp, 180000) && near(ti, res.totalInterest), tp + ' / ' + ti);
  ok('4 · el último año cierra con saldo 0', ys[ys.length - 1].balance === 0);
}
{
  const res = G('calculateLoan')({ principal: 20000, rate: 5, years: 2.5 });
  const ys = G('_wsLoanAmortYears')(res.table);
  ok('5 · plazo de 2,5 años ⇒ 3 años, el último con 6 meses', ys.length === 3 && ys[2].months.length === 6, ys.map(y => y.months.length).join(','));
}
{
  const res = G('calculateLoan')({ principal: 12000, rate: 0, years: 1 });
  const ys = G('_wsLoanAmortYears')(res.table);
  ok('6 · sin interés: un año, 12.000 de capital y 0 de interés', ys.length === 1 && near(ys[0].principal, 12000) && ys[0].interest === 0);
  ok('7 · tabla vacía ⇒ sin años', G('_wsLoanAmortYears')([]).length === 0);
}
const src = fnSrc('_wsLoanAmortHtml');
ok('8 · la vista usa el agrupado anual y desplegables nativos', /_wsLoanAmortYears\(res\.table\)/.test(src) && /<details class="wsloan-yr">/.test(src));
ok('9 · ya no se pintan las 360 filas ni las 360 tarjetas planas', !/wsloan-amort-table/.test(src) && !/wsloan-amort-card/.test(src));
ok('10 · textos en es y en', /wsloan_am_year:\s*'Año'/.test(app) && /wsloan_am_year:\s*'Year'/.test(app) && /wsloan_am_paid:\s*'Pagado'/.test(app) && /wsloan_am_paid:\s*'Paid'/.test(app));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
