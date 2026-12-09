'use strict';
// AURIX-DATE-ONE-FORMAT-harness — v916 · M11: una fecha, un formato por idioma.
// (1) El selector de meses del Presupuesto usa UN formato en toda la lista (antes el elegido «dic 2026» y el
// resto «diciembre de 2026»). (2) Bajo cada campo de fecha nativo —que el navegador pinta en SU formato— se
// escribe la fecha en el idioma de la app, el mismo formato que el resto de Aurix.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const fnSrc = n => braceSlice(app, app.indexOf('function ' + n + '('));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-DATE-ONE-FORMAT\n');
ok('Presupuesto: todas las opciones con el mismo formato corto', /esc\(_wsPeriodLabelShort\(k\)\) \+ '<\/option>'/.test(fnSrc('_wsBudgetPeriodHtml')) && !/_wsPeriodLabel\(k\)/.test(fnSrc('_wsBudgetPeriodHtml')));
for (const [lg, want] of [['es', '5 dic 2026'], ['en', '5 Dec 2026']]) {
  const c = { lang: lg, Date, String, Number }; vm.createContext(c); vm.runInContext(fnSrc('_aurixDateEchoText') + '; this.F = _aurixDateEchoText;', c);
  const got = c.F('2026-12-05'); ok(`eco ${lg}: «${want}»`, got === want, got);
  ok(`eco ${lg}: vacío o inválido → nada`, c.F('') === '' && c.F('12/05/2026') === '');
}
ok('se escribe al cambiar, al aparecer el campo y cuando el código fija la fecha', /\['input', 'change'\]\.forEach/.test(app) && /new MutationObserver/.test(app) && (app.match(/try \{ _aurixDateEcho\((d|_ppd)\); \} catch \(_\) \{\}/g) || []).length === 3);
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
