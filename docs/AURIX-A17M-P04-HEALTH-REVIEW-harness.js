'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-A17M-P04-HEALTH-REVIEW-harness — 17M · P04
// ═════════════════════════════════════════════════════════════════
// «Salud · Mejorable» junto a «Todo revisado» mezclaba dos cosas: el REPARTO de la cartera y los AVISOS
// pendientes; «Todo revisado» podía leerse como «hemos revisado todo tu riesgo». Textos de Marketing:
// «Reparto mejorable» y «Sin cambios pendientes de revisar». Y una sola unidad: el anillo dice «/100» y el
// nombre accesible decía «%». La lógica de la puntuación no se toca.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-A17M-P04 — reparto frente a avisos pendientes\n');

ok('avisos: «Sin cambios pendientes de revisar» / «Nothing pending review» (nunca «Todo revisado»)',
  /intel_now_reviewed:\s+'Sin cambios pendientes de revisar'/.test(app) && /intel_now_reviewed:\s+'Nothing pending review'/.test(app)
  && !/'Todo revisado'|'All reviewed'/.test(app));
ok('una sola unidad: el nombre accesible del anillo dice «de 100», como el «/100» visible',
  /intv16_health_aria: \(v, scope\) => `Salud: \$\{v\} de 100\. Esta cifra \$\{scope\}\.`/.test(app)
  && /intv16_health_aria: \(v, scope\) => `Health: \$\{v\} out of 100\. This figure \$\{scope\}\.`/.test(app) && !/intv16_health_aria[^\n]*%/.test(app));

// Panel: la palabra del reparto, del MISMO owner y la MISMA banda que Intelligence.
const DICT = { es: { intel_h_v_weak: 'Débil', intel_h_v_watch: 'A vigilar', intel_h_v_stable: 'Mejorable', intel_h_v_balanced: 'Equilibrada', intel_h_v_solid: 'Sólida', intel_h_v_excellent: 'Excelente',
  rep_v_weak: 'Concentración muy alta', rep_v_watch: 'Concentración alta', rep_v_stable: 'Concentración media', rep_v_balanced: 'Concentración baja', rep_v_solid: 'Concentración muy baja', rep_v_excellent: 'Concentración muy baja', rep_v_broad: 'Reparto amplio' } };
let chip = null;
try {
  const c = { String, Object, Number, Math, lang: 'es', t: k => DICT.es[k], _AURIX_FACT_MATERIAL: { concentrationPct: 25 } };
  vm.createContext(c);
  vm.runInContext(fnSrc('_aurixTopConcentrated') + '\n' + fnSrc('_aurixRepartoChip') + '\nthis.C = _aurixRepartoChip;', c);
  chip = c.C;
} catch (e) { chip = null; }
// RE-DECIDIDO (cierre 17M, 30-12, orden de Rubén + Marketing punto 7): el índice es UN eje (HHI de los pesos
// invertidos), así que el Panel lo nombra por nivel de concentración, de muy alta a muy baja, sin juicios.
ok('Panel: «Mejorable» (banda 40–60) sin inversión ≥ 25 % ⇒ «Concentración media»', !!chip && chip({ label: 'Mejorable', topInvPct: 20 }) === 'Concentración media');
ok('Panel: cada palabra del vocabulario canónico tiene su nivel (sin posición por encima del 25 %)',
  !!chip && chip({ label: 'Equilibrada', topInvPct: 12 }) === 'Concentración baja' && chip({ label: 'Sólida', topInvPct: 9 }) === 'Concentración muy baja' && chip({ label: 'Débil' }) === 'Concentración muy alta' && chip({ label: 'A vigilar' }) === 'Concentración alta');
// REVIEW (cierre) · 38 % + 19 × 3,26 % ⇒ anillo 60 (banda alta), pero la mayor inversión supera el umbral
// certificado: nunca «baja» junto a un «X concentra el 38 %» de Intelligence.
// REVIEW (4.ª pasada) · y con una inversión ≥ 25 % Intelligence dice «Concentración elevada» (etiqueta de Salud,
// mismo dato y umbral): el Panel dice «alta», también en la banda media.
// 5.ª pasada · en las bandas ≥ 60 Salud dice «repartidas, sin una posición dominante»: con esa posición se
// nombra la amplitud («Reparto amplio»); sin el dato, nunca «alta».
ok('REVIEW · banda media con una inversión ≥ 25 % ⇒ «Concentración alta» (como «Concentración elevada» de Salud)',
  !!chip && chip({ label: 'Mejorable', topInvPct: 30 }) === 'Concentración alta');
// JUICIO ÚNICO (30-12) · la Salud ya no dice «sin una posición dominante» con una ≥ 25 %: las tres superficies
// dicen concentración. «Reparto amplio» queda sólo para la banda alta SIN el dato.
ok('juicio único · banda ≥ 60 con una inversión ≥ 25 % ⇒ «Concentración alta» (como titular y Salud)',
  !!chip && chip({ label: 'Equilibrada', topInvPct: 38 }) === 'Concentración alta' && chip({ label: 'Sólida', topInvPct: 25 }) === 'Concentración alta');
