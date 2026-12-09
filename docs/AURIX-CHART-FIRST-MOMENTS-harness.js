'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-CHART-FIRST-MOMENTS-harness — v909 · los primeros minutos de una cuenta, un solo estado
// ═════════════════════════════════════════════════════════════════
// Reproducido (09-12, sonda con el motor real): con 0 fotos todas las pestañas decían «Histórico en
// construcción»; con 2, 24H/7D mostraban «Actualizando tu evolución» y 30D/1A/TOTAL el bloque. Ahora, en
// esa fase acotada, TODAS el esqueleto. Fuera de ella (cuenta antigua sin fotos = fallo real) nada cambia.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-CHART-FIRST-MOMENTS — primeros minutos\n');

const NOW = Date.UTC(2026, 11, 9, 12), MIN = 60e3;
function fm(nPts, assetsList) {
  const ctx = { Number, Array, Infinity, Date, categoryHistory: Array.from({ length: nPts }, (_, i) => ({ ts: NOW - i * 15 * MIN, total: 1 })) };
  ctx.activeAssets = () => assetsList;
  vm.createContext(ctx);
  vm.runInContext('const _AURIX_CHART_MIN_DRAW_POINTS = 6;\n' + (app.match(/const _AURIX_CHART_FIRST_MOMENTS_MS = [^;]+;/) || [''])[0] + '\n' + fnSrc('_aurixChartFirstMoments') + '\nthis.F = _aurixChartFirstMoments;', ctx);
  return ctx.F(NOW);
}
const A = ageMin => [{ type: 'crypto', transactions: [{ type: 'buy', ts: NOW - ageMin * MIN }] }];
console.log('1 — cuándo es «primeros minutos»:');
ok('0 fotos, alta hace 10 min → sí', fm(0, A(10)) === true);
ok('2 fotos, alta hace 10 min → sí', fm(2, A(10)) === true);
ok('5 fotos, alta hace 2 h → sí', fm(5, A(120)) === true);
ok('6 fotos → no (ya se dibuja la línea)', fm(6, A(10)) === false);
ok('alta hace más de 6 h sin fotos (fallo real) → no: se ve el estado honesto', fm(0, A(7 * 60)) === false);
ok('sin activos → no', fm(0, []) === false);
ok('activo sin operaciones fechadas → no', fm(0, [{ type: 'crypto', transactions: [] }]) === false);

console.log('\n2 — cableado (sólo presentación):');
const ins = fnSrc('_wscRenderInsufficient'), mob = fnSrc('renderAurixMobileLiteChart'), badge = fnSrc('_aurixHistoryPresentationBadge'), fp = fnSrc('_aurixChartFirstMomentsPaint');
ok('escritorio · TODO estado «building» pasa por el pintor común, que pinta el esqueleto en la fase', /opts = opts \|\| \{\};\s*\/\/ v909[\s\S]{0,260}if \(opts\.mode === 'building' && typeof _aurixChartFirstMomentsPaint === 'function' && _aurixChartFirstMomentsPaint\(hostEl, 'desktop'\)\) return;/.test(ins));
ok('escritorio · sus 6 llamadas siguen intactas (fuera de la fase, el estado de siempre)', (fnSrc('_wscPaintEmergency').match(/_wscRenderInsufficient\(/g) || []).length === 5 && (fnSrc('_wscPaintSurface').match(/_wscRenderInsufficient\(/g) || []).length === 1);
ok('móvil · contrato final con paridad (error excluido)', /if \(!\(_frcM\.mode !== 'error' && _aurixChartFirstMomentsPaint\(_aurixMobileLiteHost\(\), 'mobile'\)\)\) \{ _aurixLastVisualSig\.mobile = null; _aurixMobileLiteFallback\('pending'\); \}/.test(mob));
ok('móvil · motor no listo con paridad', /if \(!_aurixChartFirstMomentsPaint\(_aurixMobileLiteHost\(\), 'mobile'\)\) _aurixMobileLiteFallback\('pending'\);/.test(mob));
ok('el esqueleto es el de v899 (mismo texto en todas las pestañas)', /if \(!_aurixChartFirstMoments\(\)\) return false;[\s\S]*_aurixChartRenderUpdating\(hostEl\);\s*return true;/.test(fp));
ok('rótulo · en la fase, «Calculando…» transitorio en vez de un estado terminal', /if \(pres !== 'CALCULATING' && pres !== 'TRUSTED_RETURN' && typeof _aurixChartFirstMoments === 'function' && _aurixChartFirstMoments\(\)\) pres = 'CALCULATING';/.test(badge));
ok('el motor y el contrato final no se tocan', !/_aurixChartFirstMoments/.test(fnSrc('_aurixResolveFinalRenderSeriesContract')) && !/_aurixChartFirstMoments/.test(fnSrc('buildProductionPortfolioChart')));

console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
