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

const c = { Number, String, Date, Map, setTimeout: () => 0, window: {}, resolved: [], timers: 0,
  assets: [{ ticker: 'BTC', name: 'Bitcoin', type: 'crypto' }, { ticker: 'SAN.MC', name: 'Banco Santander', type: 'stock', assetCurrency: 'EUR' }],
  baseCurrency: 'EUR', toBase: (v, c) => c === 'EUR' ? v : c === 'USD' ? v * 0.9 : c === 'GBP' ? v * 1.2 : NaN, formatDisplay: (v, c) => v + ' ' + c,
  watchlistStore: { includes: k => ['Bitcoin'].includes(k) } };
c.setTimeout = () => { c.timers++; return 0; };
vm.createContext(c);
vm.runInContext(fnSrc('normalizeSymbol') + '\n' + fnSrc('_aurixWlOwnedKey') +
  '\n' + fnSrc('_aurixWlFindOwned') + '\n' + fnSrc('_aurixWlIsFollowed') + '\n' + fnSrc('_aurixWlExtraCcy') + '\n' + fnSrc('_aurixWlFmt') +
  '\nconst _aurixWlExtra = new Map([["NVDA", { name: "NVIDIA", price: 133.35, currency: "USD" }], ["AMD", { name: "AMD", _wlTs: Date.now() }], ["IWDA", { name: "iShares", price: 100, currency: "EUR" }], ["VOD", { name: "Vodafone", price: 70, currency: "GBp" }]]);' +
  '\nfunction _aurixWlResolve(k) { resolved.push(k); }\nfunction _aurixWlRefresh() {}\nconst _aurixWlPanelRetry = new Map();\n' +
  fnSrc('_aurixWlKnownPrice') + '\n' + fnSrc('_genInitialHistory') + '; this.K = _aurixWlOwnedKey; this.P = _aurixWlKnownPrice; this.G = _genInitialHistory; this.F = _aurixWlFindOwned; this.I = _aurixWlIsFollowed; this.M = _aurixWlFmt;', c);

ok('clave de una posición = su ticker (sin `sym`)', c.K({ ticker: 'btc', name: 'Bitcoin' }) === c.K({ ticker: 'BTC' }) && c.K({ ticker: 'BTC' }) !== '');
ok('el ticker manda sobre el nombre', c.K({ ticker: 'MSFT', name: 'Microsoft' }) === c.K({ ticker: 'MSFT' }));
{ let nm = ''; ok('lo que NO tienes: la cotización ya resuelta, con su nombre', c.P('NVDA', n => { nm = n; }) === 133.35 && nm === 'NVIDIA'); }
ok('sin cotización: 0 («cargando»), nunca inventada', c.P('AMD') === 0);
ok('desconocido: se pide una vez por la ruta de Mercado', c.P('TSLA') === 0 && c.resolved.includes('TSLA'));
{ const h = c.G(100); ok('relleno PLANO: 32 puntos iguales, sin Math.random', h.length === 32 && h.every(v => v === 100) && !/Math\.random/.test(fnSrc('_genInitialHistory'))); }
ok('no queda ninguna búsqueda por `sym || name`', !/\.sym \|\| [ax]\.name\)/.test(app.replace(fnSrc('_aurixWlOwnedKey'), '')));
ok('lista antigua guardada con el NOMBRE («Bitcoin»): sigue siendo tu posición', c.F('Bitcoin') && c.F('Bitcoin').ticker === 'BTC');
ok('…y el panel no te la ofrece otra vez (sin duplicado)', c.I(c.assets[0]) === true && c.I(c.assets[1]) === false);
ok('SAN.MC guardada como «SAN»: tu posición, formateada en EUR', c.F('SAN') === c.assets[1] && c.M('SAN', 4) === '4 EUR');
ok('lo que no tienes, en la divisa de SU cotización (IWDA en EUR, no tratado como USD)', c.P('IWDA') === 100 && c.M('IWDA', 100) === '100 EUR');
ok('peniques («GBp»): no es una divisa → «—», nunca como libras', c.P('VOD') === 0);
{ const t0 = c.timers; for (let i = 0; i < 5; i++) c.P('ZZZ'); c.P('YYY'); ok('reintentos por clave: 3 por fila, otra fila conserva los suyos', c.timers - t0 === 4); }
ok('el panel de añadir usa la búsqueda buena (antes un TypeError)', !/includes_aurixWlOwnedKey/.test(app) && /!_aurixWlIsFollowed\(a\)/.test(app));
ok('Panel: una fila con «—» y precio conocido se repinta', /!\(r\.price > 0\) \|\| \(rows\[i\]\?\.querySelector\('\.watchlist-price'\)/.test(fnSrc('renderWatchlist')));
ok('una posición tuya sin precio espera al suyo (no se resuelve por el texto de la clave)', /if \(!\(priced > 0\) && !_aurixWlFindOwned\(key\)\) priced = _aurixWlKnownPrice/.test(app));
ok('lista antigua por nombre: la fila se rotula con el ticker de TU posición', /label: String\(owned\.ticker \|\| key\)\.toUpperCase\(\)/.test(app) && /escHtml\(r\.label \|\| r\.key\)/.test(app) && /sym:    owned\.ticker \|\| owned\.sym \|\| key,/.test(app));
ok('el reintento tiene a quién llamar (window.renderWatchlist)', /window\.renderWatchlist = renderWatchlist;/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
