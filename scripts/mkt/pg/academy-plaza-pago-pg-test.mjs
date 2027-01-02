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
ok('8 · retención caducada que paga ⇒ número libre más bajo (el 5 está ocupado por lost ⇒ 6)', (await T('g', 'confirmed')) === 'ok' && (await seat('g')).seat_no === 6, JSON.stringify(await seat('g')));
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
await db.exec(fs.readFileSync(new URL('../../../db/academy_founders_plaza_pago_1_rollback.sql', import.meta.url), 'utf8'));
const back = await q("select md5(pg_get_functiondef('academy.founder_transition'::regproc)) h");
ok('16 · reversión: la función vuelve a ser byte a byte la original', back[0].h === orig[0].h);
await setup();
ok('17 · tras revertir, pagar sin plaza vuelve a ser «no_seat»', (await T('a', 'confirmed')) === 'no_seat');
console.log(res.join('\n')); console.log(`\n${res.filter(x => x.startsWith('PASS')).length}/${res.length} ${res.some(x => x.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
