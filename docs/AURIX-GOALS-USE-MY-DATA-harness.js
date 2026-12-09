'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-GOALS-USE-MY-DATA-harness — v912 · M14 · Objetivos: «Usar mi patrimonio», rentabilidad editable, plazo en meses
// ═════════════════════════════════════════════════════════════════
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-GOALS-USE-MY-DATA — Objetivos financieros\n');
const mk = (o) => { const c = Object.assign({ Math, Number, String, baseCurrency: 'EUR', lang: 'es', _wsgCcy: g => g.currency, _aurixAssessValuationCompleteness: () => ({ totalActive: 1, complete: true }), investableValueBase: () => 27600.456 }, o || {});
  vm.createContext(c); vm.runInContext(fnSrc('_wsgRealWealthForGoal') + '\n' + fnSrc('_wsgSpan') + '; this.R = _wsgRealWealthForGoal; this.S = _wsgSpan;', c); return c; };
ok('objetivo en tu moneda: tu total financiero de hoy, a céntimos', mk().R({ currency: 'EUR' }) === 27600.46);
ok('objetivo en otra moneda: no se ofrece (un total en € no es una cifra en $)', mk().R({ currency: 'USD' }) === null);
ok('valoración incompleta: no se ofrece (el total saldría corto)', mk({ _aurixAssessValuationCompleteness: () => ({ totalActive: 1, complete: false }) }).R({ currency: 'EUR' }) === null);
const S = mk().S;
ok('plazo: 13 meses → «1 año y 1 mes» (antes «2 años»)', S(13) === '1 año y 1 mes', S(13));
ok('plazo: 8 meses → «8 meses»; 24 → «2 años»; 97 → «8 años y 1 mes»', S(8) === '8 meses' && S(24) === '2 años' && S(97) === '8 años y 1 mes');
ok('en inglés', mk({ lang: 'en' }).S(13) === '1 year and 1 month');
ok('la rentabilidad que el cálculo ya admitía (`g.ret`) se puede escribir', /data-wsg-input="ret"/.test(app) && /wsg_f_ret: 'Rentabilidad supuesta \(anual\)'/.test(app) && /_wsNumOrNull\(g\.ret\)/.test(fnSrc('_wsgAssumedRatePct')));
ok('el botón sólo rellena el campo (gesto del usuario, editable); no sincroniza solo', /input\.value = _wsFormatInputNumber\(String\(v\)\);\s*_wsgOnInput\(input\);/.test(fnSrc('_wsgUseReal')));
ok('el botón está en la delegación de clics de Workspace', /\[data-wsg-create\],\[data-wsg-usereal\],/.test(app) && /if \(t\.hasAttribute\('data-wsg-usereal'\)\) \{ _wsgUseReal\(t\); return; \}/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
