-- ============================================================================
-- academy_control_1 · Aurix Academy vista desde Founder: lectura agregada y solicitudes de la comunidad
-- ============================================================================
-- Requiere academy_platform_1..3. Staging primero; producción con el OK de Rubén.
-- Rollback: academy_control_1_rollback.sql. Certificación: academy_control_1_certification.sql.
--
--   · public.aurix_academy_control_read(): recuentos de Academy (plazas, elecciones, compras, actividad,
--     certificados, por curso) SIN identificar a nadie, más la cola de solicitudes de la comunidad de
--     Telegram (usuario de Telegram y fecha: lo que hace falta para invitar a esa persona).
--     Fuera de los recuentos: cuentas internas (founder, qa), igual que el rendimiento de Promociones.
--   · public.aurix_academy_control_apply(): aprobar (con su enlace personal https://t.me/…) o rechazar
--     una solicitud PENDIENTE. Idempotente por actionId + huella; cada acto queda en
--     academy.control_actions, que no se edita ni se borra.
--   Las dos sólo las llama service_role (el puerto /api/control/academy, con su credencial propia).
-- ============================================================================
begin;

create table academy.control_actions (
  action_id    uuid primary key,
  fingerprint  text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  operation    text not null check (operation in ('community.approve', 'community.reject')),
  user_id      uuid not null,
  reason       text not null,
  result       text not null check (result in ('applied', 'rejected')),
  code         text,
  issued_at    timestamptz not null,
  at           timestamptz not null default now()
);
alter table academy.control_actions enable row level security;
revoke all on academy.control_actions from public, anon, authenticated;
create trigger academy_control_actions_frozen before update or delete on academy.control_actions
  for each row execute function academy.forbid_change();

create or replace function public.aurix_academy_control_read() returns jsonb
language sql stable security definer set search_path = academy, public, pg_temp as $$
  with interna as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
  seats as (select s.* from academy.seats s where s.user_id not in (select user_id from interna)),
  choices as (select c.* from academy.choices c where c.user_id not in (select user_id from interna)),
  purchases as (select p.* from academy.purchases p where p.user_id not in (select user_id from interna)),
  certs as (select c.* from academy.certificates c where c.user_id not in (select user_id from interna)),
  reads7 as (select r.* from academy.lesson_reads r where r.first_at > now() - interval '7 days'
               and r.user_id not in (select user_id from interna)),
  done7 as (select p.* from academy.progress p where p.completed_at > now() - interval '7 days'
               and p.user_id not in (select user_id from interna))
  select jsonb_build_object(
    'outcome', 'found',
    'serverNow', now(),
    'seats', jsonb_build_object(
      'confirmed', (select count(*) from seats where status = 'confirmed'),
      'reserved',  (select count(*) from seats where status = 'reserved'),
      'inProgress',(select count(*) from seats where status in ('invited', 'hold') and hold_until > now()),
      'lost',      (select count(*) from seats where status = 'lost'),
      'released',  (select count(*) from seats where status = 'released')),
    'learners', jsonb_build_object(
      'withChoice',   (select count(distinct user_id) from choices),
      'withPurchase', (select count(distinct user_id) from purchases where refunded_at is null),
      'active7d',     (select count(distinct user_id) from reads7),
      'lessonsDone7d',(select count(*) from done7),
      'certificates', (select count(*) from certs)),
    'purchases', jsonb_build_object(
      'active',      (select count(*) from purchases where refunded_at is null),
      'refunded',    (select count(*) from purchases where refunded_at is not null),
      'grossCents',  (select coalesce(sum(amount_cents), 0) from purchases where refunded_at is null)),
    'courses', coalesce((select jsonb_agg(jsonb_build_object(
        'id', co.id, 'title', co.title, 'initiation', co.initiation,
        'lessons', (select count(*) from academy.lessons l where l.course_id = co.id),
        'chosen', (select count(*) from choices ch where ch.course_id = co.id),
        'purchased', (select count(*) from purchases pu where pu.course_id = co.id and pu.refunded_at is null),
        'certificates', (select count(*) from certs ce where ce.course_id = co.id))
      order by co.position) from academy.courses co where not co.archived), '[]'::jsonb),
    'community', jsonb_build_object(
      'pending',  (select count(*) from academy.community where status = 'pendiente'),
      'approved', (select count(*) from academy.community where status = 'aprobada'),
      'rejected', (select count(*) from academy.community where status = 'rechazada'),
      'queue', coalesce((select jsonb_agg(jsonb_build_object('userId', q.user_id, 'username', q.username, 'requestedAt', q.requested_at)
                 order by q.requested_at) from (select * from academy.community where status = 'pendiente'
                 order by requested_at limit 50) q), '[]'::jsonb),
      'recent', coalesce((select jsonb_agg(jsonb_build_object('username', r.username, 'status', r.status, 'resolvedAt', r.resolved_at)
                 order by r.resolved_at desc) from (select * from academy.community where status <> 'pendiente'
                 and resolved_at is not null order by resolved_at desc limit 20) r), '[]'::jsonb)),
    'actions', coalesce((select jsonb_agg(jsonb_build_object('actionId', a.action_id, 'operation', a.operation, 'result', a.result,
                 'code', a.code, 'reason', a.reason, 'at', a.at) order by a.at desc)
                 from (select * from academy.control_actions order by at desc limit 20) a), '[]'::jsonb))
$$;

create or replace function public.aurix_academy_control_apply(p_action_id uuid, p_issued_at timestamptz, p_operation text,
  p_user uuid, p_link text, p_reason text, p_fingerprint text) returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_prev academy.control_actions%rowtype; v_status text; v_code text := null; v_result text;
begin
  if p_action_id is null or p_issued_at is null or p_user is null or p_fingerprint !~ '^[0-9a-f]{64}$'
     or p_operation not in ('community.approve', 'community.reject')
     or p_reason is null or length(btrim(p_reason)) not between 3 and 200 then
    return jsonb_build_object('outcome', 'invalid');
  end if;
  if (p_operation = 'community.approve') <> (p_link is not null) then return jsonb_build_object('outcome', 'invalid'); end if;

  -- Idempotencia: el mismo actionId con la misma huella devuelve lo que pasó; con otra, conflicto.
  perform pg_advisory_xact_lock(hashtextextended(p_action_id::text, 0));
  select * into v_prev from academy.control_actions where action_id = p_action_id;
  if found then
    if v_prev.fingerprint <> p_fingerprint then return jsonb_build_object('outcome', 'conflict'); end if;
    return jsonb_build_object('outcome', 'replay', 'result', v_prev.result, 'code', v_prev.code, 'at', v_prev.at);
  end if;

  select status into v_status from academy.community where user_id = p_user for update;
  if v_status is null then v_code := 'no_such_request';
  elsif v_status <> 'pendiente' then v_code := 'not_pending';
  elsif p_operation = 'community.approve' and (length(p_link) > 200 or p_link !~ '^https://t\.me/[A-Za-z0-9_+/-]+$') then v_code := 'link_required';
  else
    update academy.community set status = case when p_operation = 'community.approve' then 'aprobada' else 'rechazada' end,
           invite_link = case when p_operation = 'community.approve' then p_link else null end, resolved_at = now()
     where user_id = p_user;
  end if;
  v_result := case when v_code is null then 'applied' else 'rejected' end;
  insert into academy.control_actions (action_id, fingerprint, operation, user_id, reason, result, code, issued_at)
       values (p_action_id, p_fingerprint, p_operation, p_user, btrim(p_reason), v_result, v_code, p_issued_at);
  return jsonb_build_object('outcome', v_result, 'code', v_code, 'at', now());
end $$;

revoke all on function public.aurix_academy_control_read() from public, anon, authenticated;
revoke all on function public.aurix_academy_control_apply(uuid, timestamptz, text, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.aurix_academy_control_read() to service_role;
grant execute on function public.aurix_academy_control_apply(uuid, timestamptz, text, uuid, text, text, text) to service_role;

commit;
