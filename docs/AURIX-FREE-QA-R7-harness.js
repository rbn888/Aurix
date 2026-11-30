'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-FREE-QA-R7-harness — bloque de cierre de la versión gratuita (30-11-2026)
// ═════════════════════════════════════════════════════════════════
//   B1  fondos curados con su valor liquidativo oficial (0P…, resuelto por ISIN y verificado)
//   C3  un instrumento de bolsa de EE. UU. no acepta la cotización de otra bolsa (ProShares EQQQ ≠ EQQQ.L)
//   B5  disponibilidad en la búsqueda: sin tokens basura sin cotización, lo que no cotiza al final
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function konst(n) { const i = app.indexOf('const ' + n + ' '); if (i < 0) throw new Error('missing const ' + n); return app.slice(i, app.indexOf('\n', i) + 1); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-FREE-QA-R7 — cierre de la versión gratuita\n');

console.log('B1 — fondos curados con valor liquidativo:');
{
  const i = app.indexOf('const _AURIX_FUND_DB = ['), db = app.slice(i, app.indexOf('\n];', i));
  const navs = db.match(/isin:'[A-Z0-9]{12}', navSymbol:'0P[A-Z0-9]+\.F'/g) || [];
  ok('16 fondos con su NAV Morningstar junto a SU ISIN', navs.length === 16, 'n=' + navs.length);
  for (const [tk, isin, sym] of [['AM-WLD', 'LU0996182563', '0P00012PP6.F'], ['FID-WLD', 'IE00BYX5NX33', '0P0001CLDK.F'], ['IS-DW', 'IE00BD0NCM55', '0P0001AINF.F'], ['MI-NDX', 'ES0165265002', '0P0001MRGW.F'], ['FID-500', 'IE00BYX5MX67', '0P0001CLDM.F']])
    ok(`${tk} → ${sym}`, new RegExp("ticker:'" + tk + "'[^\\n]*isin:'" + isin + "', navSymbol:'" + sym.replace('.', '\\.') + "'").test(db));
  ok('sin código exacto no se inventa ninguno (p. ej. PC-WATER)', /ticker:'PC-WATER'(?![^\n]*navSymbol)/.test(db));
  ok('la búsqueda local cotiza por el NAV', /type: 'fund', marketSymbol: f\.navSymbol \|\| null/.test(fnSrc('_aurixSearchFundsLocal')));
  ok('el Seguimiento también', /Object\.assign\(\{ type: 'fund', marketSymbol: f\.navSymbol \|\| null \}, f\)/.test(app));
}

console.log('\nC3 — la bolsa del instrumento manda:');
{
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(konst('_AURIX_US_VENUE_RE') + fnSrc('_aurixQuoteVenueOk') + fnSrc('_aurixListingQuoteOk'), ctx);
  const lse = { requested: 'EQQQ', symbol: 'EQQQ', providerId: 'EQQQ.L' };
  ok('NASDAQ no acepta la cotización de Londres', ctx._aurixQuoteVenueOk('NASDAQ', lse) === false);
  ok('NYSEArca tampoco', ctx._aurixQuoteVenueOk('NYSEArca', lse) === false);
  ok('una cotización de EE. UU. sin sufijo sí', ctx._aurixQuoteVenueOk('NASDAQ', { providerId: 'AAPL' }) === true);
  ok('la fila curada (sin bolsa) conserva la canónica', ctx._aurixQuoteVenueOk(null, lse) === true);
  ok('una bolsa europea no se juzga', ctx._aurixQuoteVenueOk('London', lse) === true && ctx._aurixQuoteVenueOk('XETRA', { providerId: 'EQQQ.DE' }) === true);
  ok('Mercado aplica la regla', /return _aurixListingQuoteOk\(hit, want\) && _aurixQuoteVenueOk\(it\.exchange, hit\);/.test(fnSrc('_aurixMktQuoteMatches')));
  ok('el alta de un activo también (la posición no nace con el precio de otro producto)',
     /\.find\(p => _aurixListingQuoteOk\(p, want\) && _aurixQuoteVenueOk\(ctx && ctx\.exchange, p\)\)/.test(fnSrc('resolveSymbolQuote'))
     && /resolveSymbolQuote\(entry\.marketSymbol, entry\)/.test(app));
  ok('el refresco de posiciones existentes no cambia (sin contexto de bolsa)', !/resolveSymbolQuote\([^)]*, a\)/.test(app));
}

console.log('\nB5 — disponibilidad en la búsqueda:');
{
  const ctx = {}; vm.createContext(ctx); vm.runInContext(fnSrc('_aurixMktDiscAvailability'), ctx);
  const rows = [
    { symbol: 'XRP', name: 'XRP', type: 'crypto', price: 0.85, marketCapRank: 4 },
    { symbol: 'XRP', name: 'Bitwise XRP ETF', type: 'etf', price: null },
    { symbol: 'XRP', name: 'HarryPotterObamaPacMan8Inu', type: 'crypto', price: null, chain: 'Ethereum', contract: '0x07e0' },
    { symbol: 'XRP', name: 'Binance-Peg XRP', type: 'crypto', price: null, chain: 'BNB Chain', contract: '0x1d2f' },
    { symbol: 'ARMY', name: 'XRP ARMY', type: 'crypto', price: null, marketCapRank: 1500 },
    { symbol: 'XRPZ', name: 'Franklin XRP ETF', type: 'etf', price: 9.3 },
    { symbol: 'USDC', name: 'USD Coin', type: 'crypto', price: null },
    { symbol: 'X', name: 'by contract', type: 'crypto', price: null, matchedBy: 'contract' },
    { symbol: 'BRETT', name: 'Brett (ETH)', type: 'crypto', price: null, marketCapRank: 3818, chain: 'Ethereum', contract: '0x240d' },
  ];
  const out = ctx._aurixMktDiscAvailability(rows, 'xrp').map(r => r.name);
  ok('memecoins y derivados sin cotización ni rango desaparecen', !out.includes('HarryPotterObamaPacMan8Inu') && !out.includes('Binance-Peg XRP'), out.join(' | '));
  ok('lo que cotiza va primero, en el orden del motor', out[0] === 'XRP' && out[1] === 'Franklin XRP ETF', out.join(' | '));
  ok('un token real (con rango) sin cotización se queda, al final', out.includes('XRP ARMY') && out.indexOf('XRP ARMY') > out.indexOf('Franklin XRP ETF'));
  ok('un resultado por contrato nunca se oculta', out.includes('by contract'));
  ok('la moneda nativa que coincide exacta nunca se oculta (fallo puntual de precio)', ctx._aurixMktDiscAvailability(rows, 'usdc').some(r => r.name === 'USD Coin'));
  ok('revisión financiera: un token de cola larga CON rango (Brett, rango 3818) no desaparece', out.includes('Brett (ETH)'));
  const failed = rows.map(r => Object.assign({}, r, { price: null }));
  const outFail = ctx._aurixMktDiscAvailability(failed, 'xrp');
  ok('revisión financiera: si el proveedor no cotizó NADA, la lista no se recorta (ni se cachea recortada)', outFail.length === failed.length);
  ok('se aplica tras cotizar y antes de publicar el resultado', /const shown = _aurixMktDiscAvailability\(rows, q\);\s*_mktDiscResults = shown;/.test(app));
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
process.exit(fail ? 1 : 0);
