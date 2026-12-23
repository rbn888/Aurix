-- ============================================================================
-- academy_platform_3 · Aurix Academy: acceso a la comunidad (grupo de Telegram)
-- ============================================================================
-- PROPUESTA · NO APLICADA. Requiere academy_platform_2. Staging primero; producción con OK de Rubén.
-- Rollback: academy_platform_3_rollback.sql.
--   · Puede pedir acceso quien tiene al menos un curso abierto (comprado o elegido con su plaza).
--   · La solicitud la resuelve el equipo (service_role, p. ej., desde Founder) con un enlace de invitación personal.
--   · aurix_academy_me devuelve el estado para que la plataforma lo muestre.
-- ============================================================================
begin;

create table academy.community (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  username     text not null check (username ~ '^@?[A-Za-z0-9_]{5,32}$'),
  status       text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  invite_link  text check (invite_link is null or invite_link ~ '^https://t\.me/'),
  requested_at timestamptz not null default now(),
  resolved_at  timestamptz
);
alter table academy.community enable row level security;
revoke all on academy.community from public, anon, authenticated;

create or replace function public.aurix_academy_community_request(p_username text) returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_u text := ltrim(btrim(coalesce(p_username, '')), '@');
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (academy.access_of(v_user)->'courses') = '{}'::jsonb then return 'no_course'; end if;
  if v_u !~ '^[A-Za-z0-9_]{5,32}$' then return 'invalid_username'; end if;
  if exists (select 1 from academy.community where user_id = v_user and status = 'aprobada') then return 'already_approved'; end if;
  insert into academy.community (user_id, username) values (v_user, v_u)
  on conflict (user_id) do update set username = excluded.username, status = 'pendiente', requested_at = now(), resolved_at = null
   where academy.community.status <> 'aprobada';   -- también cerrado si la aprobación llega entre la comprobación y el insert
  return 'ok';
end $$;

create or replace function public.aurix_academy_community_resolve(p_user uuid, p_approve boolean, p_link text) returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
begin
  if p_approve and coalesce(p_link, '') !~ '^https://t\.me/' then return 'link_required'; end if;   -- aprobar exige el enlace personal
  update academy.community set status = case when p_approve then 'aprobada' else 'rechazada' end,
         invite_link = case when p_approve then p_link else null end, resolved_at = now()
   where user_id = p_user;
  return case when found then 'ok' else 'not_found' end;
end $$;

-- «Mi acceso» con el estado de la comunidad.
create or replace function public.aurix_academy_me() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_p academy.profiles%rowtype; v_c academy.community%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_p from academy.profiles where user_id = v_user;
  select * into v_c from academy.community where user_id = v_user;
  return academy.access_of(v_user) || jsonb_build_object(
    'completed', coalesce((select jsonb_agg(p.lesson_id) from academy.progress p where p.user_id = v_user), '[]'::jsonb),
    'profile', jsonb_build_object('name', v_p.display_name, 'practices', coalesce(to_jsonb(v_p.practices), '[]'::jsonb)),
    'certificates', coalesce((select jsonb_object_agg(c.course_id, jsonb_build_object('issuedAt', c.issued_at, 'code', c.code))
                                from academy.certificates c where c.user_id = v_user), '{}'::jsonb),
    'community', case when v_c.user_id is null then null else jsonb_build_object('status', v_c.status, 'username', v_c.username,
                   'link', v_c.invite_link, 'requestedAt', v_c.requested_at) end);
end $$;

revoke all on function public.aurix_academy_community_request(text)               from public, anon, authenticated;
revoke all on function public.aurix_academy_community_resolve(uuid, boolean, text)  from public, anon, authenticated;
revoke all on function public.aurix_academy_me()                                     from public, anon, authenticated;
grant execute on function public.aurix_academy_community_request(text)              to authenticated;
grant execute on function public.aurix_academy_me()                                  to authenticated;
grant execute on function public.aurix_academy_community_resolve(uuid, boolean, text) to service_role;

commit;
