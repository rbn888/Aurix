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
  rep_v_weak: 'Reparto muy concentrado', rep_v_watch: 'Reparto concentrado', rep_v_stable: 'Reparto mejorable', rep_v_balanced: 'Reparto equilibrado', rep_v_solid: 'Reparto sólido', rep_v_excellent: 'Reparto excelente' } };
let chip = null;
try {
  const c = { String, Object, lang: 'es', t: k => DICT.es[k] };
  vm.createContext(c);
  vm.runInContext(fnSrc('_aurixRepartoChip') + '\nthis.C = _aurixRepartoChip;', c);
  chip = c.C;
} catch (e) { chip = null; }
ok('Panel: «Mejorable» ⇒ «Reparto mejorable» (texto de Marketing)', !!chip && chip({ label: 'Mejorable' }) === 'Reparto mejorable');
ok('Panel: cada palabra del vocabulario canónico tiene su forma «Reparto …», en masculino',
  !!chip && chip({ label: 'Equilibrada' }) === 'Reparto equilibrado' && chip({ label: 'Sólida' }) === 'Reparto sólido' && chip({ label: 'Débil' }) === 'Reparto muy concentrado');
ok('Panel: un hecho que ya es una frase («Dos inversiones», «Todo en liquidez») va solo, sin prefijo', !!chip && chip({ label: 'Dos inversiones' }) === 'Dos inversiones');
ok('el chip del Panel usa ese owner (y sigue leyendo `_intccHealthScore`)',
  /\? _aurixRepartoChip\(h2\)/.test(app) && /h2 = \(typeof _intccHealthScore === 'function'\) \? _intccHealthScore\(snap\) : null;/.test(app));
ok('ES y EN declaran las seis formas', ['weak', 'watch', 'stable', 'balanced', 'solid', 'excellent'].every(k => (app.match(new RegExp('rep_v_' + k + ':', 'g')) || []).length === 2)
  && /rep_v_stable:\s+'Breakdown could improve'/.test(app));
// Marketing, 30-12: las dos bandas bajas dicen la CONCENTRACIÓN, no «débil» ni «a vigilar». Sólo cambia el
// texto: umbrales, puntuación y la palabra de Salud del motor (intel_h_v_*) no se tocan.
ok('Marketing 30-12 · «Reparto muy concentrado» y «Reparto concentrado» (ES/EN)',
  /rep_v_weak:\s+'Reparto muy concentrado'/.test(app) && /rep_v_watch:\s+'Reparto concentrado'/.test(app)
  && /rep_v_weak:\s+'Very concentrated breakdown'/.test(app) && /rep_v_watch:\s+'Concentrated breakdown'/.test(app)
  && !/'Reparto débil'|'Reparto a vigilar'|'Breakdown is weak'|'Breakdown worth watching'/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
