'use strict';
// AURIX-CAT-PARTIAL-RETURN-harness — v903 · el % «desde tu compra» de una categoría calculado sólo con
// PARTE de sus posiciones se marca («2 de 3», con explicación); el completo queda igual.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-CAT-PARTIAL-RETURN — v903\n');
let AGG = null;
const T = { catVsCost: 'desde tu compra', catPartialOf: (a, b) => `${a} de ${b}`, catPartialTip: (a, b) => `Calculado con ${a} de tus ${b} posiciones` };
const ctx = { lang: 'es', Math, Number, String, t: k => T[k], escHtml: s => String(s), activeAssets: () => [{ type: 'crypto' }], _aurixDisplayCategory: t => t,
  _aurixPositionInBase: a => a, computeCategoryPerformance: () => AGG };
vm.createContext(ctx);
vm.runInContext(fnSrc('_aurixPctDigits') + fnSrc('_aurixCatReturnDisplay') + fnSrc('_aurixCatVsCostHtml'), ctx);
AGG = { returnPct: 12.5, state: 'ready', readyPositionCount: 3, positionCount: 3 };
const full = ctx._aurixCatReturnDisplay('crypto');
ok('a categoría completa: sin marca', full && full.partial === null && ctx._aurixCatVsCostHtml(full) === '<span class="cat-card-return-lab">desde tu compra</span>');
AGG = { returnPct: 12.5, state: 'partial', readyPositionCount: 2, positionCount: 3 };
const part = ctx._aurixCatReturnDisplay('crypto');
const h = ctx._aurixCatVsCostHtml(part);
ok('b parcial: «desde tu compra · 2 de 3» con explicación', part.partial.ready === 2 && part.partial.total === 3 && /desde tu compra · 2 de 3/.test(h) && /title="Calculado con 2 de tus 3 posiciones"/.test(h) && /is-partial/.test(h), h);
ok('c la cifra no cambia (misma función de siempre)', part.text === full.text);
ok('d las dos tarjetas (escritorio y móvil, pintado y refresco) usan el mismo rótulo', (app.match(/const _vsCost = _aurixCatVsCostHtml\(/g) || []).length === 2);
ok('e textos en los dos idiomas', /catPartialOf: \(a, b\) => `\$\{a\} de \$\{b\}`/.test(app) && /catPartialOf: \(a, b\) => `\$\{a\} of \$\{b\}`/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
