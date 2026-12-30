'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-PREMIUM-V871-harness — experiencia Premium sobre v871 (informe del especialista, 01-12-2026)
// ═════════════════════════════════════════════════════════════════
//   A  Inteligencia: «Tu patrimonio requiere atención» convivía con «Estable 44 %» y el titular
//      cambiaba con las visitas (ancla nueva → atención; ancla repetida → «sin novedades»). Con Salud
//      positiva y un nivel estático, el titular dice el peso de la mayor inversión. La etiqueta de la
//      cotización redondeaba dos veces (3,8 frente a 3,9). La lectura publica su hora, la del Panel.
//   B  Simulador con el total financiero del Panel; Comparador en un periodo certificado; «Ejemplo».
//   C  Porcentajes con el convenio del idioma (coma decimal y miles en español).
//   D  Un idioma por interfaz: etiquetas del buscador, línea del tipo, «Panel», menú = Ajustes.
//   E  Cabecera de Espacio en la caja común, enlaces de Ayuda iguales, nombres en la barra inferior.
//   F  Membresía con acceso concedido: Premium, sin tarjeta de venta ni pie de pago.
//   0  «¿Cómo va mi dinero hoy?»: una sola rentabilidad 24 h (la de Inteligencia) bajo el total del
//      Panel; el gráfico dice «Variación del valor» (aportaciones incluidas); «Último valor» en vivo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('(async )?function ' + n + '\\(')); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function constSrc(n) { const i = app.indexOf('const ' + n + ' '); if (i < 0) throw new Error('missing const ' + n); return app.slice(i, app.indexOf(';', app.indexOf(')', i)) + 1) + '\n'; }
function dict(lang) {
  const i = app.indexOf('\n  ' + lang + ': {\n');
  if (i < 0) throw new Error('missing dict ' + lang);
  return app.slice(i, app.indexOf(lang === 'es' ? '\n  en: {\n' : '\n};', i + 10));
}
function val(lang, key) { const m = dict(lang).match(new RegExp('\\n\\s+' + key + ':\\s*\'([^\']*)\'')); return m ? m[1] : null; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-PREMIUM-V871 — experiencia Premium sobre v871\n');

console.log('A — un solo relato vivo por estado:');
{
  const T = (k, ...a) => [k].concat(a).join('|');
  const ctx = {
    _intv4T: T, t: T, lang: 'es',
    _intv6Universe: () => ctx.U,
    _intccHealthReading: () => ({ read: 'lectura de salud.' }),
    _intelDiscoveryHeadline: () => '', _intelQuestionText: () => ({ text: '', why: '' }),
    _aurixAssessValuationCompleteness: () => ({ totalActive: 3, complete: ctx.complete }), complete: true,
  };
  vm.createContext(ctx);
  vm.runInContext(constSrc('_AURIX_AI_SEVERITY') + constSrc('_AURIX_INTEL_HEALTH_POSITIVE') + fnSrc('_intelCoherentState')
    + fnSrc('_intv21Fixed') + fnSrc('_intv21Pct') + fnSrc('_intv872StructureTitle') + fnSrc('_intv5Reading')
    + '; this.read = _intv5Reading; this.pct = _intv21Pct;', ctx);
  ctx.U = { invested: [{ name: 'Oro', w: 0.6391 }, { name: 'Bitcoin', w: 0.358 }, { name: 'Apple', w: 0.0029 }], liquidity: { w: 0 } };
  const core = { findingsAll: [], dataAvailability: { observation: { observations: 0 } } };
  const intel = (persisting) => ({ now: { state: 'attention_material_fact', anchor: 'ai_concentration_top_position', changeCount: 0 },
    attention: [{ id: 'ai_concentration_top_position', severity: 'worth_reviewing' }], memory: { persisting } });
  const r1 = ctx.read(core, { band: 'weight_uneven' }, null, intel([]), 0);
  ok('«Estable» + nivel estático: el titular NO es «requiere atención», es el hecho que explica la cifra',
     r1.title.replace(/\u202f/g, '') === 'intv872_h_struct|Oro|64%' /* F3 · «%» con espacio fino en ES */ && r1.intelState === 'structure', r1.title);
  const r2 = ctx.read(core, { band: 'weight_uneven' }, null, intel(['ai_concentration_top_position']), 0);
  ok('el mismo titular con el ancla ya vista (antes pasaba a «sin novedades»): recargar no lo cambia', r2.title === r1.title, r2.title);
  const r3 = ctx.read(core, { band: 'weight_in_few' }, null, intel([]), 0);
  ok('con Salud «A vigilar» el veredicto de atención se mantiene (coherente con el anillo)', r3.title === 'intcc_read_attention', r3.title);
  const r4 = ctx.read(core, { band: 'weight_uneven' }, null, intel([]), 1);
  ok('con un hallazgo pendiente manda la bandeja, como antes', r4.intelState === 'review_pending', r4.intelState);
  const mat = { now: { state: 'attention_material_fact', changeCount: 1, anchor: 'x' }, attention: [{ severity: 'notable_change' }], memory: { persisting: [] } };
  ok('un cambio material medido no se reescribe como estructura', ctx.read(core, { band: 'weight_uneven' }, null, mat, 0).intelState !== 'structure');
  const chgAnchor = { now: { state: 'attention_material_fact', changeCount: 0, anchor: 'ai_liquidity_level' },
    attention: [{ id: 'ai_liquidity_level', severity: 'notable_change' }], memory: { persisting: [] } };
  ok('revisión financiera: un cambio notable NUEVO conserva el titular de atención', ctx.read(core, { band: 'weight_in_few' }, null, chgAnchor, 0).title === 'intcc_read_attention'
     && ctx.read(core, { band: 'weight_uneven' }, null, chgAnchor, 0).intelState !== 'structure');
  const lost = { now: { state: 'attention_material_fact', changeCount: 0, anchor: 'ai_otro' }, attention: [{ id: 'ai_x', severity: 'worth_reviewing' }], memory: { persisting: [] } };
  ok('revisión financiera: un ancla fuera de la lista publicada no se reescribe (se falla hacia mostrar)', ctx.read(core, { band: 'weight_uneven' }, null, lost, 0).intelState !== 'structure');
  ctx.complete = false;
  ok('revisión financiera: con la valoración incompleta el titular no publica ningún peso', ctx.read(core, { band: 'weight_uneven' }, null, intel([]), 0).title === 'lectura de salud');
  ctx.complete = true;
  ctx.U = { invested: [{ name: 'Oro', w: 0.3 }], liquidity: { w: 0.7 } };
  ok('si la liquidez pesa más que la mayor inversión, se dice como liquidez',
     ctx.read(core, { band: 'weight_uneven' }, null, intel([]), 0).title.replace(/\u202f/g, '') === 'intv6_h_liquidity|70%');
  ctx.U = { invested: [], liquidity: { w: 0 } };
  ok('sin pesos certificados cae a la lectura de Salud (no inventa una cifra)', ctx.read(core, { band: 'weight_uneven' }, null, intel([]), 0).title === 'lectura de salud');
  // Doble redondeo: 3,84999 → toFixed(4) = 3,8500 → 3,9 en la etiqueta; 3,8 en «Hoy».
  const chg = 3.84999;
  ok('la causa del 3,8 / 3,9 existía: redondear el valor ya recortado no da lo mismo', ctx.pct(+chg.toFixed(4), 1, true) !== ctx.pct(chg, 1, true));
  // RE-DECIDIDO (F2, founder 14-12 «un dato, un sitio»): el Hero ya NO repite el movimiento del día; la cifra
  // se publica UNA vez, en «Hoy», redondeada una sola vez (pctText).
  ok('el movimiento del día se publica una vez (Hoy, pctText) y el Hero no lo repite',
     /pctText: _intv21Pct\(chg, 1, true\)/.test(app) && !/tags\.push\(\{ id: 'tag_move'/.test(fnSrc('_intv22HeroTags')));
  const ctxT = { lang: 'es', lastRefreshAt: new Date(2026, 11, 1, 19, 40).getTime(), t: k => k === 'updatedNow' ? (h => 'Actualizado a las ' + h) : k, _intccEsc: s => s };
  vm.createContext(ctxT); vm.runInContext(fnSrc('_intv872AsOfHtml') + '; this.f = _intv872AsOfHtml;', ctxT);
  ok('la lectura publica «Actualizado a las HH:MM» con la hora y el texto del Panel', /Actualizado a las 19:40/.test(ctxT.f(s => s)), ctxT.f(s => s));
  ctxT.t = k => k === 'updatedNow' ? (h => 'Actualizado a las ' + h) : k === 'updateStaleSince' ? (n => 'Hace ' + n + ' min') : k;
  ctxT._lastUpdateState = 'error'; ctxT.lastRefreshAt = Date.now() - 125 * 60000;
  ok('si el último refresco falló, dice hace cuánto (como el Panel), no una hora', /Hace 125 min/.test(ctxT.f(s => s)), ctxT.f(s => s));
  ctxT.lastRefreshAt = null;
  ok('sin refresco fiable no se inventa una hora', ctxT.f(s => s) === '');
  ok('la hora se pinta en los dos Hero (escritorio y móvil)', (app.match(/_intv872AsOfHtml\(esc\) : ''\}/g) || []).length === 2);
}

console.log('\nB — herramientas y plantillas arrancan desde la cartera:');
{
  const ctx = { baseCurrency: 'EUR', P: {}, store: null, _wsbEditId: null, lastRefreshAt: 1764614400000, complete: true, investableValueBase: () => 1544.567 };
  ctx._aurixAssessValuationCompleteness = () => ({ totalActive: 3, complete: ctx.complete });
  ctx._wsbParams = () => Object.assign({ baseMode: 'manual', baseManual: '', currency: 'EUR', baseFrom: null, baseFromAt: null }, ctx.P);
  ctx._wsbParamsSet = (patch) => { ctx.P = Object.assign({}, ctx.P, patch); };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_wsNum') + fnSrc('_wsNumOrNull') + fnSrc('_wsCcyCode') + fnSrc('_wsbBase') + fnSrc('_wsbSeedBaseFromPortfolio') + fnSrc('_wsbMineValue')
    + '; this.base = _wsbBase; this.seed = _wsbSeedBaseFromPortfolio; this.mine = _wsbMineValue;', ctx);
  // A17M · P01 — una comparación nueva YA NO nace con el saldo propio: sólo «Usar mi patrimonio» lo pone.
  ctx.seed();
  ok('A17M P01: una comparación nueva nace SIN el saldo propio (sólo con «Usar mi patrimonio»)', ctx.base().known === false, JSON.stringify(ctx.base()));
  ok('«Usar mi patrimonio» ofrece el total financiero del Panel, redondeado al céntimo', ctx.mine() === 1544.57);
  ctx.P = { baseManual: String(ctx.mine()), baseFrom: 'portfolio', baseFromAt: 1764614400000 };
  const b = ctx.base();
  ok('la base tomada así queda fechada y con su procedencia', b.known && b.source === 'portfolio' && b.value === 1544.57 && b.at === 1764614400000, JSON.stringify(b));
  ctx.investableValueBase = () => 9999;
  ok('la base tomada es una cifra fija: no se mueve sola con el mercado', ctx.base().value === 1544.57);
  ctx.P = { baseManual: '20000' }; ctx.seed();
  ok('una base declarada por el usuario manda y no se pisa', ctx.base().source === 'declared' && ctx.base().value === 20000);
  ctx.P = {}; ctx._wsbEditId = 'doc1'; ctx.seed();
  ok('un documento guardado no se toca (también con base desconocida)', ctx.base().known === false);
  ctx._wsbEditId = null; ctx.P = { currency: 'USD' }; ctx.seed();
  ok('en otra moneda no se toma el total (un total en € no es una base en $)', ctx.base().known === false);
  ctx.P = {}; ctx.complete = false; ctx.seed();
  ok('revisión financiera: con la valoración incompleta no se toma un total corto', ctx.base().known === false);
  ctx.complete = true; ctx.lastRefreshAt = null; ctx.seed();
  ok('sin un refresco fiable no se toma la cifra (no tendría fecha cierta)', ctx.base().known === false);
  ctx.lastRefreshAt = 1764614400000; ctx.investableValueBase = () => 0; ctx.seed();
  ok('sin total valorado se sigue pidiendo la base (no inventa un cero)', ctx.base().known === false);
  ok('la procedencia viaja con el documento y se retira si el usuario cambia la cifra',
     /'baseFrom', 'baseFromAt'/.test(app) && /if \(!\(p\.inputs && p\.inputs\.baseFrom === 'portfolio'\)\) \{ patch\.baseFrom = null; patch\.baseFromAt = null;( patch\.baseFromUser = null;)? \}/.test(fnSrc('_wsbOpenDoc'))
     // A17M · P01 — el documento guardado fue el acto del usuario: su base del Panel vale (`baseFromUser`).
     && /else patch\.baseFromUser = true;/.test(fnSrc('_wsbOpenDoc')) && /patch\.baseFrom = null; patch\.baseFromAt = null;/.test(fnSrc('_wsbParamInput')) && /_wsbSeedBaseFromPortfolio\(\);/.test(fnSrc('_renderScenarioBuilder')));
  ok('el supuesto dice de dónde sale la base y de qué día', /cmp\.base\.source === 'portfolio' \? String\(t\('wsb_asm_base_portfolio'\)/.test(app) && /\{d\}/.test(val('es', 'wsb_asm_base_portfolio')) && !!val('es', 'wsb_asm_base_portfolio') && !!val('en', 'wsb_asm_base_portfolio'));

  const cx = { ready: [], rec: null, _AURIX_CMP_STATE_KEY: 'k' };
  cx._aurixComparisonSync = r => ({ state: cx.ready.indexOf(r) !== -1 ? 'ready' : 'no_return' });
  cx._aurixIntelReadOwned = () => cx.rec;
  cx._aurixCmpBenchmark = id => id === 'sp500' ? {} : null;
  vm.createContext(cx);
  vm.runInContext('const _AURIX_CMP_RANGES = Object.freeze([\'24h\', \'7d\', \'30d\', \'90d\', \'1y\', \'all\']);'
    + 'const _AURIX_CMP_STATE = { READY: \'ready\' };' + fnSrc('_intv14CmpDefaultRange') + fnSrc('_intv14CmpState') + '; this.st = _intv14CmpState;', cx);
  cx.ready = ['24h'];
  ok('el Comparador abre en el periodo que sí tiene rentabilidad (24 h), no en un TOTAL vacío', cx.st().range === '24h', cx.st().range);
  cx.ready = ['24h', '7d', '30d'];
  ok('con varios certificados abre en el más largo', cx.st().range === '30d', cx.st().range);
  cx.ready = ['24h', 'all'];
  ok('con TOTAL certificado abre en TOTAL, como antes', cx.st().range === 'all');
  cx.ready = [];
  ok('sin ninguno certificado, TOTAL (el estado vacío explica por qué)', cx.st().range === 'all');
  cx.ready = ['24h']; cx.rec = { range: 'all', benchmarkId: 'sp500' };
  ok('una elección guardada por el usuario se respeta', cx.st().range === 'all' && cx.st().benchmarkId === 'sp500');

  const sx = { _wsToolActive: 'budget', _wsToolEditId: null, _wsToolDirty: false, _wsToolFromDefaults: true, t: k => k === 'ws_sample_badge' ? 'Ejemplo' : k, _intccEsc: s => s,
    _wsToolSaveState: () => ({ state: 'unsaved', key: 'wsg_save_unsaved' }) };
  vm.createContext(sx);
  vm.runInContext(constSrc('_WS_SAMPLE_TOOLS') + fnSrc('_wsToolIsSample') + fnSrc('_wsBarSubHtml') + '; this.sub = _wsBarSubHtml;', sx);
  // v884 · las plantillas ya no traen datos de muestra: una plantilla nueva (vacía) NO se rotula «Ejemplo».
  ok('una plantilla nueva, ya sin datos de muestra, no lleva «Ejemplo»', !/data-ws-sample/.test(sx.sub('', true)));
  sx._wsToolDirty = true;
  ok('con la primera edición deja de ser un ejemplo', !/data-ws-sample/.test(vm.runInContext('_wsBarSubHtml("", true)', sx)));
  sx._wsToolDirty = false; sx._wsToolEditId = 'p1';
  ok('un documento guardado nunca es «Ejemplo»', !/data-ws-sample/.test(vm.runInContext('_wsBarSubHtml("", true)', sx)));
  sx._wsToolEditId = null; sx._wsToolActive = 'compound';
  ok('las calculadoras (interés compuesto, préstamo) no se marcan: no traen datos de muestra', !/data-ws-sample/.test(vm.runInContext('_wsBarSubHtml("", true)', sx)));
  const open = fnSrc('_wsOpenTool');
  ok('el origen se fija al abrir: documento → no; plantilla nueva → sí; borrador local → no',
     /_wsToolEditId = projectId; _wsToolDirty = false;\s*_wsToolFromDefaults = false;/.test(open)
     && /_wsToolEditId = null; _wsToolDirty = false;\s*_wsToolFromDefaults = true;/.test(open)
     && /_wsToolFromDefaults = !last;/.test(open));
  ok('la etiqueta se repinta al editar (la sincronía del estado también compara «Ejemplo»)', /data-ws-sample\]'\) === _wsToolIsSample\(\)/.test(fnSrc('_wsBarStateSync')));
  ok('«Ejemplo» / «Example» en los dos idiomas', val('es', 'ws_sample_badge') === 'Ejemplo' && val('en', 'ws_sample_badge') === 'Example');
}

console.log('\nC — un solo formato de números por idioma:');
{
  const ctx = { lang: 'es' };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_aurixPctDigits') + fnSrc('_dshFmtPct') + fnSrc('safeChange') + '; this.d = _aurixPctDigits; this.f = _dshFmtPct; this.s = safeChange;', ctx);
  ok('español: +317.075,17 % (miles con punto, decimal con coma)', ctx.s(317075.17) === '+317.075,17\u202f%' /* v876 · P2-06: espacio fino */, ctx.s(317075.17));
  ok('español: variación del Panel +1,10 % y −2,31 %', ctx.f(1.1).text === '+1,10\u202f%' && ctx.f(-2.31).text === '−2,31\u202f%' /* v876 · P0-08: espacio fino y signo − */, ctx.f(1.1).text + ' ' + ctx.f(-2.31).text);
  ok('español: «100,0» en el peso dentro de la categoría', ctx.d(100, 1) === '100,0');
  ctx.lang = 'en';
  ok('inglés: +317,075.17% y +1.10%', ctx.s(317075.17) === '+317,075.17%' && ctx.f(1.1).text === '+1.10%', ctx.s(317075.17));
  ok('el tope del Panel se conserva (999%+)', ctx.f(5000).text === '+999%+');
  ok('negativo conserva el signo (− tipográfico) y no hay dato ausente convertido en cero', ctx.s(-0.64) === '−0.64%' /* v876 · P2-06 */ && ctx.s(NaN) === '—');
  const bad = ['return { text: sign + Math.abs(pct).toFixed(2) + \'%\'', '(${sign}${Math.abs(pct).toFixed(2)}%)${partialTag}', '${change24.toFixed(2)}%</span>', 'Math.abs(pnlData.pct).toFixed(1)}%', '((valueBase / categoryValue) * 100).toFixed(1)}%', '(${sign}${pnl.pct.toFixed(2)}%)'];
  ok('tarjetas del Panel, detalle de categoría, filas y ficha usan el formateador del idioma', bad.every(b => app.indexOf(b) === -1), bad.filter(b => app.indexOf(b) !== -1).join(' · '));
}

console.log('\nD — un solo idioma en cada interfaz:');
{
  const ctx = { lang: 'es' };
  vm.createContext(ctx); vm.runInContext(fnSrc('_gsBadgeFor') + '; this.b = _gsBadgeFor;', ctx);
  ok('buscador en español: ACCIÓN, ETF, CRIPTO', ctx.b('stock').label === 'ACCIÓN' && ctx.b('etf').label === 'ETF' && ctx.b('crypto').label === 'CRIPTO');
  ctx.lang = 'en';
  ok('buscador en inglés: STOCK, ETF, CRYPTO', ctx.b('stock').label === 'STOCK' && ctx.b('crypto').label === 'CRYPTO');
  ok('cambiar de idioma repinta la línea del tipo EUR/USD', /_aurixFxNoteRender\(\)/.test(fnSrc('switchLang')));
  const es = dict('es');
  const loose = es.split('\n').filter(l => /:\s*'[^']*\b(Dashboard|Workspace|Intelligence)\b/.test(l) && !/Aurix (Intelligence|Workspace)/.test(l) && !/^\s*\/\//.test(l));
  ok('en español no queda «Dashboard», «Workspace» ni «Intelligence» sueltos (las marcas «Aurix …» se conservan)', loose.length === 0, loose.map(l => l.trim().slice(0, 60)).join(' | '));
  ok('Espacio: «Mostrar en Panel» y «Fijar acceso en Panel»', val('es', 'wscap_dash_add') === 'Mostrar en Panel' && val('es', 'wscap_pin_add') === 'Fijar acceso en Panel');
  ok('Membresía: «Inteligencia» en la ficha de Premium', /Inteligencia/.test(val('es', 'settingsFounderDesc')));
  ok('menú = Ajustes en español (Cuenta · Datos y seguridad)', val('es', 'acProfile') === val('es', 'settingsAccount') && val('es', 'acSecurity') === val('es', 'settingsData'));
  ok('menú = Ajustes en inglés (Account · Data & security)', val('en', 'acProfile') === val('en', 'settingsAccount') && val('en', 'acSecurity') === val('en', 'settingsData'));
  ok('el HTML inicial del menú dice lo mismo', /data-i18n="acProfile">Cuenta</.test(html) && /data-i18n="acSecurity">Datos y seguridad</.test(html));
}

console.log('\nE — consistencia visual:');
{
  ok('la cabecera de Espacio usa la caja común (sin padding a todo el ancho)',
     /body\.workspace-active:not\(\.ws-cover\) \.header \{\s*padding-left: 0;\s*padding-right: 0;\s*margin-left: auto;\s*margin-right: auto;\s*width: calc\(100\s?% - 2 \* var\(--space-6\)\);/.test(css)
     && /body\.workspace-active:not\(\.ws-cover\) \.header \{ max-width: calc\(1280px - 2 \* var\(--space-6\)\); \}/.test(css)
     && !/body\.workspace-active:not\(\.ws-cover\) \.header \{\s*padding-left: clamp/.test(css));
  ok('los cuatro enlaces de Ayuda sin subrayado (un solo estilo)', /\n\.settings-action \{ text-decoration: none; \}/.test(css));
  const nav = html.slice(html.indexOf('<nav class="bottom-nav" id="bottomNav">'), html.indexOf('</nav>', html.indexOf('id="bottomNav"')));
  // v891 · «Buscar» sale de la barra (founder 07-12): cuatro secciones, como en escritorio.
  const want = { home: 'navDashboard', market: 'navMarket', intelligence: 'navIntelligence', workspace: 'navWorkspace' };
  ok('la barra inferior ya no lleva «Buscar» (v891)', !/data-tab="search"/.test(nav));
  ok('cada icono de la barra inferior tiene su nombre traducible', Object.keys(want).every(k => new RegExp('data-tab="' + k + '"[^]*?<span class="item-label" data-i18n="' + want[k] + '">').test(nav)));
  ok('la barra no cambia de altura (60 px + área segura)', /height: calc\(60px \+ env\(safe-area-inset-bottom\)\);/.test(css) && !/\.bottom-nav \{[^}]*height: (?!calc\(60px)/.test(css.slice(css.indexOf('PREMIUM v871 · E — cada icono'))));
}

console.log('\nF — Membresía: con acceso Premium se ve como Premium:');
{
  const pop = fnSrc('_settingsPopulate');
  ok('nombre del plan: Premium con acceso concedido', /const _grantedOnly = !isPremiumTier\(plan\.tier\) && _aurixAccessGranted\(\);/.test(pop) && /planTierName\(_grantedOnly \? 'premium' : plan\.tier\)/.test(pop));
  ok('sin tarjeta «Conocer Aurix Premium» para quien ya tiene el acceso', /offerCard\.hidden = _grantedOnly/.test(pop) && /\.plan-card\[hidden\] \{ display: none !important; \}/.test(css));
  ok('insignia PREMIUM, la misma que el menú (no «FREE · ACCESO PREMIUM»)', /chip\.textContent = 'PREMIUM'; chip\.setAttribute\('data-access', 'granted'\)/.test(pop) && !/'FREE · ' \+ _settingsT\('settingsAccessGranted'\)/.test(app));
  ok('la descripción sigue explicando en una línea que el plan contratado es Free', /settingsPlanDescGranted/.test(pop));
  ok('la ventana Premium no muestra pie de pago cuando no hay suscripción', /\$\{grantedOnly \? '' : `<p class="aurix-premium-trust-1">/.test(app));
}

console.log('\n0 — (v899, decisión del founder) el % del Panel es RENTABILIDAD en todos los rangos:');
{
  const ctx = {
    lang: 'es', activePerfMode: 'pct', RR: null,
    t: (k) => ({ chartRangeReturn: 'Rentabilidad', range1y: '1A', rangeAll: 'TOTAL' })[k] || k,
    _dshFmtPct: (p) => ({ text: (p > 0 ? '+' : (p < 0 ? '-' : '')) + Math.abs(p).toFixed(2) + '%' }),
    _dshFmtMoney0: (n) => (n > 0 ? '+' : '') + Math.round(n) + ' €',
    _aurixReturnSinceSuffix: () => '',
  };
  ctx._aurixPanelRetRange = () => ctx.RR;
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_aurixBadgeRangeRet') + fnSrc('_aurixBadgeRangeTag') + fnSrc('_aurixEmergencyBadgeText') + fnSrc('_aurixEmergencyBadgeHtml') + fnSrc('_aurixEmergencyBadgeTone')
    + '; this.txt = _aurixEmergencyBadgeText; this.html = _aurixEmergencyBadgeHtml; this.tone = _aurixEmergencyBadgeTone;', ctx);
  // Aportación de 100 € en una cartera de 1.000 € que además ganó 4 €: rentabilidad +0,40 %, valor +10,40 %.
  const emg = { range: '30d', state: 'ready', baselineValue: 1000, currentValue: 1104, returnPct: 0.4, returnValue: 4, returnState: 'ok', color: 'up' };
  ok('una aportación NO sube el %: el badge publica la rentabilidad (+0,40 %), no la variación del valor (+10,40 %)', ctx.txt(emg) === '+0.40%', ctx.txt(emg));
  ok('y la etiqueta lo dice: «30D · Rentabilidad»', ctx.html(emg) === '<span class="wsc-metric-lab">30D · Rentabilidad</span><span class="wsc-metric-val">+0.40%</span>', ctx.html(emg));
  ctx.activePerfMode = 'curr';
  ok('en modo € el importe es el resultado sin flujos (+4 €), no +104 €', ctx.txt(emg) === '+4 €', ctx.txt(emg));
  ctx.activePerfMode = 'pct';
  ok('UNA sola fuente: la cifra del motor (la que colorea la línea), aunque exista otra', /emg\.returnState !== 'ok'/.test(fnSrc('_aurixBadgeRangeRet')) && !/_aurixInvestablePerformance|_aurixPanelRetRange/.test(fnSrc('_aurixBadgeRangeRet')));
  ok('caída real tras una aportación: rojo', ctx.tone(Object.assign({}, emg, { returnPct: -50, returnValue: -500 }), 'up') === 'down');
  ok('una retirada que baja el valor NO pinta rojo si la rentabilidad sube', ctx.tone({ range: '30d', state: 'ready', baselineValue: 1000, currentValue: 900, returnPct: 0.4, returnState: 'ok' }, 'flat') === 'up');
  ok('sin rentabilidad certificada: sin etiqueta y nunca «Variación del valor»', ctx.html({ range: '7d', state: 'ready', returnPct: 0.4, returnState: 'insufficient_return_history' }) === '<span class="wsc-metric-val">+0.40%</span>');
  ok('el motor no cambia: el badge sólo se pinta cuando su contrato lo permite (misma rama `ok`)',
     /if \(contract\.state === 'ok'\) \{\s*el\.innerHTML = \(typeof _aurixEmergencyBadgeHtml === 'function'\)/.test(fnSrc('_aurixEmergencyPaintBadgeNode'))
     && /out\.grossPct = startV !== 0/.test(fnSrc('_aurixComputePeriodReturn')) && /out\.returnPct = \+neutralPct\.toFixed\(4\);/.test(fnSrc('_aurixComputePeriodReturn')));
  {
    const c2 = { t: (k) => k === 'chartReturnSinceNote' ? (d => 'RS ' + d) : (k === 'chartReturnFlowNote' ? 'FLOW' : k), _aurixReturnSinceDate: (x) => 'D' + x };
    vm.createContext(c2);
    vm.runInContext(fnSrc('_aurixReturnContextNote') + '; this.n = _aurixReturnContextNote;', c2);
    const pub = { returnState: 'ok', returnPct: 2, firstTs: 1, baselineTs: 1, lastTs: 9, currentTs: 9, firstValue: 60000, lastValue: 50400, baselineValue: 60000, currentValue: 50400, netFlows: -10000 };
    ok('curva abajo y % arriba por una retirada: la burbuja lo explica (la curva es patrimonio, el % rentabilidad)', c2.n(pub) === 'FLOW');
    ok('y el «desde» de TOTAL habla de rentabilidad', c2.n(Object.assign({}, pub, { returnSinceTs: 5 })) === 'RS D5');
  }
  ok('la etiqueta existe en los dos idiomas', val('es', 'chartRangeReturn') === 'Rentabilidad' && val('en', 'chartRangeReturn') === 'Return');
}
{
  const NOW = 1.8e12;
  const ctx = { _aurixNow: () => NOW, baseCurrency: 'EUR', lastRefreshAt: NOW - 6e4, P: null, calls: [] };
  ctx._aurixInvestablePerformance = (r) => { ctx.calls.push(r); return ctx.P; };
  vm.createContext(ctx);
  vm.runInContext('let _aurixPanelRet24Memo = null;' + fnSrc('_aurixPanelRet24') + '; this.r = () => { _aurixPanelRet24Memo = null; return _aurixPanelRet24(); };', ctx);
  const base = { valid: true, returnPct: 0.4231, coversNominal: true, endAt: NOW - 6e4, startValue: 1000, endValue: 1004.231, flowCount: 0, externalFlowCount: 0, tradeFlowCount: 0, unmatchedFlows: 0 };
  ctx.P = Object.assign({}, base);
  const a = ctx.r();
  ok('Panel = la rentabilidad 24 h de Inteligencia (mismo owner, misma ventana)', a && a.pct === 0.4231 && ctx.calls.every(c => c === '24h'), JSON.stringify(a));
  ok('sin flujos y con el % igual a fin/inicio − 1, el importe es exacto (+4,23)', a && Math.abs(a.money - 4.231) < 1e-9);
  ctx.P = Object.assign({}, base, { flowCount: 1, externalFlowCount: 1 });
  ok('con una aportación en la ventana: sólo el %, nunca un importe que la mezcle', (r => r && r.money === null)(ctx.r()));
  ctx.P = Object.assign({}, base, { returnPct: 0.5 });
  ok('si el % encadenado no cuadra con fin/inicio a la precisión publicada: sólo el %', (r => r && r.money === null && r.pct === 0.5)(ctx.r()));
  ctx.P = Object.assign({}, base, { endAt: NOW - 7 * 3600e3 });
  ok('con el último dato de hace más de 6 h no se publica (las «24 h» no acabarían ahora)', ctx.r() === null);
  ctx.P = Object.assign({}, base, { endAt: NOW + 3600e3 });
  ok('un último dato en el futuro (reloj atrasado) tampoco', ctx.r() === null);
  ctx.P = Object.assign({}, base, { endAt: NOW + 3 * 6e4 });
  ok('ni 3 min por delante: Inteligencia falla cerrado con el reloj atrasado y el Panel también', ctx.r() === null);
  ctx.P = Object.assign({}, base, { coversNominal: false });
  ok('una ventana que no cubre las 24 h no se publica', ctx.r() === null);
  ctx.P = Object.assign({}, base, { valid: false });
  ok('sin rentabilidad válida, nada (ni un cero inventado)', ctx.r() === null);
  const today = fnSrc('_intv21TodayItems'), panel = fnSrc('_aurixPanelRet24');
  ok('la puerta del Panel es la de «Hoy» en Inteligencia (cobertura, ≤ 6 h, no futuro)',
     ['p.coversNominal !== false', 'now - p.endAt <= 6 * 3600e3', 'p.endAt <= now + 6e5'].every(x => today.includes(x) && panel.includes(x)));
  const up = fnSrc('updatePerformance');
  // v879 · PANEL LIMPIO — re-decidido por el founder: la cifra se calcula (el título del gráfico en 24H la
  // sigue) pero ya no se pinta bajo el total, porque repetía «Evolución del patrimonio».
  ok('el Panel calcula la cifra pero ya no la pinta bajo el total (v879)', /_aurixPanelRet24\(\)/.test(up) && /summaryPerfEl\.style\.display = 'none'/.test(up) && !/summaryPerfEl\.style\.display = ''/.test(up));
  ok('mismo formateador que Inteligencia (mismo redondeo y signo)', /_intv21Pct\(r\.pct, 2, true\)/.test(up));
  ok('textos del Panel en los dos idiomas', /dshRet24: \(p\) => `Rentabilidad 24 h: \$\{p\}`/.test(app) && /dshRet24: \(p\) => `24 h return: \$\{p\}`/.test(app));
}
{
  const ctx = {
    lastRefreshAt: 1.8e12, _lastUpdateState: 'ok', complete: true, total: 1603.07,
    _aurixAssessValuationCompleteness: () => ({ totalActive: 3, complete: ctx.complete }),
    investableValueBase: () => ctx.total,
    _intv4Money: (v) => v.toFixed(2) + ' €',
  };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_intv21Fixed') + fnSrc('_intv21Pct') + fnSrc('_intv872LiveTotal') + fnSrc('_intv22Stats') + '; this.st = _intv22Stats;', ctx);
  const s = { pts: [{ ts: 1.8e12 - 7 * 864e5, v: 1000 }, { ts: 1.8e12 - 36e5, v: 1010 }] };
  const a = ctx.st('value', s);
  ok('«Último valor» = el total en vivo del Panel, y el cambio sale de esa misma cifra', a.live && a.now === '1603.07 €' && /^\+603\.07 €/.test(a.delta), a.now + ' / ' + a.delta);
  ctx._lastUpdateState = 'error';
  ok('con el último refresco fallido no se presenta como «en vivo»: el último punto', (b => !b.live && b.now === '1010.00 €')(ctx.st('value', s)));
  ctx._lastUpdateState = 'ok'; ctx.complete = false;
  ok('con una valoración parcial (un precio o un tipo sin cargar), tampoco', !ctx.st('value', s).live);
  ctx.complete = true;
  ctx._aurixFxEurState = () => ({ status: 'approx' }); ctx._aurixFxEurExposureNative = () => 500;
  ok('con el EUR/USD no actual (Panel: «valor aproximado») no se presenta como vivo', !ctx.st('value', s).live);
  ctx._aurixFxEurExposureNative = () => 0;
  ok('sin exposición EUR el tipo no afecta: sigue en vivo', ctx.st('value', s).live);
  ok('las métricas de rentabilidad y estructura no se tocan', !ctx.st('return', { pts: [{ ts: 1, v: 0 }, { ts: 2, v: 1 }] }).live);
  ok('el KPI dice su hora, la del Panel («Actualizado a las HH:MM»)', /st\.live \? `<dd data-live="1">\$\{esc\(st\.now\)\}<span class="intv7-asof">\$\{esc\(_intv872AsOfText\(\)\)\}/.test(app)
     && /t\('updatedNow'\)/.test(fnSrc('_intv872AsOfText')));
}

console.log('\n' + (fail ? '✗' : '✓') + ' AURIX-PREMIUM-V871 — ' + pass + '/' + (pass + fail) + ' PASS');
process.exit(fail ? 1 : 0);
