'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-FREE-QA-R6-harness — retest de la versión gratuita, ronda 6 (30-11-2026) · Mercado
// ═════════════════════════════════════════════════════════════════
//   A1/C1/C7/O1  una sola regla de precio: todo en la moneda elegida, desde la moneda REAL de la cotización
//   A2           un índice son puntos (sin símbolo, sin convertir)
//   B3           cifras significativas por debajo de 1 (nunca «0,0000 €»)
//   C2/C4/C10/B4 el histórico se aplica por IDENTIDAD y en 24H no sustituye la variación del proveedor
//   C9           un token derivado / de otra red no hereda la estrella del activo principal
//   C8/D2        Materias: catálogo curado, nombres en el idioma activo
//   D1/C5        cotización principal del IBEX 35 en el catálogo propio, primera en la búsqueda
//   E1/E3        logo oficial para todo el catálogo curado de Cripto
//   E6           el lingote del Panel en el mismo disco que los demás logos
//   F2/O2/O3     liquidez: nombre en el idioma activo, formulario en la moneda elegida, «Liquidez»
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function konst(n) { const i = app.indexOf('const ' + n + ' '); if (i < 0) throw new Error('missing const ' + n); return app.slice(i, app.indexOf('\n', i) + 1); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-FREE-QA-R6 — retest Free, ronda 6 (Mercado)\n');

// Motor de precio REAL del bundle, con tipos fijos (USD por unidad).
const RATES = { USD: 1, EUR: 1.088, GBP: 1.3029 };
const priceCtx = (lang, base, display = {}) => {
  const ctx = { Intl, Math, lang, baseCurrency: base,
    _aurixFxRate: c => RATES[c] || null,
    _aurixFxDisplayRate: c => display[c] || null,
    toBase: (v, from) => { const f = RATES[from], b = RATES[base]; return (f && b) ? v * f / b : NaN; } };
  vm.createContext(ctx);
  vm.runInContext(konst('_AURIX_MKT_CCY_SIGN') + fnSrc('_aurixMktIsIndex') + fnSrc('_aurixMktToBase') + fnSrc('safePriceIn') + fnSrc('safePrice') + fnSrc('_aurixMktFracDigits') + fnSrc('fmtMktPrice'), ctx);
  return ctx;
};

console.log('A1/C1 — todo precio en la moneda elegida:');
{
  const es = priceCtx('es', 'EUR', { INR: 1 / 92.29 });
  const gbp = es.safePriceIn(507.52, 'GBP');
  ok('una cotización en GBP se convierte a EUR (EQQQ.L ≈ 607,76 €)', gbp === '607,76 €', gbp);
  ok('una cotización en EUR se muestra tal cual', es.safePriceIn(128.65, 'EUR') === '128,65 €');
  ok('una moneda que la cartera no admite usa el tipo de sólo-mostrar (INR)', es.safePriceIn(92.29, 'INR') === '0,9191 €', es.safePriceIn(92.29, 'INR'));
  const noRate = es.safePriceIn(198.62, 'SGD');
  ok('sin tipo todavía: su moneda real con su código, nunca convertida a ciegas', noRate === '198,62 SGD', noRate);
  const en = priceCtx('en', 'USD');
  ok('O1: en+USD con el símbolo del Panel', en.safePrice(61600.1) === new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(61600.1), en.safePrice(61600.1));
  ok('ni cero ni negativo se pintan como precio', es.safePriceIn(0, 'USD') === '—' && es.safePriceIn(-1, 'USD') === '—');
}

console.log('\nA2 — índices en puntos:');
{
  const es = priceCtx('es', 'EUR'), en = priceCtx('en', 'USD');
  ok('es: 50.923,33 (sin € y sin convertir)', es.safePriceIn(50923.33, 'USD', 'indices') === '50.923,33', es.safePriceIn(50923.33, 'USD', 'indices'));
  ok('en: 50,923.33 (igual en EUR y en USD)', en.safePriceIn(50923.33, 'USD', 'index') === '50,923.33' && priceCtx('en', 'EUR').safePriceIn(50923.33, 'USD', 'index') === '50,923.33');
}

console.log('\nB3 — cifras significativas por debajo de 1:');
{
  const es = priceCtx('es', 'USD');
  ok('BONK 0,00000208 US$ (no «0,0000»)', es.safePrice(2.08e-6) === '0,00000208 US$', es.safePrice(2.08e-6));
  ok('FLOKI 0,00001589', /^0,00001589/.test(es.safePrice(1.589e-5)), es.safePrice(1.589e-5));
  ok('XRP conserva 4 decimales', es.safePrice(0.8541) === '0,8541 US$', es.safePrice(0.8541));
  ok('≥ 1 sigue con 2 decimales', es.safePrice(17.69) === '17,69 US$');
}

console.log('\nC1 — la fila curada conserva la moneda de su cotización:');
{
  const ctx = { normalizeSymbol: s => String(s).toUpperCase().replace(/\.[A-Z]{1,3}$/, '') };
  vm.createContext(ctx); vm.runInContext(fnSrc('normalizeMarketData'), ctx);
  ok('normalizeMarketData guarda la moneda ISO', ctx.normalizeMarketData({ name: 'x', price: 128.65, currency: 'EUR' }, 'etfs', 'EUNL.DE').currency === 'EUR');
  ok('sin moneda válida no inventa ninguna (⇒ USD como siempre)', !('currency' in ctx.normalizeMarketData({ name: 'x', price: 1, currency: 'GBp?' }, 'etfs', 'X')));
  const b = fnSrc('_buildItem');
  ok('_buildItem pasa la moneda del proveedor (vivo y caché)', /currency: data\.currency, percent_change_24h/.test(b) && /currency: cached\.currency/.test(b));
  ok('la caché de precios guarda y devuelve la moneda', /currency:   entry\.currency \|\| null/.test(fnSrc('getCachedPrice')) && /\{ currency: item\.currency \}/.test(fnSrc('_updatePriceCache')));
}

console.log('\nC7 — la moneda de cotización se dice como tal:');
{
  const row = fnSrc('renderMarketItem');
  ok('«Cotiza en X» sólo si es otra que la elegida y no es un índice', /String\(item\.currency\)\.toUpperCase\(\) !== String\(baseCurrency\)\.toUpperCase\(\)\)\s*\? `<span class=\"mkt-id-quote\">\$\{escHtml\(t\('mkt_quoted_in'\)/.test(row));
  // v910 · H6/M10 — re-decide el texto: la cifra está en tu moneda; «Convertido de X» dice lo que es.
  ok('clave mkt_quoted_in en ES y EN', /mkt_quoted_in:   c => `Convertido de \$\{c\}`/.test(app) && /mkt_quoted_in:   c => `Converted from \$\{c\}`/.test(app));
  ok('la ficha aplica la misma regla', /parts\.push\(t\('mkt_quoted_in'\)\(String\(id\.currency\.value\)\.toUpperCase\(\)\)\)/.test(app));
  ok('el tipo de sólo-mostrar NO entra en el motor de la cartera', !/USDINR|INR:/.test(konst('_AURIX_FX_PAIRS')) && /'USD' \+ c \+ '=X'/.test(fnSrc('_aurixFxDisplayFetch')));
}

console.log('\nC2/C4/C10/B4 — histórico por identidad:');
{
  const ap = fnSrc('_mktHistoryApplyToRow');
  ok('sólo la fila con SU clave de cotización recibe el histórico', /r\.getAttribute\('data-quote-key'\) === qkey/.test(ap) && /data-quote-key="\$\{escHtml\(_sparkKey\)\}"/.test(fnSrc('renderMarketItem')));
  ok('una fila sin cotización propia no recibe variación', /\.filter\(r => !r\.querySelector\('\.col-chart\.col-chart--none'\)\)/.test(ap));
  ok('en 24H se conserva la variación del proveedor', /const keepLive = is24 && Number\.isFinite\(live\);/.test(ap) && /if \(cell && !keepLive\)/.test(ap));
  ok('el color del mini gráfico sigue al número mostrado', /const v = \(shown == null \|\| !Number\.isFinite\(shown\)\) \? 0 : shown;/.test(ap));
  ok('un refresco que cambia el signo vuelve a pintar el mini gráfico (no conserva un color viejo)', /_tone\(lc\.getAttribute\('data-spark-change'\)\) === _tone\(fc\.getAttribute\('data-spark-change'\)\)/.test(fnSrc('_aurixMktPatchInPlace')));
}

console.log('\nC9 — estrella por activo, no por ticker:');
{
  const row = fnSrc('renderMarketItem');
  ok('derivado, otra red o ticker con sufijo ⇒ ni estrella heredada ni botón', /const watched = !_wlForeign && isInWatchlist\(normSym\);/.test(row) && /\$\{_wlForeign \? '' : `<button type="button" class="watchlist-btn/.test(row));
}

console.log('\nC8/D2 — Materias:');
{
  const i = app.indexOf("{ id:'precious_metals'"), j = app.indexOf('];', i), cat = app.slice(i, j);
  ok('sin futuros duplicados de oro/plata ni WTI', !/GC=F|SI=F|CL=F/.test(cat));
  ok('platino, paladio, Brent, gas, cobre y aluminio presentes', ['PL=F', 'PA=F', 'BZ=F', 'NG=F', 'HG=F', 'ALI=F'].every(s => cat.includes("'" + s + "'")));
  ok('sin ETF ni acciones en las listas de materias', !/type:'etf'|type:'stock'/.test(cat));
  ok('los chips de Materias ya no son búsquedas de texto', !/commodities: \{ precious_metals: 'Gold'/.test(app) && /if \(tabKey === 'commodities'\) return true;/.test(app));
  ok('nombres de materias en ES y EN', /commodityNames: \{ gold: 'Oro', silver: 'Plata'/.test(app) && /commodityNames: \{ gold: 'Gold', silver: 'Silver'/.test(app));
  ok('Populares = el «popular» del catálogo', /const MARKET_COMMODITIES = \['XAU\/USD','XAG\/USD','WTI','BZ=F','NG=F'\];/.test(app));
}

console.log('\nD1/C5 — cotización principal:');
{
  const ib = app.match(/marketSymbol: '[A-Z]+\.MC',\s+exchange: 'BME', currency: 'EUR', primaryListing: true \}/g) || [];
  ok('los 35 valores del IBEX con su cotización de Madrid', ib.length === 35, 'n=' + ib.length);
  ok('ITX.MC (Inditex) y SAN.MC (Banco Santander) están', /ticker: 'ITX\.MC',\s+name: 'Inditex'/.test(app) && /ticker: 'SAN\.MC',\s+name: 'Banco Santander'/.test(app));
  ok('entran en el merge de la búsqueda', /for \(const item of \[\.\.\.primaries, \.\.\.curatedEtfs/.test(app));
  ok('van primero cuando la consulta es su nombre', /\+ _primaryLift\(a\)/.test(app));
}

console.log('\nE1/E3 — logos del catálogo curado de Cripto:');
{
  const n = app.indexOf('async function _refreshCrypto()');
  const syms = (braceSlice(app, n).match(/symbol: '([A-Z0-9]+)'/g) || []).map(x => x.slice(9, -1));
  const ov = app.slice(app.indexOf('const CLEAN_LOGO_OVERRIDE = {'), app.indexOf('};', app.indexOf('const CLEAN_LOGO_OVERRIDE = {')));
  const missing = syms.filter(s => !new RegExp("(^|\\n)\\s*'?" + s + "'?:\\s+'https://").test(ov));
  ok('cada símbolo curado tiene logo oficial', syms.length >= 90 && missing.length === 0, 'faltan: ' + missing.join(','));
  ok('servidos desde CoinGecko (permitido por la CSP)', /coin-images\.coingecko\.com/.test(ov));
}

console.log('\nE6 — lingote del Panel:');
ok('ya no anula el disco compartido', !/\.cat-glyph--metal \{ background: transparent; border-color: transparent; \}/.test(css) && /\.cat-glyph--metal svg \{\s*width: 22px; height: 22px;/.test(css));

console.log('\nF2/O2/O3 — liquidez:');
{
  const ctx = { T: { es: { cashNames: { EUR: 'Euros', USD: 'Dólares' } }, en: { cashNames: { EUR: 'Euros', USD: 'US dollars' } } }, lang: 'en' };
  vm.createContext(ctx);
  vm.runInContext(konst('_AURIX_CASH_AUTO_NAMES') + fnSrc('getDisplayName').replace(/if \(typeof _AURIX_INSTITUTIONAL_DISPLAY_NAME[\s\S]*?\n  \}\n/, ''), ctx);
  ok('«Dólares» guardado se dice «US dollars» en inglés', ctx.getDisplayName({ type: 'cash', name: 'Dólares', assetCurrency: 'USD' }) === 'US dollars');
  ctx.lang = 'es';
  ok('y vuelve a «Dólares» en español', ctx.getDisplayName({ type: 'cash', name: 'US dollars', assetCurrency: 'USD' }) === 'Dólares');
  ok('un nombre escrito por el usuario se respeta', ctx.getDisplayName({ type: 'cash', name: 'Cuenta nómina', assetCurrency: 'EUR' }) === 'Cuenta nómina');
  ok('el formulario se abre en la moneda elegida', /const _liqDef = Array\.from\(liqBtns\)\.some\(b => b\.dataset\.curr === baseCurrency\) \? baseCurrency : 'EUR';/.test(app));
  ok('«Liquidez» / «Liquidity» con mayúscula', /cashLabel:   'Liquidez'/.test(app) && /cashLabel:   'Liquidity'/.test(app));
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
process.exit(fail ? 1 : 0);
