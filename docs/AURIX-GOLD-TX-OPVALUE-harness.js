'use strict';
// v885 — «Valor de la operación» del oro: 100 g de 24K a 3.782 USD/oz ≈ 12.159, no 378.200.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } throw new Error('unbalanced'); }
const fnSrc = n => { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); };
const ctx = { Number }; vm.createContext(ctx);
vm.runInContext('const OZ_TO_G = 31.1034768; const _PURITY_TABLE = {24:1,22:0.9167,21:0.875,18:0.75,14:0.5833,10:0.4167};', ctx);
['_goldPurity', '_goldGrams', 'liquidityNominal', 'assetNativeValue', '_aurixTxOpValue'].forEach(f => vm.runInContext(fnSrc(f), ctx));
const op = ctx._aurixTxOpValue; let fail = 0;
const ok = (n, c) => { console.log((c ? '  ✓ ' : '  ✗ ') + n); if (!c) fail++; };
const near = (a, b) => Math.abs(a - b) < 0.01;
const gold = { ticker: 'XAU', karat: 24, goldUnit: 'g', price: 3782 };
ok('100 g 24K @3782/oz ≈ 12.159,6 (no 378.200)', near(op(gold, 100, 3782), 100 * 3782 / 31.1034768));
ok('1 oz 24K @3782 = 3782', near(op({ ...gold, goldUnit: 'oz' }, 1, 3782), 3782));
ok('18K aplica pureza', near(op({ ...gold, karat: 18 }, 10, 3782), 10 * 0.75 * 3782 / 31.1034768));
ok('igual que el valor de la posición', near(op(gold, 100, 3782), ctx.assetNativeValue({ ...gold, qty: 100 })));
ok('no-oro intacto (qty×price)', op({ ticker: 'AAPL', type: 'stock' }, 3, 200.5) === 601.5);
ok('cripto sin karat intacto', op({ ticker: 'BTC' }, 0.5, 100000) === 50000);
console.log(fail ? 'FAIL' : 'PASS'); process.exit(fail ? 1 : 0);
