'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-A17M-P02-PRIVATE-UNITS-harness — 17M · P02 (P0 de privacidad)
// ═════════════════════════════════════════════════════════════════
// Con «Ocultar cantidades», «Tu cartera, en otras medidas» ocultaba los euros pero dejaba onzas, gramos,
// bitcoin y participaciones: total = unidades × precio público, así que el importe se podía reconstruir.
// Ejecuta los bytes reales de `_intv10UnitsHtml` con el modo privado encendido y apagado.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-A17M-P02 — «Tu cartera, en otras medidas» con cantidades ocultas\n');

const MASK = '•••••';
function render(priv, lng) {
  const c = { Math, Number, String, Object, Intl, JSON, lang: lng || 'es', baseCurrency: 'EUR', window: { __aurixPrivate: priv },
    _AURIX_PRIV_MASK: MASK,
    _aurixAssessValuationCompleteness: () => ({ totalActive: 3, complete: true }),
    investableValueUSD: () => 103000,
    toBase: v => v * 0.9,
    // El formateador real ya enmascara los importes en modo privado (envoltorio de v880).
    formatBase: v => priv ? MASK + ' €' : (Math.round(v) + ' €'),
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k,
    _intv10Px: { at: Date.now(), loading: false, failed: false, px: { gold: 2600, btc: 95000, spy: 600 } } };
  vm.createContext(c);
  vm.runInContext(['_aurixPrivOn', '_intv10Num', '_intv10Icon', '_intv10UnitsHtml'].map(fnSrc).join('\n')
    + '\nfunction _intv10Ensure() {}\nthis.H = _intv10UnitsHtml;', c);
  return c.H(s => String(s));
}
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

{ const h = render(false);
  ok('modo normal: las medidas se publican con cifras (onzas, gramos, bitcoin y participaciones)',
    /intv10-big">39,6</.test(h) && /intv10_gold_s\(1232\)/.test(h) && /intv10-big">1,08</.test(h) && /intv10-big">171,7</.test(h), text(h)); }
{ const h = render(true);
  const big = (h.match(/intv10-big">([^<]*)</g) || []).map(x => x.replace(/.*">/, '').replace('<', ''));
  ok('P02 · con cantidades ocultas, ninguna medida derivada lleva cifra', big.length === 3 && big.every(x => x === MASK), JSON.stringify(big));
  ok('P02 · los gramos de oro también se ocultan', /intv10_gold_s\(•••••\)/.test(h) && !/intv10_gold_s\(\d/.test(h), text(h));
  ok('P02 · ni una cifra derivada en todo el HTML de la tarjeta (DOM y lector de pantalla)', !/\d[\d.,]*\s*(?:onzas|gramos)|intv10-big">\d/.test(h) && !/39,6|1232|1,08|171,7/.test(h), text(h));
  ok('el título, la explicación y el pie se mantienen (la tarjeta no desaparece)', /intv10_title/.test(h) && /intv10_foot/.test(h)); }
{ const h = render(true, 'en');
  ok('P02 · lo mismo en inglés', !/intv10-big">\d/.test(h) && /intv10_gold_s\(•••••\)/.test(h)); }

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
