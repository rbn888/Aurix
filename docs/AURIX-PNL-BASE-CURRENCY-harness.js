'use strict';
// AURIX-PNL-BASE-CURRENCY-harness — v886
// CONTRATO: el beneficio de una posición y el de su categoría se pintan en la MONEDA BASE, convertidos
// con el mismo tipo que el valor. Antes `assetPnLBase.abs` estaba en la moneda del activo y se pintaba con
// `formatBase` sin convertir (informe 05-12: oro +39,26 «€» que eran US$; BTC −158,63 en vez de −146,68),
// y la categoría sumaba US$ con €.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-PNL-BASE-CURRENCY — v886\n');
const cx = { Number, Math, String, Object, Array, baseCurrency: 'EUR', usdToEur: 1 / 1.083 };
vm.createContext(cx);
const grab = n => app.slice(app.indexOf(n), app.indexOf(';', app.indexOf(n)) + 1);
vm.runInContext([grab('const OZ_TO_G ='), grab('const _PURITY_TABLE ='), fnSrc('_goldPurity'), fnSrc('_goldGrams'), fnSrc('assetNativeValue'), fnSrc('toBase'),
  fnSrc('assetPnLBase'), fnSrc('avgBuyPrice'), fnSrc('_aurixPositionFromAsset'), fnSrc('_aurixPositionInBase'), fnSrc('computePositionPerformance'), fnSrc('computeCategoryPerformance'),
  'function liquidityNominal(a){ return Number(a && a.qty || 0); }', 'function _aurixFxRate(c){ return c === "GBP" ? 1.27 : null; }',
  'function _aurixUsableQuantity(q){ const n = Number(q); return (q == null || q === "" || !Number.isFinite(n) || n < 0) ? NaN : n; }',
  'function _aurixDisplayCategory(t){ return t; }'].join('\n'), cx);
const near = (a, b, t) => Math.abs(a - b) <= (t || 0.01);
// Oro del informe: 10 g 22K, 3.782 US$/oz hoy, comprado a 3.650,10 US$/oz.
const gold = { ticker: 'XAU', karat: 22, goldUnit: 'g', qty: 10, price: 3782, assetCurrency: 'USD', type: 'metal', costBasis: 10 * 0.9167 / 31.1034768 * 3650.10, transactions: [{ type: 'buy', qty: 10, price: 3650.10 }] };
const g = cx.assetPnLBase(gold);
const valEUR = cx.toBase(cx.assetNativeValue(gold), 'USD'), costEUR = cx.toBase(gold.costBasis, 'USD');
ok('1 · el beneficio del oro está en € (valor € − coste €), no los US$ con «€»', near(g.abs, valEUR - costEUR, 1e-9) && near(g.abs, (cx.assetNativeValue(gold) - gold.costBasis) / 1.083, 1e-9) && g.abs < cx.assetNativeValue(gold) - gold.costBasis, g);
ok('2 · el % no cambia con la conversión', near(g.pct, (cx.assetNativeValue(gold) / gold.costBasis - 1) * 100, 1e-9));
const btc = { ticker: 'BTC', type: 'crypto', qty: 0.01, price: 44000, assetCurrency: 'USD', costBasis: 596.92 };
ok('3 · BTC: 0,01 × 44.000 US$ comprado por 596,92 US$ → −146,6 € a 1,083 (no −156,92)', near(cx.assetPnLBase(btc).abs, (440 - 596.92) / 1.083, 1e-9));
ok('4 · un activo en la moneda base queda igual', cx.assetPnLBase({ ticker: 'SAN', type: 'stock', qty: 10, price: 5, assetCurrency: 'EUR', costBasis: 40 }).abs === 10);
ok('5 · moneda sin tipo → sin cifra (null), nunca «NaN €»', cx.assetPnLBase({ ticker: 'X', type: 'stock', qty: 1, price: 2, assetCurrency: 'SEK', costBasis: 1 }) === null);
// Categoría mezclando US$ y €: la suma es en €.
const pos = [btc, { ticker: 'SAN', type: 'crypto', qty: 10, price: 5, assetCurrency: 'EUR', costBasis: 40 }].map(cx._aurixPositionInBase);
const agg = cx.computeCategoryPerformance(pos);
ok('6 · la categoría suma en € (US$ convertidos + €)', near(agg.absolutePnL, (440 - 596.92) / 1.083 + 10, 1e-9) && near(agg.currentValue, 440 / 1.083 + 50, 1e-9), agg);
ok('7 · la fila y su categoría dan el mismo beneficio', near(cx.computeCategoryPerformance([cx._aurixPositionInBase(gold)]).absolutePnL, g.abs, 1e-9));
ok('8 · sin tipo, la posición de la categoría no publica beneficio', cx.computePositionPerformance(cx._aurixPositionInBase({ ticker: 'X', type: 'stock', qty: 1, price: 2, assetCurrency: 'SEK', costBasis: 1 })).absolutePnL === null);
ok('8b · Inteligencia sigue recibiendo la posición NATIVA (la convierte ella, una vez)', cx._aurixPositionFromAsset(btc).costBasis === 596.92 && /computePositionPerformance\(_aurixPositionFromAsset\(a\)\)/.test(app));
ok('8c · las tres vistas que suman posiciones leen la versión en base', (app.match(/map\(_aurixPositionInBase\)/g) || []).length === 3 && !/map\(_aurixPositionFromAsset\)/.test(app));
ok('9 · el precio medio de compra se muestra en la base con el original pequeño (oro por onza)',
  /formatBase\(_avgBase\) \+ _avgUnit \+ ` <span class="orig-price">\$\{formatCurrency\(avg, assetCurr\)\}\$\{_avgUnit\}<\/span>`/.test(app) && /_avgUnit = isGold \? '\/oz' : ''/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
