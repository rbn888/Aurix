// AUR-031 · `retorno7a13` en cada objeto de `recursos` de founder_read_growth, en PostgreSQL real (PGlite), con la hora
// de cálculo fija. Datos FICTICIOS. Comprueba los recuentos caso a caso, que el cambio es ADITIVO (sin `retorno7a13`, la
// salida es idéntica a AUR-030, lo que hay en producción), los permisos y que la reversión devuelve AUR-030.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/aur031-retorno-pg-test.mjs
import fs from 'node:fs';
import { pgEnv, reset, load } from './pg-env.mjs';
const BASE = ['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql', 'db/aur011_founder_read_growth_1.sql',
  'db/aur023_founder_read_growth_3.sql', 'db/aur030_founder_read_growth_recursos.sql'];
const { db, log } = await pgEnv(BASE);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
ok('0 · migraciones reales hasta AUR-030 cargan', log.every(l => l.startsWith('OK')), log.filter(l => !l.startsWith('OK')).join(' | '));
const HU = [{ id: 'sin-instrumentacion-pre-v882', desde: null, hasta: '2026-12-04T17:52:27.000Z', motivo: 'pre-v882' }];
const H = 3600000, D = 24 * H, iso = t => new Date(t).toISOString(), P = Date.parse('2027-01-10T12:00:00Z');
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const her = resource => ({ channel: 'herramientas', resource, version: 1 });
const U = (id, created, acq = her('calcular-cuatro-por-mil')) => ({ id, created_at: iso(created), email_confirmed_at: iso(created), raw_user_meta_data: { acquisition: acq } });
const snap = (u, t) => ({ user_id: u, ts: iso(t), asset_count: 2, total_value_usd: 100 });
const ev = (u, step, t) => ({ user_id: u, step, created_at: iso(t) });
// Alta + activación a la hora (primera posición y análisis), con retornos a los días dados desde la activación.
function act(id, altaHaceDias, retornos = [], acq) {
  const a = P - altaHaceDias * D, t = a + H;
  return { users: [U(id, a, acq)], snapshots: [snap(id, t)], events: [ev(id, 'first_intel_shown', t + H), ...retornos.map(k => ev(id, 'app_return', t + H + k * D))] };
}
const merge = (...xs) => xs.reduce((m, x) => { for (const k of Object.keys(x)) m[k] = (m[k] || []).concat(x[k]); return m; }, {});
async function read(fx) {
  await reset(db); await load(db, { huecos: HU, ...fx });
  let g; await db.transaction(async tx => { await tx.exec('set local role service_role'); g = (await tx.query('select public.founder_read_growth($1::timestamptz) as g', [iso(P)])).rows[0].g; });
  return g;
}
const sinRetorno = g => ({ ...g, recursos: g.recursos.map(({ retorno7a13, ...r }) => r) });
const R = (g, id = 'calcular-cuatro-por-mil') => g.recursos.find(x => x.recurso === id);
const cortesia = merge(act('co', 30, [8]), { overrides: [{ user_id: 'co', reason: 'comp' }] });
const FX = {
  completo: merge(
    act('v8', 30, [8]),            // vuelve el día 8 → cuenta
    act('v7', 29, [7]),            // borde inferior: día 7 cuenta
    act('v13', 28, [13]),          // borde superior: día 13 cuenta
    act('n14', 30, [3, 14]),       // días 3 y 14: fuera de la ventana → maduro que no vuelve
    act('n0', 25, []),             // maduro sin ningún retorno
    act('joven', 10, [8]),         // activado hace 10 días: día 13 sin cerrar → no maduro aunque ya volviera
    act('otra', 30, [9], her('solapamiento-fondos')),
    cortesia,
    { users: [U('noact', P - 30 * D)], snapshots: [snap('noact', P - 30 * D + H)], events: [ev('noact', 'app_return', P - 20 * D)] },  // sin análisis: no activado
    { users: [U('landing', P - 30 * D, { channel: 'landing', cta: 'hero' })], snapshots: [snap('landing', P - 30 * D + H)],
      events: [ev('landing', 'first_intel_shown', P - 30 * D + 2 * H), ev('landing', 'app_return', P - 22 * D),
        ev('landing', 'app_return', P - 40 * D)] }),   // el retorno ya se medía antes de todas las activaciones
  // el retorno empezó a medirse DESPUÉS de la activación: no hay maduros medibles (ni se afirma «0 vuelven» sobre ellos)
  sinCobertura: merge(act('pre', 30, [20])),
  // activación tardía: alta hace 30 días, pero posición y análisis 5 días después (dentro de 168 h) → el día cuenta desde ahí
  tardia: { users: [U('t', P - 30 * D)], snapshots: [snap('t', P - 25 * D)], events: [ev('t', 'first_intel_shown', P - 25 * D + H), ev('t', 'app_return', P - 30 * D + 3 * H), ev('t', 'app_return', P - 14 * D)] },
};
const antes = {}; for (const k of Object.keys(FX)) antes[k] = await read(FX[k]);
await db.exec(fs.readFileSync(new URL('../../../db/aur031_founder_read_growth_retorno.sql', import.meta.url), 'utf8'));
const g = {}; for (const k of Object.keys(FX)) g[k] = await read(FX[k]);
for (const k of Object.keys(FX)) ok(`${k} · aditivo: sin \`retorno7a13\`, idéntico a AUR-030`, JSON.stringify(canon(sinRetorno(g[k]))) === JSON.stringify(canon(antes[k])));
const c = R(g.completo)?.retorno7a13;
ok('1 · 4x1000: 6 activados (fuera cortesía y no activado), 5 maduros, 3 vuelven (días 7, 8 y 13)',
  c && c.activados === 6 && c.maduros === 5 && c.vuelven === 3, JSON.stringify(c));
