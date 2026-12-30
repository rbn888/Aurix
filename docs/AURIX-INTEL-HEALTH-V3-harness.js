'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-HEALTH-V3-harness — Salud V3 (founder 23-12): el reparto de TUS INVERSIONES en escala absoluta
// ═════════════════════════════════════════════════════════════════
// Revisión financiera PRE: COMPUTABLE WITH CONDITIONS. Este harness ejecuta los bytes reales
// (`_aurixIntelHealth`, `_aurixIntelInvestedMix`, `_aurixIntelMemory`, `_intccHealthScore`) y
// comprueba COMPORTAMIENTO, no texto:
//   · anillo = round(100·ln(effN)/ln 20) sobre las inversiones (calibración de las personas);
//   · invariante a la liquidez; una inversión pequeña no lo baja; absoluta (no relativa a N);
//   · posición sin valorar o no certificable ⇒ sin anillo (nunca un anillo renormalizado);
//   · sólo liquidez ⇒ `no_investments`, sin anillo ni «Concentración»;
//   · un fondo/ETF entre «una» o «pocas» inversiones ⇒ sin «Débil» y en tono neutro;
//   · una referencia de memoria en escala V2 ⇒ cero `dispersion_moved` (cambio de definición ≠ cambio de cartera).
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function constSrc(n) { const m = new RegExp('^const ' + n + ' = [^\\n]*', 'm').exec(app); if (!m) throw new Error('missing const ' + n);
  if (/Object\.freeze\(\{/.test(m[0]) && !/\}\);\s*$/.test(m[0])) { const s = braceSlice(app, m.index); return s + ');'; } return m[0]; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-HEALTH-V3 — Salud sobre tus inversiones\n');

const CONSTS = ['_AURIX_FACT_MATERIAL', '_AURIX_INTEL_STALE_MS', '_AURIX_AI_AVAIL', '_AURIX_AI_COVERAGE', '_AURIX_AI_DIM', '_AURIX_AI_SEVERITY', '_AURIX_AI_LABEL', '_AURIX_FACT_STATUS', '_AURIX_INTEL_HEALTH_BANDS', '_AURIX_INTEL_MEM_MAX_ENTRIES'];
function mk(extra) {
  const c = Object.assign({ Math, Number, String, Object, Array, Map, Set, JSON, lang: 'es', t: k => k }, extra || {});
  vm.createContext(c);
  vm.runInContext(CONSTS.map(constSrc).join('\n') + '\n' +
    ['_aurixIntelDispersion', '_aurixIntelInvestedMix', '_aurixIntelHealth', '_aurixIntelMemory'].map(fnSrc).join('\n') +
    '\nthis.H = _aurixIntelHealth; this.MIX = _aurixIntelInvestedMix; this.MEM = _aurixIntelMemory; this.ST = _AURIX_FACT_STATUS;', c);
  return c;
}
const base = mk();
const AV = base.ST.AVAILABLE;
const DIV = (n) => ({ status: AV, positions: n, hhi: 0.2, effectiveN: 3, topWeightPct: 40 });
const SNAP = (n, u) => ({ assetCount: n, totUSD: 1000, uncertifiablePositions: u || 0 });
const mixOf = (ws, opt) => { const t = ws.reduce((a, b) => a + b, 0); let h = 0; ws.forEach(w => { h += (w / t) * (w / t); });
  return Object.assign({ available: true, n: ws.length, effectiveN: ws.length ? 1 / h : null, liquidityW: 0, anyFund: false }, opt || {}); };
const H = (ws, opt, c) => (c || base).H(DIV(ws.length + 1), SNAP(ws.length + 1), null, null, ws === null ? undefined : mixOf(ws, opt));

// 1 · Calibración (personas de las sondas) y escala.
const realW = [29, 22, 18, 7, 5, 4, 4, 3, 2, 2, 2, 1.5, 1.5];
{ const r = H([50, 30, 15, 5]); ok('fresh 50/30/15/5 (effN 2,74) ⇒ 34 «pocas»', r.ring === 34 && r.state === 'weight_in_few', JSON.stringify([r.ring, r.state])); }
{ const r = H([66.6, 28, 4.4, 1]); ok('lucia BTC 67 % (effN 1,91) ⇒ 22 «pocas»', r.ring === 22 && r.state === 'weight_in_few', JSON.stringify([r.ring, r.state])); }
{ const m = mixOf([1]); m.effectiveN = 4.62; m.n = 13; const r = base.H(DIV(14), SNAP(14), null, null, m);
  ok('real 13 inversiones (effN 4,62) ⇒ 51 «aún depende de algunas»', r.ring === 51 && r.state === 'weight_uneven', JSON.stringify([r.ring, r.state])); }
{ const r = H(Array(20).fill(5)); ok('20 inversiones iguales ⇒ 100 (la referencia elegida)', r.ring === 100 && r.state === 'weight_spread'); }
{ const r = H(Array(40).fill(2.5)); ok('más de 20 iguales ⇒ recortado a 100, nunca más', r.ring === 100); }
{ const a = H([10, 10, 10, 10, 10, 10]); ok('6 iguales (effN 6) ⇒ banda «repartido» (≥60)', a.ring === 60 && a.state === 'weight_spread', String(a.ring)); }
{ const r = H([60, 40]); ok('dos inversiones ⇒ estado definicional, con el anillo nuevo (≈22)', r.state === 'two_positions' && r.ring === 22, JSON.stringify([r.ring, r.state])); }

// 2 · Absoluta, no relativa a N: trece bien repartidas puntúan por encima de dos casi iguales.
{ const two = H([55, 45]), thirteen = H(realW); ok('absoluta: 13 inversiones repartidas > 2 casi iguales (V2 decía 32 < 92)', thirteen.ring > two.ring, JSON.stringify([thirteen.ring, two.ring])); }
// 3 · Una inversión pequeña nueva no baja el anillo (ε < 2H/(1+H)).
{ const a = H([50, 30, 20]), b = H([50, 30, 20, 2]); ok('añadir una inversión pequeña no baja el anillo', b.ring >= a.ring, JSON.stringify([a.ring, b.ring])); }

// 4 · Invariante a la liquidez: el MISMO universo con 0 / 43 / 90 % de efectivo.
{
  const rowsInv = [{ usd: 500, a: { type: 'crypto' } }, { usd: 300, a: { type: 'stock' } }, { usd: 200, a: { type: 'stock' } }];
  const ring = (cashUsd) => { const tot = 1000 + cashUsd;
    const c = mk({ _intv6Universe: () => ({ W: { total: tot }, invested: rowsInv, liquidity: { usd: cashUsd, w: cashUsd / tot, rows: [] } }) });
    const r = c.H(DIV(4), SNAP(4), null, null); return [r.ring, r.state, r.liquidityW]; };
  const a = ring(0), b = ring(1000 * 43 / 57), c2 = ring(9000);
  ok('invariante a la liquidez: 0 %, 43 % y 90 % de efectivo dan el MISMO anillo', a[0] === b[0] && b[0] === c2[0] && a[0] != null, JSON.stringify([a, b, c2]));
  ok('…y la liquidez viaja aparte, como dato (no puntúa)', Math.abs(c2[2] - 0.9) < 1e-9);
}

// 5 · Fail closed: nunca un anillo sobre patrimonio parcial.
{ const c = mk({ _intv6Universe: () => ({ W: { total: 1000 }, invested: [{ usd: 600, a: { type: 'stock' } }, { usd: 400, a: { type: 'stock' } }], liquidity: { usd: 0, w: 0, rows: [] } }) });
  const r = c.H({ status: base.ST.LOW_CONFIDENCE, reason: 'unvalued_position', positions: 0 }, SNAP(3), null, null);
  ok('posición sin valorar (div no disponible) ⇒ sin anillo, «cobertura limitada» (no se renormaliza el resto)', r.state === 'coverage_limited' && !r.ringPublishable && r.ring == null, JSON.stringify([r.state, r.ring]));
  const u = c.H(DIV(2), SNAP(2, 1), null, null);
  ok('posición no certificable ⇒ sin anillo', u.state === 'coverage_limited' && u.reason === 'uncertifiable_positions' && u.ring == null); }
{ const c = mk({ _intv6Universe: () => null }); const r = c.H(DIV(2), SNAP(2), null, null);
  ok('universo de inversiones no disponible ⇒ sin anillo (nunca cae a contar la liquidez)', r.state === 'coverage_limited' && r.reason === 'no_invested_mix'); }

// 6 · Sólo liquidez.
{ const c = mk({ _intv6Universe: () => ({ W: { total: 1000 }, invested: [], liquidity: { usd: 1000, w: 1, rows: [] } }) });
  const r = c.H(DIV(1), SNAP(1), null, null);
  ok('100 % liquidez ⇒ «no_investments», sin anillo y con confianza suficiente (es un hecho, no «sin medir»)', r.state === 'no_investments' && r.ring == null && !r.ringPublishable && r.confidence === 'sufficient', JSON.stringify(r)); }

// 7 · Una sola inversión (con liquidez al lado) y fondos.
{ const r = H([1], { liquidityW: 0.6 }); ok('60 % liquidez + una inversión ⇒ «una sola posición», anillo 0 (sobre tus inversiones)', r.state === 'single_position' && r.ring === 0 && !r.fundLimited); }
{ const r = H([1], { anyFund: true, topIsFund: true, maxNonFundInvPct: 0 }); ok('un único fondo/ETF ⇒ marcado como límite de fondo (sin juicio)', r.state === 'single_position' && r.fundLimited === true); }
{ const r = H([70, 20, 10], { anyFund: true, topIsFund: true, maxNonFundInvPct: 20 }); ok('pocas inversiones, dependencia de fondos (ninguna otra ≥ 25 %) ⇒ sin juicio', r.state === 'weight_in_few' && r.fundLimited === true, JSON.stringify([r.state, r.ring])); }
// REVIEW · [alto] un ETF del 1 % no puede apagar el juicio sobre un 98 % en BTC.
{ const r = H([98, 1, 1], { anyFund: true, topIsFund: false, maxNonFundInvPct: 98 }); ok('BTC 98 % + AAPL 1 % + ETF 1 % ⇒ SÍ se juzga (la dependencia es BTC, no el fondo)', r.state === 'weight_in_few' && r.fundLimited === false, JSON.stringify([r.state, r.ring, r.fundLimited])); }
// REVIEW · [medio] dos fondos al 50/50 siguen la misma regla que tres.
{ const r = H([50, 50], { anyFund: true, topIsFund: true, maxNonFundInvPct: 0 }); ok('dos fondos 50/50 ⇒ sin juicio, igual que con tres', r.state === 'two_positions' && r.fundLimited === true); }
// REVIEW 2 · el fondo mayor por poco no puede silenciar a otra posición material.
{ const r = H([51, 49], { anyFund: true, topIsFund: true, maxNonFundInvPct: 49 }); ok('VWCE 51 % + BTC 49 % ⇒ SÍ se juzga (BTC es material)', r.fundLimited === false); }
{ const r = H([40, 35, 25], { anyFund: true, topIsFund: true, maxNonFundInvPct: 35 }); ok('ETF 40 / BTC 35 / ETH 25 ⇒ SÍ se juzga', r.fundLimited === false); }
{ const a = H([50, 50], { anyFund: true, topIsFund: true, maxNonFundInvPct: 50 }), b = H([50, 50], { anyFund: true, topIsFund: false, maxNonFundInvPct: 50 });
  ok('empate exacto fondo/acción: el resultado no depende del orden de alta', a.fundLimited === b.fundLimited && a.fundLimited === false); }
{ const c = mk({ _intv6Universe: () => ({ W: { total: 1000 }, invested: [{ usd: 510, a: { type: 'etf' } }, { usd: 490, a: { type: 'crypto' } }], liquidity: { usd: 0, w: 0, rows: [] } }) });
  const m = c.MIX(); ok('el universo real calcula la mayor no-fondo sobre lo invertido (49 %)', Math.abs(m.maxNonFundInvPct - 49) < 1e-9 && m.anyFund === true); }
// REVIEW 3 · invariancia: un depósito grande de efectivo no cambia el juicio sobre fondos.
{ const st = (cash) => { const tot = 100000 + cash;
    const c = mk({ _intv6Universe: () => ({ W: { total: tot }, invested: [{ usd: 50000, a: { type: 'etf' } }, { usd: 50000, a: { type: 'crypto' } }], liquidity: { usd: cash, w: cash / tot, rows: [] } }) });
    const r = c.H(DIV(3), SNAP(3), null, null); return [r.state, r.ring, r.fundLimited]; };
  const a = st(0), b = st(400000);
  ok('VWCE 50 k + BTC 50 k, con y sin 400 k de efectivo ⇒ mismo estado, anillo y juicio (BTC se juzga)', JSON.stringify(a) === JSON.stringify(b) && a[2] === false, JSON.stringify([a, b])); }
{ const st = (cash) => { const tot = 100000 + cash;
    const c = mk({ _intv6Universe: () => ({ W: { total: tot }, invested: [{ usd: 30000, a: { type: 'etf' } }, { usd: 60000, a: { type: 'crypto' } }, { usd: 10000, a: { type: 'crypto' } }], liquidity: { usd: cash, w: cash / tot, rows: [] } }) });
    const r = c.H(DIV(4), SNAP(4), null, null); return [r.state, r.ring, r.fundLimited]; };
  ok('ETF 30 / BTC 60 / ETH 10 con 0 % y 70 % de efectivo ⇒ mismo juicio', JSON.stringify(st(0)) === JSON.stringify(st(233333.34)) && st(0)[2] === false); }
{ const st = (cash) => { const tot = 100000 + cash;
    const c = mk({ _intv6Universe: () => ({ W: { total: tot }, invested: [{ usd: 80000, a: { type: 'etf' } }, { usd: 20000, a: { type: 'stock' } }], liquidity: { usd: cash, w: cash / tot, rows: [] } }) });
    const r = c.H(DIV(3), SNAP(3), null, null); return [r.state, r.fundLimited]; };
  ok('ETF 80 % + acción 20 % ⇒ dependencia de fondos, sin juicio, con o sin efectivo', st(0)[1] === true && JSON.stringify(st(0)) === JSON.stringify(st(900000))); }
{ const r = H(Array(10).fill(10), { anyFund: true, topIsFund: true, maxNonFundInvPct: 10 }); ok('con fondos y BIEN repartido no se toca nada (sólo «una», «dos» y «pocas»)', r.state === 'weight_spread' && r.fundLimited === false); }
// REVIEW · [medio] «Concentración elevada» del modelo (cuenta la liquidez) sólo si la mayor es una inversión.
{
  const model = { concentration: { topWeightPct: 60 } };
  // RE-DECIDIDO (30-12): el modelo mide ya sobre lo invertido; se compara con el peso sobre lo invertido (topInvPct).
  const cashTop = base.H(DIV(5), SNAP(5), model, null, mixOf([10, 10, 10, 10], { liquidityW: 0.6, topTotalPct: 10, topInvPct: 25 }));
  const invTop = base.H(DIV(5), SNAP(5), model, null, mixOf([60, 10, 10, 10], { liquidityW: 0.1, topTotalPct: 54, topInvPct: 60 }));
  ok('60 % en efectivo + 4 acciones al 10 % ⇒ la concentración del modelo NO vale para Salud', cashTop.concOnInvestment === false && cashTop.state === 'weight_uneven', JSON.stringify([cashTop.state, cashTop.ring, cashTop.concOnInvestment]));
  ok('…y si la mayor ES una inversión, sí', invTop.concOnInvestment === true);
  const R = Object.assign({ Math, Number, String, Object, Array, _AURIX_AI_AVAIL: { AVAILABLE: 'available' }, _AURIX_AI_LABEL: { DOMINANT_POSITION: 'dominant_position', CONCENTRATED: 'concentrated' }, _intv4T: k => k, t: k => k });
  vm.createContext(R); vm.runInContext(fnSrc('_aurixTopConcentrated') + '\n' + fnSrc('_intccHealthReading') + '\nthis.R = _intccHealthReading;', R);
  const intel = { model: { concentration: { availability: 'available', semanticLabel: 'dominant_position' } } };
  ok('la lectura no pone «Concentración elevada» cuando lo que pesa es el efectivo', R.R({ band: 'weight_uneven', concOnInvestment: false }, intel).tags.indexOf('intv19_h_tag_conc') === -1
    && R.R({ band: 'weight_uneven', concOnInvestment: true }, intel).tags.indexOf('intv19_h_tag_conc') !== -1);
  // Residual de la REVIEW: la etiqueta también vive en el universo del anillo.
  ok('«Concentración elevada» sobre lo invertido: 50 % de lo invertido la lleva aunque sólo sea el 20 % del total', R.R({ band: 'weight_uneven', topInvPct: 50 }, null).tags.indexOf('intv19_h_tag_conc') !== -1
    && R.R({ band: 'weight_uneven', topInvPct: 20 }, intel).tags.indexOf('intv19_h_tag_conc') === -1);
  { const st = (cash) => { const tot = 100000 + cash;
      const c = mk({ _intv6Universe: () => ({ W: { total: tot }, invested: [{ usd: 50000, a: { type: 'stock' } }, { usd: 25000, a: { type: 'stock' } }, { usd: 25000, a: { type: 'crypto' } }], liquidity: { usd: cash, w: cash / tot, rows: [] } }) });
      return c.H(DIV(4), SNAP(4), null, null).topInvPct; };
    ok('…y su peso es el mismo con 0 € o 150 k de efectivo', st(0) === 50 && st(150000) === 50); }
}
{
  const tt = { intel_h_fund_single: 'Todo en un fondo', intel_h_fund_few: 'Pocas inversiones', intel_h_v_weak: 'Débil', intel_h_v_watch: 'A vigilar' };
  const score = (h) => { const c = Object.assign({ Math, Number, String, Object, Array, t: k => tt[k] || k,
      _aurixEffectiveDiversification: () => ({}), _aurixIntelHealth: () => h, _intccHealthLimiters: () => [] });
    vm.createContext(c); vm.runInContext(fnSrc('_intccHealthScore') + '\nthis.S = _intccHealthScore;', c); return c.S({}, null, { model: {}, context: {} }); };
  const f = score({ state: 'single_position', ring: 0, ringPublishable: true, fundLimited: true, components: [] });
  ok('Salud de un único fondo: «Todo en un fondo», tono neutro (nunca «Débil» en rojo)', f.label === 'Todo en un fondo' && f.tone === 'neutral' && f.fundLimited === true, JSON.stringify([f.label, f.tone]));
  const w = score({ state: 'single_position', ring: 0, ringPublishable: true, fundLimited: false, components: [] });
  ok('una sola inversión que NO es fondo: sigue siendo «Débil» con su tono', w.label === 'Débil' && w.tone === 'red');
  const n = score({ state: 'no_investments', ring: null, ringPublishable: false, components: [] });
  ok('sólo liquidez en la superficie: sin cifra, etiqueta propia y tono neutro', n.score == null && n.label === 'intel_h_no_investments' && n.tone === 'neutral', JSON.stringify([n.score, n.label, n.tone]));
}

// 8 · Memoria versionada.
{
  const disp = { value: 51, version: 3 };
  const v2 = base.MEM([], disp, { observedAt: 1, dispersion: 32, seen: [{ id: 'x', dimension: 'd', label: 'l', firstSeenAt: 1, lastSeenAt: 1, observations: 1 }] }, 10);
  ok('referencia guardada en escala V2 ⇒ CERO «dispersion_moved» (cambio de definición, no de cartera)', !v2.changesSinceLastObservation.some(x => x.kind === 'dispersion_moved'), JSON.stringify(v2.changesSinceLastObservation));
  const v3 = base.MEM([], disp, { observedAt: 1, dispersion: 40, dispersionV: 3, seen: [{ id: 'x', dimension: 'd', label: 'l', firstSeenAt: 1, lastSeenAt: 1, observations: 1 }] }, 10);
  ok('referencia V3 ⇒ un cambio real de 11 puntos SÍ se anuncia', v3.changesSinceLastObservation.some(x => x.kind === 'dispersion_moved' && x.from === 40 && x.to === 51));
  ok('el registro guarda la versión de la escala', /dispersionV: \(dispersion && dispersion\.version\) \|\| null/.test(fnSrc('_aurixIntelCommitMemory')));
}

// 9 · Textos: hablan de TUS INVERSIONES y la metodología declara la referencia.
ok('ES/EN: la lectura dice «tus inversiones» y la metodología, «una referencia elegida»',
  /intv19_h_read_single:\s+'Todas tus inversiones están en una sola posición\.'/.test(app) && /intv19_h_read_single:\s+'All your investments are in a single position\.'/.test(app)
  && /20 inversiones del mismo peso \(una referencia elegida\)/.test(app) && /20 equally weighted investments \(a chosen reference\)/.test(app));
ok('el anillo de «Todo en liquidez» no pinta «—» (se leía como «sin datos»)', /score\.band === 'no_investments'\) \{\s*return `[\s\S]{0,200}is-cash/.test(fnSrc('_intccHealthDialHtml')));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
