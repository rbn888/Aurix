'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-CATEGORY-FIRST-FRAME-harness — v910 · H5 · al abrir una categoría, la cifra de la tarjeta
// ═════════════════════════════════════════════════════════════════
// Encargo 09-12 (H5), reproducido: el total de la categoría contaba desde 0 durante 900 ms (Cripto
// «7.568,45 → 9.882,10», Inmuebles «0,87 → 1,00»). Ahora el primer fotograma es el valor real.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-CATEGORY-FIRST-FRAME — primer fotograma de la categoría\n');
function mk(reduced, shown) {
  const cls = new Set(), writes = []; let raf = 0;
  const el = { set textContent(v) { writes.push(v); }, get textContent() { return writes[writes.length - 1]; }, classList: { remove: (...a) => a.forEach(x => cls.delete(x)), add: (...a) => a.forEach(x => cls.add(x)) }, offsetWidth: 0 };
  const ctx = { Math, performance: { now: () => 0 }, reducedMotion: !!reduced, _heroRaf: null, _heroValueShown: shown === undefined ? null : shown,
    requestAnimationFrame: () => { raf++; return 1; }, cancelAnimationFrame() {}, formatBase: v => v.toFixed(2) + ' €' };
  vm.createContext(ctx); vm.runInContext(fnSrc('_animateHeroValue') + '; this.A = _animateHeroValue;', ctx);
  return { ctx, el, cls, writes, raf: () => raf };
}
{ const m = mk(false); m.ctx.A(m.el, 9882.10);
  ok('entrada: el primer y único valor escrito es el real', m.writes.length === 1 && m.writes[0] === '9882.10 €', JSON.stringify(m.writes));
  ok('entrada: sin animación de dígitos', m.raf() === 0);
  ok('entrada: fundido corto', m.cls.has('value-fade-in')); }
{ const m = mk(true); m.ctx.A(m.el, 1.00);
  ok('movimiento reducido: valor real, sin fundido', m.writes[0] === '1.00 €' && !m.cls.has('value-fade-in')); }
{ const m = mk(false, 9800); m.ctx.A(m.el, 9882.10);
  ok('con la vista abierta, un cambio REAL de precio sigue interpolando', m.raf() > 0); }
ok('sin rastro del arranque desde 0 en la entrada', /if \(isFirstEntry\) \{\s*_heroValueShown = target;\s*el\.textContent = formatBase\(target\);/.test(fnSrc('_animateHeroValue')));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
