'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-CONCENTRATION-OWNER-harness — UN juicio de «concentración» para toda la app (30-12)
// ═════════════════════════════════════════════════════════════════
// El titular de Intelligence juzgaba con el peso sobre la cartera CON liquidez; la Salud, con el peso exacto
// sobre lo INVERTIDO; y en la banda alta la Salud decía «sin una posición dominante» aunque una pesara el 38 %.
// Un owner, `_aurixTopConcentrated(score)`: universo = lo invertido (el de Salud V3, no se mueve con el
// efectivo), criterio = la mayor inversión ≥ `_AURIX_FACT_MATERIAL.concentrationPct` comparada sobre la cifra
// que se ENSEÑA (redondeada a entero). El hecho «X concentra el N %» (sobre el total, redondeado) nunca puede
// disparar sin él: el peso sobre lo invertido es ≥ que sobre el total. Titular, Salud y Panel leen el mismo.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) return null; return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-CONCENTRATION-OWNER — un solo juicio de concentración\n');

const own = fnSrc('_aurixTopConcentrated');
ok('existe el owner único `_aurixTopConcentrated`', !!own);
let C = null, R = null;
if (own) {
  const c = { Math, Number, _AURIX_FACT_MATERIAL: { concentrationPct: 25 }, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_AI_LABEL: { DOMINANT_POSITION: 'dom', CONCENTRATED: 'conc' },
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k };
  vm.createContext(c);
  vm.runInContext(own + '\n' + fnSrc('_intccHealthReading') + '\nthis.C = _aurixTopConcentrated; this.R = _intccHealthReading;', c);
  C = c.C; R = c.R;
}
ok('criterio sobre la cifra enseñada: 24,4 % ⇒ no; 24,5 % ⇒ sí (se ve «25 %»); 38 % ⇒ sí', !!C && C({ topInvPct: 24.4 }) === false && C({ topInvPct: 24.5 }) === true && C({ topInvPct: 38 }) === true);
ok('sin el dato no se inventa (null, no 0): cae a la etiqueta del modelo si existe', !!C && C({ topInvPct: null }) === null && C(null) === null);
ok('Salud · banda alta con una inversión del 38 %: NUNCA «sin una posición dominante»',
  !!R && R({ band: 'weight_spread', topInvPct: 38 }).read === 'intv19_h_read_spread_top(38)' && R({ band: 'weight_spread', topInvPct: 38 }).tags[0] === 'intv19_h_tag_conc');
ok('Salud · banda alta sin posición ≥ 25 %: la lectura de siempre', !!R && R({ band: 'weight_spread', topInvPct: 12 }).read === 'intv19_h_read_spread' && R({ band: 'weight_spread', topInvPct: 12 }).tags[0] === 'intv19_h_tag_balanced');
ok('Salud · banda media en la frontera 24,5–25: «Concentración elevada» como el hecho redondeado', !!R && R({ band: 'weight_uneven', topInvPct: 24.6 }).tags[0] === 'intv19_h_tag_conc' && R({ band: 'weight_uneven', topInvPct: 24.4 }).tags[0] === 'intv19_h_tag_improve');
// REVIEW · la banda media con concentración dice de dónde sale: el peso y su base («de lo invertido»).
ok('Salud · banda media con una inversión del 30 % de lo invertido: la lectura da el peso y su base', !!R && R({ band: 'weight_uneven', topInvPct: 30 }).read === 'intv19_h_read_uneven_top(30)' && R({ band: 'weight_uneven', topInvPct: 20 }).read === 'intv19_h_read_uneven');
ok('Salud lee el owner (no su propia comparación)', /_aurixTopConcentrated\(score\)/.test(fnSrc('_intccHealthReading') || '') && !/score\.topInvPct >=/.test(fnSrc('_intccHealthReading') || ''));
ok('titular (etiqueta de concentración) lee el owner, no el peso sobre la cartera con liquidez',
  /_aurixTopConcentrated\(ctx\.score\)/.test(fnSrc('_intv21HeroTags') || '') && !/top1 >= 25/.test(fnSrc('_intv21HeroTags') || ''));
ok('Panel (chip) lee el owner', /_aurixTopConcentrated\(h2\)/.test(fnSrc('_aurixRepartoChip') || ''));
ok('ES/EN de la lectura nueva con el peso', /intv19_h_read_spread_top: p => `Tus inversiones están repartidas, pero la mayor pesa el \$\{p\}\\u202f% de lo invertido\.`/.test(app)
  && /intv19_h_read_spread_top: p => `Your investments are spread, but the largest is \$\{p\}% of what you've invested\.`/.test(app)
  && /intv19_h_read_uneven_top: p => `Tus inversiones aún dependen de algunas posiciones principales: la mayor pesa el \$\{p\}\\u202f% de lo invertido\.`/.test(app)
  && /intv19_h_read_uneven_top: p => `Your investments still lean on a few main positions: the largest is \$\{p\}% of what you've invested\.`/.test(app));
ok('sin umbral nuevo: el owner usa `_AURIX_FACT_MATERIAL.concentrationPct` (respaldo 25, el que ya tenía Salud)', !!own && /_AURIX_FACT_MATERIAL\.concentrationPct/.test(own) && (own.match(/\b\d{2}\b/g) || []).every(n => n === '25'));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
