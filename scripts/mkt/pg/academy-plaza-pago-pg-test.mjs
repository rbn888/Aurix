// FOUNDERS · plaza al primer pago (db/academy_founders_plaza_pago_1.sql) en PostgreSQL real (PGlite), sobre las
// migraciones reales de Founders en orden. Datos FICTICIOS. Comprueba: plaza al pagar sin plaza, la prueba no da
// plaza, el flujo hold → reserved → confirmed sin cambios, ex fundador y «previo» rechazados, tanda llena y promoción
// cerrada sin plaza inventada, números sin repetir, permisos intactos y que la reversión devuelve la función original.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/academy-plaza-pago-pg-test.mjs
import fs from 'node:fs';
import { pgEnv, uid } from './pg-env.mjs';
const MIG = ['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/academy_founders_1.sql', 'db/aurix_promotions_1.sql', 'db/academy_platform_1.sql', 'db/academy_founders_seat_exclusive_1.sql',
  'db/academy_founders_trial_flag_1.sql', 'db/academy_founders_public_1.sql'];
const { db, log } = await pgEnv(MIG);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
ok('0 · migraciones de Founders cargan', log.every(l => l.startsWith('OK')), log.filter(l => !l.startsWith('OK')).join(' | '));
const q = async (s, p) => (await db.query(s, p)).rows;
const T = (u, to, sub = 'sub_' + u) => q('select academy.founder_transition($1, $2, $3, now()) as r', [uid(u), to, sub]).then(r => r[0].r);
const seat = async u => (await q('select status, seat_no, tanda, reason from academy.seats where user_id = $1', [uid(u)]))[0] || null;
const orig = await q("select md5(pg_get_functiondef('academy.founder_transition'::regproc)) h");
const origLive = await q("select md5(pg_get_functiondef('academy.seat_live'::regproc)) h");
const origInel = await q("select md5(pg_get_functiondef('academy.offer_ineligible'::regproc)) h");
async function setup(cap = 20) {
  await db.exec('delete from academy.seats; delete from academy.offer_views;');
  await db.exec("delete from auth.users;");
  for (const u of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) await q('insert into auth.users (id, created_at) values ($1, now())', [uid(u)]);
  await db.exec(`insert into academy.cohorts (tanda, capacity, opened_at) values (1, ${cap}, now()) on conflict (tanda) do update set capacity = ${cap}, opened_at = now();
                 update academy.cohorts set opened_at = null where tanda > 1;`);
  await db.exec("insert into academy.promotions (id, name, template, state) values ('aurix-founders','Founders','founders','active') on conflict (id) do update set state = 'active';");
}
await db.exec(fs.readFileSync(new URL('../../../db/academy_founders_plaza_pago_1.sql', import.meta.url), 'utf8'));
await setup();
ok('1 · pago sin plaza ⇒ plaza nº 1 confirmada', (await T('a', 'confirmed')) === 'ok' && JSON.stringify(await seat('a')) === '{"status":"confirmed","seat_no":1,"tanda":1,"reason":null}', JSON.stringify(await seat('a')));
ok('2 · el siguiente que paga ⇒ nº 2', (await T('b', 'confirmed')) === 'ok' && (await seat('b')).seat_no === 2);
ok('3 · la prueba (reserved) sin plaza NO da plaza', (await T('c', 'reserved')) === 'no_seat' && (await seat('c')) === null);
await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() + interval '1 hour', 3)", [uid('d')]);
ok('4 · flujo de la oferta sin cambios: hold → reserved → confirmed con su nº 3',
  (await T('d', 'reserved')) === 'ok' && (await T('d', 'confirmed')) === 'ok' && (await seat('d')).seat_no === 3 && (await seat('d')).status === 'confirmed');
