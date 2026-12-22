-- AURIX · CENTRO DE PROMOCIONES V1 (control desde Founder Platform)
-- ESTADO: PROPUESTA. NO APLICADO. No ejecutar sin el OK expreso de Rubén.
-- Requiere: db/academy_founders_1.sql (esquema `academy`, tandas, plazas, offer_views).
-- Reversión: db/aurix_promotions_1_rollback.sql
--
-- QUÉ RESUELVE. En academy_founders_1 la caducidad de una invitación se CALCULA al vuelo
-- (first_seen_at + cohorts.invite_hours de la tanda abierta): cambiar la duración movería también
-- las invitaciones ya presentadas. Aquí cada invitación CONGELA, al emitirse, su versión de
-- configuración, su duración y su hora exacta de caducidad, y nada vuelve a tocarlas.
--
--   · academy.promotions            una fila por promoción (Founders es la primera plantilla).
--   · academy.promo_config_versions versiones de SOLO AÑADIR: cambiar la duración o restaurar una
--                                   anterior crea una versión nueva; ninguna se edita ni se borra.
--   · academy.offer_views           la invitación personal, ahora con id, versión, duración y
--                                   caducidad congeladas, tanda y hora de aceptación.
--   · academy.offer_events          lo que hace la persona con la oferta (cerrar, volver, ir a pagar),
--                                   para el panel de rendimiento. Nunca concede nada.
--   · public.aurix_promotions_*     el puerto de CONTROL de Founder (service_role): leer, cambiar la
--                                   duración, restaurar, abrir una tanda, pausar; y la lectura de
--                                   rendimiento, anónima.
--
-- Lo que NO toca: la prueba (30 días), la retención de Checkout (30 min), la gracia de impago (48 h),
-- los precios, Stripe ni los derechos de Academy. Son plazos distintos y siguen donde estaban.

begin;

