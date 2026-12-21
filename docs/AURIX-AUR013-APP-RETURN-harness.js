'use strict';
// AURIX-AUR013-APP-RETURN-harness — marcador de vuelta a la app (AUR-013)
// CONTRATO: el día del marcador es el día LOCAL de Madrid (el mismo que agrupa la consulta), la marca se
// guarda solo si el servidor confirmó el envío y un fallo se reintenta en la siguiente carga. Se ejecuta el
// código REAL de app.js (los tres trozos) con un cliente de Supabase y un almacenamiento falsos.
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const between = (a, b) => { const i = SRC.indexOf(a); const j = SRC.indexOf(b, i); if (i < 0 || j < 0) throw new Error('no encuentro ' + a); return SRC.slice(i, j); };
const DAYFN = between('function _aurixMadridDay(ms) {', '// Devuelve una promesa');
const REMOTE = between('function _aurixFunnelRemote(step) {', 'function _aurixRecordFunnelStep(step) {');
const MARK = between("    try {\n      const day = _aurixMadridDay(Date.now()), K = 'aurix_app_return_'", '    try { setTimeout(_aurixAdoptLocalDisplayName');
console.log('AURIX-AUR013-APP-RETURN\n');

// Una «carga» de la app a la hora `at`, con el almacenamiento `store` y un servidor que responde `serverOk`.
async function load(at, store, serverOk) {
  const sent = []; const timers = [];
  const ctx = { Date: class extends Date { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    setTimeout: f => timers.push(f), _aurixActiveUserId: 'u1', currentUser: { id: 'u1' }, _aurixFunnelRemoteOff: false,
    _AURIX_FUNNEL_REMOTE: /^app_return$/,
    supabaseClient: { from: () => ({ insert: row => { sent.push(row.step); return serverOk === 'throw' ? Promise.reject(new Error('offline')) : Promise.resolve(serverOk ? {} : { error: { message: 'x' } }); } }) } };
  vm.createContext(ctx);
  vm.runInContext('var _aurixFunnelRemoteOff = false;\n' + DAYFN + REMOTE + '\n(function(){\n' + MARK + '\n})();', ctx);
  timers.forEach(f => f()); await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
  return sent;
}
const mad = (iso) => Date.parse(iso); // los instantes se dan ya en UTC
(async () => {
  let st = {};
  // 23:55 Madrid (22:55Z) y 00:05 Madrid del día siguiente (23:05Z, MISMO día UTC): son dos días locales.
  let s1 = await load(mad('2026-12-01T22:55:00Z'), st, true);
  let s2 = await load(mad('2026-12-01T23:05:00Z'), st, true);
  ok('1 · 23:55 y 00:05 locales son dos días: se envían los dos (con día UTC solo se enviaba el primero)', s1.length === 1 && s2.length === 1, JSON.stringify([s1, s2, st]));
  ok('2 · la marca guarda el día de Madrid', st.aurix_app_return_u1 === '2026-12-02');
  const s3 = await load(mad('2026-12-02T10:00:00Z'), st, true);
  ok('3 · una segunda carga el mismo día local no envía otra vez', s3.length === 0);
  st = {};
  const f1 = await load(mad('2026-12-05T10:00:00Z'), st, false);
  ok('4 · si el servidor rechaza, NO se guarda la marca', f1.length === 1 && !('aurix_app_return_u1' in st));
  const f2 = await load(mad('2026-12-05T12:00:00Z'), st, 'throw');
  ok('5 · sin red tampoco se guarda', f2.length === 1 && !('aurix_app_return_u1' in st));
  const f3 = await load(mad('2026-12-05T13:00:00Z'), st, true);
  ok('6 · la siguiente carga reintenta y, confirmada, guarda la marca', f3.length === 1 && st.aurix_app_return_u1 === '2026-12-05');
  st = {};
  // Cambio de hora 25-10-2026: 23:30 CET = 22:30Z; el día local es el 25.
  await load(mad('2026-10-25T22:30:00Z'), st, true);
  ok('7 · tras el cambio de hora el día local sigue siendo el correcto', st.aurix_app_return_u1 === '2026-10-25');
  ok('8 · la marca solo se escribe dentro de la confirmación del envío', /p\.then\(sent => \{ if \(sent\) \{ try \{ localStorage\.setItem\(K, day\)/.test(MARK) && !/localStorage\.setItem\(K, day\); setTimeout/.test(MARK));
  console.log(`\n${pass}/${pass + fail} ${fail ? 'FAIL' : 'PASS'}`);
  process.exit(fail ? 1 : 0);
})();