ok('1 · activados = las mismas activadas comparables del recurso', c && c.activados === R(g.completo).activacionComparable.activadas);
ok('1 · la otra herramienta lleva su propio recuento', JSON.stringify(canon(R(g.completo, 'solapamiento-fondos')?.retorno7a13)) === '{"activados":1,"maduros":1,"vuelven":1}', JSON.stringify(R(g.completo, 'solapamiento-fondos')?.retorno7a13));
ok('1 · solo tres claves, todas recuentos enteros (sin tasas)', g.completo.recursos.every(r => Object.keys(r.retorno7a13).sort().join() === 'activados,maduros,vuelven' && Object.values(r.retorno7a13).every(Number.isInteger)));
ok('1 · la portada no entra en `recursos`', !g.completo.recursos.some(r => r.recurso === 'landing'));
ok('1 · solo agregados: ningún id', !/"(v8|v7|v13|n14|n0|joven|co|noact|landing)"/.test(JSON.stringify(g.completo.recursos)));
const s = R(g.sinCobertura)?.retorno7a13;
ok('2 · retorno sin medir el día de activación ⇒ 1 activado, 0 maduros', s && s.activados === 1 && s.maduros === 0 && s.vuelven === 0, JSON.stringify(s));
const t = R(g.tardia, 'calcular-cuatro-por-mil')?.retorno7a13;
ok('3 · los días cuentan desde la ACTIVACIÓN, no desde el alta (retorno al día 11 tras activar)', t && t.activados === 1 && t.maduros === 1 && t.vuelven === 1, JSON.stringify(t));
ok('4 · `version` sigue en 3', g.completo.version === 3);
for (const [role, should] of [['anon', false], ['authenticated', false], ['service_role', true]]) {
  let allowed; try { await db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query('select public.founder_read_growth()'); }); allowed = true; } catch (_) { allowed = false; }
  ok(`5 · ${role} ${should ? 'puede' : 'no puede'} ejecutar la función`, allowed === should);
}
await db.exec(fs.readFileSync(new URL('../../../db/aur031_founder_read_growth_retorno_rollback.sql', import.meta.url), 'utf8'));
ok('6 · reversión: vuelve AUR-030 exacta', JSON.stringify(canon(await read(FX.completo))) === JSON.stringify(canon(antes.completo)));
console.log(res.join('\n')); console.log(`\n${res.filter(x => x.startsWith('PASS')).length}/${res.length} ${res.some(x => x.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
