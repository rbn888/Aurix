'use strict';
// AURIX-ETF-CATALOG-CURRENCY-harness — v886
// CONTRATO: (1) la moneda de cada ETF del catálogo es la de su cotización real (comprobada el 2026-12-07
// contra /api/prices/snapshot): EQQQ.L, SWDA.L, VWRL.L y SGLN.L cotizan en GBP e IWDA.AS en EUR, no en USD
// como decía el catálogo («Cotiza en USD» con un precio en libras). (2) Los ETC de oro físico (informe 05-12
// A4) entran como ETF/fondo por su ISIN, con precio por participación, NUNCA como el oro XAU.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-ETF-CATALOG-CURRENCY — v886\n');
const i0 = app.indexOf('const _AURIX_ETF_DB = ['), i1 = app.indexOf('\n];', i0) + 3;
const cx = {}; vm.createContext(cx);
vm.runInContext(app.slice(i0, i1) + '\nthis.DB = _AURIX_ETF_DB;\n' + braceSlice(app, app.indexOf('function _figiToAssetType(')), cx);
const by = s => cx.DB.find(e => e.marketSymbol === s) || {};
const want = { 'EQQQ.L': 'GBP', 'SWDA.L': 'GBP', 'VWRL.L': 'GBP', 'SGLN.L': 'GBP', 'IWDA.AS': 'EUR', 'IGLN.L': undefined, 'PHAU.L': 'USD', 'GLD': 'USD', 'IAU': 'USD', '4GLD.DE': 'EUR', 'EUNL.DE': 'EUR', 'VWCE.DE': 'EUR' };
for (const [s, c] of Object.entries(want)) if (c) ok('1 · ' + s + ' cotiza en ' + c, by(s).currency === c, by(s).currency);
ok('2 · ningún ETC de oro del catálogo es el oro XAU', cx.DB.filter(e => /gold/i.test(e.name)).every(e => e.ticker !== 'XAU' && e.marketSymbol !== 'XAU' && !/XAU/.test(e.marketSymbol)));
ok('3 · Xetra-Gold e iShares Physical Gold se encuentran por su ISIN', by('4GLD.DE').isin === 'DE000A0S9GB0' && by('SGLN.L').isin === 'IE00B4ND3602');
// OpenFIGI clasifica los ETC de oro como ETP / «Mutual Fund» (respuesta real del 2026-12-07).
ok('4 · un ETC por ISIN fuera del catálogo (OpenFIGI ETP + Mutual Fund) entra como fondo, no como materia prima', cx._figiToAssetType('ETP', 'Mutual Fund') === 'fund');
ok('5 · y la búsqueda del catálogo lo publica como ETF', /out\.push\(\{ ticker: e\.ticker, name: e\.name, type: 'etf'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
