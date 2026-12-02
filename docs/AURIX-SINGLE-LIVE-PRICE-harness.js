'use strict';
// AURIX-SINGLE-LIVE-PRICE-harness — v875 · P0-01 (FIC-01, ESP-M-09): un precio vivo por activo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n + (info ? '  [' + info + ']' : '')); } else { fail++; console.log('  ✗ ' + n + (info ? '  [' + info + ']' : '')); } }
console.log('AURIX-SINGLE-LIVE-PRICE — v875 · P0-01\n');
const sb = { normalizeSymbol: s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), MARKET_DATA: [], MARKET_CACHE: {}, Number, Object, Array, String };
vm.createContext(sb);
vm.runInContext(fn('_aurixLiveMarketItem') + '\n' + fn('_aurixMktLiveItem'), sb);
sb.MARKET_DATA = [{ symbol: 'AAPL', type: 'stock', price: 200 }];
sb.MARKET_CACHE = { crypto: [{ symbol: 'BTC', type: 'crypto', current_price: 60000, change24h: 1.2, timestamp: 5 }], stocks: [{ symbol: 'BTC', type: 'stock', price: 30 }] };
const L = (a, b) => vm.runInContext('_aurixLiveMarketItem(' + JSON.stringify(a) + ',' + JSON.stringify(b) + ')', sb);
ok('a encuentra la cripto en la caché de su pestaña aunque la lista visible sea otra', (L('BTC', 'crypto') || {}).current_price === 60000);
ok('b respeta el tipo (BTC acción ≠ BTC cripto)', (L('BTC', 'stock') || {}).price === 30);
ok('c sin registro ⇒ null', L('ETH', 'crypto') === null);
const fichaItem = { symbol: 'BTC', ticker: 'BTC', type: 'crypto', price: 59000, name: 'Bitcoin', coinId: 'bitcoin' };
const lv = vm.runInContext('_aurixMktLiveItem(' + JSON.stringify(fichaItem) + ')', sb);
ok('d la ficha toma precio/cambio/sello del registro vivo y conserva su identidad', lv.current_price === 60000 && lv.change24h === 1.2 && lv.name === 'Bitcoin' && lv.coinId === 'bitcoin');
ok('e la ficha construye su VM con el registro vivo', /const _live = \(typeof _aurixMktLiveItem === 'function'\) \? _aurixMktLiveItem\(_aurixMktItem\) : _aurixMktItem;/.test(fn('_aurixMktCurrentVM')) && /snapshot: _aurixMktSnapshotOf\(_live\)/.test(fn('_aurixMktCurrentVM')));
ok('f tras cada refresco de Mercado la ficha abierta se repinta (sin romper el pendiente)', /_aurixMktRenderHead\(_aurixMktCurrentVM\(\), \{ pending: !_aurixMktSeries \}\)/.test(fn('refreshMarketInBackground')));
ok('g el alta de cripto usa el precio reciente de Mercado antes de pedir otro', /MARKET_CACHE_TS\.crypto \|\| 0\) < 2 \* MARKET_CACHE_TTL\) \? _aurixLiveMarketItem\(entry\.ticker, 'crypto'\)/.test(src));
ok('h Escenarios dice de dónde y cuándo sale su base (es/en)', /data-wsb-base-at/.test(src) && /wsb_base_from_at:  'Total del Panel · \{d\}'/.test(src) && /wsb_base_from_at:  'Dashboard total · \{d\}'/.test(src));
ok('i la rejilla no estira las celdas vecinas', /\.wsb-params-grid \{ align-items: start; \}/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
