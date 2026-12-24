'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-TODAY-MONEY-harness — v944 · «Lo que importa hoy»: el movimiento de precio en dinero
// ═════════════════════════════════════════════════════════════════
// Revisión financiera PRE: COMPUTABLE WITH CONDITIONS. Ejecuta `_intv944MoveMoney` (bytes reales)
// y comprueba cada condición: E = V·r/(1+r) en moneda BASE redondeado a la unidad, «con tu
// posición actual», y silencio con driver, cotización no fresca, valoración incompleta, precios
// sin cargar, operaciones en la ventana, r inválido o |E| < 1.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-TODAY-MONEY — el movimiento de precio sobre tu posición actual\n');

const NOW = 2000000000000;
function mk(o) {
  const c = Object.assign({ Math, Number, String, Array, Intl, lang: 'es', baseCurrency: 'EUR', _aurixPricesReady: true,
    _aurixQuoteFreshAt: { a1: NOW - 60e3 },
    _aurixAssessValuationCompleteness: () => ({ complete: true }),
    toBase: (v, from) => from === 'USD' ? v / 1.1 : NaN,   // 1 € = 1,10 US$
    _intv4T: (k, m) => k === 'intv944_today_money' ? 'Con tu posición actual, equivale a ≈ ' + m + '.' : k }, o || {});
  vm.createContext(c); vm.runInContext(fnSrc('_intv944MoveMoney') + '\nthis.M = _intv944MoveMoney;', c); return c;
}
const row = (o) => Object.assign({ usd: 22000, type: 'crypto', a: { id: 'a1', transactions: [{ ts: NOW - 60 * 864e5, type: 'buy' }] } }, o || {});
const c0 = mk();

{ const t = c0.M(row(), -2.4, NOW, false);
  // 22.000 US$ · (−0,024/0,976) = −540,98 US$ → /1,10 = −491,80 € → −492 €
  ok('E = V·r/(1+r), en moneda BASE (desde USD) y redondeado a la unidad', /≈ −492\s€\.$/.test(t), t);
  ok('la frase dice «con tu posición actual» y no usa verbos de resultado', /^Con tu posición actual, equivale a/.test(t) && !/perdi|ganas|has /i.test(t)); }
{ const t = c0.M(row({ usd: 1100 }), 3.1, NOW, false); ok('subida con signo + explícito', /≈ \+30\s€\.$/.test(t), t); }
{ const t = mk({ baseCurrency: 'EUR' }).M(row({ usd: 220000 }), -2.4, NOW, false); ok('miles agrupados como el resto de la app («4.918 €»)', /4\.918\s€/.test(t), t); }
ok('con un «lo que más movió» certificado en pantalla ⇒ no se publica (no puede contradecirlo)', c0.M(row(), -2.4, NOW, true) === '');
ok('cotización NO refrescada en esta sesión ⇒ silencio', mk({ _aurixQuoteFreshAt: {} }).M(row(), -2.4, NOW, false) === '');
ok('cotización refrescada hace más de 30 min ⇒ silencio', mk({ _aurixQuoteFreshAt: { a1: NOW - 31 * 60e3 } }).M(row(), -2.4, NOW, false) === '');
ok('precios sin cargar ⇒ silencio', mk({ _aurixPricesReady: false }).M(row(), -2.4, NOW, false) === '');
ok('valoración incompleta ⇒ silencio', mk({ _aurixAssessValuationCompleteness: () => ({ complete: false }) }).M(row(), -2.4, NOW, false) === '');
ok('cripto con una compra en las últimas 24 h ⇒ silencio (la cantidad cambió)', c0.M(row({ a: { id: 'a1', transactions: [{ ts: NOW - 3600e3, type: 'buy' }] } }), -2.4, NOW, false) === '');
ok('acción con una venta hace 3 días (fin de semana / última sesión) ⇒ silencio', c0.M(row({ type: 'stock', a: { id: 'a1', transactions: [{ ts: NOW - 3 * 864e5, type: 'sell' }] } }), -1.2, NOW, false) === '');
ok('…y con la última operación hace 5 días, sí', c0.M(row({ type: 'stock', a: { id: 'a1', transactions: [{ ts: NOW - 5 * 864e5, type: 'buy' }] } }), -1.2, NOW, false) !== '');
ok('el asiento de apertura no cuenta como operación', c0.M(row({ a: { id: 'a1', transactions: [{ ts: NOW - 3600e3, opening: true }] } }), -2.4, NOW, false) !== '');
ok('r no finito o 1+r ≤ 0 ⇒ silencio', c0.M(row(), NaN, NOW, false) === '' && c0.M(row(), -100, NOW, false) === '');
ok('|E| redondeado < 1 ⇒ silencio', c0.M(row({ usd: 20 }), 1, NOW, false) === '');
ok('sin tipo de cambio ⇒ silencio (nunca dólares con símbolo de euro)', mk({ toBase: () => NaN }).M(row(), -2.4, NOW, false) === '');
ok('NUNCA se suma: no existe un total de estos importes en el código', !/intv944_today_total|_intv944Sum/.test(app));
ok('la variación sólo cuenta como fresca si llegó en esta sesión (registro en memoria, nunca persistido)',
  /const _aurixQuoteFreshAt = Object\.create\(null\);/.test(app) && !/localStorage[^;\n]*_aurixQuoteFreshAt/.test(app)
  && /_aurixQuoteFreshAt\[String\(a\.id\)\] = Date\.now\(\);/.test(app));
ok('ES y EN declaran la frase', /intv944_today_money: m => `Con tu posición actual, equivale a ≈ \$\{m\}\.`/.test(app) && /intv944_today_money: m => `On your current holding, that's ≈ \$\{m\}\.`/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
