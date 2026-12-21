// AUR-023 · Activación COMPARABLE (founder_read_growth v3) en PostgreSQL real (PGlite) frente a la referencia JS,
// con la hora de cálculo fija. Escenario de la auditoría: 5 cuentas ⇒ 1/3 con 2 excluidas. Datos FICTICIOS.
// AUR-028: huecos en la tabla única public.aurix_measurement_gaps, ventana de 168 h solapada con un hueco y límites temporales.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/aur023-activation-pg-test.mjs [--json salida.json]
import fs from 'node:fs';
import { pgEnv, reset, load, normalize } from './pg-env.mjs';
import { growthCohorts } from '../growth-cohorts.mjs';
const MIG = ['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql', 'db/aur011_founder_read_growth_1.sql', 'db/aur023_founder_read_growth_3.sql'];
const { db, log, version } = await pgEnv(MIG);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const out = { version, migraciones: log, casos: {} };
ok('0 · migraciones reales + v2 + v3 cargan (la v3 sustituye a la v2)', log.every(l => l.startsWith('OK')), log.filter(l => !l.startsWith('OK')).join(' | '));
{ const g = (await db.query("select id, desde, hasta from public.aurix_measurement_gaps order by id")).rows;
  ok('0b · la migración registra los dos huecos conocidos en la tabla única', g.length === 2 && g[0].id === 'sin-instrumentacion-pre-v882' && g[0].desde === null
    && g[1].id === 'v936-primer-analisis' && new Date(g[1].desde).toISOString() === '2026-12-21T13:23:36.000Z' && g[1].hasta !== null, JSON.stringify(g)); }
// Huecos de las pruebas (los mismos de la migración, con el cierre de prueba de la v936 a las 18:00 UTC).
const HU = [{ id: 'sin-instrumentacion-pre-v882', desde: null, hasta: '2026-12-04T17:52:27.000Z', motivo: 'pre-v882' },
  { id: 'v936-primer-analisis', desde: '2026-12-21T13:23:36.000Z', hasta: '2026-12-21T18:00:00.000Z', motivo: 'v936' }];
