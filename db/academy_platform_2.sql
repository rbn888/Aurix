-- ============================================================================
-- academy_platform_2 · Aurix Academy: notas, perfil, certificados verificables y plantillas protegidas
-- ============================================================================
-- PROPUESTA · NO APLICADA. Requiere academy_platform_1. Aplicar primero en aurix-staging y certificar con
-- academy_platform_2_certification.sql; en producción sólo con el OK expreso de Rubén.
-- Rollback: academy_platform_2_rollback.sql.
--
--   · NOTAS por lección y PERFIL (nombre del certificado y prácticas): de la cuenta, en cualquier dispositivo.
--     Sólo se escriben notas en lecciones de cursos a los que se tiene acceso.
--   · CERTIFICADO: lo emite el SERVIDOR cuando todas las lecciones del curso están completadas. Lleva un
--     código público para comprobarlo (aurix_academy_verify, también sin sesión) que sólo devuelve el curso,
--     la fecha y el nombre que la persona eligió para su certificado. Un certificado emitido no se pierde.
--   · PLANTILLAS: bucket privado `academy-downloads`; sólo se puede firmar una URL de una plantilla de un
--     curso que se tiene (política en storage.objects). Cada plantilla declara sus cursos en academy.downloads.
-- ============================================================================
begin;

create table academy.notes (
  user_id    uuid not null references auth.users(id) on delete cascade,
  lesson_id  text not null references academy.lessons(id) on delete cascade,
  body       text not null check (length(body) <= 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create table academy.profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or length(display_name) between 1 and 80),
  practices    text[] not null default '{}',
  updated_at   timestamptz not null default now()
);
create table academy.certificates (
  user_id      uuid not null references auth.users(id) on delete cascade,
  course_id    text not null references academy.courses(id),
  issued_at    timestamptz not null default now(),
  code         text not null unique,
  display_name text,                                  -- el nombre con el que se emitió (no cambia después)
  primary key (user_id, course_id)
);
create table academy.downloads (
  path     text primary key,                          -- ruta dentro del bucket, p. ej. plantillas/plan-financiero.pdf
  courses  text[] not null check (cardinality(courses) > 0)
);
alter table academy.notes        enable row level security;
alter table academy.profiles     enable row level security;
alter table academy.certificates enable row level security;
alter table academy.downloads    enable row level security;
revoke all on academy.notes, academy.profiles, academy.certificates, academy.downloads from public, anon, authenticated;

-- ── Notas ─────────────────────────────────────────────────────────────────────
create or replace function public.aurix_academy_notes() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_object_agg(n.lesson_id, n.body) from academy.notes n where n.user_id = v_user), '{}'::jsonb);
end $$;

create or replace function public.aurix_academy_note_save(p_lesson text, p_body text) returns boolean
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_course text;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select course_id into v_course from academy.lessons where id = p_lesson;
  if v_course is null or not (academy.access_of(v_user)->'courses') ? v_course then return false; end if;
  if coalesce(btrim(p_body), '') = '' then delete from academy.notes where user_id = v_user and lesson_id = p_lesson; return true; end if;
  insert into academy.notes (user_id, lesson_id, body) values (v_user, p_lesson, left(p_body, 20000))
  on conflict (user_id, lesson_id) do update set body = excluded.body, updated_at = now();
  return true;
end $$;

-- ── Perfil ────────────────────────────────────────────────────────────────────
create or replace function public.aurix_academy_profile_save(p_name text, p_practices text[]) returns boolean
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_name text := nullif(left(btrim(coalesce(p_name, '')), 80), '');
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into academy.profiles (user_id, display_name, practices)
       values (v_user, v_name, coalesce(p_practices[1:200], '{}'))
  on conflict (user_id) do update set display_name = excluded.display_name, practices = excluded.practices, updated_at = now();
  -- Un certificado emitido sin nombre lo toma la primera vez que se añade. Uno con nombre no cambia.
  if v_name is not null then
    update academy.certificates set display_name = v_name where user_id = v_user and display_name is null;
  end if;
  return true;
end $$;

-- ── Certificados ──────────────────────────────────────────────────────────────
create or replace function academy.cert_code() returns text
language plpgsql volatile set search_path = academy, extensions, pg_temp as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(8); r text := 'AX-'; i int;
begin
  for i in 0..7 loop
    r := r || substr(a, 1 + (get_byte(b, i) % 31), 1);
    if i = 3 then r := r || '-'; end if;
  end loop;
  return r;
end $$;
revoke all on function academy.cert_code() from public, anon, authenticated;

