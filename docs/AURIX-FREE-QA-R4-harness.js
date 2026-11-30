'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-FREE-QA-R4-harness — retest de la versión gratuita, ronda 4 (28-11-2026)
// ═════════════════════════════════════════════════════════════════
//   F1a  la cifra de Patrimonio conservaba el formato del idioma anterior (mismo importe ⇒ salía sin re-escribir)
//   F1b  las tarjetas de categoría seguían en el idioma anterior si el idioma cambió fuera del Panel
//   A1   en Mercado el oro se llamaba «Oro (Gold)» en los dos idiomas
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-FREE-QA-R4 — retest Free, ronda 4\n');

console.log('F1a — cifra de Patrimonio tras cambiar de idioma:');
{
  const mk = () => {
    const el = { textContent: '1.681,08 US$', classList: { remove() {}, add() {}, toggle() {} }, removeAttribute() {}, offsetWidth: 0 };
    const ctx = { Math, performance: { now: () => 0 }, reducedMotion: false, totalValueEl: el,
                  _countUpCurrent: 1681.08, _countUpRaf: null, requestAnimationFrame: () => 7, cancelAnimationFrame: () => {},
                  formatBase: v => '$' + v.toFixed(2), _applyValueSizeClass: () => {}, _aurixFitHeroValue: () => {} };
    vm.createContext(ctx);
    vm.runInContext(fnSrc('countUpTotalValue') + '; this.countUpTotalValue = countUpTotalValue;', ctx);
    return { ctx, el };
  };
  { const { ctx, el } = mk(); ctx.countUpTotalValue(1681.08);
    ok('mismo importe en otro idioma se re-escribe con el formato actual', el.textContent === '$1681.08', el.textContent); }
  { const { ctx, el } = mk(); vm.runInContext('_countUpRaf = 3', ctx); ctx.countUpTotalValue(1681.08);
    ok('con una animación en curso no se pisa (cada fotograma ya formatea)', el.textContent === '1.681,08 US$', el.textContent); }
  { const { ctx, el } = mk(); el.textContent = '$1681.08'; let raf = 0; ctx.requestAnimationFrame = () => { raf++; return 1; }; ctx.countUpTotalValue(1681.08);
    ok('mismo texto: no anima ni toca nada (sin parpadeo en el refresco)', raf === 0 && el.textContent === '$1681.08'); }
}

console.log('\nF1b — tarjetas de categoría en el idioma activo:');
{
  ok('el refresco en sitio exige el mismo idioma del montaje',
     /if \(grid\.dataset\.sig === sig && grid\.dataset\.sigLang === lang && grid\.children\.length === ALL_CATEGORIES\.length\) \{/.test(app));
  ok('cada reconstrucción anota su idioma', /\n  grid\.dataset\.sig = sig;\n  grid\.dataset\.sigLang = lang;\n/.test(app));
  ok('el estado vacío también se re-dice si cambia el idioma',
     /if \(grid\.dataset\.sig !== 'empty' \|\| grid\.dataset\.sigLang !== lang\) \{\s*grid\.dataset\.sig = 'empty';\s*grid\.dataset\.sigLang = lang;/.test(app));
}

console.log('\nA1 — nombre del metal en Mercado:');
{
  const src = fnSrc('renderMarketItem');
  ok('la fila nombra oro/plata con metalNames del idioma activo',
     /const _metalName = String\(item\.type \|\| ''\)\.toLowerCase\(\) === 'metal'\s*\? \(T\[lang\]\?\.metalNames\?\.\[String\(item\.ticker \|\| item\.symbol \|\| ''\)\.toUpperCase\(\)\] \|\| null\) : null;[\s\S]{0,400}const name    = _metalName \|\| (_cmdName \|\| )?_dataName/.test(src));
  ok('metalNames en ES y EN', /metalNames: \{ XAU: 'Oro', XAG: 'Plata' \}/.test(app) && /metalNames: \{ XAU: 'Gold', XAG: 'Silver' \}/.test(app));
  ok('el catálogo de búsqueda conserva «Oro (Gold)» (encuentra «oro» y «gold»)', /\{ ticker: 'XAU', name: 'Oro \(Gold\)',/.test(app));
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
process.exit(fail ? 1 : 0);
