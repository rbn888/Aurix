'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-SEARCH-STABLECOINS-harness — v908 · USDC y USDT, siempre los primeros
// ═════════════════════════════════════════════════════════════════
// Auditoría 07-12: al buscar «USDC» salían antes tokens derivados («Wintermute USDC Select»…). Ya se
// resolvió (identidad completa + rango real); el founder pidió blindarlo para las DOS estables principales.
// Fixtures = respuesta REAL de /api/search/crypto del 09-12 (12 resultados cada una, orden del proveedor,
// con los puenteados delante), más el valor cotizado que comparte ticker (USDATA Corp., ticker USDC).

// ════════════════════════════════════════════════════════════════════════════
// AURIX-SEARCH-RANKING-harness — SEARCH V2.1 (unified institutional search, phase 1)
// ════════════════════════════════════════════════════════════════════════════
// The previous ranker had four string tiers (exact → startsWith → includes → rest) and no
// notion of what the user actually wants, so an index could outrank the ETF that tracks it
// and a look-alike token could outrank BTC. This proves the unified scorer against the REAL
// app.js source, with deterministic fixtures shaped exactly like what the providers return
// (no network, no DOM), over the query list the SPEC requires.
//
// It also pins the honesty of the data: our providers do NOT return market cap or volume for
// equities/ETFs on their SEARCH endpoints, so the popularity term must stay NEUTRAL for them
// instead of being fabricated. Only CoinGecko's market_cap_rank and Yahoo's own score are real.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); const isB = s[i] === '['; if (isB) k = i; const open = s[k], close = open === '[' ? ']' : '}'; for (; k < s.length; k++) { const c = s[k]; if (c === open) d++; else if (c === close) { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function konstSrc(n) { const m = new RegExp('const ' + n + '\\s*=\\s*').exec(app); if (!m) throw new Error('missing const ' + n); const eq = m.index + m[0].length, f = app[eq]; if (f === '{' || f === '[') { const b = braceSlice(app, eq); const s = app.indexOf(';', eq + b.length); return app.slice(m.index, s + 1); } const s = app.indexOf(';', eq); return app.slice(m.index, s + 1); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

const ctx = { console: { log() {} }, Math, JSON, Array, Object, String, Number, isFinite, RegExp, Date };
vm.createContext(ctx);
['_AURIX_FUND_DISCOVERY', '_AURIX_FUND_MANAGER_LABEL', '_AURIX_FUND_KEYWORDS', '_AURIX_FUND_DB'].forEach(c => vm.runInContext(konstSrc(c), ctx));
['_aurixSearchAliasHit', '_aurixSearchPopularity', '_aurixSearchTypeWeight', '_aurixSearchProviderWeight',
 '_aurixSearchMatchScore', '_aurixRankSearchResults', '_aurixSearchSubtitle'].forEach(f => vm.runInContext(fnSrc(f), ctx));

