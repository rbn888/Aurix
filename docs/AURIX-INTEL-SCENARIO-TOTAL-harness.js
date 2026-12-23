'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-SCENARIO-TOTAL-harness — v911/v913 · «¿Y si…?»: ±100 %, lo que valdría tu cartera como protagonista
// ═════════════════════════════════════════════════════════════════
// v911: rango ±100 % y patrimonio resultante. v913 (founder: «simplona, frase larga»): el resultado pasa a un
// bloque protagonista (cifra grande animada + cápsula de diferencia + barras Hoy/Escenario) de la dependencia
// elegida; atajos de movimiento. Cálculo de siempre: efecto = peso × movimiento × patrimonio.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-SCENARIO-TOTAL — «¿Y si…?»\n');
function node(attrs) { const a = Object.assign({}, attrs); const kids = {}; const cls = new Set();
  const n = { attrs: a, kids, cls, style: { setProperty() {} }, classList: { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => on ? cls.add(c) : cls.delete(c), contains: c => cls.has(c) }, offsetWidth: 0, textContent: '', innerHTML: '', value: '0', hidden: false,
    getAttribute: k => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = String(v); }, querySelector: sel => kids[sel] || null, querySelectorAll: sel => kids['ALL:' + sel] || [] }; return n; }
function card(base, ws, slot) {
  const c = node({ 'data-base': String(base), 'data-wmax': String(Math.max.apply(null, ws)), 'data-hero-slot': String(slot || 0) });
  const blocks = ws.map((w, i) => { const n = node({ 'data-scn': 'top1', 'data-w': String(w), 'data-copy': 'top1', 'data-label': 'Bitcoin', 'data-dep-slot': String(i) });
    ['[data-sim-subject]', '[data-sim-pct]', '[data-sim-money]', '.intv5-sim-fill', '[data-sim-bar]'].forEach(k => { n.kids[k] = node({}); }); return n; });
  c.kids['ALL:.intv22-scn-block'] = blocks;
  const hero = node({}); ['[data-hero-k]', '[data-hero-l]', '[data-hero-total]', '[data-hero-delta]', '[data-hero-w]', '[data-hero-now-bar]', '[data-hero-sim-bar]', '[data-hero-now]', '[data-hero-sim]'].forEach(k => { hero.kids[k] = node({}); });
  c.kids['[data-sim-hero]'] = hero; c.kids['ALL:[data-sim-set]'] = [];
  return { c, hero, blocks };
}
const ctx = { Math, Number, String, toBase: v => v, matchMedia: () => ({ matches: true }), performance: { now: () => 0 }, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  _intv21Pct: (v, d) => Number(v).toFixed(d || 0) + '%', _intv4Money: v => Number(v).toFixed(2) + ' $', _intccEsc: s => String(s), _intv4MoneyShort: v => Math.round(v) + '$',
  _intv4T: (k, ...a) => { const T = { intv9_hero_now: 'hoy', intv9_hero_from: v => 'pasaría de ' + v + ' a', intv9_hero_why_asset: (n, w, m, i, up) => n + ' pesa ' + w + (up ? ' sube ' : ' cae ') + m + ' ⇒ ' + i }; const v = T[k]; return typeof v === 'function' ? v(...a) : (v || k); } };
