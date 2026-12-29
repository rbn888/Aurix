-- Certificación de academy_platform_4 · STAGING · todo en una transacción revertida. Esperado: 8 PASS.
begin;
create temp table _ap4_cert (n int, escenario text, verdicto text);
do $$
declare v uuid; w uuid; c text; l text; r jsonb; x jsonb;
begin
  select id into v from auth.users u where not exists (select 1 from academy.seats s where s.user_id = u.id)
     and not exists (select 1 from academy.purchases p where p.user_id = u.id) order by created_at limit 1;
  select id into w from auth.users u where u.id <> v and not exists (select 1 from academy.seats s where s.user_id = u.id)
     and not exists (select 1 from academy.purchases p where p.user_id = u.id) order by created_at limit 1;
  select course_id, id into c, l from academy.lessons order by course_id, position limit 1;
  if v is null or w is null or l is null then raise exception 'PRECONDICIÓN'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  if public.aurix_academy_signal('test_fail', l, '2') <> 'no_access' then raise exception 'E1'; end if;
  insert into _ap4_cert values (1, 'E1 sin acceso al curso no registra', 'PASS');

  insert into academy.purchases (user_id, course_id, amount_cents, waiver_at) values (v, c, 3900, now()), (w, c, 3900, now());
  if public.aurix_academy_signal('clic', l, '2') <> 'invalid_kind'
     or public.aurix_academy_signal('test_fail', l, 'dos') <> 'invalid_item'
     or public.aurix_academy_signal('glossary', l, repeat('x', 61)) <> 'invalid_item'
     or public.aurix_academy_signal('glossary', 'no.existe', 'ETF') <> 'not_found' then raise exception 'E2'; end if;
  insert into _ap4_cert values (2, 'E2 tipo, elemento y lección validados', 'PASS');

  if public.aurix_academy_signal('test_fail', l, '2') <> 'ok' or public.aurix_academy_signal('test_fail', l, '2') <> 'ok' then raise exception 'E3'; end if;
  if (select count(*) from academy.learning_signals where user_id = v and lesson_id = l) <> 1 then raise exception 'E3 duplicada'; end if;
  insert into _ap4_cert values (3, 'E3 repetir el mismo día no duplica', 'PASS');

  perform public.aurix_academy_signal('glossary', l, 'ETF');
  perform public.aurix_academy_signal('review', l, '4');
  perform set_config('request.jwt.claims', json_build_object('sub', w, 'role', 'authenticated')::text, true);
  perform public.aurix_academy_signal('test_fail', l, '2');
  perform public.aurix_academy_signal('glossary', l, 'ETF');
  perform public.aurix_academy_signal('review', l, '2');
  insert into academy.lesson_reads (user_id, lesson_id, day) values (v, l, current_date), (w, l, current_date) on conflict do nothing;
  begin
    set local role authenticated;
    perform public.aurix_academy_learning_report(30);
    raise exception 'E4 un alumno leyó el informe';
  exception when insufficient_privilege then reset role;
  end;
  insert into _ap4_cert values (4, 'E4 el alumno no puede leer el informe', 'PASS');

  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;
  r := public.aurix_academy_learning_report(30);
  reset role;
  select e into x from jsonb_array_elements(r->'lessons') e where e->>'lesson' = l;
  if (x->'test_fails'->>'2')::int < 2 then raise exception 'E5 %', x; end if;
  if not exists (select 1 from jsonb_array_elements(r->'glossary') g where g->>'term' = 'ETF' and (g->>'people')::int >= 2) then raise exception 'E5 glosario %', r->'glossary'; end if;
  insert into _ap4_cert values (5, 'E5 el informe agrega por personas distintas', 'PASS');

  if r::text like '%' || v::text || '%' or r::text like '%' || w::text || '%' then raise exception 'E6 identifica'; end if;
  insert into _ap4_cert values (6, 'E6 el informe no contiene ningún user_id', 'PASS');

  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  if public.aurix_academy_signal('glossary', l, 'yo@correo.es') <> 'invalid_item'
     or public.aurix_academy_signal('glossary', l, 'https://x.y') <> 'invalid_item'
     or public.aurix_academy_signal('glossary', l, 'Proof of Stake / Work') <> 'ok'
     or public.aurix_academy_signal('glossary', l, 'Clase de acumulación / distribución') <> 'ok' then raise exception 'E7'; end if;
  insert into _ap4_cert values (7, 'E7 el término no admite correos ni enlaces', 'PASS');

  insert into academy.learning_signals (user_id, kind, lesson_id, item)
  select v, 'glossary', l, 'T' || g from generate_series(1, 200) g on conflict do nothing;
  if public.aurix_academy_signal('glossary', l, 'Otro término') <> 'limit' then raise exception 'E8'; end if;
  insert into _ap4_cert values (8, 'E8 tope de 200 señales por cuenta y día', 'PASS');
end $$;
select * from _ap4_cert order by n;
rollback;