const call = (n, ...a) => vm.runInContext(n, ctx)(...a);
const rank = (items, q) => call('_aurixRankSearchResults', items, q);
const USDC = [{"ticker": "USDC", "name": "Anubis Bridged USDC (Anubis)", "type": "crypto", "coinId": "anubis-bridged-usdc-anubis", "marketCapRank": null}, {"ticker": "USDC", "name": "Beam Bridged USDC (Beam)", "type": "crypto", "coinId": "beam-bridged-usdc-beam", "marketCapRank": null}, {"ticker": "USDC", "name": "Bifrost Bridged USDC (Bifrost)", "type": "crypto", "coinId": "bifrost-bridged-usdc-bifrost", "marketCapRank": null}, {"ticker": "USDC", "name": "Binance Bridged USDC (BNB Smart Chain)", "type": "crypto", "coinId": "binance-bridged-usdc-bnb-smart-chain", "marketCapRank": null}, {"ticker": "USDC", "name": "USDC", "type": "crypto", "coinId": "usd-coin", "marketCapRank": 4}, {"ticker": "ARMUSDCS", "name": "Wintermute USDC Select", "type": "crypto", "coinId": "wintermute-usdc-select", "marketCapRank": 493}, {"ticker": "STEAKCUSDC", "name": "Steakhouse Confidential Prime USDC", "type": "crypto", "coinId": "steakhouse-confidential-prime-usdc", "marketCapRank": 737}, {"ticker": "3F-STEAKUSDC", "name": "3F x Steakhouse USDC Morpho Vault", "type": "crypto", "coinId": "3f-x-steakhouse-usdc-morpho-vault", "marketCapRank": 809}, {"ticker": "USDCV", "name": "USD CoinVertible", "type": "crypto", "coinId": "usd-coinvertible", "marketCapRank": 943}, {"ticker": "ETH:GUSDCQ", "name": "Galaxy USDC Quality (Ethereum)", "type": "crypto", "coinId": "galaxy-usdc-quality", "marketCapRank": 1121}, {"ticker": "EVAUSDC", "name": "evaUSDC", "type": "crypto", "coinId": "evausdc", "marketCapRank": 2013}, {"ticker": "BASEETH:GUSDCQ", "name": "Galaxy USDC Quality (Base)", "type": "crypto", "coinId": "galaxy-usdc-quality-base", "marketCapRank": 2050}];
const USDT = [{"ticker": "USDT", "name": "Abstract Bridged USDT (Abstract)", "type": "crypto", "coinId": "abstract-bridged-usdt-abstract", "marketCapRank": null}, {"ticker": "USDT", "name": "Anubis Bridged USDT (Anubis)", "type": "crypto", "coinId": "anubis-bridged-usdt-anubis", "marketCapRank": null}, {"ticker": "USDT", "name": "Areum Bridged USDT (Areum Network)", "type": "crypto", "coinId": "areon-bridged-usdt-areon-network", "marketCapRank": null}, {"ticker": "USDT", "name": "Beam Bridged USDT (Beam)", "type": "crypto", "coinId": "beam-bridged-usdt-beam", "marketCapRank": null}, {"ticker": "USDT", "name": "Tether", "type": "crypto", "coinId": "tether", "marketCapRank": 3}, {"ticker": "ETH:GUSDTQ", "name": "Galaxy USDT Quality", "type": "crypto", "coinId": "galaxy-usdt-quality", "marketCapRank": 1121}, {"ticker": "EVAUSDT", "name": "evaUSDT", "type": "crypto", "coinId": "evausdt", "marketCapRank": 2088}, {"ticker": "USDTZ", "name": "USDtez", "type": "crypto", "coinId": "usdtez", "marketCapRank": 4400}, {"ticker": "BUSDT", "name": "Aquabank bTether", "type": "crypto", "coinId": "aquabank-btether", "marketCapRank": 5212}, {"ticker": "FXARBUSDTRY", "name": "FXArbUSDTRY", "type": "crypto", "coinId": "fxarbusdtry", "marketCapRank": 5624}, {"ticker": "USDTB", "name": "USDtb", "type": "crypto", "coinId": "usdtb", "marketCapRank": null}, {"ticker": "USDT0", "name": "USDT0", "type": "crypto", "coinId": "usdt0", "marketCapRank": null}];
const USDATA = { ticker: 'USDC', name: 'USDATA Corp.', type: 'stock', providerScore: 20000, source: 'yahoo' };

console.log('AURIX-SEARCH-STABLECOINS — USDC y USDT primero\n');
for (const [label, items, id, queries] of [['USDC', USDC.concat([USDATA]), 'usd-coin', ['usdc', 'USDC', 'Usdc']],
                                           ['USDT', USDT, 'tether', ['usdt', 'USDT', 'tether']]]) {
  for (const q of queries) {
    const r = rank(items.map(x => Object.assign({}, x)), q);
    ok(label + ' · «' + q + '» → la moneda principal es la primera', r[0] && r[0].coinId === id, r.slice(0, 3).map(x => x.name).join(' | '));
  }
  const r = rank(items.map(x => Object.assign({}, x)), label.toLowerCase());
  const firstDerived = r.findIndex(x => /bridged|vault|select|quality|prime/i.test(x.name));
  ok(label + ' · ningún puenteado ni vault por delante', firstDerived > 0, String(firstDerived));
}
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
