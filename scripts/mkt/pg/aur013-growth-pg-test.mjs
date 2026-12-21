// AUR-013 · founder_read_growth() v2 EJECUTADA en PostgreSQL real (PGlite) con las migraciones reales de Aurix,
// comparada caso a caso con la referencia JS (scripts/mkt/growth-cohorts.mjs). Todos los datos son FICTICIOS.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/aur013-growth-pg-test.mjs [--json salida.json]
import fs from 'node:fs';
import { pgEnv, reset, load, normalize } from './pg-env.mjs';
import { growthCohorts } from '../growth-cohorts.mjs';

const MIG = ['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql', 'db/aur011_founder_read_growth_1.sql'];
const { db, log, version } = await pgEnv(MIG);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const out = { version, migraciones: log, casos: {} };
console.log(version); console.log(log.join('\n'));
ok('0 · la función v2 se crea (la v1 fallaba: aggregate function calls cannot be nested)', log.every(l => l.startsWith('OK')));

// Hora local de Madrid → instante UTC (respeta el cambio de hora).
const tzOff = t => Date.parse(new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' }).replace(' ', 'T') + 'Z') - t;
const madrid = (d, hm = '12:00') => { const g = Date.parse(`${d}T${hm}:00Z`); let t = g - tzOff(g); if (tzOff(t) !== g - t) t = g - tzOff(t); return new Date(t).toISOString(); };
const nowDb = (await db.query('select now() as n')).rows[0].n;
const T0 = new Date(nowDb).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
const day = n => new Date(Date.parse(T0 + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10); // hace n días (local)
const U = (id, alta, acq, extra = {}) => ({ id, created_at: alta, email_confirmed_at: alta, raw_user_meta_data: acq === undefined ? {} : { acquisition: acq }, ...extra });
const ret = (user_id, d, hm = '11:00') => ({ user_id, step: 'app_return', created_at: madrid(d, hm) });

async function run(name, fx) {
  // Una cuenta antigua (fuera de la ventana de 26 semanas) da a los eventos de «otro» su fila en auth.users.
  if ((fx.events || []).some(e => e.user_id === 'otro')) fx = { ...fx, users: [...(fx.users || []), U('otro', '2026-01-02T10:00:00Z', { channel: 'landing' })] };
  await reset(db); await load(db, fx);
  let sql, now;
  await db.transaction(async tx => {
    now = (await tx.query('select now() as n')).rows[0].n;
    await tx.exec('set local role service_role');
    sql = (await tx.query('select public.founder_read_growth() as g')).rows[0].g;
  });
  const js = growthCohorts({ now: new Date(now).toISOString(), ...normalize(fx) });
  // jsonb ordena las claves de los objetos: se compara en forma canónica (claves ordenadas, orden de listas intacto).
  const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
  const same = JSON.stringify(canon(sql)) === JSON.stringify(canon(js));
  out.casos[name] = { sql, js, iguales: same };
  ok(`${name} · SQL y JS dan exactamente lo mismo`, same, same ? '' : '\n  SQL ' + JSON.stringify(sql) + '\n  JS  ' + JSON.stringify(js));
  return sql;
}
const row = (g, f) => g.cohortes.find(f);

// 1 · sin datos
let g = await run('1 sin datos', {});
ok('1 · sin datos: cero cohortes, sin medición de retorno', g.cohortes.length === 0 && g.retornoMedidoDesde === null && g.campanas.length === 0);

// 2 · un grupo
g = await run('2 un grupo', { users: [U('a', madrid(day(20)), { channel: 'landing', cta: 'hero' })] });
ok('2 · un grupo: una cohorte landing/sin_fuente agrupada en «otras» (< 5)', g.cohortes.length === 1 && g.cohortes[0].canal === 'landing' && g.cohortes[0].fuente === 'otras' && g.cohortes[0].registrosConfirmados === 1);

// 3 · dos semanas × dos canales
{ const w1 = day(30), w2 = day(23); const users = [];
  for (const [i, d] of [w1, w1, w2, w2].entries()) { users.push(U('l' + i, madrid(d), { channel: 'landing' })); users.push(U('h' + i, madrid(d), { channel: 'herramientas', resource: 'prestamo-personal' })); }
  g = await run('3 dos semanas x dos canales', { users });
  ok('3 · cuatro cohortes (2 semanas × 2 canales), 2 altas en cada una', g.cohortes.length === 4 && g.cohortes.every(c => c.registrosConfirmados === 2), JSON.stringify(g.cohortes.map(c => [c.semana, c.canal, c.registrosConfirmados]))); }

// 4 · solo cortesías
g = await run('4 solo cortesias', { users: [U('c1', madrid(day(10)), { channel: 'landing' }), U('c2', madrid(day(10)), { channel: 'landing' })],
  overrides: [{ user_id: 'c1', reason: 'comp' }, { user_id: 'c2', reason: 'comp' }] });
ok('4 · solo cortesías: aparecen como cortesía y nunca en el embudo ni en campañas', g.cohortes.length === 1 && g.cohortes[0].registrosConfirmados === 0 && g.cohortes[0].cortesia === 2 && g.cohortes[0].activacion7d.den === 0 && g.campanas.length === 0);

// 5 · exclusión de QA y fundador (también si además tienen cortesía)
g = await run('5 exclusion QA y fundador', { users: [U('q', madrid(day(12)), { channel: 'landing' }), U('f', madrid(day(12)), { channel: 'landing' }), U('n', madrid(day(12)), { channel: 'landing' })],
  overrides: [{ user_id: 'q', reason: 'qa' }, { user_id: 'f', reason: 'founder' }] });
ok('5 · QA y fundador fuera de todo: solo queda la cuenta normal', g.cohortes.length === 1 && g.cohortes[0].registrosConfirmados === 1 && g.cohortes[0].cortesia === 0);

// 6 · caso de la auditoría: dos altas, solo vuelven el día siguiente → día exacto 2/2, 0/2, 0/2
{ const a = day(40); const users = ['x', 'instagram'].map((source, i) => U('r' + i, madrid(a, '11:00'), { channel: 'landing', source }));
  const events = users.flatMap(u => [ret(u.id, day(39)), ret(u.id, day(38))]); // vuelven el día 1 y el 2
  g = await run('6 auditoria dia exacto', { users, events: [ret('otro', day(60)), ...events] }); const c = g.cohortes[0];
  ok('6 · día exacto: D1 2/2, D7 0/2, D30 0/2; «primeros 7» 2/2 aparte', c.retornoD1.num === 2 && c.retornoD1.den === 2 && c.retornoD7.num === 0 && c.retornoD7.den === 2 && c.retornoD30.num === 0 && c.retornoD30.den === 2 && c.volvioPrimeros7.num === 2, JSON.stringify([c.retornoD1, c.retornoD7, c.retornoD30, c.volvioPrimeros7])); }

// 7 · fuente externa separada del canal (≥ 5 por fuente) y campañas con protección de baja muestra
{ const d = day(15), users = [];
  for (let i = 0; i < 5; i++) users.push(U('x' + i, madrid(d), { channel: 'landing', cta: 'hero', source: 'x', campaign: 'prestamos' }));
  for (let i = 0; i < 6; i++) users.push(U('i' + i, madrid(d), { channel: 'herramientas', source: 'instagram', campaign: i < 2 ? 'importacion' : 'seguimiento' }));
  users.push(U('z0', madrid(d), { channel: 'landing', source: 'newsletter', campaign: 'dic' }));
  g = await run('7 fuente y campana', { users });
  ok('7a · la fuente externa no sustituye al canal: landing/x y herramientas/instagram por separado', !!row(g, c => c.canal === 'landing' && c.fuente === 'x' && c.registrosConfirmados === 5) && !!row(g, c => c.canal === 'herramientas' && c.fuente === 'instagram' && c.registrosConfirmados === 6));
  ok('7b · una fuente con < 5 altas se agrupa en «otras»', !!row(g, c => c.fuente === 'otras' && c.registrosConfirmados === 1) && !g.cohortes.some(c => c.fuente === 'newsletter'));
  ok('7c · campañas: < 5 altas se agrupan; nunca sale una campaña pequeña con nombre', JSON.stringify(g.campanas) === JSON.stringify([{ fuente: 'instagram', campana: 'otras', registros: 6 }, { fuente: 'x', campana: 'prestamos', registros: 5 }, { fuente: 'otras', campana: 'otras', registros: 1 }]), JSON.stringify(g.campanas)); }

// 8 · 23:55 y 00:05 locales (el 00:05 local es todavía el día anterior en UTC)
{ const a = day(20);
  g = await run('8 medianoche local', { users: [U('m1', madrid(a), { channel: 'landing' }), U('m2', madrid(a), { channel: 'landing' })],
    events: [ret('otro', day(90)), ret('m1', day(19), '23:55'), ret('m2', day(18), '00:05')] }); const c = g.cohortes[0];
  ok('8 · 23:55 del día 1 cuenta como D1; 00:05 del día 2 NO cuenta como D1 aunque en UTC sea el día 1', c.retornoD1.num === 1 && c.retornoD1.den === 2); }

// 9 · cambio de hora (25-10-2026, CEST → CET) y dos dispositivos el mismo día
g = await run('9 cambio de hora y dos dispositivos', { users: [U('d1', madrid('2026-10-24', '23:30'), { channel: 'landing' })],
  events: [ret('otro', '2026-07-01'), ret('d1', '2026-10-25', '23:30'), ret('d1', '2026-10-25', '23:40'), ret('d1', '2026-10-31', '00:30')] });
{ const c = g.cohortes[0];
  ok('9 · cruzando el cambio de hora: D1 y D7 por día local; dos dispositivos el mismo día cuentan una vez', c.retornoD1.num === 1 && c.retornoD7.num === 1 && c.retornoD1.den === 1 && c.semana === '2026-10-19', JSON.stringify(c)); }

// 10 · activación a 168 h efectivas y días abiertos
{ const nowMs = Date.parse(nowDb);
  const almost = new Date(nowMs - 167 * 3600000).toISOString(), old = new Date(nowMs - 200 * 3600000).toISOString(), oldMs = nowMs - 200 * 3600000;
  g = await run('10 activacion 168 h y dias abiertos', {
    users: [U('v1', almost, { channel: 'landing' }), U('v2', old, { channel: 'landing' }), U('v3', old, { channel: 'landing' }), U('y', madrid(day(1), '09:00'), { channel: 'landing' })],
    snapshots: [{ user_id: 'v2', ts: new Date(oldMs + 167 * 3600000).toISOString(), asset_count: 1, total_value_usd: 10 }, { user_id: 'v3', ts: new Date(oldMs + 3600000).toISOString(), asset_count: 1, total_value_usd: 10 }],
    events: [{ user_id: 'v2', step: 'first_intel_shown', created_at: new Date(oldMs + 169 * 3600000).toISOString() }, { user_id: 'v3', step: 'first_intel_shown', created_at: new Date(oldMs + 2 * 3600000).toISOString() }, ret('y', day(0), '08:00'), ret('otro', day(90))] });
  const tot = k => g.cohortes.reduce((s, c) => ({ num: s.num + c[k].num, den: s.den + c[k].den }), { num: 0, den: 0 });
  ok('10a · activación: 167 h fuera del denominador; análisis a 169 h no activa; a 2 h sí', JSON.stringify(tot('activacion7d')) === JSON.stringify({ num: 1, den: 2 }), JSON.stringify(tot('activacion7d')));
  ok('10b · el alta de ayer no entra en D1: su día 1 (hoy) no ha cerrado', tot('retornoD1').den === 3 && tot('retornoD1').num === 0, JSON.stringify(tot('retornoD1'))); }

// 11 · cobertura, prueba y primer cobro (reglas AUR-007)
g = await run('11 cobertura prueba y cobro', {
  users: [U('p1', madrid(day(50)), { channel: 'landing' }), U('p2', madrid(day(20)), { channel: 'landing' })],
  events: [ret('otro', day(30)), ret('p2', day(19))],
  subscriptions: [{ user_id: 'p1', status: 'active', trial_start: madrid(day(50)), trial_end: madrid(day(20)) }],
  payments: [{ user_id: 'p1', amount_paid_cents: 799, payment_intent_id: 'pi_1', billing_reason: 'subscription_cycle' }, { user_id: 'p2', amount_paid_cents: 799, payment_intent_id: null }] });
{ const t = g.cohortes.reduce((s, c) => ({ prueba: s.prueba + c.prueba, cobro: s.cobro + c.primerCobro, d1: s.d1 + c.retornoD1.den }), { prueba: 0, cobro: 0, d1: 0 });
  ok('11 · el alta anterior al inicio de la medición no entra en retorno; prueba 1; cobro sin payment intent no es cobro', t.prueba === 1 && t.cobro === 1 && t.d1 === 1 && g.retornoMedidoDesde === day(30), JSON.stringify(t)); }

// 12 · permisos efectivos
for (const [role, should] of [['anon', false], ['authenticated', false], ['service_role', true]]) {
  let allowed; try { await db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query('select public.founder_read_growth()'); }); allowed = true; } catch (e) { allowed = false; }
  ok(`12 · ${role} ${should ? 'puede' : 'no puede'} ejecutar la función`, allowed === should);
}
// 13 · reversión
try { await db.exec(fs.readFileSync(new URL('../../../db/aur011_founder_read_growth_1_rollback.sql', import.meta.url), 'utf8')); } catch (e) { ok('13 · reversión', false, e.message); }
const gone = (await db.query("select count(*)::int as n from pg_proc where proname = 'founder_read_growth'")).rows[0].n === 0;
ok('13 · la reversión retira la función', gone);

const jsonArg = process.argv.indexOf('--json');
if (jsonArg > 0) fs.writeFileSync(process.argv[jsonArg + 1], JSON.stringify({ ...out, resultados: res }, null, 1));
console.log(res.join('\n'));
console.log(`\n${res.filter(r => r.startsWith('PASS')).length}/${res.length} ${res.some(r => r.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
