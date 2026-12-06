'use strict';
// AURIX-GOLD-AMOUNTS-harness — v885
// CONTRATO: el importe de una operación y el de una posición de oro físico salen de UNA fórmula
// (gramos × pureza ÷ OZ_TO_G × precio por onza), la misma que `assetNativeValue` y el coste. Ningún
// consumidor multiplica gramos por el precio de la onza. Revisión 04-12 (100 g → 378.200 US$) e informe
// 05-12 (10 g → «10 @ 3.650 US$ · 36.501 US$»).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-GOLD-AMOUNTS — v885\n');
const cx = { Number, Math, String, Object };
vm.createContext(cx);
const oz = app.slice(app.indexOf('const OZ_TO_G ='), app.indexOf(';', app.indexOf('const OZ_TO_G =')) + 1);
const pur = app.slice(app.indexOf('const _PURITY_TABLE ='), app.indexOf(';', app.indexOf('const _PURITY_TABLE =')) + 1);
vm.runInContext([oz, pur, fnSrc('_goldPurity'), fnSrc('_goldGrams'), fnSrc('_aurixTxNativeAmount'), fnSrc('assetNativeValue'), 'function liquidityNominal(a){ return Number(a && a.qty || 0); }'].join('\n'), cx);
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 0.01);
const gold = { ticker: 'XAU', karat: 24, goldUnit: 'g', qty: 100, price: 3782, type: 'metal' };
ok('1 · 100 g 24K a 3.782 US$/oz valen ≈12.159 US$, no 378.200', near(cx.assetNativeValue(gold), 12159.6, 1), cx.assetNativeValue(gold));
ok('2 · el importe de la operación usa la MISMA fórmula que la valoración',
  near(cx._aurixTxNativeAmount(gold, { qty: 100, price: 3782 }), cx.assetNativeValue(gold), 1e-9));
ok('3 · 10 g a 3.650,10 US$/oz = 1.173,53 US$ (no 36.501)', near(cx._aurixTxNativeAmount({ ticker: 'XAU', karat: 24, goldUnit: 'g' }, { qty: 10, price: 3650.10 }), 1173.53, 0.01),
  cx._aurixTxNativeAmount({ ticker: 'XAU', karat: 24, goldUnit: 'g' }, { qty: 10, price: 3650.10 }));
ok('4 · respeta la pureza (18K = 75 %) y la unidad (oz)',
  near(cx._aurixTxNativeAmount({ ticker: 'XAU', karat: 18, goldUnit: 'g' }, { qty: 31.1034768, price: 2000 }), 1500, 1e-6)
  && near(cx._aurixTxNativeAmount({ ticker: 'XAU', karat: 24, goldUnit: 'oz' }, { qty: 2, price: 2000 }), 4000, 1e-6));
ok('5 · fuera del oro es cantidad × precio, igual que antes (y nunca negativo)', cx._aurixTxNativeAmount({ ticker: 'AAPL' }, { qty: -3, price: 10 }) === 30);
ok('6 · `px` valora con otro precio (p. ej. el de mercado)', cx._aurixTxNativeAmount({ ticker: 'AAPL' }, { qty: 2, price: 10 }, 15) === 30);
ok('6b · sin quilates el oro no se trata como oro físico (igual que assetNativeValue)', cx._aurixTxNativeAmount({ ticker: 'XAU', karat: 0 }, { qty: 2, price: 10 }) === 20);
ok('7 · dato no numérico → NaN (nunca un importe inventado)', Number.isNaN(cx._aurixTxNativeAmount({ ticker: 'AAPL' }, { qty: 'x', price: 1 })));
// Consumidores: nadie multiplica gramos por el precio de la onza.
ok('8 · el resumen tras añadir usa la valoración canónica', /amount = Number\.isFinite\(v\) \? v : null/.test(app) && /const v = Number\(assetNativeValue\(a\)\)/.test(app)
  && !/const amount = \(Number\.isFinite\(qty\) && Number\.isFinite\(px\)\) \? qty \* px : null;/.test(app));
ok('9 · el coste de un flujo de capital usa la fórmula única', /_nativeToUSD\(_aurixTxNativeAmount\(a, tx\), a\.assetCurrency\)/.test(fnSrc('_aurixFlowCostUSD')));
ok('10 · el forense de flujos es espejo exacto del backfill (precio de mercado, fórmula única, ancla EUR)', /const nat = _aurixTxNativeAmount\(a, tx, _fpx\);/.test(app) && /\(_fcur === 'EUR'\) \? nat \/ _AURIX_EUR_ANCHOR/.test(app));
ok('10b · cada flujo NUEVO guarda su coste con la fórmula única (antes el oro ~31× más)', /const _costUSD = _nativeToUSD\(_aurixTxNativeAmount\(asset, \{ qty: Number\(qty\) \|\| 0, price: Number\(price\) \|\| 0 \}\), asset\.assetCurrency\);/.test(app));
const mng = fnSrc('_mngRenderTx');
ok('11 · «Ver transacciones»: importe con la fórmula única, cantidad con su unidad y precio «/oz» en el oro',
  /_aurixTxNativeAmount\(a, tx\)/.test(mng) && /formatQty\(tx\.qty\) \+ ' ' \+ \(a\.goldUnit \|\| 'g'\)/.test(mng) && /\(_gold \? '\/oz' : ''\)/.test(mng)
  && !/\(Number\(tx\.qty\) \|\| 0\) \* \(Number\(tx\.price\) \|\| 0\)/.test(mng));
ok('12 · la ficha de Mercado nombra los metales en el idioma de la app («Oro»)', /const m = t\('metalNames'\);/.test(fnSrc('_aurixMktRenderHead')) && /\^\(XAU\|XAG\)\(\\\/\?USD\)\?\$/.test(fnSrc('_aurixMktRenderHead')) && /metalNames: \{ XAU: 'Oro', XAG: 'Plata' \}/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
