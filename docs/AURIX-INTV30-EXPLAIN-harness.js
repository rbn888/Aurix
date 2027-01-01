'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTV30-EXPLAIN-harness — «qué pasa · por qué importa · qué revisar» (30-12, textos de Marketing)
// ═════════════════════════════════════════════════════════════════
// Orden de Rubén: «que cada análisis explique qué sucede, por qué importa y qué merece revisar el usuario, con
// rigor y sin contradicciones». Reglas (revisión financiera previa): ninguna cifra nueva (el −10 % sale de
// «¿Y si…?» con su redondeo), «qué revisar» es una comprobación y nunca un consejo, y sin dato no hay frase.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) return null; return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTV30-EXPLAIN — por qué importa y qué revisar\n');

const KEYS = ['intv30_h_why', 'intv30_h_review', 'intv30_t3_why', 'intv30_t3_review', 'intv30_liq_why', 'intv30_liq_review', 'intv30_today_review',
  'intv30_drv_why', 'intv30_drv_review', 'intv30_evo_why', 'intv30_evo_review', 'intv30_ax_conc', 'intv30_ax_breadth', 'intv30_ax_liq', 'intv30_ax_stab', 'intv30_ax_growth'];
ok('los textos existen en ES y EN', KEYS.every(k => (app.match(new RegExp('\\b' + k + ':', 'g')) || []).length === 2), KEYS.filter(k => (app.match(new RegExp('\\b' + k + ':', 'g')) || []).length !== 2).join(','));
ok('textos de Marketing (ES)', /intv30_h_why: \(n, p\) => `Si \$\{n\} bajara un 10\\u202f% y lo demás no se moviera, toda tu cartera bajaría un \$\{p\}\.`/.test(app)
  && /intv30_t3_why: 'Si todo subiera o bajara el mismo porcentaje, estas tres moverían tu cartera más que todas tus otras inversiones juntas\.'/.test(app)
  && /intv30_liq_review: 'Comprueba si entró dinero, si vendiste una inversión o si bajó el valor de lo invertido\.'/.test(app)
  && /intv30_drv_review: 'Prueba otros escenarios en ¿Y si…\?'/.test(app));
ok('ningún «qué revisar» es un consejo (sin compra, vende, deberías, recomendamos)',
  !KEYS.some(k => new RegExp(k + ":[^\\n]*(compra|vende|deberías|recomend|should|buy|sell|recommend)", 'i').test(app)));
ok('la cifra del −10 % sale de «¿Y si…?» (`_intv21Scenarios`, top1/top3) con su formato', /function _intv30Scenario\(id\)[\s\S]{0,300}_intv21Scenarios\(W\)/.test(app)
  && /_intv4T\('intv30_h_why', sc\.names\[0\], _intv21Pct\(Math\.abs\(sc\.impact\), 1\)\)/.test(app) && /_intv4T\('intv30_drv_why', _intv21Pct\(Math\.abs\(sc\.impact\), 1\)\)/.test(app));
