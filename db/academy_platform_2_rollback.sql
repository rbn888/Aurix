-- Rollback de academy_platform_2: retira notas, perfil, certificados y plantillas. aurix_academy_me vuelve a su versión de academy_platform_1.
begin;
drop policy if exists academy_downloads_read on storage.objects;
drop function if exists public.aurix_academy_notes();
drop function if exists public.aurix_academy_note_save(text, text);
drop function if exists public.aurix_academy_profile_save(text, text[]);
drop function if exists public.aurix_academy_certificate(text);
drop function if exists public.aurix_academy_verify(text);
drop function if exists public.aurix_academy_can_download(text);
drop function if exists public.aurix_academy_load_downloads(jsonb);
drop function if exists academy.cert_code();
drop table if exists academy.notes, academy.profiles, academy.certificates, academy.downloads;
create or replace function public.aurix_academy_me() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return academy.access_of(v_user) || jsonb_build_object('completed',
    coalesce((select jsonb_agg(p.lesson_id) from academy.progress p where p.user_id = v_user), '[]'::jsonb));
end $$;
revoke all on function public.aurix_academy_me() from public, anon, authenticated;
grant execute on function public.aurix_academy_me() to authenticated;
-- El bucket `academy-downloads` y sus ficheros se retiran a mano desde Storage si se desea.
commit;
