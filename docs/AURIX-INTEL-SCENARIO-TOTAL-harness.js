'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-SCENARIO-TOTAL-harness — v911 · comparador de Intelligence: ±100 % y «cuánto tendrías»
// ═════════════════════════════════════════════════════════════════
// Petición del founder (09-12): ver el patrimonio resultante, no sólo lo que se gana o pierde, y llegar a
// +100 % (en cripto ±50 % se queda corto). Cálculo de siempre: efecto = peso × movimiento × patrimonio.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-SCENARIO-TOTAL — comparador\n');
function node(attrs) { const a = Object.assign({}, attrs); const kids = {}; const n = { attrs: a, kids, style: { setProperty() {} }, classList: { add() {}, remove() {} }, offsetWidth: 0, textContent: '', innerHTML: '', value: '0',
  getAttribute: k => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = String(v); }, querySelector: sel => kids[sel] || null, querySelectorAll: sel => kids['ALL:' + sel] || [] }; return n; }
function card(base, blocks) {
  const c = node({ 'data-base': String(base), 'data-wmax': String(Math.max.apply(null, blocks.map(b => b.w))) });
  c.kids['ALL:.intv22-scn-block'] = blocks.map(b => { const n = node({ 'data-scn': 'top1', 'data-w': String(b.w), 'data-copy': 'top1', 'data-label': 'Bitcoin' });
    ['[data-sim-subject]', '[data-sim-pct]', '[data-sim-money]', '[data-sim-total]', '.intv5-sim-fill', '[data-sim-bar]'].forEach(k => { n.kids[k] = node({}); }); return n; });
  return c;
}
const ctx = { Math, Number, String, toBase: v => v, _intv21Pct: (v, d) => Number(v).toFixed(d || 0) + '%', _intv4Money: v => Number(v).toFixed(2) + ' $', _intccEsc: s => String(s),
  _intv4T: (k, ...a) => ({ intv5_sim_total: 'pasaría a', intv5_sim_total_now: 'hoy:' }[k] || k) };
vm.createContext(ctx);
vm.runInContext((app.match(/const _INTV5_SIM = [^;]+;/) || [''])[0] + '\n' + fnSrc('_intv5SimPct') + '\n' + fnSrc('_intv5SimApply') + '\nthis.A = _intv5SimApply; this.S = _INTV5_SIM;', ctx);
ok('rango simétrico ±100 % (centro en 0), paso 5', ctx.S.min === -100 && ctx.S.max === 100 && ctx.S.step === 5);
{ const c = card(46500, [{ w: 30000 / 46500 * 100 / 100 }]); ctx.A(c, -10, false); const b = c.kids['ALL:.intv22-scn-block'][0];
  ok('−10 % sobre un 64,5 %: −3.000 y pasaría a 43.500', /pasaría a.*43500\.00 \$/.test(b.kids['[data-sim-total]'].innerHTML), b.kids['[data-sim-total]'].innerHTML); }
{ const c = card(46500, [{ w: 30000 / 46500 }]); ctx.A(c, 100, false); const b = c.kids['ALL:.intv22-scn-block'][0];
  ok('+100 %: el efecto se duplica y pasaría a 76.500', /76500\.00 \$/.test(b.kids['[data-sim-total]'].innerHTML), b.kids['[data-sim-total]'].innerHTML); }
{ const c = card(46500, [{ w: 30000 / 46500 }]); ctx.A(c, 150, false);
  ok('fuera de rango se acota a +100 %', c.attrs['data-shock'] === '100'); }
{ const c = card(46500, [{ w: 30000 / 46500 }]); ctx.A(c, 0, false); const b = c.kids['ALL:.intv22-scn-block'][0];
  ok('0 %: dice el patrimonio de hoy', /hoy:.*46500\.00 \$/.test(b.kids['[data-sim-total]'].innerHTML)); }
{ const c = card(NaN, [{ w: 0.5 }]); ctx.A(c, 20, false); const b = c.kids['ALL:.intv22-scn-block'][0];
  ok('sin base (sin tipo de cambio): ni importe ni total, nunca una cifra inventada', b.kids['[data-sim-total]'].innerHTML === '' && b.kids['[data-sim-money]'].textContent === ''); }
{ const c = card(1000, [{ w: 1 }]); ctx.A(c, -100, false); const b = c.kids['ALL:.intv22-scn-block'][0];
  ok('−100 % sobre todo: el total nunca baja de 0', /0\.00 \$/.test(b.kids['[data-sim-total]'].innerHTML)); }
ok('marcas del rail −100 · −50 · 0 · +50 · +100', /<span>−100<\/span><span>−50<\/span><span>0<\/span><span>\+50<\/span><span>\+100<\/span>/.test(app));
ok('textos ES y EN', /intv5_sim_total: 'Tu patrimonio invertible pasaría a'/.test(app) && /intv5_sim_total: 'Your investable wealth would be'/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
