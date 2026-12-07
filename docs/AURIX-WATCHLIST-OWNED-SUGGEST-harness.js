'use strict';
// AURIX-WATCHLIST-OWNED-SUGGEST-harness — v886
// CONTRATO: Mercado → Seguimiento sugiere «De tu patrimonio» lo que el usuario TIENE y no sigue (informe 05-12:
// sólo mostraba Bitcoin, ni el oro ni Apple). Es sugerencia: no se añade nada a la lista; sin repetidos; tope 8.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-WATCHLIST-OWNED-SUGGEST — v886\n');
let watch = ['BTC'], owned = new Set(['XAUUSD', 'AAPL', 'BTC']), added = 0;
const cx = { String, Set, Date, Math, _aurixWlExtraShown: [], _aurixWlExtra: new Map(), _AURIX_WL_REFRESH_MS: 1e9,
  getWatchlist: () => watch, t: k => k, _aurixMktOwnsItem: it => owned.has(String(it.symbol).toUpperCase()),
  renderMarketItem: it => '<row ' + it.symbol + '>', _aurixMktTableHeaderHtml: () => '<head>', _aurixMktExpFlag: () => false,
  _aurixWlResolve: () => {}, _aurixWlRefresh: () => {}, addToWatchlist: () => { added++; } };
vm.createContext(cx);
vm.runInContext([fnSrc('normalizeSymbol'), 'let _aurixWlExtraShown = [];', fnSrc('renderMyAssetsBlock')].join('\n'), cx);
const data = [{ symbol: 'BTC', change24h: 1, price: 1 }, { symbol: 'XAUUSD', change24h: 0, price: 1 }, { symbol: 'AAPL', change24h: 0, price: 1 }, { symbol: 'AAPL', change24h: 0, price: 1 }, { symbol: 'TSLA', change24h: 0, price: 1 }];
const h1 = cx.renderMyAssetsBlock(data);
ok('1 · sigue BTC y sugiere oro y Apple «De tu patrimonio»', /<row BTC>/.test(h1) && /mkt_owned_suggest<\/div>/.test(h1) && /<row XAUUSD>/.test(h1) && /<row AAPL>/.test(h1), h1);
ok('2 · lo que no tienes (TSLA) no se sugiere, y nada sale dos veces', !/TSLA/.test(h1) && (h1.match(/<row AAPL>/g) || []).length === 1 && (h1.match(/<row BTC>/g) || []).length === 1);
ok('3 · la sugerencia no añade nada a la lista', added === 0 && watch.length === 1);
watch = [];
const h2 = cx.renderMyAssetsBlock(data);
ok('4 · sin nada en seguimiento, en vez del vacío: la invitación y lo que tienes', /mkt_owned_suggest_lead/.test(h2) && /<row BTC>/.test(h2) && !/empty-watchlist-title/.test(h2));
owned = new Set();
ok('5 · sin nada en seguimiento ni en tu patrimonio, el vacío de siempre', /empty-watchlist-title/.test(cx.renderMyAssetsBlock(data)));
owned = new Set(Array.from({ length: 12 }, (_, i) => 'S' + i));
ok('6 · tope de 8 sugerencias', (cx.renderMyAssetsBlock(Array.from({ length: 12 }, (_, i) => ({ symbol: 'S' + i }))).match(/<row /g) || []).length === 8);
ok('7 · textos en los dos idiomas', /mkt_owned_suggest:      'De tu patrimonio'/.test(app) && /mkt_owned_suggest:      'From your wealth'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
