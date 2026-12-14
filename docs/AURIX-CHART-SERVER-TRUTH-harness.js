'use strict';
// AURIX-CHART-SERVER-TRUTH-harness — v921 · UNA SOLA VERDAD del gráfico (founder: «una única verdad, como hacen
// las mejores plataformas»). Ejecuta los bytes reales de app.js:
//  · la historia del gráfico son las capturas del SERVIDOR (`portfolio_snapshots`, iguales para todos los
//    dispositivos) + sólo los puntos en vivo POSTERIORES a la última captura;
//  · la rentabilidad ancla en la primera captura del rango (antes saltaba las del servidor y anclaba en la
//    historia local: «Historial insuficiente» en 7D/30D/1A con meses de capturas);
//  · el límite por cambio de base del tipo (puntos ANTIGUOS del cliente) no se aplica a una captura del servidor;
//  · copia local de las capturas, de ESTA cuenta, reciente y filtrada por el epoch de reset, para pintar al
//    instante al recargar; y el primer pintado se dispara antes de esperar a la red.
// Reproducción con datos reales (no versionados): cuenta de 6 activos 7D −2,09 %, 30D −12,42 %, TOTAL −9,60 %,
// idénticos al cálculo directo sobre las capturas del servidor.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(i) { let k = app.indexOf('{', i), d = 0; for (; k < app.length; k++) { const c = app[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return app.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(i); }
function constSrc(n) { const m = app.match(new RegExp('const ' + n + ' = [^;]+;')); if (!m) throw new Error('missing const ' + n); return m[0].replace(/^const /, 'var '); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-CHART-SERVER-TRUTH — el historial del gráfico es el del servidor\n');

const NOW = Date.parse('2026-12-14T15:00:00Z');
function world(opts) {
  opts = opts || {};
  const store = {};
  const c = {
    Math, Number, JSON, Array, Object, Infinity, isFinite, String,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    currentUser: opts.user === null ? null : { id: opts.user || 'u1' },
    _AURIX_BACKEND_SNAPSHOTS_ENABLED: true,
    _aurixBackendSnapshots: opts.backend || [],
    _aurixCanonicalCatHistory: opts.local || [], categoryHistory: opts.local || [],
    _aurixPortfolioEpoch: () => opts.epoch || 0,
    _AURIX_SNAP_NEAR_MS: 60000, _AURIX_SNAP_NEAR_FRAC: 0.001, _AURIX_SNAP_FE_AUTHORITY_MS: 5 * 60000,
  };
  vm.createContext(c);
  const consts = ['_AURIX_SRV_TRUTH_KEY', '_AURIX_SRV_TRUTH_FRESH_MS'].map(constSrc).join('\n');
  const flag = 'var _AURIX_CHART_SERVER_TRUTH = ' + (opts.flagOff ? 'false' : 'true') + ';';
  vm.runInContext(consts + '\n' + flag + '\nvar _aurixSrvTruthMemo = { key: null, rows: null };\n' +
    ['_aurixNormalizeBackendSnapshot', '_aurixMergeSnapshotSources', '_aurixSrvTruthSave', '_aurixSrvTruthCached', '_aurixServerTruthRows',
     '_aurixChartServerAuthoritative', '_aurixIsServerTruthTs', '_aurixServerTruthSource', '_aurixHistorySourceForDisplay', '_aurixCanonicalReturnAnchorIndex'].map(fnSrc).join('\n'), c);
  c.store = store;
  return c;
}
const H = 36e5;
const be = (n, stepMin = 15, endAgoMin = 5, base = 100000) => Array.from({ length: n }, (_, i) => ({ ts: NOW - endAgoMin * 60000 - (n - 1 - i) * stepMin * 60000, total_value_usd: base + i, real_estate: 0, source: 'backend_snapshot' }));
const fe = (ts, total) => ({ ts, total, real_estate: 0 });

// 1 · Con capturas: la fuente es el servidor + SÓLO el tramo en vivo posterior a la última captura
{
  const B = be(200);
  const lastBe = B[B.length - 1].ts;
  const local = [fe(NOW - 30 * H, 90000), fe(NOW - 3 * H, 101500), fe(lastBe - 1000, 99999), fe(lastBe + 60000, 100250), fe(lastBe + 120000, 100260)];
  const c = world({ backend: B, local });
  const src = c._aurixHistorySourceForDisplay();
  const nBe = src.filter(p => p.source === 'backend_snapshot').length, tail = src.filter(p => p.source !== 'backend_snapshot');
  ok('1 · la historia es la del servidor (todas sus capturas)', nBe === 200, nBe);
  ok('1b · del dispositivo sólo cuentan los puntos POSTERIORES a la última captura (el «ahora»)', tail.length === 2 && tail.every(p => p.ts > lastBe), JSON.stringify(tail.map(p => p.ts - lastBe)));
  ok('1c · ningún punto local dentro del tramo del servidor (no hay dientes de sierra entre dispositivos)', !src.some(p => p.source !== 'backend_snapshot' && p.ts <= lastBe));
  ok('1d · ordenada por tiempo', src.every((p, i) => i === 0 || p.ts >= src[i - 1].ts));
}
// 2 · Sin capturas (cuenta recién creada) ⇒ historia local, como antes
{
  const local = [fe(NOW - 2 * H, 1000), fe(NOW - H, 1010)];
  const c = world({ backend: [], local });
  ok('2 · sin capturas del servidor ⇒ la historia local (cuenta nueva)', c._aurixHistorySourceForDisplay().length === 2 && !c._aurixChartServerAuthoritative());
}
// 3 · Copia local: guarda compacta, se usa mientras no hay lectura, sólo de ESTA cuenta, reciente y tras el epoch
{
  const B = be(100);
  const a = world({ backend: B });
  a._aurixSrvTruthSave(B);
  const raw = a.store['aurix_srv_truth_v1'];
  ok('3 · la copia se guarda compacta y sellada con la cuenta', !!raw && JSON.parse(raw).u === 'u1' && Array.isArray(JSON.parse(raw).r[0]) && raw.length < 100 * 40);
  const b = world({ backend: [] }); b.store['aurix_srv_truth_v1'] = raw; b._aurixSrvTruthMemo = { key: null, rows: null };
  ok('3b · al recargar, sin lectura todavía, la fuente es la copia del servidor', b._aurixChartServerAuthoritative() && b._aurixHistorySourceForDisplay().filter(p => p.source === 'backend_snapshot').length === 100);
  const o = world({ backend: [], user: 'u2' }); o.store['aurix_srv_truth_v1'] = raw;
  ok('3c · la copia de OTRA cuenta nunca se usa', !o._aurixChartServerAuthoritative());
  const e = world({ backend: [], epoch: B[50].ts }); e.store['aurix_srv_truth_v1'] = raw;
  ok('3d · tras un reset, las capturas anteriores al epoch no se usan', e._aurixServerTruthRows().length === 50 && e._aurixServerTruthRows()[0].ts >= B[50].ts);
  const old = be(100, 15, 7 * 60);   // última captura hace 7 h
  const s = world({ backend: old }); s._aurixSrvTruthSave(old);
  const st = world({ backend: [] }); st.store['aurix_srv_truth_v1'] = s.store['aurix_srv_truth_v1'];
  ok('3e · una copia vieja (> 6 h) no se pinta: se espera a la lectura fresca', !st._aurixChartServerAuthoritative());
  const anon = world({ backend: [], user: null }); anon.store['aurix_srv_truth_v1'] = raw;
  ok('3f · sin sesión no hay copia', !anon._aurixChartServerAuthoritative());
}
// 4 · Ancla de la rentabilidad: con el servidor como fuente, la primera captura del rango
{
  const pts = [{ ts: 1, value: 10, raw: { source: 'backend_snapshot' } }, { ts: 2, value: 11, raw: { source: 'backend_snapshot' } }, { ts: 3, value: 12, raw: {} }];
  const c = world({ backend: be(10) });
  ok('4 · con capturas, el ancla es el PRIMER punto (antes saltaba las del servidor)', c._aurixCanonicalReturnAnchorIndex(pts, true) === 0);
  const n = world({ backend: [] });
  ok('4b · sin capturas, el comportamiento anterior no cambia', n._aurixCanonicalReturnAnchorIndex(pts, true) === 2);
}
// 5 · Tramo del servidor (para el límite de base del tipo)
{
  const B = be(20); const c = world({ backend: B });
  ok('5 · un instante dentro del tramo de capturas pertenece al servidor', c._aurixIsServerTruthTs(B[3].ts) && !c._aurixIsServerTruthTs(B[19].ts + 1) && !c._aurixIsServerTruthTs(B[0].ts - 1));
  ok('5b · el límite por cambio de base del tipo no se aplica a una ventana que empieza en una captura del servidor (una regla para gráfico, Intelligence y hechos)',
    /function _aurixFxBasisLimited\(startTs\) \{\s*try \{[\s\S]{0,500}if \(typeof _aurixIsServerTruthTs === 'function' && _aurixIsServerTruthTs\(startTs\)\) return false;\s*const b = _aurixFxBasisBoundary\(\)/.test(app));
}
ok('5c · `_aurixRangeReturn` (la base que exige Intelligence) mira el instante REAL del primer punto (antes `first` era un número y `first.ts` undefined ⇒ limitado siempre)',
  /_aurixFxBasisLimited\(work\[0\]\.ts\)\)\) \{ out\.fxBasisLimited = true; return out; \}/.test(app) && !/_aurixFxBasisLimited\(first\.ts\)\)\) \{ out\.fxBasisLimited = true; return out; \}/.test(app));
// 6 · Interruptor de vuelta atrás
{
  const B = be(50); const local = [fe(B[10].ts + 1000, 5)];
  const c = world({ backend: B, local, flagOff: true });
  ok('6 · con el interruptor apagado se vuelve a la mezcla anterior', c._aurixHistorySourceForDisplay().some(p => p.source !== 'backend_snapshot' && p.ts < B[49].ts));
}
// 7 · Cableado
{
  ok('7 · la copia se guarda con cada lectura completa del historial', /_aurixBackendSnapshots = rows;[^\n]*\n\s*try \{ _aurixSrvTruthSave\(rows\); \}/.test(app));
  ok('7b · la copia se purga con el estado del usuario (logout y cambio de cuenta)', /const PORTFOLIO_KEYS = \[[\s\S]{0,400}'aurix_srv_truth_v1'/.test(app));
  const i = app.indexOf('async function initPortfolioData('); const body = app.slice(i, i + 3000);
  ok('7c · al arrancar se pinta ANTES de esperar a la red (el último frame bueno, nunca en blanco)',
    body.indexOf('renderWealthCurve(false)') > 0 && body.indexOf('renderWealthCurve(false)') < body.indexOf('await loadPortfolioFromBackend'));
}
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
