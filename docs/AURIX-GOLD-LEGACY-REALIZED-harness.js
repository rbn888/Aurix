'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-GOLD-LEGACY-REALIZED-harness — v905/v908 · realizado del oro vendido antes de v886
// ═════════════════════════════════════════════════════════════════
// Hasta v886 la venta de oro acumulaba (precio por onza − coste medio) × gramos: el importe vendido
// salía como si cada gramo valiera una onza. Lo ya acumulado se publica AL LEER con la repetición canónica del coste
// medio (sin reescribir datos); si no es reconstruible, no se publica cifra.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function lineOf(re) { const m = app.match(re); if (!m) throw new Error('missing ' + re); return m[0]; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
const near = (a, b) => Math.abs(a - b) < 1e-6;

console.log('AURIX-GOLD-LEGACY-REALIZED — oro vendido antes de v886\n');

const we = fs.readFileSync(path.join(root, 'services', 'wealth-engine.js'), 'utf8');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ctx = { Math, Number, Date, Array, _nativeToUSD: v => v };
vm.createContext(ctx);
vm.runInContext([
  lineOf(/const OZ_TO_G = [^;]+;/),
  lineOf(/const _PURITY_TABLE = [^;]+;/),
  fnSrc('_goldPurity'), fnSrc('_goldGrams'),
  lineOf(/const _AURIX_GOLD_REALIZED_FIX_UNTIL = [^;]+;/),
  fnSrc('_aurixAvgCostReplay'), fnSrc('_aurixGoldRealizedNeedsReplay'), fnSrc('_aurixRealizedPnL'), fnSrc('realizedPnLUSD'),
  'this.R = _aurixRealizedPnL; this.U = realizedPnLUSD; this.REP = _aurixAvgCostReplay; this.CUT = _AURIX_GOLD_REALIZED_FIX_UNTIL; this.OZ = OZ_TO_G;',
].join('\n'), ctx);
const { R, U, REP, CUT, OZ } = ctx;
const BEFORE = Date.UTC(2026, 10, 20), AFTER = CUT + 3600e3, JUNE = Date.UTC(2026, 5, 10);
const G = (txs, realizedPnL, extra) => Object.assign({ ticker: 'XAU', karat: 24, goldUnit: 'g', assetCurrency: 'USD', realizedPnL, transactions: txs }, extra || {});

console.log('1 — venta antigua con coste ya en escala nativa (v595…v886):');
{ // 20 g 24 k a 2.000 $/oz, se venden 10 g a 2.600 $/oz.
  const buy = { type: 'buy', qty: 20, price: 2000, ts: BEFORE - 864e5 }, sell = { type: 'sell', qty: 10, price: 2600, ts: BEFORE };
  const avg = (20 * 2000 / OZ) / 20, inflated = (2600 - avg) * 10, real = 10 * 2600 / OZ - avg * 10;
  const g = G([buy, sell], inflated);
  ok('se publica el realizado real', near(R(g), real), R(g) + ' vs ' + real);
  ok('lo guardado no se toca', g.realizedPnL === inflated);
  ok('idempotente', near(R(g), R(g)));
  ok('los totales (USD) leen el corregido', near(U(g), real));
}

console.log('\n2 — escenarios de la revisión financiera:');
{ // Antes de GOLD-PNL-UNIT-1 el coste también iba inflado: se guardó (3100−3000)×10 = 1.000.
  const g = G([{ type: 'buy', qty: 10, price: 3000, ts: JUNE }, { type: 'sell', qty: 10, price: 3100, ts: JUNE + 1 }], 1000);
  const real = 10 * (3100 - 3000) / OZ;
  ok('coste en escala antigua: ≈ +32,15, nunca una pérdida inventada', near(R(g), real) && R(g) > 0, String(R(g))); }
{ // Venta de mayo por el modal de detalle que no acumuló nada.
  const g = G([{ type: 'buy', qty: 10, price: 2800, ts: JUNE - 30 * 864e5 }, { type: 'sell', qty: 10, price: 3000, ts: JUNE - 29 * 864e5 }], 0);
  ok('venta que no acumuló: se reconstruye (≈ +64,30), no −29.000', near(R(g), 10 * 200 / OZ), String(R(g))); }
{ // kg: la fórmula antigua daba de MENOS.
  const g = G([{ type: 'buy', qty: 1, price: 2500, ts: BEFORE - 1 }, { type: 'sell', qty: 1, price: 3000, ts: BEFORE }], 500, { goldUnit: 'kg' });
  ok('kg: también se corrige hacia arriba', near(R(g), 1000 * 500 / OZ), String(R(g))); }
{ // Reloj: todas las ventas posteriores al corte ⇒ lo guardado se respeta.
  const g = G([{ type: 'buy', qty: 10, price: 3000, ts: AFTER }, { type: 'sell', qty: 5, price: 3200, ts: AFTER + 1 }], 77);
  ok('ventas posteriores a v886: lo guardado intacto', R(g) === 77); }
{ const g = G([{ type: 'buy', qty: 10, price: 3000 }, { type: 'sell', qty: 4, price: 3300 }], 999);
  ok('operaciones sin fecha (legado): se reconstruyen en su orden', near(R(g), 4 * 300 / OZ), String(R(g))); }
{ const g = G([{ type: 'sell', qty: 10, price: 3000, ts: BEFORE }], 5000);
  ok('no reconstruible (venta sin compra): NO se publica cifra', Number.isNaN(R(g)));
  ok('…y no entra en los totales', U(g) === 0); }

{ const g = G([{ type: 'buy', qty: 10, price: 3000, ts: BEFORE - 1 }, { type: 'sell', qty: 5, price: 0, ts: BEFORE }], 0);
  ok('venta guardada sin precio: NO se publica (nunca una pérdida inventada)', Number.isNaN(R(g))); }

