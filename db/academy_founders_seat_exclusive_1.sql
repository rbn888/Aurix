-- AURIX FOUNDERS · plaza EXCLUSIVA por cuenta (decisión de Rubén, 23-12-2026)
-- ESTADO: PROPUESTO. NO APLICADO. Orden: academy_founders_1 → aurix_promotions_1 → academy_founders_public_1 → ESTE.
-- Reversión: db/academy_founders_seat_exclusive_1_rollback.sql
--
-- Antes: «Plaza 5 de 20» era la siguiente plaza libre (ocupadas + 1). Varias personas podían ver «5» a la vez
-- y la plaza sólo se apartaba al pulsar «Consíguelo ya».
-- Ahora:
--   · Al EMITIRSE la invitación (offer_open, con la tarjeta visible) se aparta a esa cuenta la plaza libre de número
--     más bajo, con estado 'invited', hasta la caducidad congelada de su invitación.
--   · Si la acepta, conserva el MISMO número (hold → reserved → confirmed). Una plaza confirmada perdida
--     sigue contando y conserva su número: no se reutiliza.
--   · Si caduca sin aceptarla, el número queda libre y lo recibe la siguiente cuenta que vea la oferta.
--   · Con todas las plazas apartadas no se emite invitación nueva: «Todas las plazas están reservadas por ahora».
--   · Quien tiene su plaza apartada ve «open» aunque la tanda esté llena: la plaza 20 puede ser la suya.
-- Concurrencia: offer_open y founder_hold bloquean la fila de la tanda abierta (FOR UPDATE), así que la elección
-- del número libre es serial: dos cuentas no pueden recibir el mismo número vivo.

begin;

-- ── 1. Estado 'invited' y número de plaza ────────────────────────────────────────────────────────
alter table academy.seats drop constraint if exists seats_status_check;
alter table academy.seats add constraint seats_status_check
  check (status in ('invited','hold','reserved','confirmed','released','lost','expired','previo'));
alter table academy.seats add column if not exists seat_no int check (seat_no between 1 and 10000);

-- Las filas vivas que ya existieran (no debería haber ninguna: la tanda 1 está cerrada) reciben número por orden.
with vivas as (
  select user_id, row_number() over (order by created_at, user_id) as n
    from academy.seats
   where seat_no is null and (status in ('confirmed','lost','reserved') or (status = 'hold' and hold_until > now()))
)
update academy.seats s set seat_no = v.n from vivas v where s.user_id = v.user_id;

-- ¿Ocupa plaza ahora mismo? (una sola definición para todo)
create or replace function academy.seat_live(p_status text, p_hold_until timestamptz) returns boolean
language sql stable as $$
  select p_status in ('confirmed','lost','reserved') or (p_status in ('invited','hold') and p_hold_until > now());
$$;

create or replace function academy.occupancy() returns int
language sql stable security definer set search_path = academy, pg_temp as $$
  select count(*)::int from academy.seats where academy.seat_live(status, hold_until);
$$;

-- Número libre más bajo dentro de la capacidad acumulada. Llamar SIEMPRE con la fila de la tanda bloqueada.
create or replace function academy.lowest_free_seat(p_cap int) returns int
language sql stable security definer set search_path = academy, pg_temp as $$
  select n from generate_series(1, p_cap) n
   where not exists (select 1 from academy.seats s where s.seat_no = n and academy.seat_live(s.status, s.hold_until))
   order by n limit 1;
$$;
revoke all on function academy.seat_live(text, timestamptz) from public, anon, authenticated;
revoke all on function academy.occupancy() from public, anon, authenticated;
revoke all on function academy.lowest_free_seat(int) from public, anon, authenticated;