const H = 3600000, iso = t => new Date(t).toISOString();
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const U = (id, created, confirmed) => ({ id, created_at: iso(created), email_confirmed_at: iso(confirmed ?? created), raw_user_meta_data: { acquisition: { channel: 'landing' } } });
const snap = (u, t) => ({ user_id: u, ts: iso(t), asset_count: 2, total_value_usd: 100 });
const ev = (u, step, t) => ({ user_id: u, step, created_at: iso(t) });
async function run(nombre, fx, ahora) {
  fx = { huecos: HU, ...fx };
  await reset(db); await load(db, fx);
  let sql; await db.transaction(async tx => { await tx.exec('set local role service_role'); sql = (await tx.query('select public.founder_read_growth($1::timestamptz) as g', [ahora])).rows[0].g; });
  const js = growthCohorts({ now: ahora, ...normalize(fx), version: 3 });
  const same = JSON.stringify(canon(sql)) === JSON.stringify(canon(js));
  out.casos[nombre] = { sql, js, iguales: same };
  ok(`${nombre} · SQL y JS dan exactamente lo mismo`, same, same ? '' : '\n  SQL ' + JSON.stringify(canon(sql)).slice(0, 900) + '\n  JS  ' + JSON.stringify(canon(js)).slice(0, 900));
  const tot = { sinCobertura: 0, ventanaParcial: 0, ventanaParcialActivadas: 0, inmaduras: 0, elegibles: 0, activadas: 0, cortesia: 0, registros: 0 };
  for (const c of sql.cohortes) { for (const k of ['sinCobertura', 'ventanaParcial', 'ventanaParcialActivadas', 'inmaduras', 'elegibles', 'activadas']) tot[k] += c.activacionComparable[k]; tot.cortesia += c.cortesia; tot.registros += c.registrosConfirmados; }
  return { sql, tot };
}
const P = Date.parse('2026-12-20T12:00:00Z');
const base = {
  users: [U('pre', Date.parse('2026-12-01T10:00:00Z')), U('h167', P - 167 * H), U('h168', P - 168 * H), U('pos', P - 200 * H), U('a169', P - 200 * H)],
  snapshots: [snap('pre', Date.parse('2026-12-01T11:00:00Z')), snap('h168', P - 167 * H), snap('pos', P - 199 * H), snap('a169', P - 199 * H), snap('h167', P - 166 * H)],
  events: [ev('pre', 'first_intel_shown', Date.parse('2026-12-01T12:00:00Z')), ev('h168', 'first_intel_available', P - 166.5 * H), ev('h168', 'first_intel_shown', P - 166 * H), ev('h168', 'first_intel_cta', P - 165.9 * H),
    ev('a169', 'first_intel_shown', P - 31 * H), ev('h167', 'first_intel_shown', P - 165 * H)],
};
let r = await run('1 cinco cuentas', base, iso(P));
ok('1 · 1/3 activadas con 2 excluidas (anterior a la cobertura y 167 h)', r.tot.activadas === 1 && r.tot.elegibles === 3 && r.tot.sinCobertura === 1 && r.tot.inmaduras === 1, JSON.stringify(r.tot));
ok('1b · la serie histórica se conserva aparte (activacion7d)', r.sql.cohortes.every(c => c.activacion7d && typeof c.activacion7d.den === 'number'));
ok('1c · exposición ≠ lectura: disponible 1, mostrado 4, abierto 1', (() => { const a = r.sql.cohortes.reduce((s, c) => ({ d: s.d + c.analisis.disponible, m: s.m + c.analisis.mostrado, o: s.o + c.analisis.abierto }), { d: 0, m: 0, o: 0 }); return a.d === 1 && a.m === 4 && a.o === 1; })());
// 2 · con QA y cortesías (activadas en la ventana) el resultado comercial no cambia
const conQA = { ...base, users: [...base.users, U('qa1', P - 200 * H), U('co1', P - 200 * H)], snapshots: [...base.snapshots, snap('qa1', P - 199 * H), snap('co1', P - 199 * H)],
  events: [...base.events, ev('qa1', 'first_intel_shown', P - 198 * H), ev('co1', 'first_intel_shown', P - 198 * H)], overrides: [{ user_id: 'qa1', reason: 'qa' }, { user_id: 'co1', reason: 'comp' }] };
