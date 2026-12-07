'use strict';
// AURIX-PURCHASE-PRICE-BASE-CCY-harness — v890 · P0-3 (auditoría usuario nuevo 07-12)
// CONTRATO: el precio de compra se escribe en la MONEDA BASE (la que ve el usuario) y se guarda convertido UNA vez
// a la moneda del activo. Prueba de aceptación del informe: la cartera de Lucía (base EUR, 1 € = 1,0871 $) da
// −13,8 % total y BTC +2,8 % con los precios del 07-12; antes −6,24 % y +11,8 % (coste ÷ 1,0871).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-PURCHASE-PRICE-BASE-CCY — v890 · P0-3\n');
const cx = { Number, Math, String, Object, Array, baseCurrency: 'EUR', usdToEur: 1 / 1.0871, _aurixFxRate: () => null };
vm.createContext(cx);
const grab = n => app.slice(app.indexOf(n), app.indexOf(';', app.indexOf(n)) + 1);
vm.runInContext([grab('const OZ_TO_G ='), grab('const _PURITY_TABLE ='), fnSrc('_goldPurity'), fnSrc('_goldGrams'), fnSrc('toBase'), fnSrc('assetNativeValue'),
  fnSrc('isClosedAsset'), fnSrc('_aurixAvgCostReplay'), fnSrc('syncCostBasisFromTransactions'), fnSrc('assetPnLBase'), fnSrc('_aurixPurchasePriceToNative'), fnSrc('_aurixFxLiveBetween'), 'var __st = "live"; function _aurixFxLookup(c){ return c === "EUR" ? { rate: 1.0871, status: __st } : { rate: null, status: "unknown" }; }',
  'function liquidityNominal(a){ return Number(a && a.qty || 0); }'].join('\n'), cx);
const near = (a, b, t) => Math.abs(a - b) <= (t || 0.05);
// Precios de mercado del 07-12 (en €, del informe) → nativo USD.
const mkt = { BTC: 43090, ETH: 1343, SOL: 56.5, USDC: 0.92 };
const lucia = [['BTC', 0.15, 42000], ['ETH', 2, 2100], ['SOL', 2, 150], ['USDC', 500, 1]];
let cost = 0, val = 0; const rows = {};
for (const [tk, q, ppEur] of lucia) {
  const pxNative = cx._aurixPurchasePriceToNative(ppEur, 'USD');
  const a = { ticker: tk, type: 'crypto', qty: q, price: mkt[tk] * 1.0871, assetCurrency: 'USD', transactions: [{ type: 'buy', qty: q, price: pxNative, ts: 1 }] };
  cx.syncCostBasisFromTransactions(a);
  const p = cx.assetPnLBase(a); rows[tk] = p;
  cost += cx.toBase(a.costBasis, 'USD'); val += cx.toBase(cx.assetNativeValue(a), 'USD');
}
ok('1 · el coste total vuelve a ser 11.300 € (lo que escribió), no 10.394,63 €', near(cost, 11300, 0.01), cost);
ok('2 · BTC +2,8 % (no +11,8 %)', near(rows.BTC.pct, 2.6, 0.3), rows.BTC.pct);
ok('3 · total −13,8 % (no −6,24 %)', near((val / cost - 1) * 100, -13.8, 0.3), (val / cost - 1) * 100);
ok('4 · USDC comprado a 1 € con mercado a 0,92 € muestra −8 %, no ≈0', near(rows.USDC.pct, -8, 0.05), rows.USDC.pct);
ok('5 · activo en la moneda base: sin conversión', cx._aurixPurchasePriceToNative(100, 'EUR') === 100);
ok('6 · precio vacío, cero o moneda sin tipo → NaN (el alta usa el precio vivo, nunca inventa)', Number.isNaN(cx._aurixPurchasePriceToNative(NaN, 'USD')) && Number.isNaN(cx._aurixPurchasePriceToNative(0, 'USD')) && Number.isNaN(cx._aurixPurchasePriceToNative(10, 'SEK')));
ok('7 · el alta usa la conversión (activo cotizado y oro en USD)', /const _ppCcy = String\(\(selectedDbAsset && selectedDbAsset\.ticker === 'XAU'\) \? 'USD' : \(pendingCurrency \|\| 'USD'\)\)\.toUpperCase\(\);/.test(app) && /const _ppNative = _aurixPurchasePriceToNative\(_ppRaw, _ppCcy\);/.test(app)
  && /const _effectivePrice = \(Number\.isFinite\(_ppNative\) && _ppNative > 0\) \? _ppNative : pendingPrice;/.test(app));
ok('8 · el campo dice en qué moneda se escribe («(€)»)', /_ppu\.textContent = ' \(' \+ getCurrencySymbol\(baseCurrency\) \+ '\)'/.test(app));
ok('9 · el resumen del alta enseña el importe en la moneda del usuario y dice «Cotiza en», no «Registrado en»', /const b = toBase\(amount, ccy\); return Number\.isFinite\(b\) \? formatBase\(b\)/.test(app) && !/Registrado en \{c\}/.test(app) && /onbSumCurrency:       'Cotiza en'/.test(app));
ok('10 · con el tipo real y actual se puede convertir', cx._aurixFxLiveBetween('USD', 'EUR') === true && cx._aurixFxLiveBetween('EUR', 'EUR') === true);
cx.__st = 'approx';
ok('11 · con el respaldo fijo o un tipo caducado NO (el alta espera al tipo real, no guarda un coste aproximado para siempre)', cx._aurixFxLiveBetween('USD', 'EUR') === false);
ok('12 · el alta bloquea con «obteniendo el tipo» y lo pide', /if \(Number\.isFinite\(_ppRaw\) && _ppRaw > 0 && !_aurixFxLiveBetween\(_ppCcy, baseCurrency\)\) \{\n    try \{ _aurixFxRefresh\(\); \} catch \(_\) \{\}\n    setLookupStatus\('error', t\('ccyRatePending'\)\);\n    return;/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
