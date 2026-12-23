-- ============================================================================
-- Certificación de academy_platform_2 · ejecutar en STAGING tras aplicar la migración.
-- Todo en una transacción que se revierte. Esperado: 9 filas PASS.
-- ============================================================================
begin;
create temp table _ap2_cert (n int, escenario text, verdicto text, detalle text);

do $$
declare v uuid; a jsonb; c jsonb; c2 jsonb; n int := 0;
begin
  select id into v from auth.users u
   where not exists (select 1 from academy.seats s where s.user_id = u.id)
     and not exists (select 1 from academy.purchases p where p.user_id = u.id)
   order by created_at limit 1;
  if v is null then raise exception 'PRECONDICIÓN: hace falta una cuenta sin plaza ni compras'; end if;
  update academy.courses set archived = true where id not in ('metodo');
  perform public.aurix_academy_load('[{"id":"metodo","title":"Inversor con método","priceCents":12900,"position":0}]'::jsonb,
    '[{"id":"metodo.01-01-a","course":"metodo","module":1,"moduleTitle":"M1","n":1,"title":"A","position":1,"html":"<p>A</p>"},
      {"id":"metodo.01-02-b","course":"metodo","module":1,"moduleTitle":"M1","n":2,"title":"B","position":2,"html":"<p>B</p>"}]'::jsonb);
  delete from academy.lessons where course_id = 'metodo' and id not in ('metodo.01-01-a', 'metodo.01-02-b');
  perform public.aurix_academy_load_downloads('[{"path":"plantillas/prueba.pdf","courses":["metodo"]}]'::jsonb);
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);

  -- D1 · sin acceso: ni notas, ni certificado, ni plantilla
  if public.aurix_academy_note_save('metodo.01-01-a', 'x') then raise exception 'D1 nota sin acceso'; end if;
  if public.aurix_academy_certificate('metodo')->>'error' <> 'locked' then raise exception 'D1 certificado'; end if;
  if public.aurix_academy_can_download('plantillas/prueba.pdf') then raise exception 'D1 plantilla'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D1', 'PASS', 'sin acceso ⇒ nada');

  -- Acceso: compra del curso
  insert into academy.purchases (user_id, course_id, amount_cents, waiver_at) values (v, 'metodo', 12900, now());

  -- D2 · notas: guardar, leer y borrar con texto vacío
  if not public.aurix_academy_note_save('metodo.01-01-a', 'Mi nota') then raise exception 'D2 guardar'; end if;
  if public.aurix_academy_notes()->>'metodo.01-01-a' <> 'Mi nota' then raise exception 'D2 leer'; end if;
  perform public.aurix_academy_note_save('metodo.01-01-a', '   ');
  if public.aurix_academy_notes() ? 'metodo.01-01-a' then raise exception 'D2 borrar'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D2', 'PASS', 'notas: guardar, leer y borrar');

  -- D3 · perfil
  perform public.aurix_academy_profile_save('  Ana García  ', array['ahorro']);
  a := public.aurix_academy_me();
  if a->'profile'->>'name' <> 'Ana García' or a->'profile'->'practices' <> '["ahorro"]'::jsonb then raise exception 'D3 %', a->'profile'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D3', 'PASS', 'perfil guardado y recortado');

  -- D4 · certificado: incompleto, luego completo; idempotente
  perform public.aurix_academy_complete('metodo.01-01-a');
  if public.aurix_academy_certificate('metodo')->>'error' <> 'incomplete' then raise exception 'D4 incompleto'; end if;
  perform public.aurix_academy_complete('metodo.01-02-b');
  c := public.aurix_academy_certificate('metodo');
  if c->>'code' !~ '^AX-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$' then raise exception 'D4 código %', c; end if;
  c2 := public.aurix_academy_certificate('metodo');
  if c2->>'code' <> c->>'code' then raise exception 'D4 no idempotente'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D4', 'PASS', 'certificado sólo completo, código ' || (c->>'code'));

  -- D4b · el nombre se fija una vez: un cambio posterior no altera el certificado ya emitido con nombre
  perform public.aurix_academy_profile_save('Otro Nombre', array[]::text[]);
  if (select display_name from academy.certificates where user_id = v and course_id = 'metodo') <> 'Ana García' then raise exception 'D4b'; end if;
  perform public.aurix_academy_profile_save('Ana García', array['ahorro']);
  -- D5 · plantilla con acceso; ruta desconocida no
  if not public.aurix_academy_can_download('plantillas/prueba.pdf') then raise exception 'D5 con acceso'; end if;
  if public.aurix_academy_can_download('plantillas/otra.pdf') then raise exception 'D5 desconocida'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D5', 'PASS', 'plantilla sólo con acceso al curso');

  -- D6 · comprobación pública, sin sesión
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  a := public.aurix_academy_verify(lower(c->>'code'));
  if not (a->>'valid')::boolean or a->>'name' <> 'Ana García' or a->>'course' <> 'Inversor con método' then raise exception 'D6 %', a; end if;
  if (public.aurix_academy_verify('AX-ZZZZ-ZZZZ')->>'valid')::boolean then raise exception 'D6 falso'; end if;
  if public.aurix_academy_verify(c->>'code') ? 'code' or public.aurix_academy_verify(c->>'code')::text like '%' || v::text || '%' then raise exception 'D6 expone datos'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D6', 'PASS', 'verificación pública mínima');

  -- D7 · sin sesión, las funciones de usuario no responden
  perform set_config('request.jwt.claims', '', true);
  begin perform public.aurix_academy_notes(); raise exception 'D7: respondió sin sesión';
  exception when sqlstate '28000' then null; end;
  if public.aurix_academy_can_download('plantillas/prueba.pdf') then raise exception 'D7 plantilla sin sesión'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D7', 'PASS', 'sin sesión ⇒ nada');

  -- D8 · el certificado se conserva aunque se pierda el acceso
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  update academy.purchases set refunded_at = now() where user_id = v;
  if not (public.aurix_academy_me()->'certificates') ? 'metodo' then raise exception 'D8'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D8', 'PASS', 'certificado emitido se conserva');

  -- D9 · política de Storage presente y bucket privado
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'academy_downloads_read') then raise exception 'D9 política'; end if;
  if (select public from storage.buckets where id = 'academy-downloads') then raise exception 'D9 bucket público'; end if;
  n := n + 1; insert into _ap2_cert values (n, 'D9', 'PASS', 'bucket privado con política');

  if n <> 9 then raise exception 'faltan escenarios: % de 9', n; end if;
end $$;

select n, escenario, verdicto, detalle from _ap2_cert order by n;
rollback;
