// AURIX · CENTRO DE PROMOCIONES V1 — prueba del SQL REAL (db/academy_founders_1.sql + db/aurix_promotions_1.sql)
// en PGlite (Postgres en WebAssembly), con un esquema `auth` mínimo y las tablas de cobro reducidas a sus columnas.
//
//   PGLITE=/ruta/a/node_modules/@electric-sql/pglite node docs/AURIX-PROMOTIONS-SQL-harness.mjs
//
// PGlite no es dependencia de Aurix: se instala aparte (npm i @electric-sql/pglite@0.2.17 en una carpeta de pruebas).
// El paso del tiempo se simula moviendo hacia atrás las fechas guardadas (con los guardianes apagados SOLO en la
// prueba); en producción nada puede moverlas.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.PGLITE) { console.log('SKIP: define PGLITE con la ruta de @electric-sql/pglite'); process.exit(0); }
const { PGlite } = await import(pathToFileURL(join(process.env.PGLITE, 'dist/index.js')).href);

process.on('unhandledRejection', (e) => { console.log('ERROR: ' + e.message + (e.where ? ' · ' + e.where : '')); process.exit(2); });
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ✓ ' + name); } else { fail++; console.log('  ✗ ' + name + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); } };

const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), email_confirmed_at timestamptz default now(), raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table public.subscriptions (user_id uuid primary key references auth.users(id), plan text not null default 'free', status text not null default 'active',
    provider text default 'none', billing_interval text, trial_start timestamptz, trial_end timestamptz, canceled_at timestamptz);
  create table public.billing_payments (provider text, invoice_id text, user_id uuid, subscription_id text, payment_intent_id text,
    amount_paid_cents int not null, paid_at timestamptz not null, primary key (provider, invoice_id));
  create table public.billing_refunds (provider text, payment_intent_id text, amount_refunded_cents int, primary key (provider, payment_intent_id));
  create table public.entitlement_overrides (id bigint generated always as identity, user_id uuid, feature_key text default '*', reason text, granted_by text);
