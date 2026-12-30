'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-SCENARIO-BASE-FRESH-harness — v912 · M9 · simulador de escenarios: partida de HOY, nombres neutros, barras con cifra
// ═════════════════════════════════════════════════════════════════
// Encargo 09-12: «Total del Panel · 8 dic, 10:40» días después; «Crecimiento equilibrado» (y su descripción
// decía +500 €/mes calculando con 800); barras Actual/A/B/C sin valores.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-SCENARIO-BASE-FRESH — simulador de escenarios\n');
function run(params, editId) {
  let st = Object.assign({}, params);
  const ctx = { Math, Number, String, _wsbEditId: editId || null, baseCurrency: 'EUR', lastRefreshAt: 1800000000000,
    _wsbParams: () => st, _wsbParamsSet: p => { st = Object.assign({}, st, p); }, _wsNumOrNull: v => (v == null || v === '' ? null : Number(v)), _wsCcyCode: c => c,
    _aurixAssessValuationCompleteness: () => ({ totalActive: 1, complete: true }), investableValueBase: () => 27600, _aurixPrivOn: () => !!params.__priv };
  vm.createContext(ctx); vm.runInContext(fnSrc('_wsbMineValue') + fnSrc('_wsbSeedBaseFromPortfolio') + '; _wsbSeedBaseFromPortfolio();', ctx); return st;
}
// A17M · P01 — una comparación nueva ya no nace con el saldo propio: sólo «Usar mi patrimonio» lo pone.
ok('comparación nueva: nace SIN el saldo propio (A17M P01)', run({ currency: 'EUR' }).baseManual === undefined);
ok('con «Ocultar cantidades» no se pone al día ni una base tomada del Panel', run({ currency: 'EUR', baseManual: '1234', baseFrom: 'portfolio', baseFromAt: 1796000000000, __priv: true }).baseManual === '1234');
// A17M · revisión financiera 2 — sólo se pone al día una base que el USUARIO tomó con «Usar mi patrimonio»
// (`baseFromUser`). La que precargó una versión anterior sin ningún acto suyo ya no entra ni se actualiza.
ok('base TOMADA por el usuario hace días: se pone al día con el total de hoy', (s => s.baseManual === '27600' && s.baseFromAt === 1800000000000 && s.baseFromUser === true)(run({ currency: 'EUR', baseManual: '1234', baseFrom: 'portfolio', baseFromAt: 1796000000000, baseFromUser: true })));
ok('base PRECARGADA por una versión anterior (sin acto del usuario): no se pone al día', (s => s.baseManual === '1234' && s.baseFromAt === 1796000000000)(run({ currency: 'EUR', baseManual: '1234', baseFrom: 'portfolio', baseFromAt: 1796000000000 })));
ok('base que escribió el usuario: intacta', run({ currency: 'EUR', baseManual: '5000', baseFrom: null }).baseManual === '5000');
ok('documento guardado abierto: intacto', run({ currency: 'EUR', baseManual: '1234', baseFrom: 'portfolio', baseFromAt: 1 }, 'doc1').baseManual === '1234');
ok('base importada: intacta', run({ currency: 'EUR', baseMode: 'imported', baseManual: '1' }).baseManual === '1');
ok('otra moneda que la visible: no se toma', run({ currency: 'USD' }).baseManual === undefined);
ok('nombres neutros por aportación (sin «equilibrado» ni «estabilidad»)', /wsb_a_name: 'Aportación baja'/.test(app) && /wsb_b_name: 'Aportación media'/.test(app) && /wsb_c_name: 'Aportación alta',\s*wsb_c_desc: '\+800 €\/mes'/.test(app) && /wsb_c_name: 'High contribution',\s*wsb_c_desc: '\+€800\/mo'/.test(app));
ok('la descripción de C coincide con su cálculo (800 €/mes)', /\{ id: 'C', name: t\('wsb_c_name'\), desc: t\('wsb_c_desc'\), monthly: 800 \}/.test(app));
ok('cada barra lleva su cifra', /class="wsb-bar-v"[^`]*_wsbShortMoney\(b\.v\)/.test(fnSrc('_wsbChartHtml')));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