-- ── 1. Promociones ─────────────────────────────────────────────────────────────────────────────
create table academy.promotions (
  id         text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  name       text not null check (length(name) between 3 and 80),
  template   text not null check (template in ('founders')),
  state      text not null check (state in ('active','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into academy.promotions (id, name, template, state) values ('aurix-founders', 'Aurix Founders', 'founders', 'active');

-- ── 2. Versiones de configuración (solo añadir) ────────────────────────────────────────────────
-- invite_minutes NULL = invitación SIN caducidad temporal (las plazas siguen siendo limitadas).
create table academy.promo_config_versions (
  promotion_id   text not null references academy.promotions(id),
  version        int  not null check (version >= 1),
  invite_minutes int  check (invite_minutes is null or invite_minutes between 5 and 10080),
  reason         text not null check (length(reason) between 3 and 200),
  restored_from  int,
  action_id      uuid unique,                         -- null sólo en la versión inicial
  created_at     timestamptz not null default now(),
  primary key (promotion_id, version),
  foreign key (promotion_id, restored_from) references academy.promo_config_versions(promotion_id, version)
);
insert into academy.promo_config_versions (promotion_id, version, invite_minutes, reason)
     values ('aurix-founders', 1, 15 * 60, 'Configuración inicial: 15 horas (decisión de Rubén, 22-12-2026)');

create or replace function academy.forbid_change() returns trigger
language plpgsql set search_path = academy, pg_temp as $$
begin
  raise exception 'immutable: % no se edita ni se borra', tg_table_name using errcode = '42501';
end $$;
create trigger promo_config_versions_immutable before update or delete on academy.promo_config_versions
  for each row execute function academy.forbid_change();

-- ── 3. La invitación congela sus condiciones ───────────────────────────────────────────────────
alter table academy.offer_views
  add column invitation_id  uuid not null default gen_random_uuid() unique,
  add column promotion_id   text not null default 'aurix-founders' references academy.promotions(id),
  add column config_version int,
  add column invite_minutes int,                    -- congelada; NULL = sin caducidad
  add column expires_at     timestamptz,            -- congelada; NULL = sin caducidad
  add column tanda          int references academy.cohorts(tanda),
  add column accepted_at    timestamptz;            -- primera retención de plaza conseguida (antes de Stripe)
alter table academy.offer_views
  add constraint offer_views_frozen_chk check (
    (invite_minutes is null) = (expires_at is null)
    and (expires_at is null or expires_at = first_seen_at + make_interval(mins => invite_minutes))),
  add constraint offer_views_version_fk foreign key (promotion_id, config_version)
      references academy.promo_config_versions(promotion_id, version);

-- Lo congelado no se mueve: ni la primera vista, ni la versión, ni la duración, ni la caducidad.
-- accepted_at se escribe una sola vez.
create or replace function academy.offer_views_guard() returns trigger
language plpgsql set search_path = academy, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'immutable: una invitación no se borra' using errcode = '42501';
  end if;
  if new.invitation_id is distinct from old.invitation_id or new.user_id is distinct from old.user_id
     or new.promotion_id is distinct from old.promotion_id or new.first_seen_at is distinct from old.first_seen_at
     or new.config_version is distinct from old.config_version or new.invite_minutes is distinct from old.invite_minutes
     or new.expires_at is distinct from old.expires_at or new.tanda is distinct from old.tanda
     or (old.accepted_at is not null and new.accepted_at is distinct from old.accepted_at) then
    raise exception 'immutable: las condiciones de una invitación quedan congeladas' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger offer_views_frozen before update or delete on academy.offer_views
  for each row execute function academy.offer_views_guard();

-- ── 4. Lo que la persona hace con la oferta ────────────────────────────────────────────────────
create table academy.offer_events (
  id            bigint generated always as identity primary key,
  invitation_id uuid not null references academy.offer_views(invitation_id),
  kind          text not null check (kind in ('close','reopen','checkout','return')),
  at            timestamptz not null default now()
);
create index offer_events_inv_idx on academy.offer_events (invitation_id, at);
alter table academy.offer_events enable row level security;
revoke all on academy.promotions, academy.promo_config_versions, academy.offer_events from public, anon, authenticated;
alter table academy.promotions enable row level security;
alter table academy.promo_config_versions enable row level security;

create or replace function academy.promo_current(p_promotion text) returns academy.promo_config_versions
language sql stable security definer set search_path = academy, pg_temp as $$
  select * from academy.promo_config_versions where promotion_id = p_promotion order by version desc limit 1;
$$;
revoke all on function academy.promo_current(text) from public, anon, authenticated;

-- Pagó alguna vez o tiene/tuvo una prueba o un Premium de pago: la oferta de bienvenida no es para él.
-- (Un Premium regalado no cuenta: no es una suscripción.)
create or replace function academy.offer_ineligible(p_user uuid) returns boolean
language sql stable security definer set search_path = public, academy, pg_temp as $$
  select exists (select 1 from public.subscriptions s where s.user_id = p_user
                  and (s.trial_start is not null or (s.plan = 'premium' and s.status in ('active','trialing','past_due'))))
      or exists (select 1 from public.billing_payments b where b.user_id = p_user and b.amount_paid_cents > 0);
$$;
revoke all on function academy.offer_ineligible(uuid) from public, anon, authenticated;

-- El estado de la invitación de la cuenta, tal como lo ve el servidor. `serverNow` permite al
-- navegador corregir el desfase de su reloj; nunca se cuenta con la hora del dispositivo.
create or replace function academy.offer_state_of(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v academy.offer_views%rowtype; v_seat academy.seats%rowtype; v_promo academy.promotions%rowtype;
        v_tanda int; v_cap int; v_occ int; v_state text;
begin
  select * into v_promo from academy.promotions where id = 'aurix-founders';
  select * into v from academy.offer_views where user_id = p_user;
  select * into v_seat from academy.seats where user_id = p_user;
  select tanda, capacity into v_tanda, v_cap from academy.cohorts where opened_at is not null order by tanda desc limit 1;
  v_occ := academy.occupancy();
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
    when v_occ >= v_cap then 'full'
    else 'open' end;
  return jsonb_build_object(
    'state', v_state,
    'serverNow', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'invitationId', v.invitation_id,
    'firstSeenAt', case when v.first_seen_at is null then null else to_char(v.first_seen_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end,
    'expiresAt', case when v.expires_at is null then null else to_char(v.expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end,
    'inviteMinutes', v.invite_minutes,
    'configVersion', v.config_version,
    'capacity', v_cap,
    'seatNumber', case when v_tanda is null or v_occ >= v_cap then null else v_occ + 1 end);
end $$;
revoke all on function academy.offer_state_of(uuid) from public, anon, authenticated;

-- LA ÚNICA PUERTA que emite una invitación. La interfaz la llama cuando la tarjeta de Founders está
-- VISIBLE de verdad (en pantalla, con la app en primer plano). Idempotente: dos pestañas o dos
-- dispositivos obtienen la MISMA invitación; volver a verla nunca la amplía. Sin plaza, en pausa o sin
-- derecho no se emite nada: la cuenta atrás no empieza para lo que no se puede aceptar.
create or replace function academy.offer_open() returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_state jsonb; v_cfg academy.promo_config_versions%rowtype; v_tanda int;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  -- Serializa con founder_hold: la plaza que se ve libre al emitir es la misma que cuenta al retener.
  select tanda into v_tanda from academy.cohorts where opened_at is not null order by tanda desc limit 1 for update;
  v_state := academy.offer_state_of(v_user);
  if v_state->>'state' <> 'not_shown' then return v_state; end if;
  v_cfg := academy.promo_current('aurix-founders');
  insert into academy.offer_views (user_id, first_seen_at, promotion_id, config_version, invite_minutes, expires_at, tanda)
       values (v_user, now(), 'aurix-founders', v_cfg.version, v_cfg.invite_minutes,
               case when v_cfg.invite_minutes is null then null else now() + make_interval(mins => v_cfg.invite_minutes) end,
               v_tanda)
  on conflict (user_id) do nothing;
  return academy.offer_state_of(v_user);
end $$;
revoke all on function academy.offer_open() from public, anon;
grant execute on function academy.offer_open() to authenticated;

create or replace function academy.offer_state() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return academy.offer_state_of(v_user);
end $$;
revoke all on function academy.offer_state() from public, anon;
grant execute on function academy.offer_state() to authenticated;

-- Cerrar, volver a abrir, volver a Aurix con la invitación vigente, ir a pagar. Solo sobre la invitación
-- propia, con techo por cuenta. Medir no concede nada.
create or replace function academy.offer_event(p_kind text) returns boolean
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_inv uuid;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_kind not in ('close','reopen','checkout','return') then return false; end if;
  select invitation_id into v_inv from academy.offer_views where user_id = v_user;
  if v_inv is null or (select count(*) from academy.offer_events where invitation_id = v_inv) >= 300 then return false; end if;
  insert into academy.offer_events (invitation_id, kind) values (v_inv, p_kind);
  return true;
end $$;
revoke all on function academy.offer_event(text) from public, anon;
grant execute on function academy.offer_event(text) to authenticated;

-- Compatibilidad con el cartel actual: misma firma, pero la caducidad es la CONGELADA de la invitación.
-- offer_first_seen ya no crea por sí sola: delega en offer_open (mismas reglas de derecho y plaza).
create or replace function academy.offer_first_seen() returns timestamptz
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v jsonb := academy.offer_open();
begin
  return (v->>'firstSeenAt')::timestamptz;
end $$;

create or replace function academy.offer_status() returns table (invite_until timestamptz, seat_number int, capacity int, state text)
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v jsonb;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  v := academy.offer_state_of(v_user);
  invite_until := (v->>'expiresAt')::timestamptz;
  seat_number  := (v->>'seatNumber')::int;
  capacity     := (v->>'capacity')::int;
  state := case v->>'state' when 'open' then 'open' when 'expired' then 'expired' when 'full' then 'full'
                            when 'closed' then 'closed' when 'paused' then 'closed' else v->>'state' end;
  return next;
end $$;

-- Retención antes de Stripe. Igual que en academy_founders_1, más: hace falta una invitación emitida y
-- vigente (su caducidad CONGELADA, no la duración de hoy), la promoción activa, y se anota la aceptación.
create or replace function academy.founder_hold() returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_tanda int; v_cap int; v_occ int; v_seat academy.seats%rowtype; v_inv academy.offer_views%rowtype;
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
  -- La invitación caducada no se puede reclamar (la escasez es real, no decorativa).
  if v_inv.expires_at is not null and v_inv.expires_at <= now() then return 'invitation_expired'; end if;
  if (select state from academy.promotions where id = v_inv.promotion_id) <> 'active' then return 'closed'; end if;

  v_occ := academy.occupancy();
  if v_occ >= v_cap then return 'all_reserved'; end if;

  insert into academy.seats (user_id, tanda, status, hold_until)
       values (v_user, v_tanda, 'hold', now() + interval '30 minutes')
  on conflict (user_id) do update set status = 'hold', tanda = excluded.tanda,
       hold_until = excluded.hold_until, updated_at = now();
  update academy.offer_views set accepted_at = now() where user_id = v_user and accepted_at is null;

  -- Aviso interno al 90 % de la tanda (18 de 20), una sola vez.
  if (v_occ + 1) * 10 >= v_cap * 9 then
    update academy.cohorts set alerted_at = now() where tanda = v_tanda and alerted_at is null;
  end if;
  return 'ok';
end $$;
revoke all on function academy.founder_hold() from public, anon;
grant execute on function academy.founder_hold() to authenticated;

-- ── 5. Puerto de CONTROL de Founder (service_role) ─────────────────────────────────────────────
create table public.promotion_actions (
  action_id   uuid primary key,
  issued_at   timestamptz not null,
  received_at timestamptz not null default now(),
  promotion_id text not null,
  operation   text not null check (operation in ('duration.set','duration.restore','cohort.open','promotion.pause','promotion.resume')),
  reason      text not null check (length(reason) between 3 and 200),
  fingerprint text not null,
  outcome     text not null check (outcome in ('applied','rejected')),
  code        text,
  new_version int
);
alter table public.promotion_actions enable row level security;
revoke all on public.promotion_actions from public, anon, authenticated;

create or replace function academy.iso(t timestamptz) returns text
language sql immutable set search_path = pg_temp as $$
  select case when t is null then null else to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end;
$$;

-- Lo que Founder pinta: la configuración vigente, todas las versiones, las tandas y la ocupación.
-- Solo recuentos: nunca quién ocupa una plaza.
create or replace function public.aurix_promotions_read(p_promotion text) returns jsonb
language plpgsql stable security definer set search_path = academy, public, pg_temp as $$
declare v_promo academy.promotions%rowtype;
begin
  select * into v_promo from academy.promotions where id = p_promotion;
  if not found then return jsonb_build_object('outcome', 'not_found'); end if;
  return jsonb_build_object(
    'outcome', 'found',
    'serverNow', academy.iso(now()),
    'promotion', jsonb_build_object('id', v_promo.id, 'name', v_promo.name, 'template', v_promo.template,
                                    'state', v_promo.state, 'updatedAt', academy.iso(v_promo.updated_at)),
    'versions', coalesce((select jsonb_agg(jsonb_build_object(
        'version', c.version, 'inviteMinutes', c.invite_minutes, 'reason', c.reason, 'restoredFrom', c.restored_from,
        'createdAt', academy.iso(c.created_at),
        'invitations', (select count(*) from academy.offer_views o where o.promotion_id = c.promotion_id and o.config_version = c.version))
        order by c.version desc) from academy.promo_config_versions c where c.promotion_id = p_promotion), '[]'::jsonb),
    'cohorts', coalesce((select jsonb_agg(jsonb_build_object(
        'tanda', k.tanda, 'capacity', k.capacity, 'openedAt', academy.iso(k.opened_at), 'alertedAt', academy.iso(k.alerted_at))
        order by k.tanda) from academy.cohorts k), '[]'::jsonb),
    'seats', jsonb_build_object(
        'occupied', academy.occupancy(),
        'hold', (select count(*) from academy.seats where status = 'hold' and hold_until > now()),
        'reserved', (select count(*) from academy.seats where status = 'reserved'),
        'confirmed', (select count(*) from academy.seats where status = 'confirmed'),
        'lost', (select count(*) from academy.seats where status = 'lost'),
        'released', (select count(*) from academy.seats where status = 'released'),
        'expiredHolds', (select count(*) from academy.seats where status = 'hold' and hold_until <= now())),
    'invitations', jsonb_build_object(
        'issued', (select count(*) from academy.offer_views where promotion_id = p_promotion),
        'live', (select count(*) from academy.offer_views where promotion_id = p_promotion and accepted_at is null
                   and (expires_at is null or expires_at > now())),
        'expired', (select count(*) from academy.offer_views where promotion_id = p_promotion and accepted_at is null
                   and expires_at <= now()),
        'accepted', (select count(*) from academy.offer_views where promotion_id = p_promotion and accepted_at is not null)),
    'actions', coalesce((select jsonb_agg(x order by (x->>'at') desc) from (
        select jsonb_build_object('actionId', a.action_id, 'at', academy.iso(a.received_at), 'operation', a.operation,
                                  'reason', a.reason, 'outcome', a.outcome, 'code', a.code, 'newVersion', a.new_version) as x
          from public.promotion_actions a where a.promotion_id = p_promotion order by a.received_at desc limit 50) t), '[]'::jsonb));
end $$;
revoke all on function public.aurix_promotions_read(text) from public, anon, authenticated;
grant execute on function public.aurix_promotions_read(text) to service_role;

-- Las cinco operaciones del fundador. Idempotente por action_id (mismo id con otra huella ⇒ conflicto) y
-- con la versión que el fundador TENÍA DELANTE: si ya no es la vigente, se rechaza (`stale`) en vez de
-- pisar un cambio que no ha visto.
create or replace function public.aurix_promotions_apply(
  p_action_id uuid, p_issued_at timestamptz, p_promotion text, p_operation text,
  p_expected_version int, p_invite_minutes int, p_restore_version int, p_tanda int,
  p_reason text, p_fingerprint text)
returns jsonb
language plpgsql volatile security definer set search_path = academy, public, pg_temp as $$
declare v_prev public.promotion_actions%rowtype; v_promo academy.promotions%rowtype;
        v_cur academy.promo_config_versions%rowtype; v_src academy.promo_config_versions%rowtype;
        v_code text; v_new int; v_open int;
begin
  if p_action_id is null or p_issued_at is null or p_promotion is null or p_operation is null
     or p_reason is null or length(trim(p_reason)) not between 3 and 200 or p_fingerprint is null then
    return jsonb_build_object('outcome', 'invalid');
  end if;
  select * into v_prev from public.promotion_actions where action_id = p_action_id;
  if found then
    if v_prev.fingerprint <> p_fingerprint then return jsonb_build_object('outcome', 'conflict'); end if;
    return jsonb_build_object('outcome', 'replay', 'result', v_prev.outcome, 'code', v_prev.code,
                              'newVersion', v_prev.new_version, 'at', academy.iso(v_prev.received_at));
  end if;

  select * into v_promo from academy.promotions where id = p_promotion for update;
  if not found then return jsonb_build_object('outcome', 'invalid'); end if;
  v_cur := academy.promo_current(p_promotion);

  if p_operation in ('duration.set','duration.restore') then
    if p_expected_version is distinct from v_cur.version then v_code := 'stale';
    elsif p_operation = 'duration.set' then
      if p_invite_minutes is not null and p_invite_minutes not between 5 and 10080 then return jsonb_build_object('outcome', 'invalid'); end if;
      if p_invite_minutes is not distinct from v_cur.invite_minutes then v_code := 'unchanged'; end if;
    else
      select * into v_src from academy.promo_config_versions where promotion_id = p_promotion and version = p_restore_version;
      if not found then v_code := 'no_such_version';
      elsif v_src.invite_minutes is not distinct from v_cur.invite_minutes then v_code := 'unchanged'; end if;
    end if;
    if v_code is null then
      v_new := v_cur.version + 1;
      insert into academy.promo_config_versions (promotion_id, version, invite_minutes, reason, restored_from, action_id)
           values (p_promotion, v_new,
                   case when p_operation = 'duration.set' then p_invite_minutes else v_src.invite_minutes end,
                   trim(p_reason), case when p_operation = 'duration.restore' then p_restore_version end, p_action_id);
    end if;

  elsif p_operation = 'cohort.open' then
    perform 1 from academy.cohorts for update;
    select coalesce(max(tanda), 0) into v_open from academy.cohorts where opened_at is not null;
    if p_tanda is distinct from v_open + 1 then v_code := 'stale';
    elsif not exists (select 1 from academy.cohorts where tanda = p_tanda) then v_code := 'no_such_cohort';
    else update academy.cohorts set opened_at = now() where tanda = p_tanda and opened_at is null;
    end if;

  elsif p_operation in ('promotion.pause','promotion.resume') then
    if (p_operation = 'promotion.pause') = (v_promo.state = 'paused') then v_code := 'unchanged';
    else update academy.promotions set state = case when p_operation = 'promotion.pause' then 'paused' else 'active' end,
                                       updated_at = now() where id = p_promotion;
    end if;
  else
    return jsonb_build_object('outcome', 'invalid');
  end if;

  insert into public.promotion_actions (action_id, issued_at, promotion_id, operation, reason, fingerprint, outcome, code, new_version)
       values (p_action_id, p_issued_at, p_promotion, p_operation, trim(p_reason), p_fingerprint,
               case when v_code is null then 'applied' else 'rejected' end, v_code, v_new);
  return jsonb_build_object('outcome', case when v_code is null then 'applied' else 'rejected' end,
                            'code', v_code, 'newVersion', v_new, 'at', academy.iso(now()));
end $$;
revoke all on function public.aurix_promotions_apply(uuid, timestamptz, text, text, int, int, int, int, text, text) from public, anon, authenticated;
grant execute on function public.aurix_promotions_apply(uuid, timestamptz, text, text, int, int, int, int, text, text) to service_role;

-- Rendimiento: UNA FILA ANÓNIMA POR INVITACIÓN (sin id de usuario, sin correo), con lo congelado y lo
-- que pasó después. Founder calcula embudos, tiempos y comparaciones por versión con reglas
-- deterministas. Fuera del universo comercial: cuentas internas (founder, qa) y cortesías — la misma
-- regla UNIVERSO COMERCIAL v1 de las lecturas de crecimiento.
create or replace function public.aurix_promotions_performance(p_promotion text) returns jsonb
language sql stable security definer set search_path = academy, public, pg_temp as $$
with
interna  as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
cortesia as (select distinct user_id from public.entitlement_overrides where reason = 'comp'
             and user_id not in (select user_id from interna)),
inv as (
  select o.*, s.status as seat_status, s.first_payment_at, s.trial_end, s.reason as seat_reason, s.subscription_id
    from academy.offer_views o left join academy.seats s on s.user_id = o.user_id
   where o.promotion_id = p_promotion
     and o.user_id not in (select user_id from interna) and o.user_id not in (select user_id from cortesia)
   order by o.first_seen_at desc limit 5000)
select jsonb_build_object(
  'outcome', 'found',
  'serverNow', academy.iso(now()),
  'excluded', (select count(*) from academy.offer_views o where o.promotion_id = p_promotion
                 and (o.user_id in (select user_id from interna) or o.user_id in (select user_id from cortesia))),
  'invitations', coalesce(jsonb_agg(jsonb_build_object(
     'version', i.config_version, 'inviteMinutes', i.invite_minutes, 'tanda', i.tanda,
     'seenAt', academy.iso(i.first_seen_at), 'expiresAt', academy.iso(i.expires_at), 'acceptedAt', academy.iso(i.accepted_at),
     'seat', i.seat_status, 'seatReason', i.seat_reason,
     'trialStartedAt', academy.iso(sub.trial_start), 'interval', sub.billing_interval,
     'canceledAt', academy.iso(sub.canceled_at), 'subscriptionStatus', sub.status,
     'firstPaymentAt', academy.iso(i.first_payment_at),
     'payments', (select count(*) from public.billing_payments b where b.user_id = i.user_id and b.amount_paid_cents > 0 and b.paid_at >= i.first_seen_at),
     'paidCents', (select coalesce(sum(b.amount_paid_cents), 0) from public.billing_payments b where b.user_id = i.user_id and b.paid_at >= i.first_seen_at),
     'refundedCents', (select coalesce(sum(r.amount_refunded_cents), 0) from public.billing_refunds r
                        where r.payment_intent_id in (select b.payment_intent_id from public.billing_payments b
                                                       where b.user_id = i.user_id and b.paid_at >= i.first_seen_at)),
     'closes', (select count(*) from academy.offer_events e where e.invitation_id = i.invitation_id and e.kind = 'close'),
     'reopens', (select count(*) from academy.offer_events e where e.invitation_id = i.invitation_id and e.kind = 'reopen'),
     'checkouts', (select count(*) from academy.offer_events e where e.invitation_id = i.invitation_id and e.kind = 'checkout'),
     'closedBeforeAccept', exists (select 1 from academy.offer_events e where e.invitation_id = i.invitation_id
                                     and e.kind in ('close','return') and (i.accepted_at is null or e.at < i.accepted_at)))
   ), '[]'::jsonb))
from inv i left join public.subscriptions sub on sub.user_id = i.user_id and sub.trial_start >= i.first_seen_at;
$$;
revoke all on function public.aurix_promotions_performance(text) from public, anon, authenticated;
grant execute on function public.aurix_promotions_performance(text) to service_role;

commit;