await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() + interval '1 hour', 4)", [uid('e')]);
ok('5 · pago directo con plaza retenida viva ⇒ confirma SU nº 4', (await T('e', 'confirmed')) === 'ok' && (await seat('e')).seat_no === 4);
await q("insert into academy.seats (user_id, tanda, status, seat_no) values ($1, 1, 'lost', 5)", [uid('f')]);
ok('6 · ex fundador (lost) que vuelve a pagar ⇒ rechazado, sin plaza nueva', (await T('f', 'confirmed')) === 'refused_lost_to_confirmed' && (await seat('f')).status === 'lost');
ok('7 · un segundo confirmed de quien ya es fundador ⇒ rechazado, mismo número', (await T('a', 'confirmed')) === 'refused_confirmed_to_confirmed' && (await seat('a')).seat_no === 1);
await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() - interval '1 hour', 6)", [uid('g')]);
ok('8 · retención caducada que paga ⇒ número libre más bajo (el 5 del ex fundador ya está libre ⇒ 5)', (await T('g', 'confirmed')) === 'ok' && (await seat('g')).seat_no === 5, JSON.stringify(await seat('g')));
await q("insert into academy.seats (user_id, tanda, status) values ($1, 1, 'previo')", [uid('h')]);
ok('9 · «previo» ⇒ rechazado como hoy', (await T('h', 'confirmed')) === 'refused_previo_to_confirmed');
const nos = (await q("select seat_no from academy.seats where academy.seat_live(status, hold_until)")).map(r => r.seat_no);
ok('10 · ningún número vivo repetido', nos.length === new Set(nos).size, JSON.stringify(nos));
// tanda llena: capacidad 2 con dos fundadores
await setup(2); await T('a', 'confirmed'); await T('b', 'confirmed');
ok('11 · tanda llena ⇒ «full», sin plaza inventada', (await T('c', 'confirmed')) === 'full' && (await seat('c')) === null);
await setup(); await db.exec("update academy.promotions set state = 'paused' where id = 'aurix-founders'");
ok('12 · promoción no activa ⇒ «closed», sin plaza', (await T('a', 'confirmed')) === 'closed' && (await seat('a')) === null);
await setup(); await db.exec('update academy.cohorts set opened_at = null');
ok('13 · ninguna tanda abierta ⇒ «closed»', (await T('a', 'confirmed')) === 'closed' && (await seat('a')) === null);
await setup(); await T('a', 'confirmed'); await T('a', 'lost', 'sub_a');
ok('14 · cancelar después (lost) sigue igual que hoy', (await seat('a')).status === 'lost');
for (const [role, should] of [['anon', false], ['authenticated', false]]) {
  let allowed; try { await db.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query("select academy.founder_transition($1,'confirmed','s',now())", [uid('b')]); }); allowed = true; } catch (_) { allowed = false; }
  ok(`15 · ${role} no puede ejecutar academy.founder_transition`, allowed === should);
}
// ── Revisión independiente (02-01) ──────────────────────────────────────────────────────────────────────────────
// R1 · el ORDEN REAL de Stripe con una retención caducada cuyo número ya tiene otro: subscription.created (reserved) y
//      después invoice.paid (confirmed). Antes: X se quedaba el nº 1 de Y y se superaba la capacidad.
await setup(2);
await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() - interval '1 minute', 1)", [uid('a')]);
await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'invited', now() + interval '1 hour', 1)", [uid('b')]);
await T('c', 'confirmed');
const rX = await T('a', 'reserved'); const cX = await T('a', 'confirmed');
const vivas = await q("select seat_no from academy.seats where academy.seat_live(status, hold_until)");
ok('R1 · retención caducada: reserved rechazado, y al pagar no roba el nº 1 ni pasa de la capacidad',
  rX === 'refused_hold_to_reserved' && cX === 'full' && vivas.length === 2 && new Set(vivas.map(r => r.seat_no)).size === 2,
  JSON.stringify({ rX, cX, vivas }));
// R2 · cuentas internas y cortesías: nunca ocupan plaza
await setup();
for (const [u, r] of [['a', 'founder'], ['b', 'qa'], ['c', 'comp']])
  await q("insert into public.entitlement_overrides (user_id, feature_key, allowed, reason, granted_by) values ($1,'*',true,$2,'fx')", [uid(u), r]);
const ex = [await T('a', 'confirmed'), await T('b', 'confirmed'), await T('c', 'confirmed')];
ok('R2 · founder, qa y comp ⇒ «excluded», sin plaza', ex.every(x => x === 'excluded') && (await q('select count(*)::int n from academy.seats'))[0].n === 0, JSON.stringify(ex));
ok('R2 · y el primero que paga de verdad es el nº 1', (await T('d', 'confirmed')) === 'ok' && (await seat('d')).seat_no === 1);
// R3 · «si dejas de pagar, la plaza la pierdes»: el número vuelve a estar libre
await setup(1); await T('a', 'confirmed'); await T('a', 'lost', 'sub_a');
ok('R3 · tras una baja, la plaza queda libre (ocupación 0) y la siguiente que paga la recibe',
  (await q('select academy.occupancy() n'))[0].n === 0 && (await T('b', 'confirmed')) === 'ok' && (await seat('b')).seat_no === 1);
