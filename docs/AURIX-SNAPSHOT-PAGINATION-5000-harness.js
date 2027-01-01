'use strict';
// ═══════════════════════════════════════════════════════════════════════════════════════════
// AURIX-SNAPSHOT-PAGINATION-5000-harness — A100-02 bloque 01 (Dirección): «¿el limit(5000) ascendente trunca
// históricos? Prueba con cuentas de más de 5.000». Se EJECUTA `_aurixFetchBackendSnapshots` del bundle contra
// un servidor simulado que, como PostgREST, recorta cada respuesta a 1000 filas SIN avisar. Datos ficticios.
//   · 7.000 filas (más que el antiguo limit(5000)) ⇒ llegan TODAS, sin hueco y sin marca de recorte;
//   · 13.000 filas (más que el presupuesto de 12 páginas) ⇒ llegan las 12.000 MÁS RECIENTES, contiguas, y se
//     declara el recorte (falta la cola ANTIGUA, nunca la reciente);
//   · un fallo de página ⇒ null (se reintenta), nunca un historial corto presentado como completo.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path'), vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  → ' + x : '')); } };
const body = n => { const i = app.indexOf('\nasync function ' + n + '('); if (i < 0) return null; const j = app.indexOf('\nfunction ', i + 1), k = app.indexOf('\nasync function ', i + 1); const e = Math.min(j < 0 ? app.length : j, k < 0 ? app.length : k); return app.slice(i + 1, e); };
const src = body('_aurixFetchBackendSnapshots');
console.log('AURIX-SNAPSHOT-PAGINATION-5000 — historial de más de 5.000 capturas, ejecutado\n');
ok('0.1 la función se extrae del bundle', !!src);
ok('0.2 ya no hay limit(5000) en el CÓDIGO de la lectura (los comentarios lo recuerdan)', !/\.limit\(5000\)/.test((src || '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n')));

const STEP = 15 * 60e3, NOW = Date.parse('2027-01-01T12:00:00Z');
function server(n, { failPage = -1 } = {}) {
  const rows = Array.from({ length: n }, (_, i) => ({ ts: new Date(NOW - (n - 1 - i) * STEP).toISOString(), total_value_usd: 1000 + i, real_estate: 0, category_values: {} }));
  let calls = 0;
  const q = () => {
    const f = { gte: null, lt: null, asc: true, count: false };
    const o = {
      select: (c, opt) => { f.count = !!(opt && opt.count); return o; },
      eq: () => o, gte: (k, v) => { f.gte = v; return o; }, lt: (k, v) => { f.lt = v; return o; },
      order: (k, opt) => { f.asc = !!(opt && opt.ascending); return o; }, limit: () => o,
      then: (res, rej) => {
        const page = calls++;
        if (page === failPage) return Promise.resolve({ data: null, error: { message: 'x' } }).then(res, rej);
        let r = rows.filter(x => (!f.gte || x.ts >= f.gte) && (!f.lt || x.ts < f.lt));
        r = f.asc ? r : r.slice().reverse();
        return Promise.resolve({ data: r.slice(0, 1000), error: null, count: f.count ? r.length : undefined }).then(res, rej);   // max-rows 1000, sin aviso
      },
    };
    return o;
  };
  return { client: { from: () => q() }, rows };
}
async function fetchWith(n, opt) {
  const s = server(n, opt);
  const sb = { console: { warn() {}, log() {} }, Date, Math, Number, Array, Object, JSON, Promise, isFinite,
    supabaseClient: s.client, currentUser: { id: 'u' }, window: {} };
  vm.createContext(sb);
  vm.runInContext(`var _AURIX_BACKEND_SNAPSHOTS_ENABLED = true; var _AURIX_BACKEND_SNAPSHOT_LOOKBACK_DAYS = 3650;
    var _AURIX_BACKEND_SNAPSHOT_PAGE = 1000; var _AURIX_BACKEND_SNAPSHOT_MAX_PAGES = 12; var _aurixBackendSnapshotsTruncated = false;
    function _aurixRejectStalePriceSpikes(x) { return x; }
    ${src}`, sb);
  const out = await vm.runInContext('_aurixFetchBackendSnapshots()', sb);
  return { out, truncated: vm.runInContext('_aurixBackendSnapshotsTruncated', sb), rows: s.rows };
}
const contiguous = a => a.every((p, i) => i === 0 || p.ts - a[i - 1].ts === STEP);

(async () => {
  console.log('\n1 — 7.000 capturas (más que el antiguo limit(5000)):');
  { const r = await fetchWith(7000);
    ok('1.1 llegan las 7.000', Array.isArray(r.out) && r.out.length === 7000, r.out && r.out.length);
    ok('1.2 de la más antigua a la más reciente, sin hueco', r.out && contiguous(r.out) && r.out[r.out.length - 1].ts === NOW);
    ok('1.3 sin marca de recorte', r.truncated === false); }
  console.log('\n2 — 13.000 capturas (más que el presupuesto de 12 páginas):');
  { const r = await fetchWith(13000);
    ok('2.1 llegan 12.000', r.out && r.out.length === 12000, r.out && r.out.length);
    ok('2.2 son las MÁS RECIENTES (la última es la de ahora) y contiguas', r.out && r.out[r.out.length - 1].ts === NOW && contiguous(r.out));
    ok('2.3 el recorte se declara (falta la cola antigua)', r.truncated === true); }
  console.log('\n3 — Un fallo de página:');
  { const r = await fetchWith(7000, { failPage: 3 });
    ok('3.1 devuelve null (se reintenta), nunca un historial corto como completo', r.out === null); }
  console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
