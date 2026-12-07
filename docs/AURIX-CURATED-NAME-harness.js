'use strict';
// AURIX-CURATED-NAME-harness — v886
// CONTRATO: un nombre que es SÓLO el ticker («AAPL») se sustituye por el curado de Mercado («Apple») en el
// dueño único del nombre y en la ficha de Mercado (revisión 04-12: el detalle de Apple se titulaba «AAPL»).
// Un nombre real nunca se toca.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-CURATED-NAME — v886\n');
const cx = { String, RegExp, Set, _MKT_DISPLAY_NAMES: { AAPL: 'Apple Inc.', SPY: 'SPDR S&P 500 ETF' } };
vm.createContext(cx);
const konst = n => { const m = new RegExp('const ' + n + '\\s*=\\s*').exec(app); const e = app.indexOf(';\n', m.index); return app.slice(m.index, e + 1); };
vm.runInContext([konst('_AURIX_LEGAL_SUFFIXES'), fnSrc('normalizeSymbol'), fnSrc('_aurixStripLegalSuffix'), fnSrc('_aurixCuratedNameFor'), fnSrc('_aurixInstitutionalDisplayName')].join('\n'), cx);
const n = cx._aurixInstitutionalDisplayName({ type: 'stock', ticker: 'AAPL', name: 'AAPL' });
ok('1 · AAPL guardado como «AAPL» se muestra «Apple» (curado, sin sufijo legal como el resto de acciones)', /^Apple/.test(n) && n !== 'AAPL', n);
ok('2 · sin nombre guardado, también el curado', /^Apple/.test(cx._aurixInstitutionalDisplayName({ type: 'stock', ticker: 'AAPL', name: '' })));
ok('3 · un nombre real no se toca', cx._aurixInstitutionalDisplayName({ type: 'etf', ticker: 'SPY', name: 'Mi SPY favorito' }) === 'Mi SPY favorito');
ok('4 · ETF con nombre = ticker → curado completo', cx._aurixInstitutionalDisplayName({ type: 'etf', ticker: 'SPY', name: 'spy' }) === 'SPDR S&P 500 ETF');
ok('5 · sin curado, queda el ticker', cx._aurixInstitutionalDisplayName({ type: 'stock', ticker: 'ZZZZ', name: 'ZZZZ' }) === 'ZZZZ');
ok('6 · la ficha de Mercado usa la misma regla', /_mktLocName \|\| _aurixCuratedNameFor\(id\.ticker && id\.ticker\.value, id\.name\.value\) \|\| id\.name\.value/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
