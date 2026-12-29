-- ============================================================================
-- academy_platform_4 · Aurix Academy: medición privada del aprendizaje
-- ============================================================================
-- PROPUESTA · NO APLICADA. Requiere academy_platform_3. Staging primero; producción con OK de Rubén.
-- Rollback: academy_platform_4_rollback.sql. Certificación: academy_platform_4_certification.sql.
--   · Para mejorar las lecciones con datos, no con intuición: qué preguntas del test se fallan, qué términos
--     del glosario se consultan y cómo sale el repaso de cada pausa.
--   · Sólo señales de aprendizaje; nada de navegación ni de tiempo en página. Las lecturas y las lecciones
--     completadas ya están en academy.lesson_reads y academy.progress: aquí no se duplican.
--   · Una señal cuenta una vez por persona, lección, elemento y día (la clave primaria lo impone): repetir
--     el test no infla los números. Además, como mucho 200 señales por cuenta y día.
--   · Nadie lee filas sueltas: el alumno sólo escribe las suyas, y el equipo (service_role, p. ej., desde
--     Founder) ve AGREGADOS sin identificar a nadie. Se guarda un año; el informe purga lo anterior.
-- ============================================================================
begin;

create table academy.learning_signals (
  user_id   uuid not null references auth.users(id) on delete cascade,
  kind      text not null check (kind in ('test_fail', 'glossary', 'review')),
  lesson_id text not null references academy.lessons(id) on delete cascade,
  item      text not null check (char_length(item) between 1 and 60),   -- nº de pregunta, término o aciertos del repaso
  day       date not null default (now() at time zone 'Europe/Madrid')::date,
  primary key (user_id, kind, lesson_id, item, day)
);
create index learning_signals_day_idx on academy.learning_signals (day);
alter table academy.learning_signals enable row level security;
revoke all on academy.learning_signals from public, anon, authenticated;

-- El alumno registra una señal de una lección de un curso al que tiene acceso. Nunca falla hacia la plataforma:
-- devuelve un código y la lección sigue igual aunque la señal no se guarde.
create or replace function public.aurix_academy_signal(p_kind text, p_lesson text, p_item text) returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_course text; v_item text := btrim(coalesce(p_item, ''));
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_kind not in ('test_fail', 'glossary', 'review') then return 'invalid_kind'; end if;
  if p_kind in ('test_fail', 'review') and v_item !~ '^[0-9]{1,2}$' then return 'invalid_item'; end if;
  -- El término lo ve el equipo en el informe: sólo letras, cifras y puntuación básica (nada de correos ni enlaces).
  if p_kind = 'glossary' and v_item !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .·/()%-]{1,60}$' then return 'invalid_item'; end if;
  select course_id into v_course from academy.lessons where id = p_lesson;
  if v_course is null then return 'not_found'; end if;
  if not (academy.access_of(v_user)->'courses') ? v_course then return 'no_access'; end if;
  -- Tope por cuenta y día: el término es texto libre y la clave sólo evita duplicados exactos.
  if (select count(*) from academy.learning_signals
       where user_id = v_user and day = (now() at time zone 'Europe/Madrid')::date) >= 200 then return 'limit'; end if;
  insert into academy.learning_signals (user_id, kind, lesson_id, item) values (v_user, p_kind, p_lesson, v_item)
  on conflict do nothing;
  return 'ok';
end $$;

-- Informe para el equipo: por lección, lectores, completadas y personas que fallan cada pregunta; términos más
-- consultados; resultado medio del repaso de cada pausa. Sólo recuentos de personas distintas, ningún user_id.
create or replace function public.aurix_academy_learning_report(p_days int default 30) returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_from date := (now() at time zone 'Europe/Madrid')::date - greatest(1, least(coalesce(p_days, 30), 365));
begin
  delete from academy.learning_signals where day < (now() at time zone 'Europe/Madrid')::date - 365;
  return jsonb_build_object(
    'from', v_from,
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
               'lesson', l.id, 'course', l.course_id, 'title', l.title,
               'readers',   (select count(distinct r.user_id) from academy.lesson_reads r where r.lesson_id = l.id and r.day >= v_from),
               'completed', (select count(*) from academy.progress p where p.lesson_id = l.id and p.completed_at >= v_from),
               'test_fails', coalesce((select jsonb_object_agg(q.item, q.n) from (
                               select s.item, count(distinct s.user_id) n from academy.learning_signals s
                                where s.lesson_id = l.id and s.kind = 'test_fail' and s.day >= v_from group by s.item) q), '{}'::jsonb))
             order by l.course_id, l.position)
        from academy.lessons l
       where exists (select 1 from academy.lesson_reads r where r.lesson_id = l.id and r.day >= v_from)), '[]'::jsonb),
    'glossary', coalesce((
      select jsonb_agg(jsonb_build_object('term', g.item, 'people', g.n) order by g.n desc, g.item)
        from (select s.item, count(distinct s.user_id) n from academy.learning_signals s
               where s.kind = 'glossary' and s.day >= v_from group by s.item order by 2 desc, 1 limit 40) g), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object('lesson', v.lesson_id, 'people', v.n, 'avg_first_try', v.media) order by v.lesson_id)
        from (select s.lesson_id, count(distinct s.user_id) n, round(avg(s.item::int), 1) media from academy.learning_signals s
               where s.kind = 'review' and s.day >= v_from group by s.lesson_id) v), '[]'::jsonb));
end $$;

revoke all on function public.aurix_academy_signal(text, text, text)    from public, anon, authenticated;
revoke all on function public.aurix_academy_learning_report(int)        from public, anon, authenticated;
grant execute on function public.aurix_academy_signal(text, text, text) to authenticated;
grant execute on function public.aurix_academy_learning_report(int)     to service_role;

commit;
