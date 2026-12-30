'use strict';
// AURIX-CHART-STALE-FRAME-harness — v957 · al volver a la app, la ÚLTIMA serie válida se pinta al instante aunque
// tenga más de 90 min, DECLARADA como antigua («· datos de hace 3 h»), y la lectura fresca la sustituye. Antes se
// descartaba y se veía el esqueleto vacío hasta la red. Ejecuta los bytes reales de app.js.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(i) { let k = app.indexOf('{', i), d = 0; for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return app.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(i); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-CHART-STALE-FRAME — la última serie válida se ve al instante, con su antigüedad\n');

const NOW = Date.parse('2026-12-30T12:00:00Z');
function world(endAgoMs, opts) {
  opts = opts || {};
  const tsArr = [NOW - endAgoMs - 3600e3, NOW - endAgoMs - 1800e3, NOW - endAgoMs];
  const rec = { ts: NOW - endAgoMs, range: '24h', owner: 'u1', ccy: 'EUR', series: [100, 101, 102], tsArr,
    result: { range: '24h', returnPct: 2, badgeReturnPct: 2, returnState: 'ok', color: 'up', pointCount: 3 } };
  const c = { Date: class extends Date { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } }, Number, Math, String, Object, Array,
    _AURIX_CHART_LKG_PUBLICATION: true, _AURIX_24H_ENDPOINT_FRESH_MS: 90 * 60000,
    _AURIX_LKG_RESULT_FIELDS: ['range', 'returnPct', 'badgeReturnPct', 'returnState', 'color', 'pointCount'],
    _wscGetFreshLastGood: () => (opts.expired ? null : rec), _aurixLkgOwner: () => opts.owner || 'u1', _aurixLkgCcy: () => 'EUR',
    lang: opts.lang || 'es', t: k => (k === 'chartDataAge' ? (a => (opts.lang === 'en' ? `data from ${a} ago` : `datos de hace ${a}`)) : k) };
  vm.createContext(c);
  vm.runInContext(fnSrc('_aurixChartLkgRestore') + fnSrc('_aurixStaleAgeSuffix'), c);
  return c;
}
{
  const c = world(10 * 60000), e = c._aurixChartLkgRestore('24h');
  ok('1 · un frame reciente (10 min) se restaura como siempre y SIN aviso de antigüedad', e && !e._aurixLkgStale && c._aurixStaleAgeSuffix(e) === '');
}
{
  const c = world(3 * 36e5), e = c._aurixChartLkgRestore('24h');
  ok('2 · un frame de hace 3 h YA NO se descarta: se restaura (antes: esqueleto vacío hasta la red)', !!e && e.points.length === 3);
  ok('2b · …marcado como antiguo, con su antigüedad', e._aurixLkgStale === true && e._aurixLkgEndAgeMs === 3 * 36e5);
  ok('2c · la cifra dice su antigüedad: «· datos de hace 3 h»', /datos de hace 3\u202Fh/.test(c._aurixStaleAgeSuffix(e)), c._aurixStaleAgeSuffix(e));
  ok('2d · línea, cifra y color siguen siendo los del MISMO frame (nada se recalcula)', e.returnPct === 2 && e.color === 'up' && e.points[2].value === 102);
}
{
  const c = world(45 * 60000); c._AURIX_24H_ENDPOINT_FRESH_MS = 30 * 60000; const e = c._aurixChartLkgRestore('24h');
  ok('3 · minutos: «datos de hace 45 min»', /hace 45\u202Fmin/.test(c._aurixStaleAgeSuffix(e)));
  const d = world(3 * 864e5), f = d._aurixChartLkgRestore('24h');
  ok('3b · días: «datos de hace 3 d»', /hace 3\u202Fd/.test(d._aurixStaleAgeSuffix(f)));
  const g = world(3 * 36e5, { lang: 'en' }), h = g._aurixChartLkgRestore('24h');
  ok('3c · en inglés: «data from 3 h ago»', /data from 3\u202Fh ago/.test(g._aurixStaleAgeSuffix(h)));
}
{
  ok('4 · la caducidad por rango sigue mandando (más viejo que su máximo ⇒ no se restaura)', world(3 * 36e5, { expired: true })._aurixChartLkgRestore('24h') === null);
  ok('4b · nunca el frame de OTRA cuenta', world(3 * 36e5, { owner: 'u2' })._aurixChartLkgRestore('24h') === null);
}
{ const i = app.indexOf('async function initPortfolioData('), b = app.slice(i, i + 4000);
  ok('6 · el historial del servidor se pide en paralelo con la fila de la cuenta (no tras el reintento de 2 s)', b.indexOf("_aurixHydrateBackendSnapshots('auth')") > 0 && b.indexOf("_aurixHydrateBackendSnapshots('auth')") < b.indexOf('await loadPortfolioFromBackend')); }
