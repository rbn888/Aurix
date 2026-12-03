'use strict';
// AURIX-PERIOD-LABELS-harness — v876 · P1-07: los periodos de Mercado y de la ficha usan las etiquetas del Panel.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-PERIOD-LABELS — v876 · P1-07\n');
const U = l => { const c = { lang: l }; vm.createContext(c); vm.runInContext(fnSrc('_aurixMktRangeUi'), c); return c._aurixMktRangeUi(); };
ok('a ficha es: 24H · 7D · 30D · 1A · TOTAL', Object.values(U('es')).join(' ') === '24H 7D 30D 1A TOTAL', U('es'));
ok('b ficha en: 24H · 7D · 30D · 1Y · ALL', Object.values(U('en')).join(' ') === '24H 7D 30D 1Y ALL', U('en'));
ok('c la etiqueta pulsada se traduce a su rango interno por el mismo mapa', /const r = Object\.keys\(_ui\)\.find\(k => _ui\[k\] === label\) \|\| _AURIX_MKT_RANGE_MAP\[label\] \|\| '30d';/.test(app));
ok('d lista de Mercado: texto por idioma, clave data-mkt-tf intacta', /data-mkt-tf="1M" data-i18n="mktTf_1M">30D</.test(html) && /data-mkt-tf="1Y" data-i18n="mktTf_1Y">1A</.test(html) && /data-mkt-tf="ALL" data-i18n="mktTf_ALL">TOTAL</.test(html));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
