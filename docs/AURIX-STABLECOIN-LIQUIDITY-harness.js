'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-STABLECOIN-LIQUIDITY-harness — v953 · las stablecoins cuentan como LIQUIDEZ
// ═════════════════════════════════════════════════════════════════
// Decisión del founder (29-12): USDC/USDT cuentan en Liquidez, se ven como cripto en un bloque propio,
// siguen visibles en Cripto y NUNCA se cuentan dos veces. Revisión financiera PRE: COMPUTABLE WITH
// CONDITIONS. Ejecuta los bytes reales de los clasificadores, del reparto de Intelligence, de la serie por
// categoría y del Δ de exposición sobre carteras sintéticas.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-STABLECOIN-LIQUIDITY — stablecoins en Liquidez, una sola vez\n');

const USDC = { id: 'u', type: 'crypto', coinId: 'usd-coin', ticker: 'USDC', qty: 2000, usd: 2000 };
const USDT = { id: 't', type: 'crypto', coinId: 'tether', ticker: 'USDT', qty: 1000, usd: 970 };   // 0,97: fuera de paridad
const DAI  = { id: 'd', type: 'crypto', coinId: 'dai', ticker: 'DAI', qty: 500, usd: 500 };
const BTC  = { id: 'b', type: 'crypto', coinId: 'bitcoin', ticker: 'BTC', qty: 0.1, usd: 6000 };
const EUR  = { id: 'e', type: 'cash', assetCurrency: 'EUR', qty: 1000, usd: 1080 };
const MSFT = { id: 'm', type: 'stock', ticker: 'MSFT', qty: 5, usd: 2000 };
const FAKE = { id: 'f', type: 'crypto', coinId: 'some-meme', ticker: 'USDC', qty: 10, usd: 10 };   // ticker engañoso

function ctx(assets, extra) {
  const c = Object.assign({ Math, Number, String, Array, Object, JSON, Date, Set,
    TYPE_META: { crypto: {}, stock: {}, etf: {}, metal: {}, real_estate: {}, cash: {}, other: {} },
    assets, activeAssets: () => assets, assetValueUSD: a => a.usd,
    _intv21IsCash: b => b === 'cash' || b === 'liquidity', _intv21ClassLabel: b => b,
    _aurixPortfolioEpoch: () => 0, categoryHistory: [] }, extra || {});
  vm.createContext(c);
  vm.runInContext(['_aurixStableId', '_aurixIsStableCash', '_aurixStableOffPeg', '_aurixEconomicBucket', '_aurixStableEverHeld', '_aurixHoldsStable',
    '_aurixCategoryBucket', '_aurixDisplayCategory', '_intccIsMonetary', '_intv6IsLiquidity', '_intv6Universe', '_intv21Scenarios',
    '_categoryBucketsForType', '_categoryRangeCutoff', '_categorySeriesForRange'].map(fnSrc).join('\n'), c);
  return c;
}
function W(c, list) {
  const tot = list.reduce((t, a) => t + a.usd, 0);
  const rows = list.map(a => ({ id: a.id, name: a.ticker || a.id, type: a.type, bucket: c._aurixEconomicBucket(a), usd: a.usd, w: a.usd / tot, a }))
    .sort((x, y) => y.usd - x.usd);
  return { total: tot, rows, classes: [] };
}

// 1 · identidad: el proveedor, nunca el nombre ni el ticker; el precio no reclasifica
{ const c = ctx([]);
  ok('USDC y USDT (coinId del proveedor) son liquidez', c._aurixIsStableCash(USDC) && c._aurixIsStableCash(USDT));
  ok('un activo con ticker «USDC» pero otro coinId NO lo es', !c._aurixIsStableCash(FAKE));
  ok('DAI queda fuera (colateral cripto, no reservas en dólares)', !c._aurixIsStableCash(DAI));
  ok('el efectivo sigue siendo efectivo y Bitcoin sigue siendo cripto', c._aurixEconomicBucket(EUR) === 'liquidity' && c._aurixEconomicBucket(BTC) === 'crypto');
  ok('el bucket de ALMACÉN no cambia (la historia se guarda por tipo, como el servidor)', c._aurixCategoryBucket(USDC) === 'crypto');
  ok('fuera de su paridad (0,97): aviso, pero SIGUE en liquidez', c._aurixStableOffPeg(USDT) && c._aurixEconomicBucket(USDT) === 'liquidity');
  ok('en paridad no hay aviso', !c._aurixStableOffPeg(USDC)); }

