'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-SPARK-PREVCLOSE-harness — v910 · M3 · la línea de 24 H empieza donde empieza el % del día
// ═════════════════════════════════════════════════════════════════
// Medido el 09-12 contra el endpoint real: en 2 de 16 activos la serie intradía (desde la APERTURA) y la
// variación del día (contra el CIERRE de ayer) tenían signo distinto (TSLA línea +3,17 %, día −0,93 %).
// Además el relleno provisional de Market dibujaba una forma inventada por símbolo (ahora plana).
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const api  = fs.readFileSync(path.join(root, 'api', 'prices', 'history-yahoo.js'), 'utf8');
const ad   = fs.readFileSync(path.join(root, 'services', 'chart-adapters.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-SPARK-PREVCLOSE — línea y % del día con la misma referencia\n');

const norm = (() => { const i = api.indexOf('function _normalizeYahooChart('); const c = { Number, String, Array }; vm.createContext(c); vm.runInContext(braceSlice(api, i) + '; this.N = _normalizeYahooChart;', c); return c.N; })();
const yahoo = (type, pc) => ({ chart: { result: [{ meta: { currency: 'USD', instrumentType: type, chartPreviousClose: pc }, timestamp: [1000, 1300], indicators: { quote: [{ close: [360, 364.7] }] } }] } });
console.log('1 — servidor:');
ok('acción, ventana de un día: devuelve el cierre anterior (TSLA 368,12)', norm('TSLA', '1d', '5m', yahoo('EQUITY', 368.12)).previousClose === 368.12);
ok('cripto: sin cierre anterior (cotiza 24/7)', norm('BTC-USD', '1d', '5m', yahoo('CRYPTOCURRENCY', 47294)).previousClose === null);
ok('otras ventanas: sin cierre anterior', norm('TSLA', '5d', '15m', yahoo('EQUITY', 368.12)).previousClose === null);
ok('peniques de Londres: el cierre también se escala a libras', (() => { const r = yahoo('ETF', 5000); r.chart.result[0].meta.currency = 'GBp'; return norm('X.L', '1d', '5m', r).previousClose === 50; })());

console.log('\n2 — cliente:');
const adapter = (() => {
  const pick = n => { const m = new RegExp('  (const|function) ' + n + '\\b').exec(ad); if (!m) throw new Error('missing ' + n); const i = m.index; return m[1] === 'function' ? braceSlice(ad, i) : ad.slice(i, ad.indexOf('});', i) + 3); };
  const c = { Object, Number, String, Math, Array, Date, JSON, console: { warn() {} }, API_BASE: '', fetch: null };
  vm.createContext(c);
  vm.runInContext(['RANGE_SPAN_MS', 'RANGE_EXPECTED', 'DATA_STATUS'].map(pick).join('\n') + '\n' + ['_emptyResult', '_validRange', '_completenessFor', '_warn'].map(pick).join('\n')
    + '\n' + braceSlice(ad, ad.indexOf('async function yahooHistoryAdapter(')) + '; this.Y = yahooHistoryAdapter;', c);
  return c;
})();
const run = async (range, body) => { adapter.fetch = async () => ({ ok: true, json: async () => body }); return adapter.Y({ symbol: 'TSLA', range }); };
(async () => {
  const body = { ok: true, currency: 'USD', granularity: '5m', previousClose: 368.12, points: [{ time: 1e6, close: 360 }, { time: 1.3e6, close: 364.7 }] };
  const r = await run('24h', body);
  const s = r.series, line = (s[s.length - 1].value - s[0].value) / s[0].value * 100;
  ok('24H: la línea empieza en el cierre anterior, justo antes de la sesión', s.length === 3 && s[0].value === 368.12 && s[0].time === 1e6 - 60000);
  ok('…y su signo coincide con el del día (−0,93 %)', line < 0 && Math.abs(line - (364.7 / 368.12 - 1) * 100) < 1e-9, line.toFixed(3));
  const r7 = await run('7d', Object.assign({}, body));
  ok('7D: sin tocar', r7.series.length === 2);
  const rc = await run('24h', Object.assign({}, body, { previousClose: null }));
  ok('sin cierre (cripto): sin tocar', rc.series.length === 2);
  {
    const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
    const c = { Number, Array }; vm.createContext(c);
    vm.runInContext(braceSlice(app, app.indexOf('function _aurixMktSeriesStats(')) + '; this.S = _aurixMktSeriesStats;', c);
    const st = c.S(s);
    ok('máximo/mínimo del periodo: el cierre de ayer NO cuenta (no es un precio de hoy)', st.high === 364.7 && st.low === 360, JSON.stringify([st.high, st.low]));
    ok('…pero sí abre la serie (la variación del periodo parte del cierre)', st.first === 368.12);
  }
  ok('cache-bust del adaptador subido', /services\/chart-adapters\.js\?v=5/.test(html));
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
