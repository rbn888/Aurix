'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-UNITS-harness — v914 · Intelligence: «Tu patrimonio, en otras medidas»
// ═════════════════════════════════════════════════════════════════
// Una lectura que cambia cada día y se entiende sola: el MISMO total del hero (investableValueUSD) dividido
// entre el precio real de hoy del oro (GC=F), bitcoin y SPY. Sin precio fiable, esa medida no sale; sin
// ninguna, no hay card. Nunca una cifra inventada.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-UNITS — en otras medidas\n');
function mk(tot, px, failed, incomplete) {
  const c = { Number, Intl, String, Object, lang: 'es', _aurixAssessValuationCompleteness: () => ({ totalActive: 2, complete: !incomplete }), investableValueUSD: () => tot, formatBase: v => v.toFixed(2) + ' $', toBase: v => v, _intv4T: (k, ...a) => k + (a.length ? '(' + a.join('|') + ')' : ''),
    _intv10Px: { at: Date.now(), loading: false, failed: !!failed, px } };
  vm.createContext(c); vm.runInContext(fnSrc('_intv10Num') + '\n' + fnSrc('_intv10Icon') + '\nfunction _intv10Ensure() {}\n' + fnSrc('_intv10UnitsHtml') + '; this.H = _intv10UnitsHtml;', c);
  return c.H(s => String(s));
}
{ const h = mk(46500, { gold: 3800.7, btc: 50551, spy: 725.31 });
  ok('oro: 46.500 / 3.800,70 = 12,2 onzas (≈ 381 g)', /intv10-big">12,2<\/p>[\s\S]*intv10_gold_s\(381\)/.test(h), h.slice(0, 300));
  ok('bitcoin: 0,920', /intv10-big">0,920</.test(h));
  // F1 (14-12) re-decide: con un decimal (64,1 × 725,31 ≈ 46.500); «64» no multiplica al total. Sin ticker.
  ok('SPY: 64,1 participaciones, sin ticker', /intv10-big">64,1</.test(h) && !/\(SPY\)/.test(h)); }
ok('sin precio de una medida, esa medida no sale', !/is-btc/.test(mk(46500, { gold: 3800.7, spy: 725.31 })));
ok('sin ningún precio fiable (o fallo): no hay card', mk(46500, null, true) === '' && mk(46500, {}) === '');
ok('valoración parcial (un activo sin precio): no hay card', mk(46500, { gold: 3800.7 }, false, true) === '');
ok('sin patrimonio: no hay card', mk(0, { gold: 1 }) === '');
ok('mientras llegan los precios: esqueleto, sin cifras', /aria-busy="true"/.test(mk(46500, null)) && !/intv10-big/.test(mk(46500, null)));
ok('sólo precios en USD, no caducados', /String\(row\.currency \|\| 'USD'\)\.toUpperCase\(\) === 'USD' && !row\.stale/.test(fnSrc('_intv10Ensure')));
ok('posición declarada en móvil (si no, se pintaría antes del hero)', /@media \(max-width: 1023px\) \{ \.intv10-units \{ order: 16; \} \}/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
