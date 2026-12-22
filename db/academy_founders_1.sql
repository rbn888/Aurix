-- AURIX FOUNDERS · libro de plazas y derechos de Aurix Academy (intervención 7)
-- ESTADO: PROPUESTA. NO APLICADO. No ejecutar sin el OK expreso de Rubén y revisión de seguridad.
-- Reversión: db/academy_founders_1_rollback.sql
--
-- Camino técnico propuesto: tablas de la academia en el Supabase de Aurix, en un ESQUEMA PROPIO (`academy`)
-- sin exponer por la API REST: sólo se accede por funciones `security definer` con comprobaciones explícitas.
-- Motivo: en este proyecto `anon` recibe SELECT por defecto en las tablas nuevas de `public`; fuera de `public`
-- y con REVOKE explícito, la RLS deja de ser la única barrera.
--
-- Las reglas (cupo, calendario, gracia) son las de services/academy-founders-engine.js; este SQL sólo
-- garantiza lo que un motor puro no puede: que dos peticiones simultáneas no ocupen la misma plaza.

begin;

create schema if not exists academy;
revoke all on schema academy from public, anon, authenticated;

-- Tandas: capacidad ACUMULADA (20, 50, 100, 200). Sólo una abierta; la abre Rubén a mano.
create table academy.cohorts (
  tanda       int primary key check (tanda between 1 and 10),
  capacity    int not null check (capacity > 0),
  opened_at   timestamptz,
  alerted_at  timestamptz,                    -- aviso interno «quedan 2» (18 de 20), una sola vez
  invite_hours int not null default 15 check (invite_hours between 1 and 168)  -- duración de la oferta personal: 15 h (decisión de Rubén, 22-12)
);
insert into academy.cohorts (tanda, capacity, opened_at) values (1, 20, null), (2, 50, null), (3, 100, null), (4, 200, null);

