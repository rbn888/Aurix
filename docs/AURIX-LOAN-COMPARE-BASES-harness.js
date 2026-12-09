'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-LOAN-COMPARE-BASES-harness — v911 · M8 · el simulador de préstamos no vende un «ahorro» que no lo es
// ═════════════════════════════════════════════════════════════════
// Encargo 09-12: comparando 250.000 € (A) con 180.000 € (B) decía «Ahorras 101.845,79 € en intereses»: es
// pedir menos dinero, no un ahorro. Y el anillo decía 40 % cuando eran 39,6 %.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-LOAN-COMPARE-BASES — comparar préstamos con bases iguales\n');
const ES = {}; const grab = k => { const m = new RegExp('\\n\\s+' + k + ':\\s+([^\\n]+),\\n').exec(app); return m ? m[1] : 'null'; };
const ctx = { Math, Number, String, Intl, lang: 'es', _intccEsc: s => String(s), _wsMoney: v => Number(v).toFixed(2) + ' €', t: k => ES[k] };
vm.createContext(ctx);
['wsloan_cmp_insight', 'wsloan_cmp_insight_save', 'wsloan_cmp_insight_prin', 'wsloan_cmp_insight_prin_mixed', 'wsloan_cmp_newpay', 'wsloan_cmp_dcuota', 'wsloan_cmp_dint', 'wsloan_cmp_dyears', 'wsloan_cmp_incomplete', 'wsloan_ins_interest'].forEach(k => { ES[k] = vm.runInContext('(' + grab(k) + ')', ctx); });
ES.wstool_unit_years = 'años';
vm.runInContext(['_wsNum', 'calculateLoan', '_wsNumOrNull', '_wsLoanCmpOutHtml', '_wsLoanSharePct'].map(fnSrc).join('\n') + '; this.O = _wsLoanCmpOutHtml; this.L = calculateLoan; this.P = _wsLoanSharePct;', ctx);
{ const h = ctx.O({ principal: '250000', rate: '3,25', years: '30', insurance: '25', fees: '0', bPrincipal: '180000', bRate: '3,25', bYears: '30' });
  ok('importes distintos: NO dice «ahorras»', !/Ahorras/.test(h), h.replace(/<[^>]+>/g, ' ').slice(-220));
  ok('…dice lo que es: B pide 70.000 € menos y por eso paga menos intereses', /Comparas importes distintos: B pide 70000\.00 € menos, por eso paga [\d.]+ € menos de intereses/.test(h)); }
{ const h = ctx.O({ principal: '180000', rate: '3', years: '20', bPrincipal: '170000', bRate: '4', bYears: '30' });
  ok('importe Y tipo/plazo distintos: describe sin atribuir causa (revisión v911)', !/por eso/.test(h) && /importe, tipo o plazo distintos: B pide 10000\.00 € menos y paga [\d.]+ € más de intereses/.test(h), h.replace(/<[^>]+>/g, ' ').slice(-200)); }
{ const h = ctx.O({ principal: '200000', rate: '3,5', years: '30', bPrincipal: '200000', bRate: '3,5', bYears: '20' });
  ok('mismo importe, otro plazo: el ahorro sí es ahorro', /Ahorras [\d.]+ € en intereses a cambio de pagar [\d.]+ € más al mes\./.test(h)); }
{ const r = ctx.L({ principal: '180000', rate: '3,25', years: '30' });
  ok('anillo y frase con la MISMA cifra y un decimal', ctx.P(r.interestShare) === new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(r.interestShare) + ' %');
  ok('la frase ya no afirma «más del X %» redondeando hacia arriba', /wsloan_ins_interest: pct => `El \$\{pct\} del coste total serán intereses\.`/.test(app)); }
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