r = await run('2 con QA y cortesía', conQA, iso(P));
ok('2 · QA y cortesía no cambian el 1/3 (la cortesía se cuenta aparte)', r.tot.activadas === 1 && r.tot.elegibles === 3 && r.tot.cortesia === 1 && r.tot.registros === 5, JSON.stringify(r.tot));
// 3 · confirmación tardía: el reloj empieza en created_at (no en la confirmación)
r = await run('3 confirmacion tardia', { users: [U('tarde', P - 200 * H, P - 150 * H)], snapshots: [snap('tarde', P - 49 * H)], events: [ev('tarde', 'first_intel_shown', P - 48 * H)] }, iso(P));
ok('3 · confirma 50 h tarde y activa a las 152 h del alta ⇒ cuenta (reloj desde created_at; diferencia documentada)', r.tot.activadas === 1 && r.tot.elegibles === 1);
// 4 · zona horaria: domingo 06-12 23:30 UTC = lunes 07-12 00:30 Madrid ⇒ semana del 07-12; las 168 h no dependen de la zona
r = await run('4 zona horaria', { users: [U('tz', Date.parse('2026-12-06T23:30:00Z'))], snapshots: [snap('tz', Date.parse('2026-12-07T00:00:00Z'))], events: [ev('tz', 'first_intel_shown', Date.parse('2026-12-13T23:29:00Z'))] }, iso(P));
ok('4 · alta domingo 23:30 UTC (lunes 00:30 Madrid) = semana del 07-12; análisis a las 167 h 59 min ⇒ activada', r.sql.cohortes[0].semana === '2026-12-07' && r.tot.activadas === 1, JSON.stringify([r.sql.cohortes[0].semana, r.tot]));
// 5 · alta dentro de la interrupción conocida (v936, importación sin primer análisis) ⇒ sin cobertura, aunque active
r = await run('5 interrupcion', { users: [U('int', Date.parse('2026-12-21T14:00:00Z'))], snapshots: [snap('int', Date.parse('2026-12-21T15:00:00Z'))], events: [ev('int', 'first_intel_shown', Date.parse('2026-12-21T16:00:00Z'))] }, '2026-12-30T12:00:00.000Z');
ok('5 · alta en la interrupción (21-12 13:23 UTC →) ⇒ sin cobertura, no entra en el denominador', r.tot.sinCobertura === 1 && r.tot.elegibles === 0);
// 6 · señal anterior al alta (imposible en uso real; reloj desajustado) no activa
r = await run('6 senal anterior', { users: [U('ant', P - 200 * H)], snapshots: [snap('ant', P - 201 * H)], events: [ev('ant', 'first_intel_shown', P - 199 * H)] }, iso(P));
ok('6 · una señal anterior al alta no cuenta', r.tot.activadas === 0 && r.tot.elegibles === 1);
// 7 · sin datos ⇒ sin muestra (cero cohortes)
r = await run('7 sin datos', {}, iso(P));
ok('7 · sin altas ⇒ cohortes vacías (sin muestra, no 0 %)', r.sql.cohortes.length === 0);
// 10 · LÍMITES TEMPORALES (ventana [alta, alta + 168 h), huecos [desde, hasta))
const T = s => Date.parse(s), D = '2026-12-21T13:23:36.000Z', E = '2026-12-21T18:00:00.000Z';
const lim = [['en_inicio', T(D), 'sinCobertura'], ['1ms_antes_inicio', T(D) - 1, 'ventanaParcial'], ['en_cierre', T(E), 'elegibles'],
  ['justo_168h_antes', T(D) - 168 * H, 'elegibles'], ['168h_antes_mas_1s', T(D) - 168 * H + 1000, 'ventanaParcial'],
  ['fin_pre_v882', T('2026-12-04T17:52:27Z'), 'elegibles'], ['1s_antes_fin_pre_v882', T('2026-12-04T17:52:26Z'), 'sinCobertura']];
for (const [n, c, esperado] of lim) {
  r = await run('10 limite ' + n, { users: [U(n, c)] }, '2027-01-15T12:00:00.000Z');
  ok(`10 · límite ${n} (${iso(c)}) ⇒ ${esperado}`, r.tot[esperado] === 1 && Object.entries(r.tot).filter(([k, v]) => !['registros', 'cortesia', esperado].includes(k) && v).length === 0, JSON.stringify(r.tot));
}
// 11 · interrupción PARCIAL: alta 3 h antes del hueco y activada antes de que empiece ⇒ aparte, nunca en el denominador
r = await run('11 parcial', { users: [U('par', T(D) - 3 * H)], snapshots: [snap('par', T(D) - 2 * H)], events: [ev('par', 'first_intel_shown', T(D) - H)] }, '2027-01-15T12:00:00.000Z');
ok('11 · ventana solapada con el hueco ⇒ ventanaParcial 1 (activada 1), elegibles 0', r.tot.ventanaParcial === 1 && r.tot.ventanaParcialActivadas === 1 && r.tot.elegibles === 0 && r.tot.activadas === 0, JSON.stringify(r.tot));
// 12 · antes, durante y después de la incidencia, a la vez
r = await run('12 antes durante despues', { users: [U('antes', T(D) - 200 * H), U('durante', T(D) + H), U('despues', T(E) + H)],
  snapshots: [snap('antes', T(D) - 199 * H), snap('durante', T(D) + 2 * H), snap('despues', T(E) + 2 * H)],
  events: [ev('antes', 'first_intel_shown', T(D) - 198 * H), ev('durante', 'first_intel_shown', T(D) + 3 * H), ev('despues', 'first_intel_shown', T(E) + 3 * H)] }, '2027-01-15T12:00:00.000Z');