-- Una fila por cuenta. `lost` no vuelve nunca al cupo ni a la oferta.
create table academy.seats (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  tanda            int  not null references academy.cohorts(tanda),
  status           text not null check (status in ('hold','reserved','confirmed','released','lost','expired','previo')),
  subscription_id  text,                        -- la MISMA suscripción debe hacer el primer pago
  hold_until       timestamptz,
  trial_end        timestamptz,
  first_payment_at timestamptz,                 -- ancla del calendario; cambiar de plan no la mueve
  schedule         text not null default 'original' check (schedule in ('original','piloto')),
  reason           text check (reason in ('trial_canceled','unpaid','canceled','not_renewed','refund','dispute_lost','support')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index seats_tanda_status_idx on academy.seats (tanda, status);

-- Elecciones de curso (una fila por curso elegido). Nunca se borran: son la historia del alumno.
create table academy.choices (
  user_id    uuid not null references auth.users(id) on delete cascade,
  course_id  text not null check (course_id in ('basico','inversion','riesgo','psicologia','fiscalidad',
                                                'fundamental','tecnico','metodo','avanzado','finanzas')),
  kind       text not null check (kind in ('trial','founder')),
  chosen_at  timestamptz not null default now(),
  primary key (user_id, course_id)
);

-- Compras individuales: por CUENTA (nunca por correo), permanentes, por edición.
create table academy.purchases (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references auth.users(id) on delete cascade,
  course_id         text not null,
  edition           int  not null default 1,
  amount_cents      int  not null check (amount_cents > 0),
  stripe_session_id text unique,
  waiver_at         timestamptz not null,       -- consentimiento expreso de acceso inmediato (desistimiento)
  refunded_at       timestamptz,
  disputed_at       timestamptz,
  dispute_won       boolean,
  created_at        timestamptz not null default now(),
  unique (user_id, course_id, edition)          -- no cobrar dos veces la misma edición
);

-- Invitación personal (15 h por defecto, `cohorts.invite_hours`): la PRIMERA vez que el servidor muestra la oferta a la cuenta. Una fila por cuenta,
-- con la hora del servidor; nunca se actualiza, así que recargar, volver mañana u otro dispositivo no reinician el reloj.
create table academy.offer_views (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  first_seen_at timestamptz not null default now()
);

alter table academy.offer_views enable row level security;
alter table academy.cohorts   enable row level security;
alter table academy.seats     enable row level security;
alter table academy.choices   enable row level security;
alter table academy.purchases enable row level security;
revoke all on all tables in schema academy from public, anon, authenticated;

-- Ocupación ACUMULADA (las capacidades son acumuladas): confirmadas y perdidas (histórico) + reservas + retenciones vigentes.
create or replace function academy.occupancy() returns int
language sql stable security definer set search_path = academy, pg_temp as $$
  select count(*)::int from academy.seats
   where status in ('confirmed','lost','reserved')
      or (status = 'hold' and hold_until > now());
$$;

-- Retención antes de abrir Stripe. Serializa con un bloqueo de la fila de la tanda: dos peticiones a la vez
-- por la última plaza dan un único derecho. Devuelve 'ok' | 'already' | 'former_founder' | 'invitation_expired' | 'all_reserved'.
create or replace function academy.founder_hold() returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_tanda int; v_cap int; v_occ int; v_seat academy.seats%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select tanda, capacity into v_tanda, v_cap from academy.cohorts
   where opened_at is not null order by tanda desc limit 1 for update;
  if v_tanda is null then return 'closed'; end if;

  select * into v_seat from academy.seats where user_id = v_user for update;
  if found then
    if v_seat.status = 'lost' then return 'former_founder'; end if;
    if v_seat.status in ('confirmed','reserved','previo') then return 'already'; end if;
    if v_seat.status = 'hold' and v_seat.hold_until > now() then return 'already'; end if;
  end if;

  -- La invitación caducada no se puede reclamar (la escasez es real, no decorativa).
  if exists (select 1 from academy.offer_views where user_id = v_user
              and first_seen_at + make_interval(hours => (select invite_hours from academy.cohorts where tanda = v_tanda)) <= now()) then
    return 'invitation_expired';
  end if;

  v_occ := academy.occupancy();
  if v_occ >= v_cap then return 'all_reserved'; end if;

  insert into academy.seats (user_id, tanda, status, hold_until)
       values (v_user, v_tanda, 'hold', now() + interval '30 minutes')
  on conflict (user_id) do update set status = 'hold', tanda = excluded.tanda,
       hold_until = excluded.hold_until, updated_at = now();

  if v_occ + 1 >= v_cap - 2 then
    update academy.cohorts set alerted_at = now() where tanda = v_tanda and alerted_at is null;
  end if;
  return 'ok';
end $$;
revoke all on function academy.founder_hold() from public, anon;
grant execute on function academy.founder_hold() to authenticated;

-- Devuelve la primera vista de la oferta (y la crea si no existe). Idempotente: dos pestañas a la vez obtienen la
-- MISMA hora. El cliente calcula la cuenta atrás con este valor; nunca con su propio reloj de inicio.
create or replace function academy.offer_first_seen() returns timestamptz
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_at timestamptz;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into academy.offer_views (user_id) values (v_user) on conflict (user_id) do nothing;
  select first_seen_at into v_at from academy.offer_views where user_id = v_user;
  return v_at;
end $$;
revoke all on function academy.offer_first_seen() from public, anon;
grant execute on function academy.offer_first_seen() to authenticated;

-- Lo que pinta el cartel: hasta cuándo vale SU oferta (hora del servidor), y qué plaza se le ofrece («5 de 20»).
-- Sólo lectura de agregados: nunca expone quién ocupa las plazas.
create or replace function academy.offer_status() returns table (invite_until timestamptz, seat_number int, capacity int, state text)
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_tanda int; v_cap int; v_hours int; v_occ int; v_seen timestamptz;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select c.tanda, c.capacity, c.invite_hours into v_tanda, v_cap, v_hours from academy.cohorts c
   where c.opened_at is not null order by c.tanda desc limit 1;
  select first_seen_at into v_seen from academy.offer_views where user_id = v_user;
  v_occ := academy.occupancy();
  invite_until := case when v_seen is null then null else v_seen + make_interval(hours => v_hours) end;
  capacity := v_cap;
  seat_number := case when v_tanda is null or v_occ >= v_cap then null else v_occ + 1 end;
  state := case when v_tanda is null then 'closed' when v_occ >= v_cap then 'full'
                when invite_until is not null and invite_until <= now() then 'expired' else 'open' end;
  return next;
end $$;
revoke all on function academy.offer_status() from public, anon;
grant execute on function academy.offer_status() to authenticated;

-- Las transiciones reserve / confirm / release / lose las hace SÓLO el webhook (service_role), con el
-- pago conciliado de la misma suscripción. Ninguna está concedida a `authenticated`.
create or replace function academy.founder_transition(p_user uuid, p_to text, p_subscription text,
                                                      p_at timestamptz, p_reason text default null)
returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_seat academy.seats%rowtype;
begin
  select * into v_seat from academy.seats where user_id = p_user for update;
  if not found then return 'no_seat'; end if;
  if p_to = 'reserved' and v_seat.status = 'hold' then
    update academy.seats set status = 'reserved', subscription_id = p_subscription, trial_end = p_at,
           updated_at = now() where user_id = p_user;
  elsif p_to = 'confirmed' and v_seat.status = 'reserved' and v_seat.subscription_id = p_subscription then
    update academy.seats set status = 'confirmed', first_payment_at = p_at, updated_at = now() where user_id = p_user;
  elsif p_to = 'released' and v_seat.status in ('hold','reserved') then
    update academy.seats set status = 'released', reason = p_reason, updated_at = now() where user_id = p_user;
  elsif p_to = 'lost' and v_seat.status = 'confirmed' then
    update academy.seats set status = 'lost', reason = p_reason, updated_at = now() where user_id = p_user;
  else
    return 'refused_' || v_seat.status || '_to_' || p_to;
  end if;
  return 'ok';
end $$;
revoke all on function academy.founder_transition(uuid, text, text, timestamptz, text) from public, anon, authenticated;

commit;
