// AUR-030 · Embudo por herramienta (bloque `recursos` de founder_read_growth) en PostgreSQL real (PGlite) frente a la
// referencia JS, con la hora de cálculo fija. Datos FICTICIOS. Comprueba además que el cambio es ADITIVO: sin
// `recursos`, la salida es idéntica a la de la v3 (db/aur023), y que la reversión la devuelve.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/aur030-recursos-pg-test.mjs [--json salida.json]
import fs from 'node:fs';
import { pgEnv, reset, load, normalize } from './pg-env.mjs';
import { growthCohorts } from '../growth-cohorts.mjs';
const MIG = ['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql', 'db/aur011_founder_read_growth_1.sql',
  'db/aur023_founder_read_growth_3.sql', 'db/aur030_founder_read_growth_recursos.sql'];
const { db, log, version } = await pgEnv(MIG);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const out = { version, migraciones: log, casos: {} };
ok('0 · migraciones reales + v3 + AUR-030 cargan', log.every(l => l.startsWith('OK')), log.filter(l => !l.startsWith('OK')).join(' | '));
const HU = [{ id: 'sin-instrumentacion-pre-v882', desde: null, hasta: '2026-12-04T17:52:27.000Z', motivo: 'pre-v882' },
  { id: 'v936-primer-analisis', desde: '2026-12-21T13:23:36.000Z', hasta: '2026-12-21T16:31:21.000Z', motivo: 'v936' }];
const H = 3600000, iso = t => new Date(t).toISOString(), P = Date.parse('2027-01-10T12:00:00Z');
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const U = (id, created, acquisition) => ({ id, created_at: iso(created), email_confirmed_at: iso(created), raw_user_meta_data: acquisition ? { acquisition } : {} });
const her = resource => ({ channel: 'herramientas', resource, version: 1 });
const snap = (u, t) => ({ user_id: u, ts: iso(t), asset_count: 2, total_value_usd: 100 });
const ev = (u, step, t) => ({ user_id: u, step, created_at: iso(t) });
const sinRecursos = g => { const { recursos, ...rest } = g; return rest; };
async function run(nombre, fx, ahora = iso(P)) {
  fx = { huecos: HU, ...fx };
  await reset(db); await load(db, fx);
  let sql; await db.transaction(async tx => { await tx.exec('set local role service_role'); sql = (await tx.query('select public.founder_read_growth($1::timestamptz) as g', [ahora])).rows[0].g; });
  const js = growthCohorts({ now: ahora, ...normalize(fx), version: 3, recursos: true });
  const v3 = growthCohorts({ now: ahora, ...normalize(fx), version: 3 });
  const same = JSON.stringify(canon(sql)) === JSON.stringify(canon(js));
  out.casos[nombre] = { sql, js, iguales: same };
  ok(`${nombre} · SQL y JS dan exactamente lo mismo`, same, same ? '' : '\n  SQL ' + JSON.stringify(canon(sql.recursos)).slice(0, 900) + '\n  JS  ' + JSON.stringify(canon(js.recursos)).slice(0, 900));
  ok(`${nombre} · aditivo: sin \`recursos\`, idéntico a la v3`, JSON.stringify(canon(sinRecursos(sql))) === JSON.stringify(canon(v3)));
  return sql;
}
const R = (g, id) => g.recursos.find(x => x.recurso === id);

// 1 · escenario completo: dos herramientas, una vía campaña externa, portada, QA, cortesía, valor manipulado y sin recurso
const base = {
  users: [
    U('a1', P - 300 * H, her('calcular-cuatro-por-mil')), U('a2', P - 250 * H, her('calcular-cuatro-por-mil')),
    U('a3', P - 20 * H, her('calcular-cuatro-por-mil')),
    U('b1', P - 260 * H, { channel: 'herramientas', resource: 'solapamiento-fondos', version: 2, source: 'x', campaign: 'solapamiento' }),
    U('l1', P - 300 * H, { channel: 'landing', cta: 'hero' }),
    U('qa1', P - 300 * H, her('calcular-cuatro-por-mil')), U('co1', P - 300 * H, her('calcular-cuatro-por-mil')),
    U('mal', P - 300 * H, her('Solapamiento Fondos!')), U('sin', P - 300 * H, { channel: 'herramientas', version: 2, source: 'x' }),
  ],
  overrides: [{ user_id: 'qa1', reason: 'qa' }, { user_id: 'co1', reason: 'comp' }],
  snapshots: [snap('a1', P - 299 * H), snap('a2', P - 50 * H), snap('b1', P - 259 * H), snap('l1', P - 299 * H), snap('qa1', P - 299 * H), snap('co1', P - 299 * H)],
  events: [ev('a1', 'first_intel_shown', P - 298 * H), ev('a2', 'first_intel_shown', P - 49 * H), ev('b1', 'first_intel_shown', P - 258 * H),
    ev('l1', 'first_intel_shown', P - 298 * H), ev('qa1', 'first_intel_shown', P - 298 * H), ev('co1', 'first_intel_shown', P - 298 * H)],
  subscriptions: [{ user_id: 'a1', trial_start: iso(P - 290 * H) }, { user_id: 'qa1', trial_start: iso(P - 290 * H) }],
  payments: [{ user_id: 'a1', amount_paid_cents: 799, payment_intent_id: 'pi_fx_a1' }, { user_id: 'co1', amount_paid_cents: 799, payment_intent_id: 'pi_fx_co1' }],
};
let g = await run('1 escenario completo', base);
ok('1 · `version` sigue en 3 (Founder valida 2 o 3)', g.version === 3);
ok('1 · solo canal herramientas: la portada no aparece', !g.recursos.some(x => x.recurso === 'landing') && g.recursos.reduce((s, x) => s + x.registrosConfirmados, 0) === 6, JSON.stringify(g.recursos.map(x => [x.recurso, x.registrosConfirmados])));
const a = R(g, 'calcular-cuatro-por-mil');
ok('1 · 4x1000: 3 altas comerciales (fuera QA y cortesía), 2 con posición, 2 elegibles, 1 activada, 1 prueba, 1 cobro',
  a && a.registrosConfirmados === 3 && a.primeraPosicion === 2 && a.analisisVisto === 2 && a.activacionComparable.elegibles === 2 && a.activacionComparable.activadas === 1 && a.prueba === 1 && a.primerCobro === 1, JSON.stringify(a));
