'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-A17M-CARD-NEUTRAL-harness — 17M · lote 3 · tarjetas del Panel sin luz por rendimiento
// ═════════════════════════════════════════════════════════════════
// 00-Movil «Semántica visual» + orden de Rubén (29-12): conservar la identidad de cada tarjeta y revisar el
// resplandor rojizo de Acciones. (1) Una variación que redondea a cero nunca se escribe «−0,00 %» ni se
// pinta en rojo. (2) Fondo, borde y sombra de la tarjeta no dependen del rendimiento (sube, baja, cero, sin
// dato). (3) El halo de Acciones conserva su familia cálida sin el tono rojizo del naranja-600 sobre azul.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-A17M-CARD-NEUTRAL — tarjetas sin luz por rendimiento, nunca «−0,00 %»\n');

function disp(pct, lng) {
  const c = { Math, Number, String, lang: lng || 'es',
    activeAssets: () => [{ type: 'stock' }], _aurixDisplayCategory: () => 'stock', _aurixPositionInBase: a => a,
    computeCategoryPerformance: () => ({ state: 'ready', returnPct: pct }),
    _aurixPctDigits: (v, d) => (lng === 'en' ? v.toFixed(d) : v.toFixed(d).replace('.', ',')) };
  vm.createContext(c);
  vm.runInContext(fnSrc('_aurixCatReturnDisplay') + '\nthis.D = _aurixCatReturnDisplay;', c);
  return c.D('stock');
}
{ const r = disp(-0.003);
  ok('−0,003 % ⇒ «0,00 %» sin signo y en tono neutro (nunca «−0,00 %» en rojo)', r.text === '0,00 %' && r.tone === 'flat', JSON.stringify(r)); }
{ const r = disp(0.004);
  ok('+0,004 % ⇒ también «0,00 %» neutro (el signo no inventa una subida)', r.text === '0,00 %' && r.tone === 'flat', JSON.stringify(r)); }
{ const r = disp(-0.003, 'en');
  ok('EN: «0.00%» sin signo', r.text === '0.00%' && r.tone === 'flat', JSON.stringify(r)); }
{ const a = disp(1.234), b = disp(-1.234);
  ok('una variación real conserva signo y tono', a.text === '+1,23 %' && a.tone === 'up' && b.text === '−1,23 %' && b.tone === 'down', JSON.stringify([a, b])); }
{ const r = disp(-0.005);
  ok('−0,005 % redondea a −0,01 %: sigue siendo bajada', r.text === '−0,01 %' && r.tone === 'down', JSON.stringify(r)); }

ok('REVIEW · la cabecera del detalle de categoría tampoco escribe «−0,00 %» (el importe conserva su signo)',
  /const pctSign = Number\(Math\.abs\(pct\)\.toFixed\(2\)\) === 0 \? '' : sign;/.test(fnSrc('_aurixCategoryPerfUpdateHeader')) && /\(\$\{pctSign\}/.test(fnSrc('_aurixCategoryPerfUpdateHeader')));
// Superficie de la tarjeta: ninguna regla de fondo/borde/sombra cuelga del tono del rendimiento.
const surf = css.split('}').filter(r => /\.cat-card(?![-\w])[^{]*\{/.test(r) && /(background|border|box-shadow)\s*:/.test(r));
const tonal = surf.filter(r => /\.cat-card(\.(up|down|flat|is-up|is-down|is-neg|is-pos)|:has\([^)]*\.(up|down)\))/.test(r.split('{')[0]));
ok('fondo, borde y sombra de la tarjeta no dependen de subida, bajada, cero ni falta de dato', tonal.length === 0, tonal.map(r => r.split('{')[0].trim()).join(' | '));
ok('el tono del rendimiento sólo colorea la cifra (cat-card-return / -m)', /\.cat-card \.cat-card-return\.down \{ color: var\(--red\); \}/.test(css) && /\.cat-card \.cat-card-return-m\.down \{ color: var\(--red\); \}/.test(css));

// Halo de Acciones: misma receta, familia cálida sin el rojizo.
ok('el halo y el borde usan un tono propio de halo (--cat-halo) con el color de categoría de reserva',
  /radial-gradient\(115% 105% at 0% 0%, color-mix\(in srgb, var\(--cat-halo, var\(--cat, #4a82f0\)\) 12%/.test(css)
  && /border-color: color-mix\(in srgb, var\(--cat-halo, var\(--cat, #4a82f0\)\) 18%/.test(css));
ok('Acciones: halo ámbar (#F5A524), el punto y la barra siguen en su naranja de siempre',
  /\.categories-grid \.cat-card\[data-type="stock"\] \{ --cat-halo: #F5A524; \}/.test(css) && /stock:\s+\{ label: 'Acciones',\s+color: '#EA580C' \}/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
