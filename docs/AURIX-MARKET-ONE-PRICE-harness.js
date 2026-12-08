'use strict';
// AURIX-MARKET-ONE-PRICE-harness — v903 · un instrumento, un precio: al abrir la ficha, su fila de la lista
// se pone al día con la misma cotización que enseña la ficha.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
const i = app.search(/\nfunction _aurixMktRenderHead\(/); const src = braceSlice(app, i + 1);
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-MARKET-ONE-PRICE — v903\n');
ok('a la fila de la lista recibe EXACTAMENTE el texto de la ficha', /c\.textContent = priceEl\.textContent;/.test(src));
ok('b se localiza por el mismo símbolo normalizado que pinta la fila', /normalizeSymbol\(_aurixMktItem\.symbol\)/.test(src) && /\.market-row\[data-symbol="/.test(src));
ok('c sólo cuando hay cotización (sin precio no se toca la fila)', src.indexOf('if (_pxOk) {') >= 0 && src.indexOf('if (_pxOk) {') < src.indexOf('c.textContent = priceEl.textContent'));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
