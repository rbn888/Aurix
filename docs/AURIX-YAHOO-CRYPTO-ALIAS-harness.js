'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-YAHOO-CRYPTO-ALIAS-harness — v910 · M2 · Market sin 502 de history-yahoo
// ═════════════════════════════════════════════════════════════════
// Recorrido local con el endpoint real (09-12): 13 filas pedían `TICKER-USD` que Yahoo no conoce → 502
// «yahoo_http_404» y un error de consola por fila. Alias comprobados contra el endpoint real y contra el
// precio CoinGecko de la app (mismo activo). MATIC/FTM/FXS no tienen equivalente fiable: no se piden.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function konst(n) { const m = new RegExp('const ' + n + ' = Object\\.freeze\\(').exec(app); if (!m) throw new Error('missing ' + n); const i = m.index; return app.slice(i, app.indexOf(');', i) + 2); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-YAHOO-CRYPTO-ALIAS — símbolos de Yahoo para cripto\n');
const ctx = { String, Object }; vm.createContext(ctx);
vm.runInContext([konst('_AURIX_YAHOO_CRYPTO_ALIAS'), konst('_AURIX_YAHOO_CRYPTO_NONE'), fnSrc('_aurixCryptoPairSymbol'), 'this.P = _aurixCryptoPairSymbol;'].join('\n'), ctx);
const P = s => ctx.P({ symbol: s });
for (const [s, y] of [['UNI', 'UNI7083-USD'], ['APT', 'APT21794-USD'], ['GRT', 'GRT6719-USD'], ['IMX', 'IMX10603-USD'], ['COMP', 'COMP5692-USD'], ['MIOTA', 'IOTA-USD'], ['RNDR', 'RENDER-USD'], ['SUI', 'SUI20947-USD'], ['PEPE', 'PEPE24478-USD'], ['GMX', 'GMX11857-USD']])
  ok(s + ' → ' + y, P(s) === y, P(s));
for (const s of ['MATIC', 'FTM', 'FXS']) ok(s + ' → sin petición (Yahoo devuelve otro activo)', P(s) === '');
ok('el resto sigue con la regla de siempre (BTC → BTC-USD, SOL → SOL-USD)', P('BTC') === 'BTC-USD' && P('SOL') === 'SOL-USD');
ok('un par ya formado se respeta', P('ETH-USD') === 'ETH-USD');
ok('las filas de Market usan la misma regla y no piden nada sin equivalente', /sym = _aurixCryptoPairSymbol\(\{ symbol: bare \}\);[^\n]*\n\s*if \(!sym\) return null;/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
