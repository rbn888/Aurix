'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-V941-COHERENCE-harness — v941 · una cifra por hecho y un hecho en vez de un veredicto
// ═════════════════════════════════════════════════════════════════
// 1. «¿Y si…?» publica el peso con la MISMA etiqueta que Factores («29 %», no «28,7 %»).
// 2. El estado de atención titula con el hecho estructural, no con «Tu patrimonio requiere atención».
// 3. Una cuenta sólo con liquidez: «Toda tu cartera está en liquidez» y Salud sin «Concentración elevada».
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-V941-COHERENCE\n');

const pct = (v, d) => Number(v).toFixed(d || 0) + ' %';
function ctxWith(extra) {
  const c = Object.assign({ Math, Number, String, lang: 'es',
    _intv21Pct: pct,
    _aurixPctLabel: v => Math.round(v) + ' %',
    _intv4T: (k, ...a) => a.length ? k + '(' + a.join('|') + ')' : k }, extra || {});
  vm.createContext(c); return c;
}

// 1 · peso en «¿Y si…?»
{
  const c = ctxWith({ _intv6InvestedDrivers: () => ({ items: [{ name: 'Microsoft', pctLabel: '29 %' }], pctLabel: null, pct: 69 }) });
  vm.runInContext(fnSrc('_intv9WeightLabel') + '\nthis.W = _intv9WeightLabel;', c);
  const card = {};
  ok('top1: la etiqueta de Factores (29 %), no la de un decimal (28,7 %)', c.W(card, 'top1', 'Microsoft', 0.287) === '29 %');
  ok('top3 sin modo decimal: mismo redondeo que Factores (69 %)', c.W(card, 'top3', 'Tres mayores', 0.687) === '69 %');
  ok('clase: mismo redondeo que la portada (51 %)', c.W(card, 'class', 'Acciones', 0.507) === '51 %');
  const c2 = ctxWith({ _intv6InvestedDrivers: () => ({ items: [{ name: 'Microsoft', pctLabel: '28.7 %' }], pctLabel: '68.7 %', pct: 69 }) });
  vm.runInContext(fnSrc('_intv9WeightLabel') + '\nthis.W = _intv9WeightLabel;', c2);
  ok('si Factores pasó a un decimal para sumar, aquí también', c2.W({}, 'top1', 'Microsoft', 0.287) === '28.7 %' && c2.W({}, 'top3', 'x', 0.687) === '68.7 %');
  let calls = 0; const c3 = ctxWith({ _intv6InvestedDrivers: () => { calls++; return null; } });
  vm.runInContext(fnSrc('_intv9WeightLabel') + '\nthis.W = _intv9WeightLabel;', c3);
  const k3 = {}; c3.W(k3, 'top1', 'A', 0.4); c3.W(k3, 'top1', 'A', 0.4);
  ok('los factores se leen UNA vez por card (la barra repinta en cada movimiento)', calls === 1);
}

// 2 · titular de atención
{
  const c = ctxWith({ _intv872StructureTitle: () => 'Bitcoin reúne el 40 % de tu cartera' });
  vm.runInContext(fnSrc('_intv941AttentionTitle') + '\nthis.A = _intv941AttentionTitle;', c);
  ok('atención: titula con el hecho estructural', c.A() === 'Bitcoin reúne el 40 % de tu cartera');
  const c2 = ctxWith({ _intv872StructureTitle: () => '' });
  vm.runInContext(fnSrc('_intv941AttentionTitle') + '\nthis.A = _intv941AttentionTitle;', c2);
  ok('sin pesos certificados: la frase de siempre (no se inventa un hecho)', c2.A() === 'intcc_read_attention');
  ok('los dos caminos del estado de atención usan el hecho', (app.match(/_intv941AttentionTitle\(\) : _intv4T\('intcc_read_attention'\)\)/g) || []).length === 2);
}

// 3 · cuenta sólo con liquidez
{
  const c = ctxWith({ _aurixAssessValuationCompleteness: () => ({ complete: true }), _intv6Universe: () => ({ invested: [], liquidity: { w: 1 } }) });
  vm.runInContext(fnSrc('_intv872StructureTitle') + '\nthis.S = _intv872StructureTitle;', c);
  ok('100 % liquidez: «Toda tu cartera está en liquidez»', c.S() === 'intv941_h_allcash');
  const c2 = ctxWith({ _aurixAssessValuationCompleteness: () => ({ complete: true }), _intv6Universe: () => ({ invested: [{ name: 'Bitcoin', w: 0.4 }], liquidity: { w: 0.6 } }) });
  vm.runInContext(fnSrc('_intv872StructureTitle') + '\nthis.S = _intv872StructureTitle;', c2);
  ok('60 % liquidez + una inversión: el porcentaje de siempre', /^intv6_h_liquidity\(60 %\)$/.test(c2.S()), c2.S());
  // RE-DECIDIDO (Salud V3, 23-12): «sólo liquidez» ya no es una variante de `single_position`
  // detectada al leer: es el estado PROPIO `no_investments` del motor (ver AURIX-INTEL-HEALTH-V3).
  const H = ctxWith({ _AURIX_AI_AVAIL: { AVAILABLE: 'a' }, _AURIX_AI_LABEL: { DOMINANT_POSITION: 'd', CONCENTRATED: 'c' } });
  vm.runInContext(fnSrc('_aurixTopConcentrated') + '\n' + fnSrc('_intccHealthReading') + '\nthis.R = _intccHealthReading;', H);
  const r = H.R({ band: 'no_investments' }, null);
  ok('Salud sobre efectivo: «Aún no hay inversiones que repartir», sin «Concentración elevada»', r.read === 'intv941_h_read_allcash' && r.tags.length === 0, JSON.stringify(r));
  ok('una sola INVERSIÓN sigue siendo concentración', H.R({ band: 'single_position' }, null).read === 'intv19_h_read_single');
  ok('con un fondo, ni juicio ni «Concentración elevada»', (function(){ const x = H.R({ band: 'single_position', fundLimited: true }, null); return x.read === 'intv943_h_read_fund' && x.tags.length === 0; })());
  ok('ES y EN declaran los textos nuevos', /intv941_h_allcash:\s+'Toda tu cartera/.test(app) && /intv941_h_allcash:\s+'All of your portfolio/.test(app)
    && /intv941_h_read_allcash: 'Aún no hay/.test(app) && /intv941_h_read_allcash: 'No investments/.test(app));
}

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
