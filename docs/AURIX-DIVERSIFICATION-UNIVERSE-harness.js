'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-DIVERSIFICATION-UNIVERSE-harness — el reparto se mide sobre LO INVERTIDO (30-12)
// ═════════════════════════════════════════════════════════════════
// `_aurixEffectiveDiversification` contaba la liquidez como una posición: «14 posiciones» aquí frente a «13
// inversiones» en el Panel y la Salud, y una cuenta de efectivo grande pasaba por posición dominante. Ahora: mismo
// universo que Salud V3; la valoración se sigue comprobando sobre TODO (una stablecoin sin precio bloquea); todo en
// liquidez es un resultado valorado y distinguible; y el cambio de método NO se anuncia como cambio en la cartera.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) return null; return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-DIVERSIFICATION-UNIVERSE — el reparto sobre lo invertido\n');

const ST = { AVAILABLE: 'available', UNAVAILABLE_SOURCE: 'unavailable_source', LOW_CONFIDENCE: 'low_confidence' };
function div(list) {
  const c = { Math, Number, Array, _AURIX_FACT_STATUS: ST, investableAssets: () => list, assetValueUSD: a => a.v,
    _aurixUsableQuantity: q => q, _intv6IsLiquidity: a => a.type === 'cash' || a.stable === true };
  vm.createContext(c);
  let src = fnSrc('_aurixEffectiveDiversification'); const lq = fnSrc('_aurixIsLiquidityAsset');
  vm.runInContext("var _AURIX_DIV_UNIVERSE_V = 'invested_1';\n" + (lq || '') + '\n' + src + '\nthis.D = _aurixEffectiveDiversification;', c);
  return c.D();
}
{ const d = div([{ type: 'cash', v: 60, qty: 1 }, { type: 'stock', v: 10, qty: 1 }, { type: 'stock', v: 10, qty: 1 }, { type: 'stock', v: 10, qty: 1 }, { type: 'crypto', v: 10, qty: 1 }]);
  ok('efectivo 60 % + 4 inversiones de 10: 4 inversiones, equivalen a 4, la mayor el 25 % de lo invertido (antes 5 posiciones y la mayor el 60 %)',
    d.status === 'available' && d.positions === 4 && d.effectiveN === 4 && d.topWeightPct === 25, JSON.stringify(d));
  ok('declara su base: lo invertido', d.denominator === 'invested_value_usd' && d.universe === 'invested_1', JSON.stringify(d)); }
{ const d = div([{ type: 'crypto', v: 100, qty: 1, stable: true }, { type: 'stock', v: 50, qty: 1 }]);
  ok('una stablecoin es liquidez: no cuenta como inversión', d.positions === 1 && d.topWeightPct === 100, JSON.stringify(d)); }
{ const d = div([{ type: 'crypto', v: NaN, qty: 1, stable: true }, { type: 'stock', v: 50, qty: 1 }]);
  ok('una stablecoin SIN precio sigue bloqueando (nunca un denominador parcial)', d.status === 'low_confidence' && d.reason === 'unvalued_position', JSON.stringify(d)); }
{ const d = div([{ type: 'cash', v: 100, qty: 1 }]);
  ok('todo en liquidez: resultado valorado y distinguible (no un fallo de cobertura)', d.allLiquidity === true && d.reason === 'no_investments', JSON.stringify(d)); }
ok('Salud trata «todo en liquidez» como valorado (sigue a no_investments, no a coverage_limited)',
  /const divOk = !!\(div && \(div\.status === _AURIX_FACT_STATUS\.AVAILABLE \|\| div\.allLiquidity === true\)\);/.test(app));