ok('1 · la herramienta abierta desde una campaña externa (v2) cuenta en su herramienta', R(g, 'solapamiento-fondos')?.registrosConfirmados === 1 && R(g, 'solapamiento-fondos')?.activacionComparable.activadas === 1);
ok('1 · un valor manipulado no sale tal cual: va a «otras»', R(g, 'otras')?.registrosConfirmados === 1 && !g.recursos.some(x => /[A-Z !]/.test(x.recurso)));
ok('1 · herramientas sin identificador ⇒ «sin_recurso»', R(g, 'sin_recurso')?.registrosConfirmados === 1);
ok('1 · orden: más altas primero, luego por nombre', g.recursos.map(x => x.recurso).join(',') === 'calcular-cuatro-por-mil,otras,sin_recurso,solapamiento-fondos', g.recursos.map(x => x.recurso).join(','));
ok('1 · solo agregados: ninguna clave con id, correo o importe', !/user_id|email|amount|pi_fx|00000000-0000/.test(JSON.stringify(g.recursos)));
// 1b · herramienta que la app aún no reconoce (seo-resources sin publicar): llega como external + fuente herramientas
g = await run('1b herramienta no reconocida', { users: [U('nr', P - 300 * H, { channel: 'external', source: 'herramientas', version: 2 }), U('xx', P - 300 * H, { channel: 'external', source: 'x', version: 2 })] });
ok('1b · external + fuente herramientas ⇒ «sin_recurso»; otra fuente externa no entra', g.recursos.length === 1 && R(g, 'sin_recurso')?.registrosConfirmados === 1, JSON.stringify(g.recursos));
// 2 · alta en la interrupción conocida: cuenta como alta, nunca en el denominador de activación
g = await run('2 interrupcion', { users: [U('int', Date.parse('2026-12-21T14:00:00Z'), her('solapamiento-fondos'))], snapshots: [snap('int', Date.parse('2026-12-21T15:00:00Z'))], events: [ev('int', 'first_intel_shown', Date.parse('2026-12-21T15:30:00Z'))] });
ok('2 · alta dentro del hueco ⇒ 1 alta, 0 elegibles', R(g, 'solapamiento-fondos')?.registrosConfirmados === 1 && R(g, 'solapamiento-fondos')?.activacionComparable.elegibles === 0);
// 3 · solo cortesía ⇒ la herramienta no aparece (ninguna fila vacía)
g = await run('3 solo cortesia', { users: [U('co2', P - 300 * H, her('calcular-cuatro-por-mil'))], overrides: [{ user_id: 'co2', reason: 'comp' }] });
ok('3 · una herramienta con solo cortesía no publica fila', g.recursos.length === 0);
// 4 · fuera de la ventana de 26 semanas
g = await run('4 ventana', { users: [U('viejo', P - 27 * 7 * 24 * H, her('calcular-cuatro-por-mil'))] });
ok('4 · alta de hace 27 semanas fuera', g.recursos.length === 0);
// 5 · sin datos
g = await run('5 sin datos', {});
ok('5 · sin altas ⇒ `recursos` vacío (sin muestra, no 0 %)', Array.isArray(g.recursos) && g.recursos.length === 0);
// 6 · permisos intactos
for (const [role, should] of [['anon', false], ['authenticated', false], ['service_role', true]]) {
  let allowed; try { await db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query('select public.founder_read_growth()'); }); allowed = true; } catch (_) { allowed = false; }
  ok(`6 · ${role} ${should ? 'puede' : 'no puede'} ejecutar la función`, allowed === should);
}
// 7 · reversión: vuelve la v3 de aur023 sin `recursos`; la tabla de huecos sigue
await db.exec(fs.readFileSync(new URL('../../../db/aur030_founder_read_growth_recursos_rollback.sql', import.meta.url), 'utf8'));
await reset(db); await load(db, { huecos: HU, ...base });
const rb = (await db.query('select public.founder_read_growth($1::timestamptz) as g', [iso(P)])).rows[0].g;
ok('7 · reversión: version 3, sin `recursos`, igual que la v3', rb.version === 3 && !('recursos' in rb) && JSON.stringify(canon(rb)) === JSON.stringify(canon(growthCohorts({ now: iso(P), ...normalize({ huecos: HU, ...base }), version: 3 }))));
ok('7 · reversión: la tabla de huecos se conserva', (await db.query("select count(*)::int as n from public.aurix_measurement_gaps")).rows[0].n === 2);
const jsonArg = process.argv.indexOf('--json'); if (jsonArg > 0) fs.writeFileSync(process.argv[jsonArg + 1], JSON.stringify({ ...out, resultados: res }, null, 1));
console.log(res.join('\n')); console.log(`\n${res.filter(x => x.startsWith('PASS')).length}/${res.length} ${res.some(x => x.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
