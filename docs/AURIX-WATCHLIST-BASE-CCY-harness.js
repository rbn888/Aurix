'use strict';
// AURIX-WATCHLIST-BASE-CCY-harness — v895 · P1-2 (auditoría 07-12)
// CONTRATO: los precios de la lista de seguimiento (Panel y su ventana) se convierten a la moneda base desde la
// moneda de cotización (cripto USD; resto, la de su activo) con `formatDisplay`; nunca `formatBase` a pelo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-WATCHLIST-BASE-CCY — v895\n');
const cx = { String, Array, assets: [{ ticker: 'SAN', type: 'stock', assetCurrency: 'EUR' }, { ticker: 'BTC', type: 'crypto', assetCurrency: 'EUR' }],
  formatDisplay: (v, c) => c + ':' + v };
// v914 · la divisa sale de la posición por la MISMA búsqueda que la fila (`_aurixWlFindOwned`), o de la cotización resuelta.
vm.createContext(cx); vm.runInContext(['normalizeSymbol', '_aurixWlOwnedKey', '_aurixWlFindOwned', '_aurixWlExtraCcy', '_aurixWlFmt'].map(fnSrc).join('\n') + '\nvar _aurixWlExtra = new Map();', cx);
ok('1 · cripto se convierte desde USD', cx._aurixWlFmt('BTC', 50000) === 'USD:50000');
ok('2 · un activo en EUR se toma en EUR', cx._aurixWlFmt('san', 5) === 'EUR:5');
ok('3 · sin activo, cotización USD por defecto', cx._aurixWlFmt('AAPL', 200) === 'USD:200');
ok('4 · las tres superficies usan el conversor (no formatBase)', (app.match(/_aurixWlFmt\(/g) || []).length >= 4 && !/watchlist-price" data-key="' \+ r\.key \+ '">' \+ \(price \? formatBase\(price\)/.test(app) && !/rawPrice \? formatBase\(rawPrice\)/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
