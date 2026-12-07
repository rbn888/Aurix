'use strict';
// AURIX-MOVERS-CLOSE-harness — v893
// CONTRATO: «Qué movió» se cierra con «Resto de tus activos», «Sin atribuir a un activo» (si ≠ 0) y «Total del
// periodo», calculados sobre los valores ya redondeados: filas + resto + sin atribuir = total, EXACTO.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-MOVERS-CLOSE — v893\n');
const cx = { Math, Number, _intv4T: k => k, _intv21Pp: v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + ' pp' };
vm.createContext(cx); vm.runInContext(fnSrc('_intv21MoversCloseHtml'), cx);
const esc = x => String(x);
const vals = h => [...h.matchAll(/<span>([^<]*)<\/span><span>([+−][0-9.]+) pp<\/span>/g)].map(m => ({ k: m[1], v: (m[2][0] === '−' ? -1 : 1) * Number(m[2].slice(1)) }));
// Caso del informe: filas −9,00 y +2,02; suma de todos −6,98; total −7,2.
const att = { ups: [{ c: 2.0213 }], downs: [{ c: -9.0049 }], sum: -6.9836, twr: -7.2004 };
const h = cx._intv21MoversCloseHtml(att, esc), v = vals(h);
const rows = Math.round(2.0213 * 100) / 100 + Math.round(-9.0049 * 100) / 100;
const total = v.find(x => x.k === 'intv21_mv_total').v, rest = (v.find(x => x.k === 'intv21_mv_rest') || { v: 0 }).v, un = (v.find(x => x.k === 'intv21_mv_unattr') || { v: 0 }).v;
ok('1 · el total del periodo aparece (−7,20)', total === -7.2, v);
ok('2 · filas + resto + sin atribuir = total, exacto con los redondeos pintados', Math.abs(rows + rest + un - total) < 1e-9, { rows, rest, un, total });
ok('3 · «sin atribuir» se dice cuando existe (−0,22)', Math.abs(un - (-0.22)) < 1e-9);
const h2 = cx._intv21MoversCloseHtml({ ups: [{ c: 1 }], downs: [], sum: 1, twr: 1 }, esc);
ok('4 · sin resto ni diferencia: sólo el total', !/intv21_mv_rest|intv21_mv_unattr/.test(h2) && /intv21_mv_total/.test(h2));
ok('5 · la tarjeta lo pinta antes de la nota', /\$\{_intv21MoversCloseHtml\(att, esc\)\}\n      <p class="intv21-foot">/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