// 2 · el reparto: cada posición en UNA categoría y la suma cuadra con el total
{ const list = [USDC, USDT, BTC, EUR, MSFT];
  const c = ctx(list);
  const g = {}; list.forEach(a => { const k = c._aurixDisplayCategory(a.type, a); g[k] = (g[k] || 0) + a.usd; });
  const total = list.reduce((t, a) => t + a.usd, 0);
  ok('donut/tarjetas: USDC y USDT en Liquidez, no en Cripto', g.cash === 1080 + 2000 + 970 && g.crypto === 6000, JSON.stringify(g));
  ok('Σ categorías = total (cero doble cuenta)', Object.values(g).reduce((t, v) => t + v, 0) === total);
  ok('llamar al display sin el activo conserva el comportamiento antiguo', c._aurixDisplayCategory('crypto') === 'crypto');
  const U = c._intv6Universe(W(c, list));
  ok('Intelligence: las stablecoins van a liquidez, fuera de lo invertido (Salud, Factores)',
    U.liquidity.rows.map(r => r.id).sort().join() === 'e,t,u' && U.invested.map(r => r.id).sort().join() === 'b,m', JSON.stringify(U.invested.map(r => r.id)));
  const S = c._intv21Scenarios(W(c, [USDC, MSFT, EUR].map(a => Object.assign({}, a, { usd: a === USDC ? 9000 : a.usd }))));
  ok('«¿Y si…?»: la mayor posición que «cae» nunca es una stablecoin', S.length && S[0].id === 'top1' && S[0].names[0] === 'MSFT', JSON.stringify(S.map(s => s.names))); }

// 3 · la historia se reclasifica al LEER; sin el dato, corte declarado
const NOW = Date.now(), H = 36e5;
const hist = [
  { ts: NOW - 50 * H, total: 9000, crypto: 8000, liquidity: 1000 },                 // antiguo: sin `stable`
  { ts: NOW - 20 * H, total: 9100, crypto: 8100, liquidity: 1000, stable: 2000 },
  { ts: NOW - 2 * H,  total: 9200, crypto: 8150, liquidity: 1050, stable: 2000 },
];
{ const c = ctx([USDC, BTC, EUR], { categoryHistory: hist });
  const cr = c._categorySeriesForRange('crypto', 'all'), ca = c._categorySeriesForRange('cash', 'all');
  ok('Cripto resta la stablecoin de cada punto', cr.map(p => p.value).join() === '6100,6150', JSON.stringify(cr));
  ok('Liquidez la suma (la misma cifra que pasa de un lado a otro)', ca.map(p => p.value).join() === '3000,3050', JSON.stringify(ca));
  ok('un punto ANTERIOR sin `stable` no se pinta en Cripto ni en Liquidez (nunca el cambio de regla como movimiento)', cr.length === 2 && ca.length === 2);
  const st = c._categorySeriesForRange('stock', 'all');
  ok('las demás categorías no cambian', st.length === 0); }
{ const c = ctx([BTC, EUR], { categoryHistory: hist.slice(0, 1) });
  ok('sin stablecoins hoy, un punto antiguo se lee como siempre', c._categorySeriesForRange('crypto', 'all').map(p => p.value).join() === '8000'); }
{ const only = [{ ts: NOW - 2 * H, total: 3000, crypto: 2000, liquidity: 1000, stable: 2000 }];
  const c = ctx([USDC, EUR], { categoryHistory: only });
  ok('cripto sólo en stablecoins: la serie de Cripto queda vacía, sin residuos de coma flotante', c._categorySeriesForRange('crypto', 'all').length === 0); }

// 4 · el Δ de exposición del servidor (filas por tipo) se calla para Cripto y Liquidez
{ const c = ctx([USDC, BTC], {
    _aurixCatHistWindow: () => ({ state: 'ok', range: '30d', start: {}, end: {}, startAt: 1, endAt: 2 }),
    _aurixCatExposurePct: () => 50 });
  vm.runInContext(fnSrc('_aurixCatExposureDelta') + '\nthis.D = _aurixCatExposureDelta;', c);
  ok('con stablecoins, «tu exposición a cripto cambió» no se publica', c.D('30d', 'crypto').reason === 'stable_reclassified' && c.D('30d', 'liquidity').reason === 'stable_reclassified');
  ok('…y el resto de categorías sigue igual', c.D('30d', 'stock').state === 'ok');
  const c2 = ctx([BTC], { _aurixCatHistWindow: () => ({ state: 'ok', start: {}, end: {} }), _aurixCatExposurePct: () => 50 });
  vm.runInContext(fnSrc('_aurixCatExposureDelta') + '\nthis.D = _aurixCatExposureDelta;', c2);
  ok('sin stablecoins, Cripto publica como antes', c2.D('30d', 'crypto').state === 'ok'); }

// 4b · REVIEW: «tuvo» stablecoins cuenta igual que «tiene» (las filas por tipo las llevan dentro)
{ const closed = Object.assign({}, USDC, { qty: 0, usd: 0 });
  const c = ctx([BTC], { assets: [BTC, closed], activeAssets: () => [BTC] });
  ok('una stablecoin VENDIDA (posición cerrada) sigue callando las filas por tipo', c._aurixStableEverHeld() && !c._aurixHoldsStable());
  const c2 = ctx([BTC], { categoryHistory: [{ ts: 1, total: 1, crypto: 1, stable: 5 }] });
  ok('…y un punto con `stable` > 0 también lo prueba', c2._aurixStableEverHeld());
  const c3 = ctx([BTC, EUR]);
  ok('nunca tuvo stablecoins ⇒ nada se calla', !c3._aurixStableEverHeld()); }
