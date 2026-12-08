'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-RELOAD-NO-JUMP-harness — v904 · recargar el Panel sin saltos
// ═════════════════════════════════════════════════════════════════
//   R1  la cifra del patrimonio se pintaba a 40 px durante el count-up y saltaba a 48 px al terminar
//       (el ancho «disponible» se medía con «$0,00» en una columna que se ajusta a su contenido),
//       empujando 9 px la Salud y las tarjetas → se mide con el texto de la sonda puesto
//   R2  cada recarga volvía a contar el patrimonio desde 0 → sólo la primera vez en la pestaña;
//       después aparece con un fundido corto
//   R3  la cápsula de Salud del Panel publicaba su estado antes del primer refresco de precios y
//       podía cambiar de palabra al llegar → misma espera acotada que la Salud de Inteligencia (v876)
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-RELOAD-NO-JUMP — recargar el Panel sin saltos\n');

console.log('R1 — tamaño de la cifra estable durante el count-up:');
{
  // Elemento falso: `fit` = la columna se ajusta al contenido (escritorio); si no, ancho fijo (móvil).
  const mk = (fit, fixedW) => {
    const el = { textContent: '$0.00', style: { fontSize: '' } };
    Object.defineProperty(el, 'clientWidth', { get() { return fit ? el.textContent.length * 20 : fixedW; } });
    Object.defineProperty(el, 'scrollWidth', { get() { return el.textContent.length * 20; } });
    const ctx = { Math, parseFloat, totalValueEl: el, getComputedStyle: () => ({ fontSize: '48px' }) };
    vm.createContext(ctx);
    vm.runInContext(fnSrc('_aurixFitHeroValue') + '; this.fit = _aurixFitHeroValue;', ctx);
    return { ctx, el };
  };
  { const { ctx, el } = mk(true); ctx.fit('$34,001.09');
    ok('columna ajustada al contenido: la cifra final NO encoge la fuente durante la animación', el.style.fontSize === '', el.style.fontSize);
    ok('el texto visible se conserva tras medir', el.textContent === '$0.00', el.textContent); }
  { const { ctx, el } = mk(false, 120); ctx.fit('$34,001.09');
    ok('columna de ancho fijo: si la cifra final no cabe, sí se reduce', /^\d+px$/.test(el.style.fontSize) && parseInt(el.style.fontSize, 10) < 48, el.style.fontSize); }
  { const { ctx, el } = mk(true); el.textContent = '$34,001.09'; ctx.fit();
    ok('sin sonda, la cifra final mide igual que durante la animación (sin salto al terminar)', el.style.fontSize === ''); }
}

console.log('\nR2 — al recargar no se vuelve a contar desde 0:');
{
  const mk = (seen, reduced) => {
    const store = Object.create(null); if (seen) store.aurix_hero_seen = '1';
    const cls = new Set();
    const el = { textContent: '$0.00', classList: { remove: (...a) => a.forEach(x => cls.delete(x)), add: (...a) => a.forEach(x => cls.add(x)), toggle() {} }, removeAttribute() {}, offsetWidth: 0 };
    let raf = 0;
    const ctx = { Math, performance: { now: () => 0 }, reducedMotion: !!reduced, totalValueEl: el,
                  _countUpCurrent: null, _countUpRaf: null, requestAnimationFrame: () => { raf++; return 1; }, cancelAnimationFrame: () => {},
                  formatBase: v => '$' + v.toFixed(2), _applyValueSizeClass: () => {}, _aurixFitHeroValue: () => {},
                  _AURIX_HERO_SEEN_KEY: 'aurix_hero_seen',
                  sessionStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } };
    vm.createContext(ctx);
    vm.runInContext(fnSrc('countUpTotalValue') + '; this.countUpTotalValue = countUpTotalValue;', ctx);
    return { ctx, el, cls, store, raf: () => raf };
  };
  { const m = mk(false); m.ctx.countUpTotalValue(34001.09);
    ok('primera vez en la pestaña: se conserva el count-up', m.raf() > 0);
    ok('…y queda anotado que ya se vio (sólo un «1», nunca la cifra)', m.store.aurix_hero_seen === '1'); }
  { const m = mk(true); m.ctx.countUpTotalValue(34001.09);
    ok('recarga: la cifra final aparece al momento', m.el.textContent === '$34001.09', m.el.textContent);
    ok('recarga: sin animación de dígitos', m.raf() === 0);
    ok('recarga: con fundido corto', m.cls.has('value-fade-in')); }
  { const m = mk(true, true); m.ctx.countUpTotalValue(34001.09);
    ok('movimiento reducido: cifra final sin fundido', m.el.textContent === '$34001.09' && !m.cls.has('value-fade-in')); }
  { const m = mk(false); m.ctx.sessionStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    let threw = false; try { m.ctx.countUpTotalValue(10); } catch (_) { threw = true; }
    ok('almacenamiento bloqueado: no rompe el Panel', !threw); }
  ok('la clave es de pestaña (sessionStorage), no persistente', /const _AURIX_HERO_SEEN_KEY = 'aurix_hero_seen';/.test(app) && !/localStorage\.setItem\(_AURIX_HERO_SEEN_KEY/.test(app));
}

console.log('\nR3 — Salud del Panel sin estado provisional:');
{
  const src = fnSrc('renderAurixSignal');
  ok('usa la misma espera que la Salud de Inteligencia', /_intccHealthPending\(\)/.test(src));
  ok('mientras espera, la cápsula guarda su sitio sin texto de estado', /if \(_sigWait\) \{[\s\S]*?msgEl\.textContent = '\\u00a0'/.test(src) && /sec\.classList\.toggle\('is-wait', !!_sigWait\)/.test(src));
  ok('la espera está acotada: se repinta al vencer el tope', /setTimeout\(\(\) => \{ try \{ renderAurixSignal\(\); \} catch \(_\) \{\} \}, _INTCC_HEALTH_WAIT_MS \+ 100\)/.test(src));
  ok('al llegar los precios el arranque repinta el Panel (render tras _aurixPricesReady)', /_aurixPricesReady = true;[\s\S]{0,600}?render\(\);/.test(app));
  ok('cartera vacía y vista de categoría siguen ocultando la cápsula antes de esperar',
     src.indexOf("'hidden:empty'") < src.indexOf('_sigWait') && src.indexOf("'hidden:drilldown'") < src.indexOf('_sigWait'));
  ok('CSS: línea de carga y fundido, sin animación con movimiento reducido',
     /\.aurix-signal\.is-wait \.aurix-signal-msg \{/.test(css) && /\.summary-total\.value-fade-in \{ animation: fade-in/.test(css)
     && /prefers-reduced-motion: reduce\) \{\s*\.summary-total\.value-fade-in, \.aurix-signal\.is-wait \.aurix-signal-msg \{ animation: none; \}/.test(css));
}

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