`);
await db.exec(readFileSync(join(root, 'db/academy_founders_1.sql'), 'utf8'));
await db.exec(readFileSync(join(root, 'db/aurix_promotions_1.sql'), 'utf8'));

const U = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const users = []; for (let i = 1; i <= 40; i++) users.push(U(i));
await db.exec(`insert into auth.users (id, email) values ${users.map((u, i) => `('${u}', 'u${i + 1}@x.test')`).join(',')}`);

const as = async (u, sql) => { await db.exec(`select set_config('test.uid', '${u || ''}', false)`); return (await db.query(sql)).rows; };
const open = async (u) => (await as(u, 'select academy.offer_open() as v'))[0].v;
const state = async (u) => (await as(u, 'select academy.offer_state() as v'))[0].v;
const hold = async (u) => (await as(u, 'select academy.founder_hold() as v'))[0].v;
const svc = async (sql) => { await db.exec(`select set_config('test.uid', '', false)`); return (await db.query(sql)).rows; };
const read = async () => (await svc(`select public.aurix_promotions_read('aurix-founders') as v`))[0].v;
let n = 0;
const act = () => '10000000-0000-4000-8000-' + String(++n).padStart(12, '0');
const apply = async (op, { expected = null, minutes = null, restore = null, tanda = null, reason = 'prueba', id = act(), fp = 'fp-' + n } = {}) =>
  (await svc(`select public.aurix_promotions_apply('${id}', now(), 'aurix-founders', '${op}', ${expected ?? 'null'}, ${minutes ?? 'null'},
     ${restore ?? 'null'}, ${tanda ?? 'null'}, '${reason}', '${fp}') as v`))[0].v;
// Simula que pasó el tiempo: mueve hacia atrás lo guardado de UNA cuenta.
const age = async (u, minutes) => db.exec(`
  alter table academy.offer_views disable trigger offer_views_frozen;
  update academy.offer_views set first_seen_at = first_seen_at - interval '${minutes} minutes',
         expires_at = expires_at - interval '${minutes} minutes' where user_id = '${u}';
  alter table academy.offer_views enable trigger offer_views_frozen;`);
const ms = (iso) => Date.parse(iso);

console.log('1 · Estado inicial');
{
  const r = await read();
  ok('1.1 versión 1 de 15 horas', r.versions.length === 1 && r.versions[0].version === 1 && r.versions[0].inviteMinutes === 900);
  ok('1.2 cuatro tandas 20/50/100/200, ninguna abierta', r.cohorts.map((c) => c.capacity).join() === '20,50,100,200' && r.cohorts.every((c) => c.openedAt === null));
  const s = await open(users[0]);
  ok('1.3 con la tanda cerrada no se emite invitación (el reloj no empieza)', s.state === 'closed' && s.invitationId === null && s.expiresAt === null, s);
  ok('1.4 sin sesión no hay oferta', await as(null, 'select academy.offer_open()').then(() => false, () => true));
}

console.log('2 · Abrir la tanda 1 (decisión manual)');
{
  ok('2.1 abrir la tanda 2 antes que la 1 se rechaza', (await apply('cohort.open', { tanda: 2 })).code === 'stale');
  const r = await apply('cohort.open', { tanda: 1, reason: 'Lanzamiento' });
  ok('2.2 abrir la tanda 1', r.outcome === 'applied');
  ok('2.3 consta abierta', (await read()).cohorts[0].openedAt !== null);
}

console.log('3 · Emisión y congelación');
let exp0;
{
  const s = await open(users[0]);
  exp0 = s.expiresAt;
  ok('3.1 la primera vista emite una invitación de 15 h exactas', s.state === 'open' && s.configVersion === 1 && s.inviteMinutes === 900 &&
     ms(s.expiresAt) - ms(s.firstSeenAt) === 15 * 3600e3, s);
  ok('3.2 serverNow viene del servidor', Math.abs(ms(s.serverNow) - Date.now()) < 60e3);
  const again = await open(users[0]);
  ok('3.3 volver a verla (otra pestaña, otro dispositivo) devuelve la MISMA invitación', again.invitationId === s.invitationId && again.expiresAt === s.expiresAt);
  ok('3.4 consultar el estado no crea nada', (await state(users[1])).state === 'not_shown' && (await read()).invitations.issued === 1);
  ok('3.5 nadie puede mover la caducidad', await svc(`update academy.offer_views set expires_at = expires_at + interval '1 hour'`).then(() => false, () => true));
  ok('3.6 nadie puede borrar una invitación', await svc(`delete from academy.offer_views`).then(() => false, () => true));
  ok('3.7 una versión no se edita', await svc(`update academy.promo_config_versions set invite_minutes = 60`).then(() => false, () => true));
  ok('3.8 authenticated no lee las tablas', await db.query(`set role authenticated; select * from academy.offer_views`).then(() => false, () => true));
  await db.exec('reset role');
}

console.log('4 · Cambiar la duración: solo afecta a las nuevas');
{
  const r = await read();
  ok('4.1 con la versión equivocada se rechaza (stale)', (await apply('duration.set', { expected: 7, minutes: 720 })).code === 'stale');
  ok('4.2 el mismo valor no crea versión (unchanged)', (await apply('duration.set', { expected: 1, minutes: 900 })).code === 'unchanged');
  const a = await apply('duration.set', { expected: 1, minutes: 720, reason: '15 → 12 horas' });
  ok('4.3 15 → 12 h crea la versión 2', a.outcome === 'applied' && a.newVersion === 2, a);
  ok('4.4 la invitación anterior conserva sus 15 h', (await state(users[0])).expiresAt === exp0);
  const s1 = await open(users[1]);
  ok('4.5 la nueva recibe 12 h y la versión 2', s1.configVersion === 2 && ms(s1.expiresAt) - ms(s1.firstSeenAt) === 12 * 3600e3, s1);
  const b = await apply('duration.set', { expected: 2, minutes: 1440, reason: '12 → 24 horas' });
  const s2 = await open(users[2]);
  ok('4.6 12 → 24 h: versión 3 y la nueva dura 24 h', b.newVersion === 3 && ms(s2.expiresAt) - ms(s2.firstSeenAt) === 24 * 3600e3);
  const c = await apply('duration.set', { expected: 3, minutes: 7 * 60 + 30, reason: 'personalizada 7 h 30 min' });
  const s3 = await open(users[3]);
  ok('4.7 personalizada 7 h 30 min', c.newVersion === 4 && s3.inviteMinutes === 450 && ms(s3.expiresAt) - ms(s3.firstSeenAt) === 450 * 60e3);
  ok('4.8 fuera de límites (4 min, 8 días) es inválido', (await apply('duration.set', { expected: 4, minutes: 4 })).outcome === 'invalid' &&
     (await apply('duration.set', { expected: 4, minutes: 11520 })).outcome === 'invalid');
  ok('4.9 las anteriores no se han movido', (await state(users[0])).expiresAt === exp0 && (await state(users[1])).expiresAt === s1.expiresAt);
  const rs = await apply('duration.restore', { expected: 4, restore: 1, reason: 'Volver a 15 h' });
  ok('4.10 restaurar la V1 crea la V5 con 15 h (no reescribe la historia)', rs.newVersion === 5 &&
     (await read()).versions[0].inviteMinutes === 900 && (await read()).versions[0].restoredFrom === 1);
  ok('4.11 restaurar una versión inexistente se rechaza', (await apply('duration.restore', { expected: 5, restore: 99 })).code === 'no_such_version');
  const id = act();
  const x1 = await apply('duration.set', { expected: 5, minutes: 600, id, fp: 'A' });
  const x2 = await apply('duration.set', { expected: 5, minutes: 600, id, fp: 'A' });
  ok('4.12 repetir la misma orden (reintento) no crea dos versiones', x1.newVersion === 6 && x2.outcome === 'replay' && (await read()).versions.length === 6);
  ok('4.13 mismo actionId con otro contenido ⇒ conflicto', (await apply('duration.set', { expected: 6, minutes: 60, id, fp: 'B' })).outcome === 'conflict');
  ok('4.14 historial de actos con el rechazado incluido', (await read()).actions.some((x) => x.code === 'stale'));
  await apply('duration.set', { expected: 6, minutes: 900, reason: 'De vuelta a 15 h' });
}

console.log('5 · Caducidad real');
{
  await age(users[0], 15 * 60 + 1);
  ok('5.1 a las 15 h y 1 min la invitación está caducada', (await state(users[0])).state === 'expired');
  ok('5.2 abrirla de nuevo no la renueva', (await open(users[0])).state === 'expired' && (await open(users[0])).expiresAt !== null);
  ok('5.3 no se puede aceptar caducada', (await hold(users[0])) === 'invitation_expired');
  ok('5.4 sin haber visto la oferta no se puede aceptar', (await hold(users[10])) === 'no_invitation');
  await age(users[1], 12 * 60 - 1);
  const h = await hold(users[1]);
  ok('5.5 aceptar en el último minuto funciona', h === 'ok', h);
  const st = await state(users[1]);
  ok('5.6 aceptada: pasa a Checkout (retención propia de 30 min)', st.state === 'checkout');
  ok('5.7 aceptar dos veces no duplica', (await hold(users[1])) === 'already');
  ok('5.8 la aceptación queda anotada una vez', (await svc(`select accepted_at from academy.offer_views where user_id='${users[1]}'`))[0].accepted_at !== null);
}

console.log('6 · Derecho a la oferta');
{
  await svc(`insert into public.subscriptions (user_id, plan, status, trial_start) values ('${users[20]}', 'premium', 'trialing', now())`);
  ok('6.1 con prueba activa no se emite', (await open(users[20])).state === 'not_eligible');
  await svc(`insert into public.subscriptions (user_id, plan, status) values ('${users[21]}', 'premium', 'active')`);
  ok('6.2 Premium de pago no se emite', (await open(users[21])).state === 'not_eligible');
  await svc(`insert into public.subscriptions (user_id, plan, status, trial_start, canceled_at) values ('${users[22]}', 'free', 'canceled', now() - interval '60 days', now() - interval '40 days')`);
  ok('6.3 quien ya tuvo prueba y canceló no la recibe otra vez', (await open(users[22])).state === 'not_eligible');
  await svc(`insert into academy.seats (user_id, tanda, status) values ('${users[23]}', 1, 'lost')`);
  ok('6.4 quien perdió su plaza de fundador no vuelve', (await open(users[23])).state === 'former_founder');
  await svc(`insert into public.entitlement_overrides (user_id, reason, granted_by) values ('${users[24]}', 'comp', 'founder-platform')`);
  ok('6.5 un Premium regalado no impide la oferta', (await open(users[24])).state === 'open');
}

console.log('7 · Plazas, pausa y la última plaza');
{
  await apply('promotion.pause', { reason: 'Pausa de prueba' });
  ok('7.1 en pausa no se emiten nuevas', (await open(users[30])).state === 'paused');
  ok('7.2 en pausa no se acepta', (await hold(users[2])) === 'closed');
  await apply('promotion.resume', { reason: 'Reanudar' });
  // Llenar hasta dejar UNA plaza: 1 lost + 1 hold (users[1]) = 2 ocupadas → 17 reservas más dejan 19 de 20.
  const fill = [...users.slice(4, 20), users[25]];
  await svc(`insert into academy.seats (user_id, tanda, status) values ${fill.slice(0, 17).map((u) => `('${u}', 1, 'reserved')`).join(',')} on conflict do nothing`);
  const occ = (await read()).seats.occupied;
  ok('7.3 19 de 20 ocupadas', occ === 19, occ);
  const a = await open(users[2]); const b = await open(users[3]);
  const ra = await hold(users[2]); const rb = await hold(users[3]);
  ok('7.5 dos personas a por la última plaza: una sola la consigue', [ra, rb].sort().join() === 'all_reserved,ok', [ra, rb]);
  ok('7.4 la retención que llena la tanda deja anotado el aviso interno del 90 %', (await read()).cohorts[0].alertedAt !== null);
  ok('7.6 tanda completa: no se emiten invitaciones nuevas', (await open(users[31])).state === 'full' && (await state(users[31])).invitationId === null);
  ok('7.7 no hay invitación nueva para quien no la tenía', (await read()).invitations.issued === (await svc(`select count(*)::int c from academy.offer_views`))[0].c);
  const r = await apply('cohort.open', { tanda: 2, reason: 'Ampliar a 50' });
  ok('7.8 abrir la tanda 2 (50 acumuladas) vuelve a emitir', r.outcome === 'applied' && (await open(users[31])).state === 'open' && (await state(users[31])).capacity === 50);
  ok('7.9 la tanda 1 conserva su historia', (await read()).cohorts[0].openedAt !== null && (await read()).cohorts[1].capacity === 50);
}

console.log('8 · Sin caducidad temporal (preparado)');
{
  const cur = (await read()).versions[0].version;
  const r = await apply('duration.set', { expected: cur, minutes: null, reason: 'Sin caducidad, plazas limitadas' });
  const s = await open(users[32]);
  ok('8.1 versión sin caducidad: invitación sin hora de fin', r.outcome === 'applied' && s.state === 'open' && s.expiresAt === null && s.inviteMinutes === null, s);
  ok('8.2 las plazas siguen limitadas', s.capacity === 50);
  await apply('duration.set', { expected: cur + 1, minutes: 900, reason: 'Vuelta a 15 h' });
}

console.log('9 · Eventos y rendimiento anónimo');
{
  ok('9.1 cerrar se anota', (await as(users[31], `select academy.offer_event('close') as v`))[0].v === true);
  ok('9.2 un tipo desconocido no', (await as(users[31], `select academy.offer_event('grant') as v`))[0].v === false);
  ok('9.3 sin invitación no se anota', (await as(users[39], `select academy.offer_event('close') as v`))[0].v === false);
  await svc(`insert into public.entitlement_overrides (user_id, reason) values ('${users[31]}', 'qa')`);
  const p = (await svc(`select public.aurix_promotions_performance('aurix-founders') as v`))[0].v;
  ok('9.4 una fila por invitación, sin ids ni correos', Array.isArray(p.invitations) && !JSON.stringify(p).includes('@') && !JSON.stringify(p).includes(users[0]));
  ok('9.5 QA y cortesías fuera y contados aparte', p.excluded === 2 && p.invitations.length === (await read()).invitations.issued - 2, p.excluded);
  ok('9.6 cada fila trae su versión y su duración congeladas', p.invitations.every((i) => Number.isInteger(i.version)));
}

console.log('10 · Permisos');
{
  for (const fn of [`public.aurix_promotions_read('aurix-founders')`, `public.aurix_promotions_performance('aurix-founders')`]) {
    ok('10.x authenticated no puede ' + fn.split('(')[0], await db.query(`set role authenticated; select ${fn}`).then(() => false, () => true));
    await db.exec('reset role');
  }
  ok('10.3 authenticated no puede cambiar la configuración', await db.query(`set role authenticated; select public.aurix_promotions_apply('${act()}', now(), 'aurix-founders', 'duration.set', 1, 60, null, null, 'x x x', 'f')`).then(() => false, () => true));
  await db.exec('reset role');
  ok('10.4 anon no puede abrir una oferta', await db.query(`set role anon; select academy.offer_open()`).then(() => false, () => true));
  await db.exec('reset role');
}

console.log('\n' + pass + ' bien, ' + fail + ' mal');
process.exit(fail ? 1 : 0);