ok('Salud: sólo con el juicio de concentración y UNA inversión nombrada', /if \(typeof _aurixTopConcentrated !== 'function' \|\| _aurixTopConcentrated\(score\) !== true\) return '';/.test(fnSrc('_intv30HealthHtml') || '') && /if \(!r\.single\) return '';/.test(fnSrc('_intv30HealthHtml') || ''));
ok('Factores: sólo si las tres del escenario son LAS MISMAS de la lista', /sc\.names\.join\('\|'\) !== items\.slice\(0, 3\)\.map\(x => x\.name\)\.join\('\|'\)/.test(app));
ok('Lo que importa hoy: «tu cantidad no ha cambiado» sólo con el importe del día (exige cero operaciones recientes)', /\(it\.moneyText && it\.assetName\) \? `<p class="intv30-review intv944-money"/.test(app));
ok('Liquidez: la explicación sólo cuando su peso SUBE', (app.match(/hint: (lq|dir) === 'up' \? _intv4T\('intv30_liq_why'\)/g) || []).length === 2);
ok('Tu evolución: sólo si la mayor cambió, con las mismas filas y la base de toda la cartera', /if \(!tb \|\| !ta \|\| tb\.id === ta\.id\) return '';/.test(fnSrc('_intv30EvoTopHtml') || '') && /tb\.v \/ wb\.tot \* 100/.test(fnSrc('_intv30EvoTopHtml') || ''));
ok('Radar: describe qué mide el eje (su base), nunca un valor', /concentration: 'intv30_ax_conc', breadth: 'intv30_ax_breadth', diversification: 'intv30_ax_breadth'/.test(app)
  && /intv30_ax_conc: 'Concentración: cuánto pesa tu mayor inversión en toda tu cartera, liquidez incluida\.'/.test(app)
  && /intv30_ax_breadth: 'Amplitud: a cuántas categorías del mismo peso equivale tu reparto\.'/.test(app));   // REVIEW: categorías efectivas
// Marketing A100-01 · los cinco ejes explican su base; Estabilidad y Crecimiento, sin flujos (el índice neutraliza
// aportaciones y retiradas) y Crecimiento «desde que lo registraste», nunca como si Aurix tuviera el dinero.
ok('Radar: los cinco ejes tienen su línea, sin valorar', /liquidity: 'intv30_ax_liq', stability: 'intv30_ax_stab', growth: 'intv30_ax_growth'/.test(app)
  && /intv30_ax_stab: 'Estabilidad: [^']*sin contar aportaciones ni retiradas\.'/.test(app)
  && /intv30_ax_growth: 'Crecimiento: la rentabilidad de lo invertido desde que lo registraste en Aurix, sin contar aportaciones ni retiradas\.'/.test(app)
  && !/intv30_ax_(liq|stab|growth): '[^']*\b(buen[oa]?|mal[oa]?|bien|deberías|recomend)\b/i.test(app));
ok('REVIEW · titular: «más que todas tus otras inversiones juntas» (nunca «las demás», que incluiría la liquidez)', /intv30_t3_why: '[^']*todas tus otras inversiones juntas\.'/.test(app));
ok('Marketing · evolución con fecha a los dos lados, sin «ahora» ni «hace N días»', /intv30_evo_why: \(n, x, d, y, d0\) => `\$\{n\} pesaba el \$\{x\} de toda tu cartera el \$\{d\}, frente al \$\{y\} el \$\{d0\}\.`/.test(app) && !/pesa ahora el/.test(app));
ok('REVIEW · Salud: ni con fondo ni pidiendo comprobar lo ya contestado', /if \(score && score\.fundLimited\) return '';/.test(fnSrc('_intv30HealthHtml') || '') && /answered \? '' : _intv4T\('intv30_h_review'\)/.test(fnSrc('_intv30HealthHtml') || ''));
ok('REVIEW · Hoy: la comprobación caduca con el importe del día', /<p class="intv30-review intv944-money"\$\{Number\.isFinite\(it\.moneyUntil\)/.test(app));
ok('REVIEW · «tu cantidad no ha cambiado» y el importe del día callan si el activo o una operación se editó en la ventana',
  /if \(Number\(row\.a\.updatedAt\) > now - win \|\| txs\.some\(t => t && Number\(t\.editedAt\) > now - win\)\) return '';/.test(app));
// Comportamiento de la Salud (vm): concentrada + una ⇒ frase; dos nombradas o sin concentración ⇒ nada.
{ const c = { Math, Number, String, Array, _intccEsc: x => String(x), _intv21Pct: (v, d) => v.toFixed(d).replace('.', ',') + ' %',
    _intv4T: (k, ...a) => k + '(' + a.join('|') + ')', _aurixTopConcentrated: s => s.topInvPct >= 25,
    _intccHealthReading: (s) => ({ single: s.single }), _aurixIntelContext: () => ({ fields: {} }), _intv21Weights: () => ({}), _intv21Scenarios: () => [{ id: 'top1', names: ['Microsoft'], impact: -2.87 }] };
  vm.createContext(c); vm.runInContext(fnSrc('_intv30Scenario') + '\n' + fnSrc('_intv30Lines') + '\n' + fnSrc('_intv30HealthHtml') + '\nthis.H = _intv30HealthHtml;', c);
  const h = c.H({ topInvPct: 31, single: true }, null);
  ok('Salud: «Si Microsoft bajara un 10 %… bajaría un 2,9 %» + «Comprueba si ese peso…»', /intv30_h_why\(Microsoft\|2,9 %\)/.test(h) && /intv30_h_review/.test(h), h);
  ok('Salud: con dos nombradas, sin frase', c.H({ topInvPct: 31, single: false }, null) === '');
  ok('Salud: sin concentración, sin frase', c.H({ topInvPct: 20, single: true }, null) === ''); }

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
