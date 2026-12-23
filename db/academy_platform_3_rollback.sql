-- Rollback de academy_platform_3: retira la comunidad; aurix_academy_me vuelve a la versión de academy_platform_2.
begin;
drop function if exists public.aurix_academy_community_request(text);
drop function if exists public.aurix_academy_community_resolve(uuid, boolean, text);
drop table if exists academy.community;
create or replace function public.aurix_academy_me() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_p academy.profiles%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_p from academy.profiles where user_id = v_user;
  return academy.access_of(v_user) || jsonb_build_object(
    'completed', coalesce((select jsonb_agg(p.lesson_id) from academy.progress p where p.user_id = v_user), '[]'::jsonb),
    'profile', jsonb_build_object('name', v_p.display_name, 'practices', coalesce(to_jsonb(v_p.practices), '[]'::jsonb)),
    'certificates', coalesce((select jsonb_object_agg(c.course_id, jsonb_build_object('issuedAt', c.issued_at, 'code', c.code))
                                from academy.certificates c where c.user_id = v_user), '{}'::jsonb));
end $$;
revoke all on function public.aurix_academy_me() from public, anon, authenticated;
grant execute on function public.aurix_academy_me() to authenticated;
commit;
