'use strict';
// AURIX-AVG-COST-BASIS-harness — v886
// CONTRATO: el coste que `render()` recalcula en cada repintado (`syncCostBasisFromTransactions`) es de COSTE
// MEDIO: una venta retira cantidad × coste medio vigente, en orden cronológico. Antes restaba la venta a PRECIO
// DE VENTA (10 a 100, vender 5 a 200 ⇒ coste 0, no 500; con pérdida, doble conteo frente a `realizedPnL`).
// Y el realizado de una venta de oro sale de la fórmula única (antes: precio por onza − coste por gramo).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-AVG-COST-BASIS — v886\n');
const cx = { Number, Math, String, Object, Array };
vm.createContext(cx);
const grab = n => app.slice(app.indexOf(n), app.indexOf(';', app.indexOf(n)) + 1);
vm.runInContext([grab('const OZ_TO_G ='), grab('const _PURITY_TABLE ='), fnSrc('_goldPurity'), fnSrc('_goldGrams'), fnSrc('_aurixTxNativeAmount'),
  fnSrc('isClosedAsset'), fnSrc('_aurixAvgCostReplay'), fnSrc('syncCostBasisFromTransactions')].join('\n'), cx);
const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-9);
const cost = txs => { const a = { ticker: 'X', type: 'stock', qty: 0, transactions: txs }; cx.syncCostBasisFromTransactions(a); return a.costBasis; };
ok('1 · 10 a 100, vender 5 a 200 ⇒ coste 500 (antes 0)', near(cost([{ type: 'buy', qty: 10, price: 100, ts: 1 }, { type: 'sell', qty: 5, price: 200, ts: 2 }]), 500));
ok('2 · vender con pérdida (5 a 50) ⇒ coste 500 (antes 750: la pérdida contaba dos veces)', near(cost([{ type: 'buy', qty: 10, price: 100, ts: 1 }, { type: 'sell', qty: 5, price: 50, ts: 2 }]), 500));
ok('3 · coste medio entre compras: 10 a 100 + 10 a 200, vender 10 ⇒ 1.500', near(cost([{ type: 'buy', qty: 10, price: 100, ts: 1 }, { type: 'buy', qty: 10, price: 200, ts: 2 }, { type: 'sell', qty: 10, price: 999, ts: 3 }]), 1500));
ok('4 · el ORDEN es el cronológico, no el del array', near(cost([{ type: 'sell', qty: 5, price: 1, ts: 3 }, { type: 'buy', qty: 10, price: 100, ts: 1 }, { type: 'buy', qty: 10, price: 200, ts: 2 }]), 3000 * 15 / 20));
ok('4b · venta ordenada ANTES de su compra (reloj desfasado): queda pendiente y sale de la compra ⇒ 500, no 1.000', near(cost([{ type: 'sell', qty: 5, price: 100, ts: 1 }, { type: 'buy', qty: 10, price: 100, ts: 2 }]), 500));
ok('4c · venta sin ts frente a compras con ts', near(cost([{ type: 'buy', qty: 10, price: 100, ts: 5 }, { type: 'sell', qty: 5, price: 100 }]), 500));
ok('5 · sin ventas, igual que antes (Σ compras)', near(cost([{ type: 'buy', qty: 2, price: 10, ts: 1 }, { type: 'buy', qty: 3, price: 20, ts: 2 }]), 80));
ok('6 · vender todo ⇒ 0; vender más de lo que hay no da negativo', near(cost([{ type: 'buy', qty: 4, price: 10, ts: 1 }, { type: 'sell', qty: 9, price: 10, ts: 2 }]), 0));
const gold = { ticker: 'XAU', karat: 24, goldUnit: 'g', type: 'metal', qty: 0, transactions: [{ type: 'buy', qty: 100, price: 3000, ts: 1 }, { type: 'sell', qty: 50, price: 4000, ts: 2 }] };
cx.syncCostBasisFromTransactions(gold);
ok('7 · oro: la mitad del coste del lingote (gramos × pureza ÷ onza × precio)', near(gold.costBasis, 100 / 31.1034768 * 3000 / 2, 1e-6), gold.costBasis);
ok('8 · una posición cerrada sigue con coste 0', (() => { const a = { ticker: 'X', lifecycleStatus: 'closed', qty: 0, transactions: [{ type: 'buy', qty: 1, price: 5, ts: 1 }] }; cx.syncCostBasisFromTransactions(a); return a.costBasis === 0; })());
// Realizado de la ruta de venta: fórmula única.
ok('9 · el realizado de la venta usa la fórmula única (el oro no resta coste por gramo al precio por onza)',
  /\? _aurixTxNativeAmount\(asset, \{ qty: amount, price: currentPrice \}\) - avgCostPerUnit \* amount/.test(app) && !/\? \(currentPrice - avgCostPerUnit\) \* amount/.test(app));
// Cuadre: realizado (venta) + no realizado (coste medio) = valor − pagado.
{ const avg = 1000 / 10, realized = (200 - avg) * 5, remainingCost = cost([{ type: 'buy', qty: 10, price: 100, ts: 1 }, { type: 'sell', qty: 5, price: 200, ts: 2 }]);
  const unreal = 5 * 200 - remainingCost; ok('10 · realizado + no realizado = (vendido + valor) − pagado', near(realized + unreal, (5 * 200 + 5 * 200) - 1000)); }
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