create or replace function public.aurix_academy_certificate(p_course text) returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_total int; v_done int; v_c academy.certificates%rowtype; v_code text;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_c from academy.certificates where user_id = v_user and course_id = p_course;
  if found then return jsonb_build_object('course', v_c.course_id, 'issuedAt', v_c.issued_at, 'code', v_c.code); end if;
  if not (academy.access_of(v_user)->'courses') ? p_course then return jsonb_build_object('error', 'locked'); end if;
  select count(*) into v_total from academy.lessons where course_id = p_course;
  select count(*) into v_done from academy.progress p join academy.lessons l on l.id = p.lesson_id
   where p.user_id = v_user and l.course_id = p_course;
  if v_total = 0 or v_done < v_total then return jsonb_build_object('error', 'incomplete', 'done', v_done, 'total', v_total); end if;
  loop   -- código legible, sin caracteres ambiguos (0/O, 1/I/L): AX-XXXX-XXXX, 31^8 combinaciones
    v_code := academy.cert_code();
    exit when not exists (select 1 from academy.certificates where code = v_code);
  end loop;
  insert into academy.certificates (user_id, course_id, code, display_name)
       values (v_user, p_course, v_code, (select display_name from academy.profiles where user_id = v_user))
  returning * into v_c;
  return jsonb_build_object('course', v_c.course_id, 'issuedAt', v_c.issued_at, 'code', v_c.code);
end $$;

-- Comprobación pública de un certificado (también sin sesión): sólo lo imprescindible.
create or replace function public.aurix_academy_verify(p_code text) returns jsonb
language sql stable security definer set search_path = academy, pg_temp as $$
  select coalesce((select jsonb_build_object('valid', true, 'course', co.title, 'issuedAt', ce.issued_at, 'name', ce.display_name)
                     from academy.certificates ce join academy.courses co on co.id = ce.course_id
                    where ce.code = upper(btrim(p_code))), jsonb_build_object('valid', false))
$$;

-- ── Plantillas protegidas ─────────────────────────────────────────────────────
create or replace function public.aurix_academy_can_download(p_path text) returns boolean
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_courses text[]; v_mine jsonb;
begin
  if v_user is null then return false; end if;
  select courses into v_courses from academy.downloads where path = p_path;
  if v_courses is null then return false; end if;
  v_mine := academy.access_of(v_user)->'courses';
  return exists (select 1 from unnest(v_courses) c where v_mine ? c);
end $$;

insert into storage.buckets (id, name, public) values ('academy-downloads', 'academy-downloads', false)
on conflict (id) do nothing;
create policy academy_downloads_read on storage.objects for select to authenticated
  using (bucket_id = 'academy-downloads' and public.aurix_academy_can_download(name));

create or replace function public.aurix_academy_load_downloads(p_items jsonb) returns int
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare n int := 0; x jsonb;
begin
  for x in select * from jsonb_array_elements(p_items) loop
    insert into academy.downloads (path, courses)
         values (x->>'path', array(select jsonb_array_elements_text(x->'courses')))
    on conflict (path) do update set courses = excluded.courses;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ── «Mi acceso» ahora incluye perfil y certificados ───────────────────────────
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

-- ── Permisos ──────────────────────────────────────────────────────────────────
revoke all on function public.aurix_academy_notes()                     from public, anon, authenticated;
revoke all on function public.aurix_academy_note_save(text, text)       from public, anon, authenticated;
revoke all on function public.aurix_academy_profile_save(text, text[])  from public, anon, authenticated;
revoke all on function public.aurix_academy_certificate(text)           from public, anon, authenticated;
revoke all on function public.aurix_academy_verify(text)                from public, anon, authenticated;
revoke all on function public.aurix_academy_can_download(text)          from public, anon, authenticated;
revoke all on function public.aurix_academy_load_downloads(jsonb)       from public, anon, authenticated;
revoke all on function public.aurix_academy_me()                        from public, anon, authenticated;
grant execute on function public.aurix_academy_notes()                    to authenticated;
grant execute on function public.aurix_academy_note_save(text, text)      to authenticated;
grant execute on function public.aurix_academy_profile_save(text, text[]) to authenticated;
grant execute on function public.aurix_academy_certificate(text)          to authenticated;
grant execute on function public.aurix_academy_verify(text)               to anon, authenticated;
grant execute on function public.aurix_academy_can_download(text)         to authenticated;
grant execute on function public.aurix_academy_me()                       to authenticated;
grant execute on function public.aurix_academy_load_downloads(jsonb)      to service_role;

commit;