const win = fnSrc('_aurixCatHistWindow');
ok('REVIEW crítico · con stablecoin en la ventana se calla la ventana ENTERA (también quién «diluyó» a quién)',
  /_aurixStableEverHeld\(\)\) \{ out\.reason = 'stable_reclassified'; return out; \}/.test(win));
ok('REVIEW · Evolución y «por qué cambió tu liquidez» usan la categoría económica (filas por activo)',
  (app.match(/typeof _aurixEconomicBucket === 'function'\) \? _aurixEconomicBucket\(x\.a\)|typeof _aurixEconomicBucket === 'function' \? _aurixEconomicBucket\(p\.a\)/g) || []).length === 2);
// RE-DECIDIDO (30-12): un solo predicado de liquidez (`_aurixIsLiquidityAsset`, que incluye las stablecoins).
ok('REVIEW · la «mayor inversión» del Core nunca es una stablecoin', /const _liq = \(typeof _aurixIsLiquidityAsset === 'function'\) \? _aurixIsLiquidityAsset\(a\)/.test(app) && /if \(a && !_liq && v > topInvUsd\)/.test(app)
  && /function _aurixIsLiquidityAsset\(a\)[\s\S]{0,300}_intv6IsLiquidity\(a\)/.test(app));
ok('REVIEW · «categoría dominante» y Workspace cuentan la stablecoin en liquidez',
  (app.match(/_aurixIsStableCash\(a\)\) \? 'cash' : a\.type; byType\[k\]/g) || []).length === 2
  && /_aurixIsStableCash\(asset\)\) \? 'cash' : String\(asset\.type/.test(fnSrc('buildPortfolioExposure')));

// 5 · contrato estático: almacén, listas, insights, informe y textos
const rec = fnSrc('recordCategorySnapshot');
ok('cada punto nuevo guarda `stable` sin sacarla de `crypto`', /stable:\s+\+stable\.toFixed\(2\)/.test(rec) && /const key = _aurixCategoryBucket\(a\);/.test(rec));
ok('lista de Liquidez: sección «Efectivo» y después «Stablecoins · Cripto», cada una con su subtotal',
  /const _main = _stableIn\.length \? filtered\.filter\(a => !_aurixIsStableCash\(a\)\) : filtered;/.test(app)
  && /_aurixListSectionEl\('cash', _main\)/.test(app) && /_aurixListSectionEl\('stable-in', _stableIn\)/.test(app));
ok('los subtotales usan la valoración del donut (Efectivo + Stablecoins = Liquidez)', /const v = Number\(assetValueUSD\(a\)\); return s \+ \(Number\.isFinite\(v\) \? toBase\(v, 'USD'\) : 0\)/.test(fnSrc('_aurixListSectionEl')));
ok('lista de Cripto: las stablecoins al pie, sin peso dentro de Cripto (categoryValue 0)', /_stableOut\.forEach\(\(a, i\) => _paintAsset\(a, _main\.length \+ i, 0\)\)/.test(app));
ok('Cripto con sólo stablecoins no muestra «aún no tienes cripto»', /filtered\.length === 0 && !\(activeCategory === 'crypto' && display\.some\(a => _aurixIsStableCash\(a\)\)\)/.test(app));
ok('insights e informe mensual: la stablecoin suma en liquidez y nunca es «tu mayor cripto»',
  (app.match(/a\.type === 'cash' \|\| \(typeof _aurixIsStableCash === 'function' && _aurixIsStableCash\(a\)\)/g) || []).length >= 2
  && /topCrypto   = assets\.filter\(a => a\.type === 'crypto' && !\(typeof _aurixIsStableCash/.test(app)
  && /x\.a\.type === 'cash' \|\| \(typeof _aurixIsStableCash === 'function' && _aurixIsStableCash\(x\.a\)\)/.test(app));
ok('la línea antigua «Liquidez en stablecoins… dentro de Cripto» ya no existe', !/intv23_stable_line|_intv23Stablecoins\(/.test(app));
ok('el valor sigue siendo de mercado: `type` nunca se cambia a cash', !/\.type\s*=\s*'cash'[^=]/.test(app.slice(app.indexOf('function _aurixStableId('), app.indexOf('function _aurixCategoryBucket('))));
ok('ES/EN: «Cripto a precio de mercado…», «Cuentan en Liquidez, no en el total de Cripto», sin jerga',
  /secStableNoteIn:  'Cripto a precio de mercado cuyo valor sigue al dólar\.'/.test(app) && /secStableNoteIn:  'Crypto at market price/.test(app)
  && /secStableNoteOut: 'Cuentan en Liquidez, no en el total de Cripto\.'/.test(app) && !/sec[A-Za-z]+:[^\n]*(invertible|cartera financiera)/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