ok('R3 · el ex fundador no vuelve a entrar', (await T('a', 'confirmed')) === 'refused_lost_to_confirmed');
// R4 · el mismo invoice.paid dos veces: la segunda no mueve el número
await setup(); await T('a', 'confirmed');
ok('R4 · segunda entrega ⇒ rechazada, mismo nº', (await T('a', 'confirmed')) === 'refused_confirmed_to_confirmed' && (await seat('a')).seat_no === 1);
// R5 · reserved con OTRA suscripción y luego confirmed de otra ⇒ no confirma la plaza ajena
await setup(); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() + interval '1 hour', 1)", [uid('a')]);
await T('a', 'reserved', 'sub_1');
ok('R5 · confirmed de otra suscripción sobre reserved ⇒ rechazado', (await T('a', 'confirmed', 'sub_2')) === 'refused_reserved_to_confirmed');
ok('R5 · la misma suscripción sí confirma su nº 1', (await T('a', 'confirmed', 'sub_1')) === 'ok' && (await seat('a')).seat_no === 1);
// ── Revisión independiente, 2.ª vuelta (02-01) ──────────────────────────────────────────────────────────────────
const ov = (u, reason, extra = {}) => q("insert into public.entitlement_overrides (user_id, feature_key, allowed, reason, granted_by, starts_at, expires_at) values ($1,$2,$3,$4,'fx',$5,$6)",
  [uid(u), extra.feature || '*', extra.allowed === undefined ? true : extra.allowed, reason,
   extra.expires ? new Date(Date.parse(extra.expires) - 7 * 864e5).toISOString() : new Date(Date.now() - 60e3).toISOString(), extra.expires || null]);
const inel = async u => (await q('select academy.offer_ineligible($1) v', [uid(u)]))[0].v;
await setup();
await ov('a', 'comp', { expires: new Date(Date.now() - 864e5).toISOString() });   // cortesía CADUCADA
await ov('b', 'comp', { feature: 'workspace.loan' });                              // cortesía de UNA función
await ov('c', 'comp');                                                             // cortesía de Premium VIGENTE
ok('B1 · cortesía caducada: la oferta sí la ofrece y al pagar recibe plaza', (await inel('a')) === false && (await T('a', 'confirmed')) === 'ok' && (await seat('a')).seat_no === 1);
ok('B1 · cortesía de una sola función: cuenta como cualquiera', (await inel('b')) === false && (await T('b', 'confirmed')) === 'ok');
ok('B1 · cortesía de Premium vigente: ni oferta ni plaza (coherentes)', (await inel('c')) === true && (await T('c', 'confirmed')) === 'excluded' && (await seat('c')) === null);
await setup(); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() + interval '1 hour', 1)", [uid('a')]);
await T('a', 'reserved', 'sub_a'); await ov('a', 'comp');
const b2 = await T('a', 'confirmed', 'sub_a');
ok('B2 · cortesía que llega durante la prueba de quien YA aceptó: se comporta como hoy (confirma su nº 1, no se le quita nada)',
  b2 === 'ok' && (await seat('a')).status === 'confirmed' && (await seat('a')).seat_no === 1);
