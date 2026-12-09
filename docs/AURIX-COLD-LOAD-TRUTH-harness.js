'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-COLD-LOAD-TRUTH-harness — v910 · H4 · la carga en frío no afirma nada falso
// ═════════════════════════════════════════════════════════════════
// Encargo 09-12 (H4) reproducido con scripts/aurix-cold-load-probe.mjs (sesión Premium SIMULADA, local):
//  · escritorio: si la cartera tardaba más que el splash (4,5 s), se veía «Empieza creando tu cartera»;
//  · el total contaba desde 0,00 durante 1,2 s en la primera carga de cada pestaña;
//  · al recargar en Intelligence, un Premium veía la portada Free hasta que el servidor confirmaba el plan;
//  · el distintivo del menú y de Ajustes decía «FREE» hasta entonces;
//  · en un navegador limpio salía «Perfecto — tu portfolio ha empezado.» a quien ya tenía cartera.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css  = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-COLD-LOAD-TRUTH — carga en frío sin estados falsos\n');

function mk(o) {
  const ls = o.session ? { 'sb-x-auth-token': JSON.stringify({ access_token: 'x'.repeat(40) }) } : {};
  const ctx = { JSON, localStorage: { get length() { return Object.keys(ls).length; }, key: i => Object.keys(ls)[i] || null, getItem: k => ls[k] || null },
    window: { __aurixBootReady: o.boot }, _aurixEnt: o.ent || { loaded: false, error: null } };
  vm.createContext(ctx);
  vm.runInContext([fnSrc('_aurixHasCachedSession'), fnSrc('_aurixPortfolioUnresolved'), fnSrc('_aurixPlanPending'), 'this.U = _aurixPortfolioUnresolved; this.P = _aurixPlanPending;'].join('\n'), ctx);
  return ctx;
}
console.log('1 — ¿se sabe ya?');
ok('con sesión y la cartera sin cargar → sin resolver', mk({ session: true, boot: { portfolio: false } }).U() === true);
ok('cartera ya cargada → resuelta', mk({ session: true, boot: { portfolio: true } }).U() === false);
ok('sin sesión → nunca «sin resolver» (va al acceso)', mk({ session: false, boot: { portfolio: false } }).U() === false);
ok('plan sin contestar con sesión → pendiente', mk({ session: true }).P() === true);
ok('plan contestado → no pendiente', mk({ session: true, ent: { loaded: true } }).P() === false);
ok('plan que FALLÓ → no pendiente (portada Free, fail-closed)', mk({ session: true, ent: { loaded: false, error: 'boom' } }).P() === false);
ok('sin sesión → no pendiente', mk({ session: false }).P() === false);

console.log('\n2 — lo que se pinta mientras no se sabe:');
ok('lista: «cartera vacía» sólo con la cartera resuelta; si no, esqueleto', /if \(activeAssets\(\)\.length === 0\) \{[\s\S]{0,400}if \(_aurixPortfolioUnresolved\(\)\) \{ _aurixPaintCardSkeleton\(\); return; \}\s*_applyEmptyStateForCategory\(null\);/.test(fnSrc('render')));
ok('escritorio: con sesión la lista nace como esqueleto (no la tarjeta del HTML)', /try \{ if \(!_aurixRenderContractApplied && _aurixHasCachedSession\(\) && location\.pathname\.indexOf\('login'\) < 0\) _aurixPaintCardSkeleton\(\); \} catch \(_\) \{\}/.test(app));
ok('el total no cuenta desde 0: cifra real con fundido', !/_countUpCurrent = 0;/.test(fnSrc('countUpTotalValue')) && /_countUpCurrent = targetBase;\s*totalValueEl\.textContent = formatBase\(targetBase\);/.test(fnSrc('countUpTotalValue')));
ok('Intelligence: plan pendiente → espera neutra; la puerta Free intacta debajo', /if \(!hasFeature\('intelligence\.full'\) && _aurixPlanPending\(\)\)[^\n]*return _aurixIntelligencePendingHTML\(\);\s*if \(!hasFeature\('intelligence\.full'\)\) return _aurixIntelligencePreviewHTML\(\);/.test(fnSrc('renderIntelligenceTab')));
ok('la espera de Intelligence no dice nada del plan', /intel_pending/.test(fnSrc('_aurixIntelligencePendingHTML')) && !/premium|free/i.test(fnSrc('_aurixIntelligencePendingHTML').replace(/\/\/[^\n]*/g, '')));
ok('menú: con el plan pendiente el distintivo queda vacío y sin acción', /if \(!granted && _aurixPlanPending\(\)\) \{[\s\S]{0,260}badgeEl\.textContent = '';[\s\S]{0,120}removeAttribute\('data-premium-cta'\)/.test(fnSrc('_aurixRenderMenuIdentity')));
ok('Ajustes: igual', /if \(chip && !_aurixAccessGranted\(\) && _aurixPlanPending\(\)\) \{ chip\.setAttribute\('data-tier', 'pending'\); chip\.textContent = '';/.test(app));
ok('el HTML ya no nace diciendo «FREE»', /id="menuUserBadge" data-tier="pending"><\/span>/.test(html) && /id="settingsTierChip" data-tier="pending"><\/span>/.test(html));
ok('CSS: «pendiente» no se ve; «precios no cargados» y la Salud vacía ocultos durante el esqueleto', /\[data-tier="pending"\][^{]*\{ visibility: hidden; \}/.test(css) && /body\.aurix-skeleton \.update-indicator,\s*body\.aurix-skeleton #aurixSignal \{ visibility: hidden; \}/.test(css));

console.log('\n3 — sin celebraciones falsas:');
ok('lo que trae la cuenta al arrancar no es un «primer activo»', /assets = convertFromNewToFlat\(portfolioData\.assets[^\n]*\n[\s\S]{0,300}_aurixPrevAssetCount = Array\.isArray\(assets\) \? assets\.length : 0;/.test(app));
ok('…ni lo que llega al sincronizar', /assets = flat;\s*try \{ _aurixPrevAssetCount = Array\.isArray\(assets\) \? assets\.length : 0; \} catch/.test(app));
ok('añadir de verdad el primer activo sigue celebrándolo', /if \(wasEmpty && curLen >= 1 &&[\s\S]{0,160}_aurixShowToast\(t\('firstAssetToast'\)/.test(app));

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
