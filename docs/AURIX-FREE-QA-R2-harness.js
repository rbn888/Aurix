'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-FREE-QA-R2-harness — retest de la versión gratuita, ronda 2 (27-11-2026)
// ═════════════════════════════════════════════════════════════════
// Un bloque por incidencia corregida, contra el app.js REAL (sin red ni DOM real):
//   R2-02  cifra de categoría congelada tras dos refrescos seguidos + Salud vieja con cartera vacía
//   R2-03  inmueble listado como «100.000 ud.» con «precio medio 1,00»
//   R2-04  precios de Mercado en formato inglés con la app en español
//   R2-05  «oro» dejaba el metal detrás de coincidencias exactas por azar
//   R2-07  inmueble sin nombre: no guardaba y no avisaba
//   R2-08  el recuento del hero contaba el inmueble que no entra en el total
//   R2-10  menú superior en inglés en una cuenta que ya arrancaba en español
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function konstSrc(n) { const m = new RegExp('const ' + n + '\\s*=\\s*').exec(app); if (!m) throw new Error('missing const ' + n); const eq = m.index + m[0].length; const end = app[eq] === '[' ? (function () { let d = 0; for (let k = eq; k < app.length; k++) { if (app[k] === '[') d++; else if (app[k] === ']') { d--; if (!d) return k + 1; } } })() : braceSlice(app, eq).length + eq; return 'var ' + n + ' = ' + app.slice(eq, end) + ';'; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-FREE-QA-R2 — retest Free, ronda 2\n');

// ── R2-02 · cifra de categoría ───────────────────────────────────────────────
console.log('R2-02 — cifra de la categoría y Salud:');
{
  // RAF que nunca llega a pintar: es lo que pasa cuando dos render() caen antes del primer frame.
  const ctx = { Math, performance: { now: () => 0 }, reducedMotion: false, _heroRaf: null, _heroValueShown: null,
                requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, formatBase: v => v.toFixed(2) };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_animateHeroValue'), ctx);
  const el = { textContent: '', offsetWidth: 0, classList: { add() {}, remove() {} } };
  ctx._heroValueShown = 3200; el.textContent = '3200.00';
  ctx._animateHeroValue(el, 2000);              // arranca la animación 3200 → 2000 (primer frame = 3200)
  ctx._animateHeroValue(el, 2000);              // segundo render con el MISMO objetivo antes del frame
  ok('dos refrescos seguidos dejan la cifra final, no la de partida', el.textContent === '2000.00', el.textContent);
  ctx._heroRaf = null; el.textContent = '2000.00';
  ctx._animateHeroValue(el, 2000);
  ok('sin animación en curso y mismo objetivo no reescribe (sin trabajo de más)', el.textContent === '2000.00');
}
{
  const src = fnSrc('renderAurixSignal');
  const empty = src.slice(src.indexOf("assets.length === 0"), src.indexOf("hidden:drilldown"));
  ok('cartera vacía vacía el texto de Salud (la cápsula sigue a la vista por CSS)',
     /aurixSignalMsg[\s\S]{0,120}textContent = ''/.test(empty));
}

// ── R2-03 · inmueble en la lista de su categoría ────────────────────────────
console.log('\nR2-03 — inmueble sin «ud.» ni «precio medio 1,00»:');
ok('la sublínea del inmueble no lo cuenta en unidades', /if \(isRE\)\s+return typeLabelMap\.real_estate;/.test(app));
ok('el inmueble no publica precio medio de compra', /const txInfo = \(\(\) => \{\s*if \(isRE\) return '';/.test(app));
ok('el modelo qty = valor × price 1 no cambia (cero migración)', /price:\s+1,\s+\/\/ qty × price = value; price never changes/.test(app));

// ── R2-04 · formato de Mercado ──────────────────────────────────────────────
console.log('\nR2-04 — precios de Mercado en el formato del idioma (contrato R6: todo en la moneda elegida):');
{
  // R6 re-decide R2-04: con TODO el precio convertido a la moneda elegida ya no hay CA$/JP¥ en la columna
  // que confundir con «$», así que Mercado usa el MISMO símbolo que el Panel (US$ en es, $ en en · O1).
  const cases = [
    ['es', 'EUR', '61600.1', '56.209,60 €'], ['en', 'EUR', '61600.1', '€56,209.60'],
    ['es', 'USD', '61600.1', '61.600,10 US$'], ['en', 'USD', '61600.1', '$61,600.10'],
  ];
  for (const [lang, base, v, want] of cases) {
    const ctx = { Intl, Math, lang, baseCurrency: base,
                  toBase: (x, from) => (from === base ? x : from === 'USD' && base === 'EUR' ? x / 1.0959 : NaN),
                  _aurixFxRate: () => null, _aurixFxDisplayRate: () => null };
    vm.createContext(ctx);
    vm.runInContext(konstSrc('_AURIX_MKT_CCY_SIGN') + fnSrc('_aurixMktIsIndex') + fnSrc('_aurixMktToBase') + fnSrc('safePriceIn') + fnSrc('safePrice') + fnSrc('_aurixMktFracDigits') + fnSrc('fmtMktPrice'), ctx);
    const got = ctx.safePrice(Number(v));
    ok(`${lang}+${base}: ${want}`, got === want, got);
    if (lang === 'es' && base === 'EUR') {
      ok('es: sin tipo para CAD todavía, se muestra en su moneda real con su símbolo inequívoco', ctx.safePriceIn(4.15, 'CAD') === '4,15 CA$', ctx.safePriceIn(4.15, 'CAD'));
      ok('es: JPY sin tipo conserva «JP¥», no el «¥» genérico', ctx.safePriceIn(1500, 'JPY') === '1.500,00 JP¥', ctx.safePriceIn(1500, 'JPY'));
      ok('sub-1 conserva al menos 4 decimales', ctx.safePrice(0.5) === '0,4562 €', ctx.safePrice(0.5));
      ok('sin precio sigue siendo «—»', ctx.safePrice(null) === '—' && ctx.safePriceIn(NaN, 'CAD') === '—');
    }
    if (lang === 'en' && base === 'USD') ok('en: el mismo símbolo que el Panel (Intl en-US)', got === new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(61600.1));
  }
}

// ── R2-05 · «oro» ───────────────────────────────────────────────────────────
console.log('\nR2-05 — el metal lidera su propio nombre:');
{
  const ctx = { console: { log() {} }, Math, JSON, Array, Object, String, Number, isFinite, RegExp, Date };
  vm.createContext(ctx);
  ['_AURIX_FUND_DISCOVERY', '_AURIX_FUND_MANAGER_LABEL', '_AURIX_FUND_KEYWORDS', '_AURIX_FUND_DB'].forEach(c => { try { vm.runInContext(konstSrc(c), ctx); } catch (_) {} });
  ['_aurixSearchAliasHit', '_aurixSearchPopularity', '_aurixSearchTypeWeight', '_aurixSearchProviderWeight',
   '_aurixSearchMatchScore', '_aurixRankSearchResults'].forEach(f => vm.runInContext(fnSrc(f), ctx));
  const rank = (items, q) => ctx._aurixRankSearchResults(items, q).map(x => x.ticker);
  // Las tres filas de la captura 33 del informe.
  const items = [
    { ticker: 'ORO',  name: 'Arrow Valtoro ETF', type: 'etf', marketSymbol: 'ORO', providerScore: 20000 },
    { ticker: 'SN15', name: 'ORO', type: 'crypto', coinId: 'oro' },
    { ticker: 'XAU',  name: 'Oro (Gold)', type: 'metal', marketSymbol: 'GC=F' },
  ];
  ok('«oro» → el metal primero', rank(items, 'oro')[0] === 'XAU', rank(items, 'oro').join(','));
  ok('«gold» → el metal primero', rank(items, 'gold')[0] === 'XAU', rank(items, 'gold').join(','));
  ok('«plata» → la plata primero', rank([{ ticker: 'PLATA', name: 'Plata Resources', type: 'stock', marketSymbol: 'PLT', providerScore: 20000 }, { ticker: 'XAG', name: 'Plata (Silver)', type: 'metal', marketSymbol: 'SI=F' }], 'plata')[0] === 'XAG');
  ok('una consulta que no es su nombre no lo sube («orora»)', rank([{ ticker: 'ORA', name: 'Orora Limited', type: 'stock', marketSymbol: 'ORA.AX' }, { ticker: 'XAU', name: 'Oro (Gold)', type: 'metal', marketSymbol: 'GC=F' }], 'orora')[0] === 'ORA');
  ok('la regla sólo toca metales', rank([{ ticker: 'X', name: 'Oro Fund', type: 'etf', marketSymbol: 'X' }, { ticker: 'ORO', name: 'Arrow Valtoro ETF', type: 'etf', marketSymbol: 'ORO' }], 'oro')[0] === 'ORO');
}

// ── R2-07 · inmueble sin nombre ─────────────────────────────────────────────
console.log('\nR2-07 — inmueble sin nombre avisa:');
ok('el envío sin nombre pinta un aviso junto al campo', /if \(!name\) \{\s*if \(reNameInput\) \{\s*_aurixNumHint\(reNameInput, t\('reNameRequired'\), true\);/.test(app));
ok('el aviso existe en español y en inglés',
   /reNameRequired: 'Escribe un nombre para el inmueble\.'/.test(app) && /reNameRequired: 'Enter a name for the property\.'/.test(app));
ok('el aviso se retira al escribir y al reabrir el formulario',
   /if \(reNameInput\.value\.trim\(\)\) _aurixNumHint\(reNameInput, ''\)/.test(app) && /reNameInput\.value = ''; _aurixNumHint\(reNameInput, ''\);/.test(app));

// ── R2-08 · recuento del hero ───────────────────────────────────────────────
console.log('\nR2-08 — el recuento no contradice el total:');
// v876 · P0-13 — el número de activos sigue contando SÓLO lo invertible; el inmueble se nombra aparte, «(no incluido)».
ok('el hero cuenta sólo lo que entra en el patrimonio', /_nInv = _act\.filter\(isInvestableAsset\)\.length/.test(app) && /assetCountEl\.textContent = _nRe > 0 \? t\('assetCountRe'\)\(_nInv, _nRe\) : t\('assetCount'\)\(_nInv\)/.test(app) && /\(no incluido\$\{r === 1 \? '' : 's'\}\)/.test(app));
ok('el total sigue siendo el invertible (el inmueble fuera)', /countUpTotalValue\(investableValueBase\(\)\);/.test(app));
ok('isInvestableAsset excluye el inmueble', /function isInvestableAsset\(a\) \{ return _aurixCategoryBucket\(a\) !== 'real_estate'; \}/.test(app));

// ── R2-10 · menú en español ─────────────────────────────────────────────────
console.log('\nR2-10 — el arranque traduce también en español:');
ok('applyI18n del arranque ya no depende de lang !== es', !/if \(lang !== 'es'\) applyI18n\(\);/.test(app));
{
  const i = app.indexOf('(function initLangSwitcher()');
  // R3-04 añadió detrás la traducción de lo posterior al script: la llamada incondicional sigue ahí.
  ok('initLangSwitcher llama a applyI18n sin condición', i >= 0 && /\n  applyI18n\(\);\n/.test(app.slice(i, i + 1400)));
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
process.exit(fail ? 1 : 0);