vm.createContext(ctx);
vm.runInContext((app.match(/const _INTV5_SIM = [^;]+;/) || [''])[0] + '\n' + ['_intv5SimPct', '_intv9WeightLabel', '_intv9HeroPaint', '_intv5SimApply'].map(fnSrc).join('\n') + '\nthis.A = _intv5SimApply; this.S = _INTV5_SIM;', ctx);
ok('rango simétrico ±100 % (centro en 0), paso 5', ctx.S.min === -100 && ctx.S.max === 100 && ctx.S.step === 5);
{ const { c, hero } = card(46500, [30000 / 46500]); ctx.A(c, -10, false);
  ok('protagonista: −10 % sobre un 64,5 % ⇒ tu cartera valdría 43.500', hero.kids['[data-hero-total]'].textContent === '43500.00 $', hero.kids['[data-hero-total]'].textContent);
  ok('…la diferencia en la cápsula (−3.000 · −6,5 %)', /^−3000\.00 \$ \(−6\.5%\)$/.test(hero.kids['[data-hero-delta]'].textContent), hero.kids['[data-hero-delta]'].textContent);
  ok('…y el signo colorea el bloque (down)', hero.attrs['data-dir'] === 'down');
  ok('barras en la misma escala: hoy llena, escenario encoge', hero.kids['[data-hero-now-bar]'].style.width === '100.00%' && hero.kids['[data-hero-sim-bar]'].style.width === (43500 / 46500 * 100).toFixed(2) + '%'); }
{ const { c, hero } = card(46500, [30000 / 46500]); ctx.A(c, 100, false);
  ok('+100 %: 76.500 y la barra del escenario llena el carril', hero.kids['[data-hero-total]'].textContent === '76500.00 $' && hero.kids['[data-hero-sim-bar]'].style.width === '100.00%'); }
{ const { c, hero, blocks } = card(46500, [30000 / 46500, 43000 / 46500], 1); ctx.A(c, -10, false);
  ok('la protagonista es la fila elegida (tres mayores: 42.200)', hero.kids['[data-hero-total]'].textContent === '42200.00 $' && blocks[1].cls.has('is-hero') && !blocks[0].cls.has('is-hero')); }
{ const { c, hero } = card(46500, [0.5]); ctx.A(c, 0, false);
  ok('0 %: tu patrimonio de hoy, sin cápsula ni explicación', hero.kids['[data-hero-l]'].textContent === 'hoy' && hero.kids['[data-hero-total]'].textContent === '46500.00 $' && hero.kids['[data-hero-delta]'].hidden === true && hero.kids['[data-hero-w]'].textContent === ''); }
{ const { c, hero } = card(46500, [30000 / 46500]); ctx.A(c, -25, false);
  // RE-DECIDIDO (v942, founder 22-12): menos texto. «Tu cartera valdría» + la cifra, y el porqué en
  // UNA línea con el peso de lo que se mueve (el movimiento ya lo dice la pregunta).
  ok('se entiende: «valdría» y el peso de lo que se mueve', hero.kids['[data-hero-l]'].textContent === 'intv9_hero_would' && /^intv9_hero_weight$|64\.5/.test(hero.kids['[data-hero-w]'].textContent) /* el arnés devuelve la clave */, hero.kids['[data-hero-w]'].textContent); }
{ const { c, hero } = card(NaN, [0.5]); ctx.A(c, 20, false);
  ok('sin tipo de cambio: ni total ni diferencia (nunca una cifra inventada)', hero.kids['[data-hero-total]'].textContent === '—' && hero.kids['[data-hero-delta]'].textContent === ''); }
{ const { c, hero } = card(1000, [1]); ctx.A(c, -100, false);
  ok('−100 % sobre todo: nunca por debajo de 0', hero.kids['[data-hero-total]'].textContent === '0.00 $'); }
// RE-DECIDIDO (v942): cuatro atajos (−25 −10 +10 +25) repartidos en una línea, y arranque en +10.
ok('título original «¿Y si…?» y atajos −25…+25', /intv9_whatif_title: '¿Y si…\?'/.test(app) && /\[-25, -10, 10, 25\]\.map\(x => `<button type="button" class="intv9-preset/.test(app) && /start: 10 \}/.test(app));
ok('atajos en UNA línea (cuatro columnas iguales)', /\.intv9-whatif \.intv9-presets \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/.test(require('fs').readFileSync(require('path').join(root, 'styles.css'), 'utf8')));
ok('la frase larga «tu cartera pasaría a…» ya no se pinta en cada fila', !/data-sim-total/.test(app));
ok('la animación cuenta entre dos estados reales (desde la cifra que se veía) y respeta movimiento reducido', /const from = Number\(totEl\.getAttribute\('data-v'\)\);/.test(fnSrc('_intv9HeroPaint')) && /prefers-reduced-motion: reduce/.test(fnSrc('_intv9HeroPaint')));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
