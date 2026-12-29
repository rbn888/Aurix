'use strict';
// ═════════════════════════════════════════════════════════════════
// AURIX-INTEL-RECORDS-DROP-harness — v951 · «Tu peor día» y «Tu mayor caída entre cierres»
// ═════════════════════════════════════════════════════════════════
// Revisión financiera PRE 29-12: COMPUTABLE WITH CONDITIONS. Ejecuta los bytes reales de
// `_intv23DaysCompute`, `_intv23Records` y `_intv23MaxDrop` sobre un índice flow-neutral sintético
// (4 puntos por día, hoy a medias) y comprueba cada condición.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app  = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
function constLine(n) { const m = new RegExp('^const ' + n + ' = [^\\n]*', 'm').exec(app); if (!m) throw new Error('missing ' + n); return m[0]; }
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-INTEL-RECORDS-DROP — peor día y mayor caída entre cierres\n');

const NOW = new Date(2026, 11, 29, 15, 0, 0).getTime();
// rs: rentabilidades diarias en %; opt.step = índice del día con escalón en UN intervalo; opt.gap = índice del día que falta.
function index(rs, opt) {
  opt = opt || {};
  const ts = [], vs = []; let v = 100; const d0 = new Date(NOW); d0.setHours(0, 0, 0, 0);
  const day = i => { const x = new Date(d0); x.setDate(x.getDate() - rs.length + i); return x.getTime(); };
  ts.push(day(0) - 60e3); vs.push(v);
  rs.forEach((r, i) => { const a = v, b = v * (1 + r / 100);
    if (opt.gap !== i) for (let k = 1; k <= 4; k++) { ts.push(day(i) + k * 6 * 36e5 - 60e3); vs.push(opt.step === i ? (k >= 2 ? b : a) : a + (b - a) * k / 4); }
    v = b; });
  ts.push(NOW - 60e3); vs.push(v * 1.05);
  return { valid: true, index: { timestamps: ts, values: vs } };
}
function run(rs, opt, extra) {
  const c = Object.assign({ Math, Number, String, Date, Array, JSON, lang: 'es',
    _intv21Now: () => NOW,
    _intv21Pct: (v, d, signed) => (signed && v > 0 ? '+' : (v < 0 ? '−' : '')) + Math.abs(v).toFixed(d) + ' %',
    _intv4T: (k, ...a) => k === 'intv23_rec_drop_when' ? a[0] + '→' + a[1] : k,
    _AURIX_FACT_STATUS: { AVAILABLE: 'available' },
    _aurixInvestablePerformance: () => index(rs, opt) }, extra || {});
  vm.createContext(c);
  vm.runInContext(['_INTV23_MIN_TYPICAL_DAYS', '_INTV23_MIN_RECORD_DAYS', '_INTV23_TYPICAL_FLOOR', '_INTV23_FLAT'].map(constLine).join('\n') + '\nlet _intv23DaysMemo = null;\n'
    + ['_intv23DayKey', '_intv23Days', '_intv23DaysCompute', '_intv23ShortDate', '_intv23MaxDrop', '_intv23Records'].map(fnSrc).join('\n')
    + '\nthis.R = _intv23Records;', c);
  const r = c.R();
  return r ? r.items : null;
}
const ids = items => (items || []).map(i => i.id);
const get = (items, id) => (items || []).find(i => i.id === id) || null;

// Peor día
{ const it = run([0.3, -0.2, 0.4, -0.5, 0.2, 0.6, -0.3, 0.1, 0.5]);
  ok('peor día: el día más negativo de la serie, con su signo', get(it, 'worst_day') && get(it, 'worst_day').value === '−0.50 %', JSON.stringify(it)); }
{ const it = run([0.3, -1.2, 0.4, -1.2, 0.2, 0.6, 0.1, 0.5]); ok('peor día: empate al redondeo ⇒ no se afirma', !get(it, 'worst_day'), JSON.stringify(ids(it))); }
{ const it = run([0.3, 0.2, 0.4, -9, 0.2, 0.6, 0.1, 0.5], { step: 3 }); ok('peor día: un escalón en UN intervalo (retirada no registrada) no es peor día', !get(it, 'worst_day'), JSON.stringify(ids(it))); }
{ const it = run([0.3, 0.2, 0.4, -0.02, 0.2, 0.6, 0.1, 0.5]); ok('peor día: por debajo del 0,05 % no se publica', !get(it, 'worst_day')); }

