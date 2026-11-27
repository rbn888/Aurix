'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-FREE-QA-R3-harness — retest de la versión gratuita, ronda 3 (27-11-2026)
// ═════════════════════════════════════════════════════════════════
//   R3-01  al REABRIR «Añadir activo» la lista de tipos y el formulario se veían a la vez
//   R3-02  tras borrar desde el detalle, la cabecera de la categoría publicaba la cifra anterior
//   R3-03  textos en español con la app en inglés (panel de rendimiento, tarjeta vacía, cabecera,
//          placeholder del custodio)
//   R3-04  Configuración (y todo lo que va detrás de app.js en el HTML) en español al arrancar en EN
//   R3-05  Espacio no se traducía al cambiar de idioma con la pestaña abierta
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };

console.log('AURIX-FREE-QA-R3 — retest Free, ronda 3\n');

console.log('R3-01 — reabrir «Añadir activo»:');
ok('el paso de tipos oculta el formulario aunque quede data-mode del uso anterior',
   /\.modal\[data-step="picker"\]\[data-mode\] > #assetForm\.modal-body,\s*\n\.modal\[data-step="metal-picker"\]\[data-mode\] > #assetForm\.modal-body \{\s*display: none;/.test(css));
ok('la regla que lo mostraba sigue igual (el formulario en su paso no cambia)',
   /\.modal\[data-mode="asset"\] #assetForm\.modal-body \{\s*display: grid;/.test(css));

console.log('\nR3-02 — cabecera de la categoría tras borrar:');
{
  const src = fnSrc('renderDetailHero');
  ok('lee el reparto en el momento, no la copia `_donutDist`',
     /\(getInvestableDistribution\(\) \|\| \[\]\)\.find\(d => d\.type === type\)/.test(src) && !/_donutDist\.find/.test(src));
}

console.log('\nR3-03 — textos en el idioma activo:');
{
  const hdr = fnSrc('_aurixCategoryPerfUpdateHeader');
  ok('sin español fijo en el panel de rendimiento', !/'Rendimiento no disponible'|'Sin rendimiento de mercado'|' · parcial'/.test(hdr));
  ok('el título del panel se re-dice en cada refresco', /titleEl\.textContent = t\('categoryPerfTitle'\)\(meta\.label\)/.test(hdr));
  for (const k of ['categoryPerfUnavailable', 'categoryPerfNoMarket', 'categoryPerfPartial'])
    ok(`clave ${k} en ES y EN`, (app.match(new RegExp('\\n    ' + k + ':', 'g')) || []).length === 2);
  ok('la tarjeta vacía traduce sus textos estáticos al pintarse',
     /function _applyEmptyStateForCategory\(categoryType\) \{\s*if \(!emptyStateEl\) return;[\s\S]{0,200}emptyStateEl\.querySelectorAll\('\[data-i18n\]'\)/.test(app));
  ok('el placeholder del custodio usa el atributo que applyI18n lee', /data-i18n-ph="wlLocProviderPh"/.test(html) && !/data-i18n-placeholder=/.test(html));
  // Cabecera: mismo importe tras un cambio de idioma ⇒ se re-formatea.
  const ctx = { Math, performance: { now: () => 0 }, reducedMotion: false, _heroRaf: null, _heroValueShown: 100000,
                requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, formatBase: v => '€' + v.toFixed(2) };
  vm.createContext(ctx); vm.runInContext(fnSrc('_animateHeroValue'), ctx);
  const el = { textContent: '100.000,00 €', offsetWidth: 0, classList: { add() {}, remove() {} } };
  ctx._animateHeroValue(el, 100000);
  ok('mismo importe en otro idioma se re-formatea', el.textContent === '€100000.00', el.textContent);
}

console.log('\nR3-04 — lo que va detrás de app.js también se traduce al arrancar:');
{
  ok('applyI18n acepta un filtro (sin filtro: todo, como siempre)', /function applyI18n\(only\) \{\s*const skip = el => \(typeof only === 'function' && !only\(el\)\);/.test(app));
  ok('al terminar el parseo traduce SÓLO lo posterior al script',
     /document\.addEventListener\('DOMContentLoaded', \(\) => \{\s*try \{ applyI18n\(el => !!\(_appScript\.compareDocumentPosition\(el\) & Node\.DOCUMENT_POSITION_FOLLOWING\)\); \} catch \(_\) \{\}\s*\}, \{ once: true \}\);/.test(app));
  const iScript = html.indexOf('<script src="app.js?v='), iSettings = html.indexOf('id="settingsOverlay"');
  ok('Configuración está, en efecto, detrás de app.js (el caso que esto cubre)', iScript > 0 && iSettings > iScript);
  // Comportamiento del filtro.
  const mk = (key, txt) => ({ dataset: { i18n: key }, textContent: txt });
  const before = mk('settingsTitle', 'Configuración'), after = mk('settingsTitle', 'Configuración');
  const ctx = { T: { en: { settingsTitle: 'Settings' } }, lang: 'en',
                document: { querySelectorAll: sel => (sel === '[data-i18n]' ? [before, after] : []), documentElement: {} } };
  vm.createContext(ctx); vm.runInContext(fnSrc('applyI18n'), ctx);
  ctx.applyI18n(el => el === after);
  ok('el filtro deja intacto lo anterior y traduce lo posterior', before.textContent === 'Configuración' && after.textContent === 'Settings');
  ctx.applyI18n();
  ok('sin filtro traduce todo', before.textContent === 'Settings');
}

console.log('\nR3-05 — Espacio en el idioma activo:');
ok('cada montaje de Espacio anota su idioma', /r\.setAttribute\('data-wsh-lang', lang\);/.test(fnSrc('_wshReveal')));
ok('pintada en otro idioma se repinta, salvo herramienta y documento (llevan lo tecleado)',
   /const curLang = cur \? cur\.getAttribute\('data-wsh-lang'\) : null;\s*if \(curLang && curLang !== lang && shown !== 'tool' && shown !== 'workspace'\) shown = null;/.test(fnSrc('renderWorkspaceHome')));

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
process.exit(fail ? 1 : 0);
