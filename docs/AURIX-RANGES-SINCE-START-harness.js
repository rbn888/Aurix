'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-CHART-TRUTHFUL-RANGES-harness — SPEC DSH.CHART.TRUTHFUL_RANGES.01
// ════════════════════════════════════════════════════════════════════════════
// Confirmed cause: the remote canonical history is GENUINELY_SHORT (~5 days), so a
// finite requested range (7D/30D/1Y) collapses onto it. A requested-period return
// must then NOT be published as a numeric %/tone (no fabricated -52%/+288%). The LINE
// still draws the available real points; only the BADGE % is suppressed to the honest
// 'insufficient_return_history' state (painted 0.00% flat). 24H (full coverage) and ALL
// (all-history) are unaffected. Drives the REAL buildProductionPortfolioChart pipeline
// against a synthetic ~4.94-day history that reproduces the -52.35% scenario.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
function konst(name) { const m = src.match(new RegExp('const ' + name + '\\s*=.*?;')); if (!m) throw new Error('missing const ' + name); return m[0]; }

let HIST = [];     // history source: [{ ts, total, real_estate }]
let LEDGER = [];   // capital flows
const sb = {
  console, Math, JSON, Array, Number, isFinite, Infinity, Date, Map, Set, Object, isNaN, parseInt, parseFloat, String,
  toBase: (v /*, ccy */) => v,                              // USD == base in tests
  _aurixLoadCapitalFlows: () => LEDGER,
  _aurixHistorySourceForDisplay: () => HIST,
  currentUser: undefined, activeRange: '24h',
  __setHist: (h) => { HIST = h; }, __setLedger: (l) => { LEDGER = l; },
};
vm.createContext(sb);
['_AURIX_EMG_RANGE_MS', '_AURIX_EMG_ADJ_JUMP', '_AURIX_EMG_FALLBACK_TAIL', '_AURIX_EMG_MIN_POINTS',
 '_AURIX_HPQ_MIN_POINTS', '_AURIX_HPQ_SPIKE_JUMP', '_AURIX_HPQ_SPIKE_REVERT_FRAC', '_AURIX_HPQ_FUTURE_MS',
 '_AURIX_PROD_MIN_POINTS', '_AURIX_PROD_GATE_PCT', '_AURIX_RET_MIN_BASE', '_AURIX_RET_SANE_PCT'
].forEach(c => vm.runInContext(konst(c), sb));
['_aurixEmergencyHash', '_aurixProdPlateauFilter', '_aurixProdVisualGate', '_aurixHpqIso', '_aurixHpqDiag',
 '_aurixHpqRangesContaining', '_aurixHpqRawStages', '_aurixHpqTrimConstruction', '_aurixHpqQuarantineSpikes',
 '_aurixHpqFirstInvalidStage', 'buildValidatedHistoricalSeries', '_aurixNetFlowsInWindow',
 '_aurixComputePeriodReturn', 'buildProductionPortfolioChart'
].forEach(n => vm.runInContext(fn(n), sb));

const MIN = 60e3, DAY = 864e5;
let pass = 0, fail = 0;
function ok(name, cond, info) { if (cond) { pass++; console.log('  ✓ ' + name + (info ? '  [' + info + ']' : '')); } else { fail++; console.log('  ✗ ' + name + (info ? '  [' + info + ']' : '')); } }
function build(range) { return vm.runInContext('buildProductionPortfolioChart(' + JSON.stringify(range) + ')', sb); }
// ~4.94-day history at 30-min cadence, value ramps startV→endV linearly (no spikes → nothing quarantined).
function ramp(startV, endV, days) {
  const n = Math.round(days * 24 * 2), t0 = 1_800_000_000_000, out = [];
  for (let i = 0; i < n; i++) out.push({ ts: t0 + i * 30 * MIN, total: +(startV + (endV - startV) * (i / (n - 1))).toFixed(2), real_estate: 0 });
  return out;
}