// Mayor caída entre cierres
const dropRs = [0.5, 0.4, -1.0, -1.5, -0.8, 0.6, 0.9, 0.3, -0.4, 0.2];
{ const it = run(dropRs); const d = get(it, 'max_drop');
  // pico tras el día 2 (100,90); valle tras el día 5: 100,9·0,99·0,985·0,992 → −3,26 %
  ok('mayor caída: pico → valle entre cierres, con un decimal', d && d.value === '−3.3 %', JSON.stringify(d));
  ok('…y con las fechas del pico y del valle (cierre de su día)', d && /→/.test(d.when) && !/aún/i.test(d.when), d && d.when);
  ok('el orden de la franja: mejor, peor, (racha), caída', JSON.stringify(ids(it)) === JSON.stringify(['best_day', 'worst_day', 'best_run', 'max_drop']), JSON.stringify(ids(it))); }
{ const it = run([0.5, 0.4, -1.5, 0.8, 0.9, 0.6, 0.3, -0.2, 0.1]); ok('caída de UN solo día ⇒ es el peor día y no se repite', !get(it, 'max_drop') && get(it, 'worst_day'), JSON.stringify(ids(it))); }
{ const it = run(dropRs, { gap: 6 }); ok('un HUECO de días en el periodo ⇒ no se publica la caída', !get(it, 'max_drop'), JSON.stringify(ids(it))); }
{ const it = run(dropRs.concat([0.2, 3]), { step: 11 }); ok('cualquier día NO comprobable en el periodo ⇒ no se publica la caída', !get(it, 'max_drop'), JSON.stringify(ids(it))); }
{ const it = run([0.5, -1.0, -1.0, 2.5, 0.5, -1.0, -1.0, 2.5, 0.3]); ok('dos episodios distintos empatados a un decimal ⇒ no se afirma «la mayor»', !get(it, 'max_drop'), JSON.stringify(it)); }
{ const it = run(dropRs, null, { _aurixPeakRetention: () => ({ status: 'available', maxDrawdownPct: 1.2 }) });
  ok('nunca contradice a Estabilidad: si supera su caída máxima, se calla', !get(it, 'max_drop'), JSON.stringify(ids(it))); }
{ const it = run(dropRs, null, { _aurixPeakRetention: () => ({ status: 'available', maxDrawdownPct: 3.4 }) });
  ok('…y dentro de ella, se publica', !!get(it, 'max_drop')); }
{ const it = run([-0.3, -0.4, -0.2, -0.5, -0.1, -0.6, -0.2, -0.3]);
  ok('un periodo sólo bajista también tiene franja (peor día y caída), sin mejor día', it && !get(it, 'best_day') && get(it, 'worst_day') && get(it, 'max_drop'), JSON.stringify(ids(it))); }
{ const it = run([0.3, 0.2, 0.4, 0.5, 0.2, 0.6]); ok('con menos de 7 días no hay franja', it === null); }
ok('ES/EN: «Tu mayor caída entre cierres» / «Your largest drop between daily closes», sin «máximo» ni «drawdown»',
  /intv23_rec_drop: 'Tu mayor caída entre cierres'/.test(app) && /intv23_rec_drop: 'Your largest drop between daily closes'/.test(app)
  && /intv23_rec_worst: 'Tu peor día'/.test(app) && /intv23_rec_worst: 'Your worst day'/.test(app));

console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
