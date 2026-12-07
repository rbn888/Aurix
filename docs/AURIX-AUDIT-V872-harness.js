'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-AUDIT-V872-harness — auditoría como cliente de v872 (02-12-2026), P0 sin decisión pendiente
// ═════════════════════════════════════════════════════════════════
//   2.1  La línea «Rentabilidad 24 h» se repinta cuando se publica el badge (antes faltaba en la
//        primera carga hasta recargar); una espera no se memoriza.
//   2.2  El % de las tarjetas de categoría dice «vs coste» (es ganancia frente al coste, no 24 h).
//   2.3  Con Salud positiva («Estable») el titular nunca es «Tu patrimonio requiere atención».
//   2.4  «Tu evolución»: un selector con una sola opción no se pinta.
//   2.5  Cambiar la moneda repinta Inteligencia (seguía en €).
//   2.6  Cambiar el idioma repinta el badge del gráfico y la línea de 24 h desde cualquier pestaña.
//   2.8  Los % de la ficha de posición con el separador del idioma.
//   2.9  Importes del badge (modo €) y de la línea de 24 h con dos decimales; tilde de «EVOLUCIÓN».
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('(async )?function ' + n + '\\(')); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function constSrc(n) { const i = app.indexOf('const ' + n + ' '); if (i < 0) throw new Error('missing const ' + n); return app.slice(i, app.indexOf(';', app.indexOf(')', i)) + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-AUDIT-V872 — P0 de la auditoría v872\n');

console.log('2.3 — Salud «Estable» y titular coherentes:');
{
  const T = (k, ...a) => [k].concat(a).join('|');
  const ctx = { _intv4T: T, t: T, lang: 'es', _intv6Universe: () => null,
    _intccHealthReading: () => ({ read: '' }), _intelDiscoveryHeadline: () => '', _intelQuestionText: () => ({ text: '', why: '' }),
    _aurixAssessValuationCompleteness: () => ({ totalActive: 3, complete: true }) };
  vm.createContext(ctx);
  vm.runInContext(constSrc('_AURIX_AI_SEVERITY') + constSrc('_AURIX_INTEL_HEALTH_POSITIVE') + fnSrc('_intelCoherentState')
    + fnSrc('_intv21Fixed') + fnSrc('_intv21Pct') + fnSrc('_intv872StructureTitle') + fnSrc('_intv5Reading') + '; this.read = _intv5Reading;', ctx);
  const core = { findingsAll: [], dataAvailability: { observation: { observations: 3 } } };
  // El caso de la captura: ancla que NO está en la lista publicada (se falla hacia mostrar) y Salud Estable.
  const lost = { now: { state: 'attention_material_fact', anchor: 'x_missing', changeCount: 0 }, attention: [{ id: 'y', severity: 'worth_reviewing' }], memory: { persisting: [] } };
  const r1 = ctx.read(core, { band: 'weight_uneven' }, null, lost, 0);
  ok('Estable + ancla sin clasificar: «Hay una novedad», no «requiere atención»', r1.title === 'intel_now_novelty', r1.title);
  const chg = { now: { state: 'attention_material_fact', anchor: 'm', changeCount: 1 }, attention: [{ id: 'm', severity: 'notable_change' }], memory: { persisting: [] } };
  const r2 = ctx.read(core, { band: 'weight_uneven' }, null, chg, 0);
  ok('Estable + cambio notable medido: «Ha cambiado algo que importa»', r2.title === 'intel_now_material', r2.title);
  const r3 = ctx.read(core, { band: 'weight_in_few' }, null, lost, 0);
  ok('con Salud «A vigilar» el veredicto se mantiene', r3.title === 'intcc_read_attention', r3.title);
}

console.log('\n2.1 / 2.5 / 2.6 — repintados:');
{
  const pb = fnSrc('_aurixPaintReturnBadge');
  ok('el badge publicado arrastra la línea de 24 h (primera carga)', /updatePerformance\(\)/.test(pb));
  const NOW = 1.8e12, ctx = { _aurixNow: () => NOW, baseCurrency: 'EUR', lastRefreshAt: 1, n: 0, P: { valid: false } };
  ctx._aurixInvestablePerformance = () => { ctx.n++; return ctx.P; };
  vm.createContext(ctx);
  vm.runInContext('let _aurixPanelRet24Memo = null;' + fnSrc('_aurixPanelRet24') + '; this.r = _aurixPanelRet24;', ctx);
  ctx.r(); ctx.r();
  ok('una espera (historia sin llegar) no se memoriza: se re-pregunta', ctx.n === 2, ctx.n);
  ctx.P = { valid: true, returnPct: 1, coversNominal: true, endAt: NOW - 1 }; ctx.r(); ctx.r();
  ok('una cifra válida sí (memo corto)', ctx.n === 3, ctx.n);
  const cc = fnSrc('_applyCurrencyChange');
  ok('cambiar la moneda repinta Inteligencia', /_intelRefreshSig = '\\u0000ccy'; _aurixIntelScheduleRefresh\(\);/.test(cc));
  const sl = fnSrc('switchLang');
  ok('cambiar el idioma repinta los dos badges del Panel desde cualquier pestaña',
     /_aurixPaintReturnBadge\(document\.getElementById\('chartChange'\), 'desktop'\);\s*_aurixPaintReturnBadge\(document\.getElementById\('chartChangeMobile'\), 'mobile'\);\s*\}\s*\} catch \(_\) \{\}\s*\}$/.test(sl));
}

