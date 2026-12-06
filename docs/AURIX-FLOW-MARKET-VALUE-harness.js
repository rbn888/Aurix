'use strict';
// AURIX-FLOW-MARKET-VALUE-harness — v876 · P0-09 + P0-10: el flujo de capital de una compra o venta es
// el VALOR DE MERCADO de lo que entra o sale (el mismo salto que la serie), con la fórmula del oro.
// El coste (precio de compra) no cambia: sigue en costBasis y en la transacción.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-FLOW-MARKET-VALUE — v876 · P0-09 + P0-10\n');
const flows = [];
const ctx = { flows, Number, Object, Math, isFinite, window: {},
  _aurixJournalAppend: () => {}, _nativeToUSD: (v, c) => (c === 'EUR' ? v * 1.1 : v),
  _aurixCaptureFlow: (kind, usd, ts, id, note, src, extra) => flows.push({ kind, usd, id, intent: extra && extra.intent, costUSD: extra && extra.costUSD }) };
vm.createContext(ctx);
const OZ = app.match(/\nconst OZ_TO_G = [^;]+;/)[0], PT = app.match(/\nconst _PURITY_TABLE = [^;]+;/)[0];
vm.runInContext(OZ + PT + ['_goldPurity', '_goldGrams', '_aurixTxNativeAmount', 'liquidityNominal', 'assetNativeValue', '_ledgerTrade'].map(n => { try { return fnSrc(n); } catch (e) { if (n === 'liquidityNominal') return 'function liquidityNominal(a){return Number(a.qty)||0;}'; throw e; } }).join('\n'), ctx);
const last = () => flows[flows.length - 1];
const near = (a, b) => Math.abs(a - b) < 1e-6;
// P0-09 · oro
ctx._ledgerTrade({ id: 'g1', ticker: 'XAU', karat: 24, goldUnit: 'g', type: 'commodity', price: 2600, assetCurrency: 'USD' }, 'buy', 10, 2600, 1);
ok('oro 24K: 10 g ⇒ 10/31,1034768 × precio (no 10 × precio de la onza)', near(last().usd, 10 / 31.1034768 * 2600), last().usd);
ctx._ledgerTrade({ id: 'g2', ticker: 'XAU', karat: 22, goldUnit: 'g', type: 'commodity', price: 2600, assetCurrency: 'USD' }, 'buy', 10, 2600, 1);
ok('oro 22K: además × 22/24 (tabla de pureza 0,9167)', near(last().usd, 10 / 31.1034768 * 0.9167 * 2600), last().usd);
ctx._ledgerTrade({ id: 'g3', ticker: 'XAU', karat: 24, goldUnit: 'oz', type: 'commodity', price: 2600, assetCurrency: 'USD' }, 'buy', 2, 2600, 1);
ok('oro en onzas: sin cambios (2 oz × precio)', near(last().usd, 2 * 2600), last().usd);
ctx._ledgerTrade({ id: 'g4', ticker: 'XAU', karat: 18, goldUnit: 'g', type: 'commodity', price: 2600, assetCurrency: 'USD' }, 'sell', 5, 2600, 1, 0);
ok('venta de oro en gramos: negativa y con la misma fórmula', near(last().usd, -(5 / 31.1034768 * 0.75 * 2600)) && last().kind === 'asset_remove', last());
// P0-10 · precio de compra distinto del de mercado
ctx._ledgerTrade({ id: 's1', ticker: 'AAPL', type: 'stock', price: 120, assetCurrency: 'USD' }, 'buy', 10, 100, 1);
ok('compra a 100 con mercado a 120 ⇒ el flujo es 1.200 (mercado), no 1.000', near(last().usd, 1200), last().usd);
ctx._ledgerTrade({ id: 's2', ticker: 'AAPL', type: 'stock', price: 120, assetCurrency: 'USD' }, 'buy', 10, 120, 1);
ok('compra al precio de mercado ⇒ mismo flujo que antes (1.200)', near(last().usd, 1200), last().usd);
ctx._ledgerTrade({ id: 's3', ticker: 'SAN', type: 'stock', price: 4, assetCurrency: 'EUR' }, 'buy', 100, 3, 1);
ok('moneda del activo: 100 × 4 € convertido una vez a USD', near(last().usd, 400 * 1.1), last().usd);
ctx._ledgerTrade({ id: 's4', ticker: 'X', type: 'stock', price: 0, assetCurrency: 'USD' }, 'buy', 10, 50, 1);
ok('sin precio de mercado válido ⇒ se conserva cantidad × precio de la operación', near(last().usd, 500), last().usd);
ok('la intención no cambia (INTERNAL_BUY / INTERNAL_SELL)', flows.filter(f => f.kind === 'asset_add').every(f => f.intent === 'INTERNAL_BUY') && flows.filter(f => f.kind === 'asset_remove').every(f => f.intent === 'INTERNAL_SELL'));
ok('el coste sigue siendo el precio de compra (transacción y costBasis no pasan por aquí)', /transactions\.push\(\{ type: 'buy', qty, price: _effectivePrice/.test(app) && /qty \* _effectivePrice;/.test(app));
// Revisión financiera (FAIL 1, alto): Inteligencia publicaba el importe del flujo como «coste registrado».
ctx._ledgerTrade({ id: 'c1', ticker: 'AAPL', type: 'stock', price: 200, assetCurrency: 'USD' }, 'buy', 10, 150, 1);
ok('R1 el flujo lleva su COSTE aparte (10 × 150 = 1.500) y vale 2.000 a mercado', near(last().costUSD, 1500) && near(last().usd, 2000), last());
ctx._ledgerTrade({ id: 'c2', ticker: 'AAPL', type: 'stock', price: 200, assetCurrency: 'USD' }, 'sell', 2, 200, 1, 0);
ok('R1 en una venta el coste va con signo (−400)', near(last().costUSD, -400), last());
ok('R1 «coste registrado» sale de _aurixFlowCostUSD (no de amountUSD)', /let _src = \(typeof _aurixFlowCostUSD === 'function'\) \? _aurixFlowCostUSD\(f\) : f\.amountUSD;/.test(app));
// Revisión financiera (2.ª, alto): en OTRO dispositivo no hay costUSD ⇒ el coste se reconstruye de la transacción.
{ const c2 = { Number, String, Math, assets: [{ id: 'p', assetCurrency: 'USD', transactions: [{ type: 'buy', qty: 10, price: 150, ts: 5, mkt: 200 }, { type: 'sell', qty: 2, price: 210, ts: 9 }] }],
    _nativeToUSD: (v, c) => (c === 'EUR' ? v * 1.1 : v) }; vm.createContext(c2); vm.runInContext(app.match(/\nconst _AURIX_FLOW_MARKET_SINCE = [^;]+;/)[0] + OZ + PT + ['_goldPurity', '_goldGrams', '_aurixTxNativeAmount', '_aurixFlowCostUSD'].map(fnSrc).join('\n'), c2);   // v885 · importe por la fórmula única
  ok('R3 otro dispositivo (sin costUSD): coste = 10 × 150 de la transacción, no los 2.000 a mercado', near(c2._aurixFlowCostUSD({ assetId: 'p', ts: 5, amountUSD: 2000 }), 1500));
  ok('R3 venta: coste con signo (−2 × 210)', near(c2._aurixFlowCostUSD({ assetId: 'p', ts: 9, amountUSD: -420 }), -420));
  ok('R3 sin transacción: costUSD local y, si no, amountUSD (filas anteriores a v876)', near(c2._aurixFlowCostUSD({ assetId: 'x', ts: 1, amountUSD: 700, costUSD: 600 }), 600) && near(c2._aurixFlowCostUSD({ assetId: 'x', ts: 1, amountUSD: 700 }), 700));
  ok('R4 flujo v876 sin transacción ni costUSD (p. ej. transacción borrada): el coste NO se publica', Number.isNaN(c2._aurixFlowCostUSD({ assetId: 'p', ts: Date.UTC(2026, 11, 4), amountUSD: 2000 }))); }
// Revisión financiera (FAIL 2, medio): la reconstrucción desde transacciones divergía de la captura.
ok('R2 el alta guarda el precio de mercado en la transacción (mkt)', (app.match(/pvPrice: _effectivePrice, mkt: pendingPrice \}/g) || []).length === 2);
ok('R2 la reconstrucción valora con mkt y con la fórmula del oro', /const _txPx = \(Number\.isFinite\(Number\(tx\.mkt\)\) && Number\(tx\.mkt\) > 0\) \? Number\(tx\.mkt\) : Number\(tx\.price\);/.test(app)
  && /_goldGrams\(Number\(tx\.qty\), a\.goldUnit \|\| 'g'\) \* _goldPurity\(a\.karat\) \* \(_txPx \/ OZ_TO_G\)/.test(app));
ok('R4 una fila sin coste se publica como acto, sin cifra (no aborta las demás)', /if \(!_costKnown\) _src = f\.amountUSD;/.test(app) && /if \(r\.costKnown === false\) return false;/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
