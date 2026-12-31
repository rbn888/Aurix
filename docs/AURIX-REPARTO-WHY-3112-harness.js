'use strict';
// AURIX-REPARTO-WHY-3112-harness — porqué del chip del Panel (Marketing 31-12): con «Concentración alta» dice lo
// mismo que la Salud, y la frase del equivalente no sale si redondeado es ≥ N. La marca en texto es «Aurix».
const fs = require('fs'), path = require('path'), vm = require('vm');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
const fn = (name) => { const i = app.indexOf('function ' + name + '('); let d = 0, j = app.indexOf('{', i);
  for (let k = j; k < app.length; k++) { if (app[k] === '{') d++; else if (app[k] === '}' && --d === 0) return app.slice(i, k + 1); } };
console.log('AURIX-REPARTO-WHY-3112 — porqué del chip\n');
const ctx = { _AURIX_FACT_MATERIAL: { concentrationPct: 25 }, SALUD: 'Tus inversiones dependen mucho de una posición: Microsoft pesa el 31,6 % de lo invertido.',
  _aurixRepartoChip: () => 'chip', t: (k) => k === 'rep_why_eff' ? (n, e) => `tus ${n} pesan como unas ${e}` : k };
vm.createContext(ctx);
vm.runInContext(fn('_aurixTopConcentrated') + fn('_aurixRepartoWhy') + ';function _intccHealthReading(){ return { read: SALUD }; }', ctx);
const W = (h) => vm.runInContext('_aurixRepartoWhy(' + JSON.stringify(h) + ')', ctx);
ok('Demo de Marketing (MSFT 31,6 %, N 5, E 4,5): dice lo de Salud, no «unas 5 iguales»', W({ band: 'balanced', label: 'x', positions: 5, effectiveN: 4.5, topInvPct: 31.6 }) === ctx.SALUD);
ok('Sin concentración y E redondeado ≥ N: sin frase', W({ band: 'balanced', label: 'x', positions: 5, effectiveN: 4.6, topInvPct: 22 }) === '');
ok('Sin concentración y E < N: la frase del equivalente', W({ band: 'balanced', label: 'x', positions: 8, effectiveN: 5.2, topInvPct: 22 }) === 'tus 8 pesan como unas 5');
ok('Sin el dato del peso: nunca la frase de Salud', W({ band: 'balanced', label: 'x', positions: 8, effectiveN: 5.2, topInvPct: null }) === 'tus 8 pesan como unas 5');
ok('Aviso del primer análisis: «Aurix», no «AURIX»', /fintelDesc:\s+'Aurix ya ha analizado/.test(app) && /fintelDesc:\s+'Aurix has analyzed/.test(app) && !/AURIX ya ha analizado/.test(app));
console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