console.log('\n2.2 / 2.4 / 2.8 / 2.9 — etiquetas y formato:');
{
  ok('tarjeta de categoría: rotulada frente a la compra («desde tu compra» / «since purchase», v889) en escritorio y móvil',
     /\$\{catReturn\.text\}\$\{_vsCost\}<\/span>`/.test(app) && (app.match(/\$\{catReturn\.text\}\$\{_vsCost\}/g) || []).length === 2
     && /catVsCost: 'desde tu compra'/.test(app) && /catVsCost: 'since purchase'/.test(app));
  ok('2.2 el refresco silencioso de precios conserva «vs coste» (v875)',
     (app.match(/innerHTML = escHtml\(rt\.text\) \+ _vsCost/g) || []).length === 2);
  ok('selectores de «Tu evolución» con una opción: ocultos', /sel\.metrics\.length < 2 \? ' hidden' : ''/.test(app) && /sel\.wins\.length < 2 \? ' hidden' : ''/.test(app) && /\.intv21-seg\[hidden\] \{ display: none !important; \}/.test(css));
  ok('ficha de posición sin «.toFixed(1)» en sus %', !/i\.pct\.toFixed\(1\), i\.dir\)/.test(app) && !/p\.weightInCategory\.toFixed\(1\) \+ '%'/.test(app));
  const ctx = { lang: 'es', baseCurrency: 'EUR', formatBase: String };
  vm.createContext(ctx);
  vm.runInContext(fnSrc('_dshFmtMoney2') + '; this.m = _dshFmtMoney2;', ctx);
  ok('importe con dos decimales y signo (es)', ctx.m(-24) === '-24,00 €' && ctx.m(4.231) === '+4,23 €', ctx.m(-24) + ' / ' + ctx.m(4.231));
  ctx.lang = 'en'; ctx.baseCurrency = 'USD';
  ok('importe con dos decimales y signo (en)', ctx.m(-24) === '-$24.00', ctx.m(-24));
  ok('el badge en modo € y la línea de 24 h usan ese formato', /_dshFmtMoney2\(val\)/.test(fnSrc('_aurixEmergencyBadgeText')) && /_dshFmtMoney2\(r\.money\)\.replace\('-', '−'\)/.test(fnSrc('updatePerformance')));
  ok('la tilde de «EVOLUCIÓN» no queda cortada por el slider móvil', /\.portfolio-mobile-slider \.mobile-slide-chart \.chart-title \{ padding-top: 3px; \}/.test(css));
}

console.log('\n' + (fail ? '✗' : '✓') + ' AURIX-AUDIT-V872 — ' + pass + '/' + (pass + fail) + ' PASS');
process.exit(fail ? 1 : 0);