await setup(1); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() + interval '1 hour', 1)", [uid('a')]);
await T('a', 'reserved', 'sub_a'); await ov('a', 'comp'); await T('a', 'reserved', 'sub_a');
ok('B2b · un subscription.updated durante la cortesía NO libera la plaza (antes: released y la perdía al pagar)', (await seat('a')).status === 'reserved' && (await T('a', 'confirmed', 'sub_a')) === 'ok');
// L1 · pago hecho DENTRO de la retención y procesado tarde (reintento de Stripe): conserva su número
await setup(1); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() - interval '5 minutes', 1)", [uid('a')]);
const l1 = (await q("select academy.founder_transition($1, 'confirmed', 'sub_a', now() - interval '10 minutes') r", [uid('a')]))[0].r;
ok('L1 · cobro dentro de la retención procesado tarde ⇒ conserva su nº 1', l1 === 'ok' && (await seat('a')).seat_no === 1, l1);
await setup(1); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() - interval '5 minutes', 1)", [uid('a')]);
await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'invited', now() + interval '1 hour', 1)", [uid('b')]);
const l1b = (await q("select academy.founder_transition($1, 'confirmed', 'sub_a', now() - interval '10 minutes') r", [uid('a')]))[0].r;
ok('L1b · …pero si su número ya lo tiene otro, no se lo quita (full con capacidad 1)', l1b === 'full' && (await seat('b')).status === 'invited', l1b);
await setup(); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'invited', now() + interval '1 hour', 1)", [uid('a')]);
await db.exec("update academy.promotions set state = 'paused' where id = 'aurix-founders'");
ok('B4 · invitación nunca aceptada + promoción en pausa ⇒ «closed», sin confirmar', (await T('a', 'confirmed')) === 'closed' && (await seat('a')).status === 'invited');
await setup(); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'hold', now() + interval '1 hour', 1)", [uid('b')]);
await db.exec("update academy.promotions set state = 'paused' where id = 'aurix-founders'");
ok('B4 · quien SÍ aceptó (hold) conserva su nº con la promoción en pausa', (await T('b', 'confirmed')) === 'ok' && (await seat('b')).seat_no === 1);
await setup(); await q("insert into academy.seats (user_id, tanda, status, hold_until, seat_no) values ($1, 1, 'invited', now() + interval '1 hour', 1)", [uid('a')]); await ov('a', 'qa');
ok('R2c · cuenta interna con invitación NO aceptada que paga ⇒ «excluded» (en producción hoy también se rechaza)', (await T('a', 'confirmed')) === 'excluded' && (await seat('a')).status === 'invited');
ok('R2b · qa con allowed=false sigue siendo cuenta interna: excluida', await (async () => { await setup(); await ov('h', 'qa', { allowed: false }); return (await T('h', 'confirmed')) === 'excluded'; })());
// B5 · revertir con números de plazas perdidas ya reasignados: sin duplicados ni capacidad superada
await setup(3); await T('f', 'confirmed'); await T('g', 'confirmed'); await T('h', 'confirmed'); await T('g', 'lost', 'sub_g'); await T('e', 'confirmed');
await T('e', 'lost', 'sub_e'); await T('d', 'confirmed');   // el nº 2 se reasigna DOS veces (g y e perdidas)
ok('B5 · antes de revertir: el nº 2 fue de g, luego de e (los dos perdidos) y ahora de d', (await seat('d')).seat_no === 2 && (await seat('g')).status === 'lost' && (await seat('e')).status === 'lost');
await db.exec(fs.readFileSync(new URL('../../../db/academy_founders_plaza_pago_1_rollback.sql', import.meta.url), 'utf8'));
const back = await q("select md5(pg_get_functiondef('academy.founder_transition'::regproc)) h");
const backLive = await q("select md5(pg_get_functiondef('academy.seat_live'::regproc)) h");
const b5 = await q("select seat_no from academy.seats where academy.seat_live(status, hold_until)");
const b5n = b5.filter(r => r.seat_no != null).map(r => r.seat_no);
ok('B5 · tras revertir: ningún número vivo repetido, el perdido reasignado se queda sin número y no se emite ninguna plaza de más',
  new Set(b5n).size === b5n.length && (await seat('g')).seat_no === null && (await seat('e')).seat_no === null && (await q('select academy.lowest_free_seat(3) n'))[0].n === null, JSON.stringify(b5));
const backInel = await q("select md5(pg_get_functiondef('academy.offer_ineligible'::regproc)) h");
ok('16b · reversión: offer_ineligible vuelve byte a byte y founder_excluded desaparece',
  backInel[0].h === origInel[0].h && (await q("select count(*)::int n from pg_proc where proname = 'founder_excluded'"))[0].n === 0);
ok('16 · reversión: founder_transition y seat_live vuelven a ser byte a byte las originales', back[0].h === orig[0].h && backLive[0].h === origLive[0].h);
await setup();
ok('17 · tras revertir, pagar sin plaza vuelve a ser «no_seat»', (await T('a', 'confirmed')) === 'no_seat');
console.log(res.join('\n')); console.log(`\n${res.filter(x => x.startsWith('PASS')).length}/${res.length} ${res.some(x => x.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