console.log('AURIX-RANGES-SINCE-START — v874 · 7D/30D/1A con menos historia que el periodo\n');
console.log('SOURCE WIRING:');
{ const s = fn('buildProductionPortfolioChart');
  ok('a solo rangos finitos no-24H con historia corta, y nunca en arranque en frío', /if \(_finiteRange && r !== '24h' && out\.historyTooShortForRange && out\.coverageSuppressed === true && out\.partialReturnTrusted === true && !out\.__durableColdStart\)/.test(s));
  ok('b reutiliza TOTAL y exige la MISMA línea (primer y último punto)', /buildProductionPortfolioChart\('all'\)/.test(s) && /_all\.firstTs === pts\[0\]\.ts && _all\.currentTs === last\.ts/.test(s));
  ok('c siempre declara «desde»', /out\.returnSinceTs = Number\.isFinite\(_all\.returnSinceTs\) \? _all\.returnSinceTs : _all\.baselineTs/.test(s));
  ok('d el bloque final no pisa la cifra de TOTAL', /if \(!out\.partial24hPublished\) \{\s*if \(!out\.rangeReturnFromAll\)/.test(s)); }

console.log('\n60 días, +6 % sin flujos (TOTAL certifica):');
sb.__setHist(ramp(10000, 10600, 60)); sb.__setLedger([]);
{ const all = build('all'), y = build('1y'), m = build('30d'), w = build('7d');
  ok('TOTAL publica', all.returnState === 'ok' && Number.isFinite(all.returnPct), all.returnPct);
  ok('1A publica la cifra de TOTAL', y.returnState === 'ok' && y.returnPct === all.returnPct && y.rangeReturnFromAll === true, y.returnPct);
  ok('1A la declara «desde» el inicio de la historia', y.returnSinceTs === all.baselineTs);
  ok('1A sigue marcado como historia parcial', y.displayedRangeState === 'partial_history');
  ok('1A misma base que TOTAL', y.baselineTs === all.baselineTs && y.baselineValue === all.baselineValue);
  ok('30D y 7D cubren su periodo: cifra propia, sin «desde»', m.returnState === 'ok' && !m.rangeReturnFromAll && !Number.isFinite(m.returnSinceTs) && w.returnState === 'ok' && !w.rangeReturnFromAll, m.returnPct + ' / ' + w.returnPct); }

console.log('\n10 días (TOTAL todavía no certifica: < 21 días):');
sb.__setHist(ramp(10000, 10200, 10)); sb.__setLedger([]);
{ const all = build('all'), m = build('30d'), y = build('1y');
  ok('TOTAL honesto', all.returnState !== 'ok');
  ok('30D y 1A tampoco publican', m.returnState !== 'ok' && y.returnState !== 'ok' && !m.rangeReturnFromAll && !y.rangeReturnFromAll); }

console.log('\n~4,94 días con −52 % (el caso del bug original):');
sb.__setHist(ramp(10000, 4765, 4.94)); sb.__setLedger([]);
{ const r7 = build('7d'), r30 = build('30d'), r1 = build('1y');
  ok('ningún rango publica un % inventado', [r7, r30, r1].every(c => c.returnState !== 'ok' && c.returnPct == null)); }

console.log('\nRANGO CON RENTABILIDAD PROPIA NO FIABLE (no hereda la de TOTAL):');
{ const s2 = fn('buildProductionPortfolioChart');
  ok('e sólo hereda si su propia rentabilidad era fiable y sólo faltaba cobertura', /out\.coverageSuppressed === true && out\.partialReturnTrusted === true/.test(s2)); }
// 25 días con +150 %: TOTAL (banda 250) lo admite; 30D (banda 80) no ⇒ 30D NO debe publicarlo.
sb.__setHist(ramp(10000, 25000, 25)); sb.__setLedger([]);
{ const all = build('all'), m = build('30d');
  ok('30D no publica el % que su propia banda rechaza', !(m.returnState === 'ok' && m.rangeReturnFromAll), 'TOTAL ' + all.returnState + ' / 30D ' + m.returnState); }

console.log('\nDÍAS DE HISTORIA (presentación, sin promesas):');
sb.__setHist([]);
['_AURIX_ALL_MIN_TRUST_SPAN_MS'].forEach(c => vm.runInContext(konst(c), sb));
vm.runInContext(fn('_aurixRangeHistoryDays'), sb);
{ const D = (r, days) => vm.runInContext('_aurixRangeHistoryDays(' + JSON.stringify({ range: r, firstTs: 0, lastTs: days * DAY }) + ')', sb);
  ok('f 30D con 12 días ⇒ 12', D('30d', 12.4) === 12);
  ok('g 7D que ya cubre su periodo ⇒ nada', D('7d', 6) === null);
  ok('h 24H nunca', D('24h', 0.5) === null);
  ok('i TOTAL joven ⇒ días; TOTAL maduro ⇒ nada', D('all', 4) === 4 && D('all', 60) === null);
  ok('j no se promete ninguna fecha futura', !/chartReturnAvailableOn|_aurixReturnAvailableTs/.test(src));
  ok('k un solo estado «Datos desde el dd/mm» (es/en), sin aviso contradictorio', /chartDataSince: d => `Datos desde el \$\{d\}`/.test(src) && /chartDataSince: d => `Data since \$\{d\}`/.test(src) && /t\('chartDataSince'\)\(d\)/.test(src)); }

console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
