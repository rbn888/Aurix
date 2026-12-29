'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-FREE-QA-R8-harness — ronda 7 del especialista sobre v869 (01-12-2026)
// ═════════════════════════════════════════════════════════════════
//   R7-01a  el histórico se pedía para el universo de la pestaña, no para las filas PINTADAS:
//           búsqueda y listas por chip se quedaban con el mini gráfico gris para siempre
//   R7-01b  la fila de la lista pedía el histórico con el símbolo NORMALIZADO (IWDA.AS → IWDA):
//           404 en Yahoo, o el de OTRO producto (EQQQ = ProShares de NASDAQ, no la Invesco de Londres)
//   R7-02   tokens de otra red que suplantan el ticker de una moneda nativa (XRP) con rango pero sin precio
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function arr(n) { const i = app.indexOf('const ' + n + ' '); if (i < 0) throw new Error('missing const ' + n); return app.slice(i, app.indexOf('];', i) + 2) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-FREE-QA-R8 — ronda 7 del especialista\n');

console.log('R7-01a — el histórico sigue a las filas pintadas:');
{
  const r = fnSrc('renderCurrentMarketView'), item = fnSrc('renderMarketItem');
  ok('cada render abre su registro de filas antes de construir el HTML', /_mktRenderedItems = \[\];\s*if \(_marketSearchQuery\) \{/.test(r));
  ok('la fila con cotización propia se anota (un resultado sin precio no pide histórico)', /const _quoteNA   = !!item\._fromSearch && _noPrice;\s*if \(!_quoteNA && _mktRenderedItems\) _mktRenderedItems\.push\(item\);/.test(item));
  ok('el histórico cubre el universo de la pestaña MÁS lo pintado, y el registro se cierra', /const _painted = _mktRenderedItems; _mktRenderedItems = null;\s*_mktHistoryFetchVisible\(_painted && _painted\.length \? _painted\.concat\(_histData\) : _histData, _painted \? _painted\.length : 0\);/.test(r));
  ok('el registro se declara antes del render (sin zona muerta)', app.indexOf('let _mktRenderedItems = null;') >= 0 && app.indexOf('let _mktRenderedItems = null;') < app.indexOf('function renderCurrentMarketView('));
}

console.log('\nR7-01b — el histórico de la fila sale de la MISMA cotización que su precio:');
{
  const ctx = { normalizeSymbol: s => String(s || '').toUpperCase().replace(/\.[A-Z]{1,3}$/, '').replace(/\//g, '').replace(/-/g, '').replace(/^\^/, ''), _aurixCryptoPairSymbol: () => 'X' };
  vm.createContext(ctx);
  vm.runInContext(arr('MARKET_ETFS') + arr('MARKET_INDICES') + arr('STOCKS_UNIVERSE')  + (function(){ const m1 = app.indexOf('const _AURIX_YAHOO_CRYPTO_ALIAS'); const m2 = app.indexOf('const _AURIX_YAHOO_CRYPTO_NONE'); return app.slice(m1, app.indexOf(');', m1) + 2) + app.slice(m2, app.indexOf(');', m2) + 2); })() + fnSrc('_aurixCryptoPairSymbol') + fnSrc('_aurixMktListedSymbol') + fnSrc('_aurixMktPickAdapter') + fnSrc('_aurixMktQuoteKey') + '; this.pick = _aurixMktPickAdapter; this.qkey = _aurixMktQuoteKey;', ctx);
  const sym = it => (ctx.pick(it) || { args: {} }).args.symbol;
  ok('IWDA de la lista → IWDA.AS', sym({ symbol: 'IWDA', type: 'etfs' }) === 'IWDA.AS', sym({ symbol: 'IWDA', type: 'etfs' }));
  ok('CNDX → CNDX.L · VWCE → VWCE.DE · 4GLD → 4GLD.DE', sym({ symbol: 'CNDX', type: 'etfs' }) === 'CNDX.L' && sym({ symbol: 'VWCE', type: 'etfs' }) === 'VWCE.DE' && sym({ symbol: '4GLD', type: 'etfs' }) === '4GLD.DE');
  ok('EQQQ de la lista es la Invesco de Londres, no la ProShares de NASDAQ', sym({ symbol: 'EQQQ', type: 'etfs' }) === 'EQQQ.L');
  ok('BRK de la lista → su listado BRK.B (la notación de Yahoo, BRK-B, la pone el registro: ARREGLO-V870)', sym({ symbol: 'BRK', type: 'stocks' }) === 'BRK.B');
  ok('un símbolo de EE. UU. sin sufijo no cambia (SPY, AAPL)', sym({ symbol: 'SPY', type: 'etfs' }) === 'SPY' && sym({ symbol: 'AAPL', type: 'stocks' }) === 'AAPL');
  ok('un resultado de búsqueda conserva SU identidad (ProShares EQQQ)', sym({ symbol: 'EQQQ', marketSymbol: 'EQQQ', type: 'etf', exchange: 'NASDAQ', _fromSearch: true }) === 'EQQQ');
  ok('un símbolo que ya trae bolsa no se toca (SAN.MC)', sym({ symbol: 'SAN', marketSymbol: 'SAN.MC', type: 'stock' }) === 'SAN.MC');
  // Revisión financiera — la CLAVE del histórico sale de la misma identidad que se pide: si no,
  // la Invesco de Londres (lista) y la ProShares de NASDAQ (búsqueda) compartirían «EQQQ|rango».
  ok('clave de la fila EQQQ de la lista = EQQQ.L; la de la ProShares de búsqueda = EQQQ (no colisionan)',
     ctx.qkey({ symbol: 'EQQQ', type: 'etfs' }) === 'EQQQ.L' && ctx.qkey({ symbol: 'EQQQ', marketSymbol: 'EQQQ', type: 'etf', exchange: 'NASDAQ', _fromSearch: true }) === 'EQQQ');
  ok('para toda la lista, la clave coincide con el símbolo que se pide',
     ['IWDA', 'CNDX', 'VWCE', 'CSPX', 'EUNL', 'SWDA', 'VUAA', 'SXR8', 'VWRL', '4GLD', 'SPY', 'GLD'].every(x => ctx.qkey({ symbol: x, type: 'etfs' }) === sym({ symbol: x, type: 'etfs' }))
     && ctx.qkey({ symbol: 'BRK', type: 'stocks' }) === sym({ symbol: 'BRK', type: 'stocks' }));
  ok('un solo owner: adaptador y clave leen _aurixMktListedSymbol', /_aurixMktListedSymbol\(it\)/.test(fnSrc('_aurixMktPickAdapter')) && /_aurixMktListedSymbol\(item\)/.test(fnSrc('_aurixMktQuoteKey')));
  ok('índices y cripto siguen igual', sym({ symbol: 'GSPC', type: 'index' }) === '^GSPC' && sym({ symbol: 'SOL', type: 'crypto' }) === 'SOL-USD');
}

console.log('\nR7-02 — tokens que suplantan el ticker de una moneda nativa:');
{
  const ctx = {}; vm.createContext(ctx); vm.runInContext(fnSrc('_aurixMktDiscAvailability'), ctx);
  // Forma REAL de /api/search/crypto?q=xrp (30-11-2026): los suplantadores SÍ traen rango.
  const xrp = [
    { symbol: 'XRP', name: 'XRP', type: 'crypto', price: 0.88, marketCapRank: 6 },
    { symbol: 'XRPN', name: 'Evernorth Holdings, Inc.', type: 'stock', price: 7.14 },
    { symbol: 'XRP', name: 'Bitwise XRP ETF', type: 'etf', price: null },
    { symbol: 'ARMY', name: 'XRP ARMY', type: 'crypto', price: null, marketCapRank: 1945, chain: 'Xrp', contract: '4152…' },
    { symbol: 'XRP1000', name: 'XRP1000', type: 'crypto', price: null, marketCapRank: 5375, chain: 'Solana', contract: 'BeE2…' },
    { symbol: 'XRP', name: 'HarryPotterObamaPacMan8Inu', type: 'crypto', price: null, marketCapRank: 5488, chain: 'Ethereum', contract: '0x07e0' },
    { symbol: 'XRP', name: 'WarioXRPDumbledoreYugioh69Inu', type: 'crypto', price: null, marketCapRank: 8869, chain: 'Ethereum', contract: '0xb1c0' },
  ];
  const out = ctx._aurixMktDiscAvailability(xrp, 'xrp').map(r => r.name);
  ok('los dos memecoins con ticker «XRP» de otra red desaparecen aunque tengan rango', !out.includes('HarryPotterObamaPacMan8Inu') && !out.includes('WarioXRPDumbledoreYugioh69Inu'), out.join(' | '));
  ok('XRP ARMY y XRP1000 (ticker propio) siguen, al final', out.includes('XRP ARMY') && out.includes('XRP1000') && out.indexOf('XRP ARMY') > out.indexOf('Evernorth Holdings, Inc.'));
  ok('el ETF sin precio no es cripto: no se juzga', out.includes('Bitwise XRP ETF'));
  ok('por su nombre exacto se encuentra igual', ctx._aurixMktDiscAvailability(xrp, 'harrypotterobamapacman8inu').some(r => r.name === 'HarryPotterObamaPacMan8Inu'));
  // Si la nativa NO cotiza, no hay a quién suplantar: la regla no se aplica (Brett, 30-11-2026).
  const brett = [
    { symbol: 'BRETT', name: 'Brett', type: 'crypto', price: null, marketCapRank: 524 },
    { symbol: 'BRETT', name: 'Brett (ETH)', type: 'crypto', price: null, marketCapRank: 3794, chain: 'Ethereum', contract: '0x240d' },
    { symbol: '$BRETT', name: 'Brett', type: 'crypto', price: 0.001, marketCapRank: 9235, chain: 'Ethereum', contract: '0x66' },
  ];
  ok('revisión financiera: sin nativa cotizada, Brett (ETH) con rango sigue apareciendo', ctx._aurixMktDiscAvailability(brett, 'brett').some(r => r.name === 'Brett (ETH)'));
  ok('un token con precio nunca se oculta', ctx._aurixMktDiscAvailability([{ symbol: 'XRP', name: 'XRP', type: 'crypto', price: 1 }, { symbol: 'XRP', name: 'Peg', type: 'crypto', price: 1, chain: 'BNB Chain', contract: '0x1' }], 'xrp').length === 2);
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
process.exit(fail ? 1 : 0);