console.log('\n2b — v908 · lo que no tiene precio de compra se valora al del momento en que entró:');
{ // Venta antigua SIN fecha y compra fechada: por fecha la venta iba delante y quedaba «sin cubrir».
  const g = G([{ type: 'buy', qty: 10, price: 3000, ts: BEFORE - 864e5 }, { type: 'sell', qty: 4, price: 3300 }], 999);
  ok('venta sin fecha tras compra fechada: se publica en el orden en que se registraron', near(R(g), 4 * 300 / OZ), String(R(g))); }
{ // Lo vendido supera lo comprado: el exceso entró sin su compra → al precio del día del alta.
  const g = G([{ type: 'buy', qty: 5, price: 3000, ts: BEFORE - 864e5 }, { type: 'sell', qty: 10, price: 3300, ts: BEFORE }], 0, { spotPriceAtAdd: 3100 });
  const real = (5 * 3300 - 5 * 3000) / OZ + (5 * 3300 - 5 * 3100) / OZ;
  ok('venta sin compra que la cubra: el exceso se abre a spotPriceAtAdd', near(R(g), real), R(g) + ' vs ' + real); }
{ const g = G([{ type: 'sell', qty: 10, price: 3000, ts: BEFORE }], 5000, { spotPriceAtAdd: 2800 });
  ok('sólo venta, con precio del alta: (3000 − 2800) × 10 g', near(R(g), 10 * 200 / OZ), String(R(g))); }
{ const g = G([{ type: 'buy', qty: 10, price: 3000, ts: BEFORE - 1 }, { type: 'sell', qty: 5, price: 0, ts: BEFORE }], 0, { spotPriceAtAdd: 2800 });
  ok('venta guardada a 0 sigue sin publicarse (su precio de ese día no se conoce)', Number.isNaN(R(g))); }
{ const src = app.slice(app.indexOf("// v908 · una venta se registra SIEMPRE al precio actual."), app.indexOf("asset.transactions.push({", app.indexOf("// v908 · una venta se registra SIEMPRE al precio actual.")));
  ok('vender sin precio actual ya no graba una venta a 0: espera al precio', /if \(asset\.type !== 'cash' && !\(Number\.isFinite\(currentPrice\) && currentPrice > 0\)\) \{\s*reduceError\.textContent = t\('sellNeedsPrice'\);\s*return;/.test(src));
  ok('mensaje en ES y EN', (app.match(/\n\s+sellNeedsPrice:\s/g) || []).length === 2); }

console.log('\n3 — lo que NO cambia:');
{ const btc = { ticker: 'BTC', assetCurrency: 'USD', realizedPnL: 500, transactions: [{ type: 'buy', qty: 1, price: 100, ts: 1 }, { type: 'sell', qty: 1, price: 600, ts: BEFORE }] };
  ok('fuera del oro: idéntico', R(btc) === 500); }
ok('XAU sin quilates: idéntico', R(G([{ type: 'sell', qty: 1, price: 1, ts: BEFORE }], 42, { karat: undefined })) === 42);
ok('oro sin ventas: idéntico', R(G([{ type: 'buy', qty: 1, price: 1, ts: BEFORE }], 3)) === 3);
ok('sin realizado guardado: 0', R({ ticker: 'BTC', transactions: [] }) === 0);
ok('activo nulo: 0', R(null) === 0);

console.log('\n4 — venta antigua cuyo precio se editó (v887):');
{ const buy = { type: 'buy', qty: 20, price: 2000, ts: BEFORE - 864e5 }, sell = { type: 'sell', qty: 10, price: 2600, ts: BEFORE };
  const edited = Object.assign({}, sell, { price: 2500, mkt: 2600 });
  const g = G([buy, edited], 123456);
  ok('se publica la repetición con el precio editado', near(R(g), REP(g, g.transactions).realized)); }

console.log('\n5 — cableado:');
ok('la posición canónica lee el realizado publicado', /const realized\s+= _aurixRealizedPnL\(asset\);/.test(app));
ok('la declaración de pérdida realizada lee el publicado', /const rp0 = a \? _aurixRealizedPnL\(a\) : NaN;/.test(app));
ok('realizedPnLUSD pasa por el helper', /function realizedPnLUSD\(asset\) \{\s*const v = _aurixRealizedPnL\(asset\);/.test(app));
ok('wealth-engine.js (ficha de Mercado) lee el mismo helper en sus dos lectores',
   (we.match(/_aurixRealizedPnL\(a\)/g) || []).length === 2 && !/Number\(a\.realizedPnL \|\| 0\), cur\)/.test(we) && /if \(Number\.isFinite\(r\) && r\) real/.test(we));
ok('wealth-engine.js con cache-bust nuevo', /services\/wealth-engine\.js\?v=3/.test(idx));
ok('ningún otro lector crudo en app.js',
   (app.match(/= Number\(asset\.realizedPnL \|\| 0\)(?! \+)/g) || []).length === 0 && (app.match(/Number\(asset && asset\.realizedPnL\)/g) || []).length === 1);
ok('las escrituras siguen sumando sobre lo guardado (venta y edición)',
   /asset\.realizedPnL = Number\(asset\.realizedPnL \|\| 0\) \+ \(Number\.isFinite\(realized\) \? realized : 0\);/.test(app)
   && /asset\.realizedPnL = Number\(asset\.realizedPnL \|\| 0\) \+ dRealized;/.test(app));
ok('el corte es el despliegue de v886 (2026-12-07 09:57:17 UTC)', CUT === Date.parse('2026-12-07T09:57:17Z'));

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
