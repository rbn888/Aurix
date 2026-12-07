'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-LEGACY-COST-CONTRACT-harness — v876 · P2-COSTE-LEGADO
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: un activo heredado SIN operaciones (sólo qty + costBasis) conserva su coste
// exacto tras la secuencia de render (migrate → sanitize → syncQty → syncCost), también
// cuando su coste unitario supera 100.000. Antes la operación sintética nacía sin
// `pv` y la corrección legada ÷100 la recortaba: coste 100× menor y rentabilidad absurda.
// La corrección legada sigue intacta para operaciones crudas SIN marca.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }

let pass = 0, fail = 0;
function ok(n, c, extra) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } }
function near(a, b) { return Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-12); }

const m = app.match(/const _AURIX_TX_PRICE_CONTRACT = (\d+);/);
const ctx = { Number, Math, Object, Array, Date, console };
vm.createContext(ctx);
vm.runInContext('const _AURIX_TX_PRICE_CONTRACT = ' + (m ? m[1] : 'undefined') + '; const OZ_TO_G = 31.1034768; const _PURITY_TABLE = {24:1,22:0.9167,21:0.875,18:0.75,14:0.5833,10:0.4167,9:0.375};', ctx);
['_goldPurity', '_goldGrams', 'isClosedAsset', '_aurixLegacyClippedPrice', 'sanitizeTransactionPrices',
 '_aurixAvgCostReplay', 'syncCostBasisFromTransactions', 'syncQtyFromTransactions', 'migrateLegacyAssetToTransactions'].forEach(fn => vm.runInContext(fnSrc(fn), ctx));
const G = (n) => vm.runInContext(n, ctx);
function render(a, times) {
  for (let i = 0; i < (times || 1); i++) {
    G('migrateLegacyAssetToTransactions')(a); G('sanitizeTransactionPrices')(a);
    G('syncQtyFromTransactions')(a); G('syncCostBasisFromTransactions')(a);
  }
  return a;
}

console.log('AURIX-LEGACY-COST-CONTRACT — coste de activos heredados sin operaciones\n');

ok('0 · el contrato de precio existe en app.js', !!m);

// 1 — coste unitario > 100.000 (inmueble heredado con qty 1, BRK.A) se conserva exacto
{
  const a = render({ type: 'stock', ticker: 'BRK.A', qty: 2, price: 700000, costBasis: 1200000 });
  ok('1 · BRK.A heredada: coste 1.200.000 intacto', near(a.costBasis, 1200000), a.costBasis);
  ok('1b · operación sintética a 600.000 por unidad', near(a.transactions[0].price, 600000), a.transactions[0].price);
  ok('1c · la sintética lleva pv y pvPrice', a.transactions[0].pv === G('_AURIX_TX_PRICE_CONTRACT') && a.transactions[0].pvPrice === a.transactions[0].price);
}
{
  const a = render({ type: 'stock', qty: 1, price: 450000, costBasis: 350000 });
  ok('2 · activo manual heredado de 350.000 por unidad: coste intacto', near(a.costBasis, 350000), a.costBasis);
  const r = render({ type: 'real_estate', qty: 150000, price: 1, costBasis: 150000 });
  ok('2b · inmueble con su forma real (qty = valor, precio 1): coste intacto', near(r.costBasis, 150000), r.costBasis);
}
// 3 — estable en renders repetidos (render se ejecuta en cada tick)
{
  const a = render({ type: 'stock', qty: 1, price: 900000, costBasis: 812345.67 }, 5);
  ok('3 · cinco renders seguidos: coste idéntico', near(a.costBasis, 812345.67) && a.transactions.length === 1, a.costBasis);
}
// 4 — coste unitario normal: comportamiento idéntico al anterior
{
  const a = render({ type: 'stock', qty: 10, price: 180, costBasis: 1500 });
  ok('4 · coste unitario 150: coste 1.500 y qty 10', near(a.costBasis, 1500) && a.qty === 10);
}
// 5 — oro heredado sigue usando precio por onza y conserva el coste
{
  const a = render({ type: 'metal', ticker: 'XAU', karat: 24, goldUnit: 'g', qty: 100, price: 2400, costBasis: 6000 });
  ok('5 · oro heredado: coste 6.000 intacto', near(a.costBasis, 6000), a.costBasis);
}
// 6 — la corrección legada ÷100 sigue viva para operaciones crudas sin marca
{
  const a = render({ type: 'stock', qty: 1, price: 2500, costBasis: 0, transactions: [{ type: 'buy', qty: 1, price: 244677, ts: 1 }] });
  ok('6 · operación cruda sin marca 244.677 → 2.446,77', near(a.transactions[0].price, 2446.77), a.transactions[0].price);
}
// 7 — pestaña con app.js antiguo recortó la sintética marcada: se restituye pvPrice
{
  const a = render({ type: 'stock', qty: 2, price: 700000, costBasis: 1200000 });
  a.transactions[0].price = a.transactions[0].price / 100;           // huella del ÷100 antiguo
  render(a);
  ok('7 · sintética recortada por una pestaña antigua → restituida', near(a.costBasis, 1200000), a.costBasis);
}
// 8 — no toca activos que ya tienen operaciones, ni sin qty o sin coste
{
  const tx = [{ type: 'buy', qty: 1, price: 50, ts: 1 }];
  const a = render({ type: 'stock', qty: 1, costBasis: 999, transactions: tx });
  const b = render({ type: 'stock', qty: 0, costBasis: 500000 });
  const c = render({ type: 'stock', qty: 3, costBasis: 0 });
  ok('8 · con operaciones / sin qty / sin coste: sin sintética', a.transactions.length === 1 && a.costBasis === 50 && !b.transactions && !c.transactions);
}

// 9 — sintética YA recortada y guardada sin marca por una versión anterior: se queda igual (sin doble efecto)
{
  const a = render({ type: 'stock', qty: 2, price: 700000, costBasis: 12000, transactions: [{ type: 'buy', qty: 2, price: 6000, ts: 1 }] }, 3);
  ok('9 · sintética recortada sin marca: estable, sin doble ÷100', near(a.costBasis, 12000) && a.transactions[0].price === 6000, a.costBasis);
}
// 10 — render() de app.js ejecuta la secuencia que este harness reproduce
ok('10 · render(): migrate → sanitize → syncQty → syncCost', /migrateLegacyAssetToTransactions\(asset\);\s*\n\s*sanitizeTransactionPrices\(asset\);\s*\n\s*syncQtyFromTransactions\(asset\);\s*\n\s*syncCostBasisFromTransactions\(asset\);/.test(app));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