-- ── 2. Estado visto por la cuenta ───────────────────────────────────────────────────────────────
create or replace function academy.offer_state_of(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v academy.offer_views%rowtype; v_seat academy.seats%rowtype; v_promo academy.promotions%rowtype;
        v_tanda int; v_cap int; v_occ int; v_state text; v_mine boolean; v_no int;
begin
  select * into v_promo from academy.promotions where id = 'aurix-founders';
  select * into v from academy.offer_views where user_id = p_user;
  select * into v_seat from academy.seats where user_id = p_user;
  select tanda, capacity into v_tanda, v_cap from academy.cohorts where opened_at is not null order by tanda desc limit 1;
  v_occ := academy.occupancy();
  v_mine := v_seat.user_id is not null and v_seat.status = 'invited' and v_seat.hold_until > now();
  v_state := case
    when v_seat.status = 'lost' then 'former_founder'
    when v_seat.status in ('confirmed','reserved','previo') then 'already'
    when v_seat.status = 'hold' and v_seat.hold_until > now() then 'checkout'
    when v.user_id is null and v_promo.state <> 'active' then 'paused'
    when v.user_id is null and academy.offer_ineligible(p_user) then 'not_eligible'
    when v.user_id is null and v_tanda is null then 'closed'
    when v.user_id is null and v_occ >= v_cap then 'full'
    when v.user_id is null then 'not_shown'
    when v.expires_at is not null and v.expires_at <= now() then 'expired'
    when v_promo.state <> 'active' then 'paused'
    when v_tanda is null then 'closed'
    when v_mine then 'open'                        -- su plaza apartada: abierta aunque la tanda esté llena
    when v_occ >= v_cap then 'full'                -- invitación sin plaza (anterior a este cambio) y sin hueco
    else 'open' end;
  -- Su número si tiene plaza viva; si aún no se ha emitido, el que recibiría ahora (vista previa).
  v_no := case
    when v_seat.user_id is not null and academy.seat_live(v_seat.status, v_seat.hold_until) then v_seat.seat_no
    when v_state in ('not_shown','open') and v_tanda is not null and v_occ < v_cap then academy.lowest_free_seat(v_cap)
    else null end;
  return jsonb_build_object(
    'state', v_state,
    'serverNow', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'invitationId', v.invitation_id,
    'firstSeenAt', case when v.first_seen_at is null then null else to_char(v.first_seen_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end,
    'expiresAt', case when v.expires_at is null then null else to_char(v.expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end,
    'inviteMinutes', v.invite_minutes,
    'configVersion', v.config_version,
    'capacity', v_cap,
    'seatNumber', v_no,
    'seatReserved', v_mine);
end $$;
revoke all on function academy.offer_state_of(uuid) from public, anon, authenticated;

-- ── 3. Emitir la invitación = apartar la plaza ───────────────────────────────────────────────────
create or replace function academy.offer_open() returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_state jsonb; v_cfg academy.promo_config_versions%rowtype;
        v_tanda int; v_cap int; v_exp timestamptz; v_no int;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  -- Serializa con founder_hold y con otras emisiones: el número libre que se elige es único.
  select tanda, capacity into v_tanda, v_cap from academy.cohorts where opened_at is not null order by tanda desc limit 1 for update;
  v_state := academy.offer_state_of(v_user);
  if v_state->>'state' <> 'not_shown' then return v_state; end if;   -- sin plaza libre es 'full': no se emite nada
  v_no := academy.lowest_free_seat(v_cap);
  if v_no is null then return academy.offer_state_of(v_user); end if;
  v_cfg := academy.promo_current('aurix-founders');
  v_exp := case when v_cfg.invite_minutes is null then null else now() + make_interval(mins => v_cfg.invite_minutes) end;
  insert into academy.offer_views (user_id, first_seen_at, promotion_id, config_version, invite_minutes, expires_at, tanda)
       values (v_user, now(), 'aurix-founders', v_cfg.version, v_cfg.invite_minutes, v_exp, v_tanda)
  on conflict (user_id) do nothing;
  -- La plaza queda apartada hasta la caducidad CONGELADA (sin caducidad: mientras la promoción siga).
  insert into academy.seats (user_id, tanda, status, hold_until, seat_no)
       values (v_user, v_tanda, 'invited', coalesce(v_exp, 'infinity'::timestamptz), v_no)
  on conflict (user_id) do update set status = 'invited', tanda = excluded.tanda, hold_until = excluded.hold_until,
       seat_no = excluded.seat_no, updated_at = now()
   where academy.seats.status in ('released','expired');            -- nunca pisa una plaza viva ni perdida
  -- Aviso interno al 90 % (18 de 20), una sola vez: la ocupación ya cuenta las plazas apartadas.
  if academy.occupancy() * 10 >= v_cap * 9 then
    update academy.cohorts set alerted_at = now() where tanda = v_tanda and alerted_at is null;
  end if;
  return academy.offer_state_of(v_user);
end $$;
revoke all on function academy.offer_open() from public, anon;
grant execute on function academy.offer_open() to authenticated;

-- ── 4. Aceptar: su plaza apartada pasa a retención, con el MISMO número ─────────────────────────
create or replace function academy.founder_hold() returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_tanda int; v_cap int; v_occ int; v_seat academy.seats%rowtype; v_inv academy.offer_views%rowtype; v_no int;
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

  select * into v_inv from academy.offer_views where user_id = v_user for update;
  if not found then return 'no_invitation'; end if;
  if v_inv.expires_at is not null and v_inv.expires_at <= now() then return 'invitation_expired'; end if;
  if (select state from academy.promotions where id = v_inv.promotion_id) <> 'active' then return 'closed'; end if;

  if v_seat.user_id is not null and v_seat.status = 'invited' and v_seat.hold_until > now() then
    -- Su plaza: retención hasta el final de su invitación (al menos 30 min para el pago). Mismo número.
    update academy.seats set status = 'hold',
           hold_until = greatest(now() + interval '30 minutes', coalesce(v_inv.expires_at, now() + interval '30 minutes')),
           updated_at = now()
     where user_id = v_user;
  else
    -- Invitación emitida antes de este cambio (sin plaza apartada): reglas anteriores, con número libre.
    v_occ := academy.occupancy();
    if v_occ >= v_cap then return 'all_reserved'; end if;
    v_no := academy.lowest_free_seat(v_cap);
    insert into academy.seats (user_id, tanda, status, hold_until, seat_no)
         values (v_user, v_tanda, 'hold', now() + interval '30 minutes', v_no)
    on conflict (user_id) do update set status = 'hold', tanda = excluded.tanda,
         hold_until = excluded.hold_until, seat_no = excluded.seat_no, updated_at = now();
  end if;
  update academy.offer_views set accepted_at = now() where user_id = v_user and accepted_at is null;
  return 'ok';
end $$;
revoke all on function academy.founder_hold() from public, anon;
grant execute on function academy.founder_hold() to authenticated;

-- ── 5. El perfil también muestra el número (insignia «Fundador nº 5») ─────────────────────────────
create or replace function public.aurix_founders_me() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_seat academy.seats%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_seat from academy.seats where user_id = v_user;
  return jsonb_build_object(
    'seat', case when v_seat.user_id is null then null else jsonb_build_object(
              'status', v_seat.status, 'tanda', v_seat.tanda, 'seatNo', v_seat.seat_no, 'schedule', v_seat.schedule,
              'firstPaymentAt', v_seat.first_payment_at, 'trialEnd', v_seat.trial_end,
              'holdUntil', v_seat.hold_until) end,
    'choices', coalesce((select jsonb_agg(jsonb_build_object('course', c.course_id, 'kind', c.kind, 'at', c.chosen_at)
                                          order by c.chosen_at)
                           from academy.choices c where c.user_id = v_user), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(jsonb_build_object('course', p.course_id, 'edition', p.edition)
                                            order by p.course_id)
                             from academy.purchases p where p.user_id = v_user and p.refunded_at is null), '[]'::jsonb),
    'serverNow', now());
end $$;
revoke all on function public.aurix_founders_me() from public, anon, authenticated;
grant execute on function public.aurix_founders_me() to authenticated;

commit;

-- CERTIFICACIÓN EN STAGING (como en academy_founders_public_1; nunca en producción sin OK de Rubén):
--  1. Tanda 1 abierta con capacidad 3. A, B y C hacen offer_open → seatNumber 1, 2 y 3; D hace offer_open → state 'full'
--     y sin invitación emitida; A ve 'open' (no 'full') aunque la tanda esté llena.
--  2. Se fuerza la caducidad de B (expires_at y hold_until en el pasado): D hace offer_open → recibe el número 2.
--  3. A hace founder_hold → 'ok', status 'hold', seat_no 1, hold_until = su expires_at. El webhook pasa A a 'reserved'
--     y 'confirmed': seat_no sigue siendo 1.
--  4. Dos conexiones a la vez hacen offer_open con un único hueco: una recibe número y la otra 'full'.
--  5. aurix_founders_me() de A devuelve seat.seatNo = 1.