ok('7 · el frame antiguo se pinta un punto más tenue (escritorio y móvil) hasta el dato nuevo', (app.match(/classList\.toggle\('wsc-stale', !!emg\._aurixLkgStale\)/g) || []).length === 2 && /\.wsc-stale \.wsc-line[^{]*\{ opacity: \.72; \}/.test(fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8')));
ok('8 · la ruta antigua del gráfico ya no vacía la cifra que pinta el motor (destello en blanco de 17 ms)', (app.match(/if \(!\(typeof _aurixEmergencyChartOn === 'function' && _aurixEmergencyChartOn\(\)\)\) chartChangeEl\.textContent = '';/g) || []).length === 2);
// 9 · revisión v957: el historial se pide en paralelo con la fila ⇒ puede llegar antes que el epoch de reset
{ let ep = 0, saved = null, repaints = 0;
  const c = { Number, Array, _aurixPortfolioEpoch: () => ep, _aurixSrvTruthSave: r => { saved = r; }, _aurixNoteCanonicalOutcome: () => { repaints++; }, _aurixForceMergedChartRepaint() {},
    _aurixBackendSnapshots: [{ ts: 100 }, { ts: 200 }, { ts: 300 }, { ts: 400 }] };
  vm.createContext(c); vm.runInContext(fnSrc('_aurixApplyEpochFloorToSnapshots'), c);
  ok('9 · sin epoch no se toca nada', c._aurixApplyEpochFloorToSnapshots() === false && c._aurixBackendSnapshots.length === 4);
  ep = 250; const r = c._aurixApplyEpochFloorToSnapshots('remote_epoch');
  ok('9b · al llegar el epoch de un reset, lo anterior sale de memoria y de la copia local, y se repinta', r === true && c._aurixBackendSnapshots.map(x => x.ts).join() === '300,400' && saved.length === 2 && repaints === 1);
  ok('9c · idempotente (una segunda vez no repinta)', c._aurixApplyEpochFloorToSnapshots() === false && repaints === 1);
  ok('9d · se aplica al adoptar el epoch remoto y al terminar una lectura en vuelo', /_aurixApplyEpochFloorToSnapshots\('remote_epoch'\)/.test(app) && /const _epNow = [^;]+;\s*if \(_epNow > 0\) \{ rows = rows\.filter\(r => r && r\.ts >= _epNow\); _aurixBackendSnapshots = rows; \}/.test(app)); }
ok('5 · la cifra visible lleva el aviso (el pintor usa el badge con el sufijo)', /_aurixEmergencyBadgeText\(emg\) \+ \(\(typeof _aurixStaleAgeSuffix === 'function'\) \? _aurixStaleAgeSuffix\(emg\) : ''\) \+ '<\/span>'/.test(app));
ok('5b · textos en español e inglés', /chartDataAge: a => `datos de hace \$\{a\}`/.test(app) && /chartDataAge: a => `data from \$\{a\} ago`/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
