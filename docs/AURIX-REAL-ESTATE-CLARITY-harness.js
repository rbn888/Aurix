'use strict';
// AURIX-REAL-ESTATE-CLARITY-harness — v876 · P0-13: el inmueble no compite con el total.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-REAL-ESTATE-CLARITY — v876 · P0-13\n');
function cat(type, pct) {
  const ctx = { lang: 'es', Intl, Math, Number, String, activeAssets: () => [{ type }], _aurixDisplayCategory: t => t, _aurixPositionFromAsset: a => a, _aurixPositionInBase: a => a,
    computeCategoryPerformance: () => ({ returnPct: pct, state: 'ready' }) };
  vm.createContext(ctx); vm.runInContext(fnSrc('_aurixPctDigits') + fnSrc('_aurixCatReturnDisplay'), ctx);
  return ctx._aurixCatReturnDisplay(type);
}
ok('a inmueble a su coste: sin «+0,00 %»', cat('real_estate', 0) === null && cat('real_estate', 0.004) === null);
ok('b inmueble con variación real: se publica', cat('real_estate', -2.53).text === '−2,53\u202f%' /* v876 · P2-06 */);
ok('c una acción a su coste conserva su 0,00 % (dato real)', cat('stock', 0) && cat('stock', 0).text === '+0,00\u202f%');
ok('d la tarjeta del inmueble se marca y se atenúa', /cat-card--excluded/.test(app) && /\.cat-card\.cat-card--excluded \.cat-card-value \{ opacity: \.62; \}/.test(css));
const T = {}; for (const m of app.matchAll(/\n    assetCountRe:    (\(n, r\) => `[^`]+`),/g)) (T.es ? (T.en = eval(m[1])) : (T.es = eval(m[1])));
ok('e recuento es: «3 activos + 1 inmueble (no incluido)»', T.es(3, 1) === '3 activos + 1 inmueble (no incluido)' && T.es(1, 2) === '1 activo + 2 inmuebles (no incluidos)', [T.es(3, 1), T.es(1, 2)]);
ok('f recuento en: «3 assets + 1 property (not included)»', T.en(3, 1) === '3 assets + 1 property (not included)', T.en(3, 1));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