ok('REVIEW · sin el dato de la mayor inversión nunca se afirma «alta»',
  !!chip && chip({ label: 'Mejorable' }) === 'Concentración media' && chip({ label: 'Equilibrada' }) === 'Reparto amplio');
// 3.ª pasada (Marketing) · mismo criterio de umbral que el hecho «X concentra el N %» (peso redondeado a entero)
// y `null` no es 0.
// JUICIO ÚNICO (30-12) · un solo criterio con el hecho «X concentra el N %», ahora los dos sobre el valor EXACTO:
// 24,7 % no es concentración en ninguna superficie (Factores enseña «24,7 %» y el hecho no dispara).
ok('frontera con criterio exacto: 24,7 % ⇒ «baja»/«media»; 25 % ⇒ «alta», igual que el hecho',
  !!chip && chip({ label: 'Equilibrada', topInvPct: 24.7 }) === 'Concentración baja' && chip({ label: 'Mejorable', topInvPct: 24.7 }) === 'Concentración media'
  && chip({ label: 'Equilibrada', topInvPct: 25 }) === 'Concentración alta' && chip({ label: 'Mejorable', topInvPct: 25 }) === 'Concentración alta');
ok('Marketing 3.ª · topInvPct null ⇒ sin el dato: «Reparto amplio» (banda alta) / «Concentración media» (media), nunca «baja»',
  !!chip && chip({ label: 'Equilibrada', topInvPct: null }) === 'Reparto amplio' && chip({ label: 'Sólida', topInvPct: null }) === 'Reparto amplio' && chip({ label: 'Mejorable', topInvPct: null }) === 'Concentración media');
ok('Panel: un hecho que ya es una frase («Dos inversiones», «Todo en liquidez») va solo, sin prefijo', !!chip && chip({ label: 'Dos inversiones' }) === 'Dos inversiones');
ok('el chip del Panel usa ese owner (y sigue leyendo `_intccHealthScore`)',
  /\? _aurixRepartoChip\(h2\)/.test(app) && /h2 = \(typeof _intccHealthScore === 'function'\) \? _intccHealthScore\(snap\) : null;/.test(app));
ok('ES y EN declaran las seis formas', ['weak', 'watch', 'stable', 'balanced', 'solid', 'excellent'].every(k => (app.match(new RegExp('rep_v_' + k + ':', 'g')) || []).length === 2)
  && /rep_v_stable:\s+'Moderate concentration'/.test(app));
// Marketing, 30-12: las dos bandas bajas dicen la CONCENTRACIÓN, no «débil» ni «a vigilar». Sólo cambia el
// texto: umbrales, puntuación y la palabra de Salud del motor (intel_h_v_*) no se tocan.
ok('Marketing (punto 7) · «Concentración muy alta / alta / media / baja / muy baja» en ES y EN',
  /rep_v_weak:\s+'Concentración muy alta'/.test(app) && /rep_v_watch:\s+'Concentración alta'/.test(app) && /rep_v_stable:\s+'Concentración media'/.test(app)
  && /rep_v_balanced:\s+'Concentración baja'/.test(app) && /rep_v_solid:\s+'Concentración muy baja'/.test(app)
  && /rep_v_weak:\s+'Very high concentration'/.test(app) && /rep_v_balanced:\s+'Low concentration'/.test(app) && /rep_v_solid:\s+'Very low concentration'/.test(app)
  && !/rep_v_(?!broad)\w+:\s+'Reparto /.test(app));

// Cierre 17M · ninguna forma del Panel juzga («mejorable», «equilibrado», «sólido», «excelente»): todas dicen nivel.
ok('cierre · el chip explica el dato que lo determina, nombrando su universo (sin liquidez), en título y lector',
  /function _aurixRepartoWhy\(h2\)/.test(app) && /t\('rep_why_eff'\)\(n, String\(Math\.round\(e\)\)\)/.test(app) && /t\('rep_why_one'\)/.test(app)
  && /rep_why_eff:\s+\(n, e\) => `Sin contar la liquidez/.test(app) && /rep_why_one:\s+'Sin contar la liquidez/.test(app)
  && /msgEl\.title = why \? state \+ ' · ' \+ why : state;/.test(app) && /id="aurixSignalWhy"/.test(require('fs').readFileSync(require('path').join(root, 'index.html'), 'utf8')));
ok('REVIEW · el «por qué» se vacía al empezar cada pintado (no arrastra el de otra cuenta o estado)',
  /if \(_w\) _w\.textContent = '';/.test(fnSrc('renderAurixSignal')));
ok('cierre · sólo texto: la puntuación expone positions/effectiveN del MISMO run, sin bandas ni pesos nuevos',
  /positions: Number\.isFinite\(h\.positions\) \? h\.positions : null,/.test(app) && /out\.state = out\.ring < _AURIX_INTEL_HEALTH_BANDS\.few \? 'weight_in_few'/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
