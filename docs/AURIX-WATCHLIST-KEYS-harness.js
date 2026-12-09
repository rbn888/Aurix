'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-WATCHLIST-KEYS-harness — v914 · M4: tus posiciones en Seguimiento, con su precio
// ═════════════════════════════════════════════════════════════════
// Seguimiento buscaba tus activos por `sym || name`, que casi ninguno tiene: la estrella de Mercado guarda
// el ticker normalizado (el oro, XAU), así que tus propias posiciones salían «—». Ahora una sola clave
// (`_aurixWlOwnedKey`), la cotización que ya se resolvió para lo que NO tienes, un repintado cuando llega,
// y el minigráfico de relleno es PLANO (antes un paseo aleatorio inventado).
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-WATCHLIST-KEYS — claves y precios de Seguimiento\n');

const c = { Number, String, Date, Map, setTimeout: () => 0, window: {}, resolved: [] };
vm.createContext(c);
vm.runInContext(fnSrc('normalizeSymbol') + '\n' + fnSrc('_aurixWlOwnedKey') +
  '\nconst _aurixWlExtra = new Map([["NVDA", { name: "NVIDIA", price: 133.35 }], ["AMD", { name: "AMD", _wlTs: Date.now() }]]);' +
  '\nfunction _aurixWlResolve(k) { resolved.push(k); }\nfunction _aurixWlRefresh() {}\nlet _aurixWlPanelRetry = 0;\n' +
  fnSrc('_aurixWlKnownPrice') + '\n' + fnSrc('_genInitialHistory') + '; this.K = _aurixWlOwnedKey; this.P = _aurixWlKnownPrice; this.G = _genInitialHistory;', c);

ok('clave de una posición = su ticker (sin `sym`)', c.K({ ticker: 'btc', name: 'Bitcoin' }) === c.K({ ticker: 'BTC' }) && c.K({ ticker: 'BTC' }) !== '');
ok('el ticker manda sobre el nombre', c.K({ ticker: 'MSFT', name: 'Microsoft' }) === c.K({ ticker: 'MSFT' }));
{ let nm = ''; ok('lo que NO tienes: la cotización ya resuelta, con su nombre', c.P('NVDA', n => { nm = n; }) === 133.35 && nm === 'NVIDIA'); }
ok('sin cotización: 0 («cargando»), nunca inventada', c.P('AMD') === 0);
ok('desconocido: se pide una vez por la ruta de Mercado', c.P('TSLA') === 0 && c.resolved.includes('TSLA'));
{ const h = c.G(100); ok('relleno PLANO: 32 puntos iguales, sin Math.random', h.length === 32 && h.every(v => v === 100) && !/Math\.random/.test(fnSrc('_genInitialHistory'))); }
ok('no queda ninguna búsqueda por `sym || name`', !/\.sym \|\| [ax]\.name\)/.test(app.replace(fnSrc('_aurixWlOwnedKey'), '')));
ok('Panel: una fila con «—» y precio conocido se repinta', /!\(r\.price > 0\) \|\| \(rows\[i\]\?\.querySelector\('\.watchlist-price'\)/.test(fnSrc('renderWatchlist')));
ok('el reintento tiene a quién llamar (window.renderWatchlist)', /window\.renderWatchlist = renderWatchlist;/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
