'use strict';
// AURIX-MARKET-DETAIL-POLISH-V900-harness — repaso 08-12: unidad en las materias primas, la cabecera de la
// ficha no se deforma con los estilos de la tabla de cifras, y en TOTAL no se repite el mismo máximo/mínimo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-MARKET-DETAIL-POLISH-V900\n');
const ctx = { String }; vm.createContext(ctx);
const m = app.match(/\nconst _AURIX_MKT_UNIT = \{[\s\S]*?\};/);
vm.runInContext(m[0] + fnSrc('_aurixMktUnitKey'), ctx);
ok('a oro y plata: por onza troy', ctx._aurixMktUnitKey('XAUUSD') === 'mkt_unit_oz' && ctx._aurixMktUnitKey('xagusd') === 'mkt_unit_oz');
ok('b petróleo: por barril; gas: por MMBtu', ctx._aurixMktUnitKey('BZ=F') === 'mkt_unit_bbl' && ctx._aurixMktUnitKey('WTI') === 'mkt_unit_bbl' && ctx._aurixMktUnitKey('NG=F') === 'mkt_unit_mmbtu');
ok('c una acción no lleva unidad', ctx._aurixMktUnitKey('AAPL') === null);
ok('d textos de unidad en los dos idiomas', /mkt_unit_oz:     'por onza troy'/.test(app) && /mkt_unit_oz:     'per troy ounce'/.test(app));
ok('e los estilos de la tabla de cifras sólo tocan el <dl> (no la cabecera del precio, que comparte clase)',
  !/(^|\n)\.mkt-prv-stats \{ display: grid; grid-template-columns: repeat\(auto-fit/.test(css) && /\ndl\.mkt-prv-stats \{ display: grid/.test(css) && /#marketPreviewOverlay dl\.mkt-prv-stats \{ display: grid/.test(css) && !/#marketPreviewOverlay \.mkt-prv-stats \{ display: grid; grid-template-columns: repeat\(auto-fill/.test(css));
const r = fnSrc('_aurixMktRenderStats');
ok('f en TOTAL, máximo/mínimo del histórico disponible igual al del periodo: se dice una vez', /e\.key === 'availableHigh' && _shown\.periodHigh === formatBase\(v\)/.test(r) && /e\.key === 'availableLow' && _shown\.periodLow === formatBase\(v\)/.test(r));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