ok('12 · antes (ventana completa antes del hueco) y después ⇒ 2/2 elegibles activadas; durante ⇒ sin cobertura', r.tot.elegibles === 2 && r.tot.activadas === 2 && r.tot.sinCobertura === 1 && r.tot.ventanaParcial === 0, JSON.stringify(r.tot));
// 13 · interrupción ABIERTA (sin cierre todavía): todo lo posterior queda sin cobertura y la ventana que la toca, aparte
r = await run('13 abierta', { huecos: [HU[0], { ...HU[1], hasta: null }], users: [U('tras', T(E) + H), U('roza', T(D) - 10 * H)] }, '2027-01-15T12:00:00.000Z');
ok('13 · hueco abierto ⇒ el alta posterior sin cobertura y la anterior que lo roza, ventana parcial', r.tot.sinCobertura === 1 && r.tot.ventanaParcial === 1 && r.tot.elegibles === 0, JSON.stringify(r.tot));
ok('13b · la salida declara la interrupción abierta (hasta = null) con su id y motivo', JSON.stringify(r.sql.interrupciones) === JSON.stringify([{ desde: D, hasta: null, id: 'v936-primer-analisis', motivo: 'v936' }].map(x => Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])))) || (r.sql.interrupciones.length === 1 && r.sql.interrupciones[0].hasta === null && r.sql.interrupciones[0].id === 'v936-primer-analisis'), JSON.stringify(r.sql.interrupciones));
// 14 · una interrupción FUTURA se registra con UNA fila: sin tocar función, referencia JS, Founder ni informes
const futura = { id: 'futura-ejemplo', desde: '2027-01-05T00:00:00.000Z', hasta: '2027-01-06T00:00:00.000Z', motivo: 'ejemplo' };
r = await run('14 nueva fila', { huecos: [...HU, futura], users: [U('f1', T('2027-01-05T10:00:00Z')), U('f2', T('2027-01-01T00:00:00Z'))] }, '2027-01-30T12:00:00.000Z');
ok('14 · una fila nueva en la tabla cambia la clasificación (dentro ⇒ sin cobertura, ventana que la toca ⇒ parcial) y aparece en `interrupciones`',
  r.tot.sinCobertura === 1 && r.tot.ventanaParcial === 1 && r.sql.interrupciones.length === 2 && r.sql.interrupciones[1].id === 'futura-ejemplo', JSON.stringify([r.tot, r.sql.interrupciones.map(i => i.id)]));
ok('14b · activacionCoberturaDesde sale del hueco inicial de la tabla', r.sql.activacionCoberturaDesde === '2026-12-04T17:52:27.000Z');
// 15 · la tabla de huecos: solo service_role (RLS sin políticas + revoke)
for (const [role, should] of [['anon', false], ['authenticated', false], ['service_role', true]]) {
  let allowed; try { await db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query('select * from public.aurix_measurement_gaps'); }); allowed = true; } catch (_) { allowed = false; }
  ok(`15 · ${role} ${should ? 'puede' : 'no puede'} leer aurix_measurement_gaps`, allowed === should);
}
// 8 · permisos y reversión
for (const [role, should] of [['anon', false], ['authenticated', false], ['service_role', true]]) {
  let allowed; try { await db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query('select public.founder_read_growth()'); }); allowed = true; } catch (_) { allowed = false; }
  ok(`8 · ${role} ${should ? 'puede' : 'no puede'} ejecutar la v3 (también sin argumentos)`, allowed === should);
}
await db.exec(fs.readFileSync(new URL('../../../db/aur023_founder_read_growth_3_rollback.sql', import.meta.url), 'utf8'));
await db.exec(fs.readFileSync(new URL('../../../db/aur011_founder_read_growth_1.sql', import.meta.url), 'utf8'));
const v2 = (await db.query('select public.founder_read_growth() as g')).rows[0].g;
ok('9 · reversión: vuelve la v2 (version 2) y responde', v2.version === 2);
ok('9b · reversión: la tabla de huecos desaparece', (await db.query("select to_regclass('public.aurix_measurement_gaps') as r")).rows[0].r === null);
const jsonArg = process.argv.indexOf('--json'); if (jsonArg > 0) fs.writeFileSync(process.argv[jsonArg + 1], JSON.stringify({ ...out, resultados: res }, null, 1));
console.log(res.join('\n')); console.log(`\n${res.filter(x => x.startsWith('PASS')).length}/${res.length} ${res.some(x => x.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
