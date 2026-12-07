'use strict';
// AURIX-ICON-DISC-harness — v889
// CONTRATO: un solo lenguaje de icono (el disco del Panel) en la fila de categoría y en Mercado: sin baldosa
// cuadrada ni margen interior; y los ETF de Vanguard (logo = palabra, ilegible en pequeño) usan el monograma.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-ICON-DISC — v889\n');
const cx = { String, Set, RegExp, CLEAN_LOGO_OVERRIDE: {} }; vm.createContext(cx);
vm.runInContext(app.slice(app.indexOf('const _AURIX_WORDMARK_ETF ='), app.indexOf(';', app.indexOf('const _AURIX_WORDMARK_ETF =')) + 1) + '\n' + fnSrc('_aurixWordmarkEtf') + '\n' + fnSrc('_resolveLogoBySymbol') + '\n' + fnSrc('getAssetLogo'), cx);
ok('1 · Vanguard (por nombre o ticker) → sin imagen, monograma', cx.getAssetLogo({ ticker: 'VTI', type: 'etf', name: 'Vanguard Total Stock Market' }) === null && cx.getAssetLogo({ ticker: 'VWCE.DE', type: 'etf', name: 'Vanguard FTSE All-World' }) === null && cx.getAssetLogo('VOO', 'etf') === null);
ok('2 · otros ETF y acciones siguen con su logo', /SPY\.png$/.test(cx.getAssetLogo({ ticker: 'SPY', type: 'etf', name: 'SPDR S&P 500 ETF' })) && /AAPL\.png$/.test(cx.getAssetLogo({ ticker: 'AAPL', type: 'stock' })));
ok('3 · una acción llamada como Vanguard no se toca (sólo ETF/fondos)', cx._aurixWordmarkEtf({ ticker: 'VTI', type: 'stock' }) === false);
const i = css.indexOf('v889 · UN SOLO LENGUAJE DE ICONO'); const blk = i >= 0 ? css.slice(i) : '';
ok('4 · fila de categoría: disco sin baldosa ni borde', /\.dar-badge \{ border-radius: 50%; \}/.test(blk) && /background: none !important; border: 0 !important; box-shadow: none !important;/.test(blk));
ok('5 · Mercado: disco y logo sin margen interior', /#marketList \.asset-icon \{ border-radius: 50%; box-shadow: none; \}/.test(blk) && /padding: 0; border-radius: 50%;/.test(blk));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