ok('concOnInvestment compara con el peso sobre lo invertido', /Math\.abs\(conc\.topWeightPct - mix\.topInvPct\) < 0\.05/.test(app));
ok('un solo predicado de liquidez también en el snapshot', /const _liq = \(typeof _aurixIsLiquidityAsset === 'function'\) \? _aurixIsLiquidityAsset\(a\)/.test(app) && /if \(a && !_liq && v > topInvUsd\)/.test(app));
ok('pregunta y descubrimientos juzgan con el juicio único sobre lo invertido', (app.match(/_aurixTopConcentrated\(\{ topInvPct: c\.topWeightPctRaw \}\) === true/g) || []).length >= 2);
ok('textos: «inversiones» y la base «de lo invertido / tu dinero invertido», nunca «posiciones» ni «diversificación efectiva»',
  /intel_d_apparent:\s+\(n, eff\) => `Tienes \$\{n\} inversiones, pero por su peso es como si tuvieras unas \$\{eff\}\.`/.test(app) && /intv5_eff_desc: \(n, eff\) => `Tienes \$\{n\} inversiones, pero por su peso/.test(app)
  && /intel_d_conc_rising:\s+pct => `Tu mayor inversión ya pesa el \$\{pct\}\\u202f% de lo invertido: una cuarta parte o más\.`/.test(app) && !/intv4_(f|w)_eff:[^\n]*diversificación efectiva/.test(app));

// Marketing (30-12) · una sola frase de número equivalente: E entero y sin contraste (E ≥ N) no sale.
{ const c = { Math, Number, String, _intv4T: (k, ...a) => k + '(' + a.join('|') + ')' };
  vm.createContext(c); vm.runInContext(fnSrc('_aurixEffText') + '\nthis.E = _aurixEffText;', c);
  ok('número equivalente: 7 inversiones y 2,34 ⇒ «unas 2» (entero)', c.E('intel_d_apparent', { positions: 7, effectiveN: 2.34 }) === 'intel_d_apparent(7|2)');
  ok('sin contraste no sale: 5 inversiones y 4,6 (≈ 5) ⇒ nada', c.E('intel_d_apparent', { positions: 5, effectiveN: 4.6 }) === '' && c.E('intv4_f_eff', { positions: 1, effectiveN: 1 }) === ''); }
ok('las cuatro superficies usan el mismo owner', (app.match(/_aurixEffText\('(intv4_f_eff|intv4_w_eff|intel_d_apparent|intv5_eff_desc)'/g) || []).length === 4);
// «Tu evolución» · el Reparto histórico también sobre lo invertido (30-12).
ok('Tu evolución: el Reparto excluye la liquidez de cada observación (mismo universo que hoy)',
  /const inv = w\.pos\.filter\(p => !\(typeof _intv6IsLiquidity === 'function' && _intv6IsLiquidity\(p\.a\)\)\);\s+const invTot = inv\.reduce/.test(fnSrc('_intv21EvoSeries'))
  && /intv22_note_effective: 'Equivale a tener ese número de inversiones con el mismo peso, sin contar la liquidez\./.test(app));
// Memoria: el cambio de método no se anuncia como cambio en la cartera.
{ const mem = fnSrc('_aurixIntelMemory');
  const c = { Math, Number, Map, Set, Array, Object, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_INTEL_STALE_MS: 45 * 864e5, _AURIX_INTEL_MEM_MAX_ENTRIES: 50,
    _AURIX_AI_DIM: { DIVERSIFICATION: 'div' }, _AURIX_AI_LABEL: { INCREASING: 'inc', DECREASING: 'dec' }, _aurixIntelCoverageRank: () => 2 };
  vm.createContext(c); vm.runInContext("var _AURIX_DIV_UNIVERSE_V = 'invested_1';\n" + mem + '\nthis.M = _aurixIntelMemory;', c);
  const ins = [{ id: 'ai_concentration_top_position', dimension: 'conc', availability: 'available', semanticLabel: 'concentrated', coverage: 'sufficient' }];
  const old = { seen: [{ id: 'ai_concentration_top_position', label: 'dominant_position', coverage: 'sufficient', firstSeenAt: 1, lastSeenAt: 2, observations: 9 }] };
  const a = c.M(ins, null, old, 3);
  ok('registro del universo anterior: NO se anuncia «ha cambiado» (y se conservan primera observación y recuento)',
    a.changeCount === 0 && a.seen[0].firstSeenAt === 1 && a.seen[0].observations === 10, JSON.stringify(a.changesSinceLastObservation));
  const b = c.M(ins, null, Object.assign({ universeV: 'invested_1' }, old), 3);
  ok('mismo universo: un cambio REAL de lectura sí se anuncia', b.changeCount === 1 && b.changesSinceLastObservation[0].kind === 'reading_changed', JSON.stringify(b.changesSinceLastObservation)); }
ok('el registro guardado sella el universo', /universeV: \(typeof _AURIX_DIV_UNIVERSE_V !== 'undefined'\) \? _AURIX_DIV_UNIVERSE_V : 'invested_1',/.test(app));
// REVIEW · ninguna línea base del método anterior sobrevive (degradada o no observada) para volver como «ha cambiado».
{ const mem = fnSrc('_aurixIntelMemory');
  const c = { Math, Number, Map, Set, Array, Object, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_INTEL_STALE_MS: 45 * 864e5, _AURIX_INTEL_MEM_MAX_ENTRIES: 50,
    _AURIX_AI_DIM: { DIVERSIFICATION: 'div' }, _AURIX_AI_LABEL: {}, _aurixIntelCoverageRank: c => ({ sufficient: 3, partial: 2 })[c] || 0 };
  vm.createContext(c); vm.runInContext("var _AURIX_DIV_UNIVERSE_V = 'invested_1';\n" + mem + '\nthis.M = _aurixIntelMemory;', c);
  const old = { seen: [{ id: 'ai_concentration_top_position', label: 'dominant_position', coverage: 'sufficient', firstSeenAt: 1, lastSeenAt: 2, observations: 9 },
                       { id: 'ai_diversification_spread', label: 'spread_lopsided', coverage: 'sufficient', firstSeenAt: 1, lastSeenAt: 2, observations: 9 }] };
  // 1.ª visita tras publicar con precios cargando: concentración degradada (partial) y diversificación no observada.
  const v1 = c.M([{ id: 'ai_concentration_top_position', dimension: 'conc', availability: 'available', semanticLabel: 'concentrated', coverage: 'partial' }], null, old, 3);
  const stored = { universeV: 'invested_1', seen: v1.seen };
  ok('REVIEW · 1.ª visita con valoración incompleta: no se guarda la etiqueta del método anterior',
    v1.changeCount === 0 && v1.seen.every(e => e.label !== 'dominant_position' && e.label !== 'spread_lopsided'), JSON.stringify(v1.seen.map(e => e.id + ':' + e.label)));
  // 2.ª visita, todo valorado: ningún «ha cambiado» fabricado por el método.
  const v2 = c.M([{ id: 'ai_concentration_top_position', dimension: 'conc', availability: 'available', semanticLabel: 'concentrated', coverage: 'sufficient' },
                  { id: 'ai_diversification_spread', dimension: 'div', availability: 'available', semanticLabel: 'spread_even', coverage: 'sufficient' }], null, stored, 4);
  ok('REVIEW · 2.ª visita con todo valorado: cero cambios anunciados', v2.changeCount === 0, JSON.stringify(v2.changesSinceLastObservation)); }
ok('REVIEW · Explora dice «de tu cartera» con la cifra sobre toda la cartera (topContributor.pct) y «tu mayor inversión»',
  /_intv4T\('intv15_qc_concentration', name, pct\(c\.topContributor\.pct\)\)/.test(app) && /_intv4T\('intv16_ans_conc_lead', name, _aurixPctLabel\(c\.topContributor\.pct\)\)/.test(app)
  && /intv16_ans_conc_lead: \(name, pct\) => `\$\{name\} pesa el \$\{pct\} de toda tu cartera y es tu mayor inversión\.`/.test(app));
// REVIEW · comportamiento, no recuento: con el respaldo del snapshot (cobertura PARCIAL, cifra sobre el total) los
// dos descubrimientos que dicen «de lo invertido» NO se publican; con cobertura completa, sí.
{ const src = fnSrc('_aurixIntelDiscoveries');
  const c = { Math, Number, Array, Object, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_AI_COVERAGE: { SUFFICIENT: 'sufficient', PARTIAL: 'partial' },
    _AURIX_AI_DIM: { CONCENTRATION: 'conc', DIVERSIFICATION: 'div', LIQUIDITY: 'liq', EVOLUTION: 'evo' },
    _AURIX_AI_LABEL: { DOMINANT_POSITION: 'dominant_position', CONCENTRATED: 'concentrated', BALANCED: 'balanced', SPREAD_LOPSIDED: 'lop', DECREASING: 'dec' },
    _AURIX_AI_DOMINANT_PCT: 50, _AURIX_FACT_MATERIAL: { concentrationPct: 25 } };
  vm.createContext(c); vm.runInContext(src + '\nthis.D = _aurixIntelDiscoveries;', c);
  const model = (cov) => ({ diversification: { availability: 'none' }, evolution: { availability: 'none' }, liquidity: { availability: 'none' },
    concentration: { availability: 'available', coverage: cov, semanticLabel: 'dominant_position', topWeightPct: 60, topWeightPctRaw: 60, topContributor: { name: 'X', pct: 60 } } });
  const mem = { changesSinceLastObservation: [{ id: 'ai_concentration_top_position', kind: 'reading_changed', from: 'balanced', to: 'dominant_position' }] };
  const ctx = { fields: { primary_goal: { value: 'preserve' } } };
  const codes = (cov) => c.D(model(cov), mem, ctx).map(x => x.code);
  ok('REVIEW · cobertura PARCIAL (cifra sobre el total): ni «concentración creciente» ni «objetivo frente a estructura»',
    !codes('partial').includes('concentration_crossed_upward') && !codes('partial').includes('declared_goal_distant_from_observed_structure'), JSON.stringify(codes('partial')));
  ok('REVIEW · cobertura completa (cifra sobre lo invertido): los dos se publican', codes('sufficient').includes('concentration_crossed_upward') && codes('sufficient').includes('declared_goal_distant_from_observed_structure'), JSON.stringify(codes('sufficient'))); }
ok('REVIEW · etiqueta y materialidad del modelo con el valor exacto',
  /const w = Number\.isFinite\(out\.topWeightPctRaw\) \? out\.topWeightPctRaw : out\.topWeightPct;/.test(app) && /const material = \(Number\.isFinite\(c\.topWeightPctRaw\)/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
