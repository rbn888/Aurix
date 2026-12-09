'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-ARREGLO-V870-harness — arreglo corto del especialista sobre v870 (01-12-2026)
// ═════════════════════════════════════════════════════════════════
//   A1  Materias y Acciones: el histórico de la fila se pedía con el símbolo de mercado tal cual.
//       Yahoo da 404 con XAUUSD, XAGUSD y BRK.B (mini gráfico gris de «sin histórico») y con WTI
//       devuelve la acción W&T Offshore. Se pide con `_ASSET_REGISTRY.providerKeys.yahoo`.
//   A2  Búsqueda global: una cripto se cotizaba por TICKER contra la cotización de acciones, así que
//       los cuatro tokens «GOLD» mostraban el precio de la acción GOLD. Ahora, por su coinId.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('(async )?function ' + n + '\\(')); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function arr(n) { const i = app.indexOf('const ' + n + ' '); if (i < 0) throw new Error('missing const ' + n); return app.slice(i, app.indexOf('];', i) + 2) + '\n'; }
function registrySrc() { const i = app.indexOf('const _ASSET_REGISTRY = '), j = app.indexOf('function resolveAsset('); if (i < 0 || j < 0) throw new Error('missing registry'); return app.slice(i, j) + braceSlice(app, j) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-ARREGLO-V870 — arreglo corto sobre v870\n');

console.log('A1 — el histórico se pide con la notación de Yahoo del activo de la fila:');
{
  const ctx = { normalizeSymbol: s => String(s || '').toUpperCase().replace(/\.[A-Z]{1,3}$/, '').replace(/\//g, '').replace(/-/g, '').replace(/^\^/, ''), _aurixCryptoPairSymbol: () => 'X' };
  vm.createContext(ctx);
  vm.runInContext(registrySrc() + arr('MARKET_ETFS') + arr('MARKET_INDICES') + arr('STOCKS_UNIVERSE')  + (function(){ const m1 = app.indexOf('const _AURIX_YAHOO_CRYPTO_ALIAS'); const m2 = app.indexOf('const _AURIX_YAHOO_CRYPTO_NONE'); return app.slice(m1, app.indexOf(');', m1) + 2) + app.slice(m2, app.indexOf(');', m2) + 2); })() + fnSrc('_aurixCryptoPairSymbol') + fnSrc('_aurixMktListedSymbol') + fnSrc('_aurixMktYahooSymbol') + fnSrc('_aurixMktPickAdapter') + fnSrc('_aurixMktQuoteKey') + '; this.pick = _aurixMktPickAdapter; this.qkey = _aurixMktQuoteKey;', ctx);
  const sym = it => (ctx.pick(it) || { args: {} }).args.symbol;
  ok('Oro de Materias (XAUUSD) → GC=F', sym({ symbol: 'XAUUSD', type: 'commodity' }) === 'GC=F', sym({ symbol: 'XAUUSD', type: 'commodity' }));
  ok('Plata de Materias (XAGUSD) → SI=F', sym({ symbol: 'XAGUSD', type: 'commodity' }) === 'SI=F', sym({ symbol: 'XAGUSD', type: 'commodity' }));
  ok('Petróleo WTI de Materias → CL=F (no la acción W&T Offshore)', sym({ symbol: 'WTI', type: 'commodity' }) === 'CL=F', sym({ symbol: 'WTI', type: 'commodity' }));
  ok('BRK.B de Acciones → BRK-B (también llegando normalizada como BRK)', sym({ symbol: 'BRK.B', type: 'stocks' }) === 'BRK-B' && sym({ symbol: 'BRK', type: 'stocks' }) === 'BRK-B', sym({ symbol: 'BRK', type: 'stocks' }));
  ok('Brent y gas natural siguen igual (BZ=F, NG=F)', sym({ symbol: 'BZ=F', type: 'commodity' }) === 'BZ=F' && sym({ symbol: 'NG=F', type: 'commodity' }) === 'NG=F');
  ok('Fondos y ETFs: el mismo listado que en v870 (IWDA.AS, CNDX.L, VWCE.DE, EQQQ.L, SWDA.L, SPY)',
     sym({ symbol: 'IWDA', type: 'etfs' }) === 'IWDA.AS' && sym({ symbol: 'CNDX', type: 'etfs' }) === 'CNDX.L' && sym({ symbol: 'VWCE', type: 'etfs' }) === 'VWCE.DE'
     && sym({ symbol: 'EQQQ', type: 'etfs' }) === 'EQQQ.L' && sym({ symbol: 'SWDA', type: 'etfs' }) === 'SWDA.L' && sym({ symbol: 'SPY', type: 'etfs' }) === 'SPY');
  ok('ninguna otra acción ni ningún ETF de la lista cambia de símbolo respecto a v870', vm.runInContext(
    'const v870 = it => { const l = _aurixMktListedSymbol(it); return String(l || it.symbol).toUpperCase(); };'
    + 'STOCKS_UNIVERSE.filter(s => s !== "BRK.B").every(s => _aurixMktPickAdapter({ symbol: s, type: "stocks" }).args.symbol === v870({ symbol: s, type: "stocks" }))'
    + ' && MARKET_ETFS.every(s => _aurixMktPickAdapter({ symbol: s, type: "etfs" }).args.symbol === v870({ symbol: s, type: "etfs" }))', ctx));
  ok('la acción GOLD de una búsqueda NO es el oro, ni la acción WTI el crudo',
     sym({ symbol: 'GOLD', marketSymbol: 'GOLD', type: 'stock', _fromSearch: true }) === 'GOLD' && sym({ symbol: 'WTI', marketSymbol: 'WTI', type: 'stock', _fromSearch: true }) === 'WTI');
  ok('una acción de la lista con un alias del registro no se traduce (GOLD como acción ≠ oro)', sym({ symbol: 'GOLD', type: 'stock' }) === 'GOLD');
  // Revisión financiera — la CLAVE sale de la misma identidad que se pide: si no, el crudo de Materias (CL=F)
  // y la acción W&T Offshore de una búsqueda o del Seguimiento (WTI) compartirían «WTI|rango».
  ok('para las filas traducidas, la clave es la que se pide (GC=F, SI=F, CL=F, BRK-B)',
     ['XAUUSD', 'XAGUSD', 'WTI'].every(x => ctx.qkey({ symbol: x, type: 'commodity' }) === sym({ symbol: x, type: 'commodity' }))
     && ctx.qkey({ symbol: 'BRK', type: 'stocks' }) === 'BRK-B' && sym({ symbol: 'BRK', type: 'stocks' }) === 'BRK-B');
  ok('el crudo de Materias y la acción W&T Offshore (búsqueda/Seguimiento) NO comparten clave',
     ctx.qkey({ symbol: 'WTI', type: 'commodity' }) === 'CL=F' && ctx.qkey({ symbol: 'WTI', marketSymbol: 'WTI', type: 'stock', _fromSearch: true }) === 'WTI');
  ok('el resto de la lista conserva la clave de v870 y sigue coincidiendo con lo que se pide', vm.runInContext(
    'STOCKS_UNIVERSE.filter(s => s !== "BRK.B").every(s => { const it = { symbol: s, type: "stocks" }; return _aurixMktQuoteKey(it) === _aurixMktPickAdapter(it).args.symbol || !/\\./.test(s) && _aurixMktQuoteKey(it) === normalizeSymbol(s); })'
    + ' && ["IWDA","CNDX","VWCE","CSPX","EUNL","SWDA","VUAA","SXR8","VWRL","4GLD","SPY","GLD"].every(x => _aurixMktQuoteKey({ symbol: x, type: "etfs" }) === _aurixMktPickAdapter({ symbol: x, type: "etfs" }).args.symbol)', ctx));
  ok('un solo owner: adaptador y clave leen _aurixMktYahooSymbol', /_aurixMktYahooSymbol\(item,/.test(fnSrc('_aurixMktQuoteKey')));
  ok('índices y cripto siguen igual', sym({ symbol: 'GSPC', type: 'index' }) === '^GSPC' && sym({ symbol: 'SOL', type: 'crypto' }) === 'SOL-USD');
  ok('un solo owner de la traducción: el registro (providerKeys.yahoo)', /providerKeys\.yahoo/.test(fnSrc('_aurixMktYahooSymbol')) && /_aurixMktYahooSymbol\(it, sym\)/.test(fnSrc('_aurixMktPickAdapter')));
}

console.log('\nA2 — búsqueda global: cada activo con SU precio:');
(async () => {
  const meta = {};
  const results = { querySelector: sel => { const i = (sel.match(/data-gs-index="(\d+)"/) || [])[1]; return i == null ? null : (meta[i] = meta[i] || { textContent: '—' }); } };
  const items = [
    { ticker: 'XAU',  type: 'metal',  marketSymbol: 'XAU' },
    { ticker: 'GOLD', type: 'stock',  marketSymbol: 'GOLD', name: 'Gold.com' },
    { ticker: 'GOLD', type: 'crypto', coinId: 'cyberdragon-gold', name: 'CyberDragon Gold' },
    { ticker: 'GOLD', type: 'crypto', coinId: 'digital-gold-2', name: 'Digital Gold' },
    { ticker: 'GOLD', type: 'crypto', name: 'GOLD sin coinId' },
    { ticker: 'GGBR', type: 'crypto', coinId: 'goldfish-gold', name: 'Goldfish Gold' },
  ];
  const quoteCalls = [];
  const ctx = {
    lang: 'en', console,
    _GLOBAL_SEARCH: { input: { value: 'gold' }, lastQuery: '', results, inflight: null },
    AbortController,
    _gsSetState: () => {}, _gsRenderResults: () => {},
    searchAllAssets: async () => items,
    resolveSymbolQuote: async (s) => { quoteCalls.push(s); return s === 'GOLD' ? { price: 39.48, currency: 'USD' } : s === 'XAU' ? { price: 3687.7, currency: 'USD' } : null; },
    fetchLivePrices: async (ids) => ({ 'cyberdragon-gold': { usd: 0.0008825 }, 'digital-gold-2': { usd: 0.00000322 } }),
  };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_aurixMktFracDigits') + fnSrc('fmtMktPrice') + fnSrc('_gsRunSearch') + '; this.run = _gsRunSearch;', ctx);
  await ctx.run(); await new Promise(r => setTimeout(r, 20));
  ok('la acción GOLD conserva su precio, con el formato de Mercado', meta[1] && meta[1].textContent === '$39.48', meta[1] && meta[1].textContent);
  ok('el oro (XAU) conserva el suyo', meta[0] && meta[0].textContent === '$3,687.70', meta[0] && meta[0].textContent);
  ok('cada token GOLD lleva SU precio, no el de la acción', meta[2].textContent === '$0.0008825' && meta[3].textContent === '$0.00000322', meta[2].textContent + ' / ' + meta[3].textContent);
  ok('un token sin coinId, o sin precio, se queda en «—» (nunca el precio de otro activo)', (!meta[4] || meta[4].textContent === '—') && (!meta[5] || meta[5].textContent === '—'));
  ok('ninguna cripto se cotiza por ticker contra la cotización de acciones', !quoteCalls.includes('GGBR') && quoteCalls.filter(s => s === 'GOLD').length === 1, quoteCalls.join(','));
  ok('ya no se pinta «USD 39.48»', !/`\$\{curr\} \$\{q\.price/.test(fnSrc('_gsRunSearch')));
  console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
  process.exit(fail ? 1 : 0);
})();
