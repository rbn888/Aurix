'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-CURRENCIES-harness — v952 · «En qué moneda cotizan tus inversiones»
// ═════════════════════════════════════════════════════════════════
// Revisión financiera PRE 29-12: COMPUTABLE WITH CONDITIONS. Ejecuta los bytes reales de
// `_intv24Currencies` (con `_intv6Universe`, `_intv6IsLiquidity` y los clasificadores) sobre carteras
// sintéticas y comprueba cada condición. RE-DECIDIDO v953: las stablecoins son LIQUIDEZ (founder 29-12),
// así que ya no entran en este reparto (antes contaban como USD con precio ≈ 1).
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function constLine(n) { const m = new RegExp('^const ' + n + ' = [^\\n]*', 'm').exec(app); if (!m) throw new Error('missing ' + n); return m[0]; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-CURRENCIES — en qué moneda cotizan tus inversiones\n');

// assets: [type, usd, assetCurrency, extra]
function W(list) {
  const rows = list.map((x, i) => { const a = Object.assign({ id: 'a' + i, type: x[0], assetCurrency: x[2] }, x[3] || {});
    return { id: a.id, name: a.name || ('A' + i), type: x[0], bucket: null, usd: x[1], a }; });
  const total = rows.reduce((t, r) => t + r.usd, 0);
  rows.forEach(r => { r.w = r.usd / total; });
  return { total, rows, classes: [] };
}
function run(list, opt) {
  opt = opt || {};
  const fx = opt.fx || {};
  const c = { Math, Number, String, Array, Object, Set, Intl, lang: opt.lang || 'es', baseCurrency: opt.base || 'EUR',
    _aurixPricesReady: opt.prices !== false,
    _aurixAssessValuationCompleteness: () => ({ complete: opt.complete !== false }),
    _aurixFxStatus: ccy => fx[ccy] || 'live',
    _intv21Pct: (v, d) => Number(v).toFixed(d) + ' %',
    _intv21ClassLabel: b => b === 'metal' ? 'Metales' : b,
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k };
  vm.createContext(c);
  vm.runInContext(['_aurixStableId', '_aurixIsStableCash', '_aurixEconomicBucket', '_aurixCategoryBucket', '_intccIsMonetary', '_intv6IsLiquidity', '_intv6Universe', '_intv24CcyName', '_intv24Currencies'].map(fnSrc).join('\n')
    + '\nthis.C = _intv24Currencies;', c);
  const w = W(list);
  w.rows.forEach(r => { r.bucket = c._aurixEconomicBucket(r.a); });
  return c.C(w);
}
const keys = C => C && C.groups.map(g => g.key + '=' + g.pct).join(',');

{ const C = run([['stock', 600, 'USD'], ['etf', 300, 'EUR'], ['crypto', 100, 'USD', { coinId: 'bitcoin', qty: 1 }]]);
  ok('reparto por moneda de cotización, cripto en su propio grupo', keys(C) === 'ccy:USD=60,ccy:EUR=30,crypto:USD=10', keys(C));
  ok('la frase dice la parte en la moneda de referencia', C && C.lead === 'intv24_ccy_base(30 %|EUR)', C && C.lead);
  ok('nombre de la moneda legible y con su código', C && /^Dólar estadounidense \(USD\)$/.test(C.groups[0].label), C && C.groups[0].label);
  ok('cripto: «Cripto (cotiza en USD)»', C && C.groups[2].label === 'intv24_ccy_crypto(USD)'); }
{ const C = run([['stock', 500, 'USD'], ['cash', 5000, 'EUR']]);
  ok('la liquidez no cotiza: fuera del reparto (una sola moneda ⇒ una frase)', C && C.single && C.lead === 'intv24_ccy_single(USD|EUR)', JSON.stringify(C)); }
{ ok('todo en la moneda de referencia ⇒ no se publica', run([['stock', 500, 'EUR'], ['etf', 300, 'EUR']]) === null);
  ok('…también con base USD y todo en USD', run([['stock', 500, 'USD'], ['crypto', 300, 'USD', { coinId: 'bitcoin', qty: 1 }]], { base: 'USD' }) === null); }
{ const C = run([['stock', 500, 'USD'], ['etf', 500, undefined]]);
  ok('una moneda AUSENTE nunca se publica como USD: «Moneda sin declarar»', keys(C) === 'ccy:USD=50,none:=50' && C.groups[1].label === 'intv24_ccy_none', keys(C)); }
{ const C = run([['stock', 700, 'EUR'], ['metal', 300, 'USD']]);
  ok('metales y materias primas en su propio grupo', keys(C) === 'ccy:EUR=70,metal:USD=30' && C.groups[1].label === 'intv24_ccy_class(Metales|USD)', keys(C)); }
{ const C = run([['stock', 700, 'USD'], ['etf', 300, 'USD']]);
  ok('todo en UNA moneda distinta ⇒ una sola frase', C && C.single && C.lead === 'intv24_ccy_single(USD|EUR)', JSON.stringify(C)); }
{ const C = run([['stock', 700, 'USD'], ['metal', 300, 'USD']]);
  ok('REVIEW · acciones y metales en USD: los metales conservan su grupo (no «todo en USD»)', C && !C.single && keys(C) === 'ccy:USD=70,metal:USD=30', JSON.stringify(C)); }
{ const C = run([['crypto', 1000, 'USD', { coinId: 'bitcoin', qty: 1 }]]);
  ok('REVIEW · cartera sólo cripto: «Cripto (cotiza en USD)», nunca «cotizan en USD»', C && !C.single && keys(C) === 'crypto:USD=100', JSON.stringify(C)); }
{ const C = run([['stock', 600, 'USD'], ['etf', 400, '']]);
  ok('REVIEW · con una parte sin declarar no se dice «Ninguna…» (sin frase)', C && C.lead === '' && keys(C) === 'ccy:USD=60,none:=40', JSON.stringify(C)); }
{ const C = run([['stock', 700, 'USD'], ['crypto', 300, 'GBP', { coinId: 'x', qty: 1 }]]);
  ok('ninguna en la base, dos monedas ⇒ «Ninguna…» con la lista', C && !C.single && C.lead === 'intv24_ccy_nobase(EUR)' && C.groups.length === 2, JSON.stringify(C)); }
{ const C = run([['stock', 600, 'EUR'], ['crypto', 400, 'USD', { coinId: 'usd-coin', qty: 400 }]]);
  ok('v953 · una stablecoin es liquidez: no entra en el reparto por moneda', C === null, keys(C)); }
{ const C = run([['stock', 600, 'EUR'], ['crypto', 400, 'USD', { coinId: 'usd-coin', qty: 500 }]]);
  ok('v953 · desanclada (0,80) sigue siendo liquidez: el precio no reclasifica', C === null, keys(C)); }
{ ok('tipo de cambio EUR aproximado ⇒ no se publica', run([['stock', 600, 'USD'], ['etf', 400, 'EUR']], { fx: { EUR: 'approx' } }) === null);
  ok('par desconocido ⇒ no se publica', run([['stock', 600, 'USD'], ['etf', 400, 'GBP']], { fx: { GBP: 'unknown' } }) === null);
  ok('precios sin cargar ⇒ no se publica', run([['stock', 600, 'USD'], ['etf', 400, 'EUR']], { prices: false }) === null);
  ok('valoración incompleta ⇒ no se publica', run([['stock', 600, 'USD'], ['etf', 400, 'EUR']], { complete: false }) === null); }
{ const C = run([['stock', 333.3, 'USD'], ['etf', 333.3, 'EUR'], ['stock', 333.4, 'GBP']]);
  ok('los pesos publicados suman 100', C && C.groups.reduce((t, g) => t + g.pct, 0) === 100, keys(C)); }
{ const C = run([['stock', 996, 'USD'], ['etf', 4, 'EUR']]);
  ok('un peso por debajo del 1 % se publica como «<1 %», nunca 0 %', C && C.groups[1].pctLabel === 'intv24_ccy_lt1', JSON.stringify(C && C.groups.map(g => g.pctLabel)));
  ok('…y la frase no dice «Ninguna» si hay algo en la base', C && C.lead === 'intv24_ccy_base(intv24_ccy_lt1|EUR)', C && C.lead); }
ok('la nota dice «moneda registrada» (alta e importación guardan USD por defecto)', /intv24_ccy_note: 'Según la moneda registrada/.test(app) && /intv24_ccy_note: 'Based on the currency recorded/.test(app));
ok('ES/EN: sin «exposición», «riesgo» ni «estás en»; nada en pasado',
  !/intv24_ccy_[a-z0-9]+:[^\n]*(exposici|riesgo|estás en|exposure|risk|has cost|te ha)/i.test(app)
  && /intv24_ccy_title: 'En qué moneda cotizan tus inversiones'/.test(app) && /intv24_ccy_title: 'Which currency your investments are priced in'/.test(app));
ok('la card declara su `order` en ≤1023 px (si no, se pinta antes del hero)', /@media \(max-width: 1023px\) \{ \.intv24-ccy \{ order: \d+; \} \}/.test(fs.readFileSync(path.join(root, 'styles.css'), 'utf8')));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
