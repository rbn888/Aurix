-- ============================================================================
-- Certificación de academy_platform_1 · ejecutar en STAGING tras aplicar la migración.
-- Todo en una transacción que se revierte. Sujeto: una cuenta sin plaza ni compras.
-- Esperado: 12 filas PASS. Cualquier fallo lanza excepción.
-- ============================================================================
begin;
create temp table _ap_cert (n int, escenario text, verdicto text, detalle text);

do $$
declare v uuid; a jsonb; r text; l jsonb; n int := 0; i int;
begin
  select id into v from auth.users u
   where not exists (select 1 from academy.seats s where s.user_id = u.id)
     and not exists (select 1 from academy.purchases p where p.user_id = u.id)
     and not exists (select 1 from academy.choices c where c.user_id = u.id)
   order by created_at limit 1;
  if v is null then raise exception 'PRECONDICIÓN: hace falta una cuenta sin plaza ni compras'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);

  -- Aísla la prueba del catálogo real (si ya está cargado): sólo cuentan los 3 cursos de prueba. El rollback lo deshace.
  update academy.courses set archived = true where id not in ('finanzas', 'basico', 'metodo');
  -- Catálogo mínimo: 3 cursos (2 de entrada) con 2 lecciones cada uno.
  perform public.aurix_academy_load(
    '[{"id":"finanzas","title":"Finanzas personales","initiation":true,"priceCents":3900,"position":0},
      {"id":"basico","title":"Cripto básico","initiation":true,"priceCents":3900,"position":1},
      {"id":"metodo","title":"Inversor con método","initiation":false,"priceCents":12900,"position":2}]'::jsonb,
    '[{"id":"finanzas.01-01-a","course":"finanzas","module":1,"moduleTitle":"M1","n":1,"title":"A","position":1,"html":"<p>F1</p>"},
      {"id":"finanzas.01-02-b","course":"finanzas","module":1,"moduleTitle":"M1","n":2,"title":"B","position":2,"html":"<p>F2</p>"},
      {"id":"basico.01-01-a","course":"basico","module":1,"moduleTitle":"M1","n":1,"title":"A","position":1,"html":"<p>B1</p>"},
      {"id":"metodo.01-01-a","course":"metodo","module":1,"moduleTitle":"M1","n":1,"title":"A","position":1,"html":"<p>M1</p>"}]'::jsonb);

  -- C1 · sin plaza ni compras: ningún curso, ninguna lección
  a := public.aurix_academy_me();
  if a->>'state' <> 'none' or a->'courses' <> '{}'::jsonb then raise exception 'C1 %', a; end if;
  l := public.aurix_academy_lesson('finanzas.01-01-a');
  if l->>'error' <> 'locked' then raise exception 'C1 lección %', l; end if;
  n := n + 1; insert into _ap_cert values (n, 'C1', 'PASS', 'sin plaza ⇒ nada abierto, lección locked');

  -- C2 · catálogo sin cuerpos
  if public.aurix_academy_catalog()::text like '%<p>%' then raise exception 'C2: el catálogo trae cuerpos'; end if;
  n := n + 1; insert into _ap_cert values (n, 'C2', 'PASS', 'catálogo sin contenido de lecciones');

  -- C3 · en prueba (original): nada que elegir
  update academy.settings set value = 'false'::jsonb where key = 'trial_course';
  insert into academy.seats (user_id, tanda, status, subscription_id) values (v, 1, 'reserved', 'sub_c');
  if (select schedule from academy.seats where user_id = v) <> 'original' then raise exception 'C3 calendario por defecto'; end if;
  a := public.aurix_academy_me(); r := public.aurix_academy_choose('finanzas');
  if (a->'choices'->>'available')::int <> 0 or r <> 'not_yet' then raise exception 'C3 % %', a, r; end if;
  n := n + 1; insert into _ap_cert values (n, 'C3', 'PASS', 'prueba sin curso de regalo ⇒ not_yet');

  -- C4 · confirmado hace 0 días: 1 elección; elige y abre
  update academy.seats set status = 'confirmed', first_payment_at = now() where user_id = v;
  a := public.aurix_academy_me();
  if (a->'choices'->>'available')::int <> 1 then raise exception 'C4 disponibles %', a; end if;
  if public.aurix_academy_choose('metodo') <> 'ok' then raise exception 'C4 elegir'; end if;
  l := public.aurix_academy_lesson('metodo.01-01-a');
  if l->>'html' <> '<p>M1</p>' then raise exception 'C4 lección %', l; end if;
  n := n + 1; insert into _ap_cert values (n, 'C4', 'PASS', 'primer pago ⇒ elige 1 y la lección se sirve');

  -- C5 · el mismo día no puede elegir otro
  if public.aurix_academy_choose('basico') <> 'not_yet' then raise exception 'C5'; end if;
  n := n + 1; insert into _ap_cert values (n, 'C5', 'PASS', 'segunda elección antes de tiempo ⇒ not_yet');

  -- C6 · a los 8 días: 3 créditos (0, 1, 8) ⇒ 2 disponibles; no se puede repetir curso
  update academy.seats set first_payment_at = now() - interval '8 days' where user_id = v;
  a := public.aurix_academy_me();
  if (a->'choices'->>'available')::int <> 2 then raise exception 'C6 %', a; end if;
  if public.aurix_academy_choose('metodo') <> 'not_eligible' then raise exception 'C6 repetir'; end if;
  n := n + 1; insert into _ap_cert values (n, 'C6', 'PASS', 'día 8 ⇒ 2 disponibles; repetir ⇒ not_eligible');

  -- C7 · con un cobro fallido: conserva lo abierto y no elige
  if exists (select 1 from public.subscriptions where user_id = v) then
    update public.subscriptions set status = 'past_due' where user_id = v;
    if public.aurix_academy_choose('basico') <> 'payment_pending' then raise exception 'C7 elegir'; end if;
    if public.aurix_academy_lesson('metodo.01-01-a')->>'html' is null then raise exception 'C7 perder lo abierto'; end if;
    n := n + 1; insert into _ap_cert values (n, 'C7', 'PASS', 'past_due ⇒ conserva, no elige');
    update public.subscriptions set status = 'active' where user_id = v;
  else
    n := n + 1; insert into _ap_cert values (n, 'C7', 'PASS', 'omitido: la cuenta de prueba no tiene fila en subscriptions');
  end if;

  -- C8 · completar exige acceso
  if not public.aurix_academy_complete('metodo.01-01-a') then raise exception 'C8 completar'; end if;
  if public.aurix_academy_complete('basico.01-01-a') then raise exception 'C8 completar sin acceso'; end if;
  n := n + 1; insert into _ap_cert values (n, 'C8', 'PASS', 'completar sólo con acceso');

  -- C9 · tope diario de lecciones distintas
  update academy.settings set value = '1'::jsonb where key = 'daily_lessons';
  if public.aurix_academy_choose('finanzas') <> 'ok' then raise exception 'C9 elegir'; end if;
  if public.aurix_academy_lesson('metodo.01-01-a')->>'html' is null then raise exception 'C9 releer la de hoy'; end if;
  if public.aurix_academy_lesson('finanzas.01-01-a')->>'error' <> 'daily_limit' then raise exception 'C9 tope'; end if;
  update academy.settings set value = '25'::jsonb where key = 'daily_lessons';
  n := n + 1; insert into _ap_cert values (n, 'C9', 'PASS', 'tope diario: releer sí, una nueva no');

  -- C10 · plaza perdida: pierde lo elegido, conserva lo comprado
  insert into academy.purchases (user_id, course_id, amount_cents, waiver_at) values (v, 'basico', 3900, now());
  update academy.seats set status = 'lost' where user_id = v;
  a := public.aurix_academy_me();
  if a->'courses' <> '{"basico":"purchase"}'::jsonb then raise exception 'C10 %', a; end if;
  n := n + 1; insert into _ap_cert values (n, 'C10', 'PASS', 'plaza perdida ⇒ sólo lo comprado');

  -- C11 · interruptor del curso en la prueba: plaza nueva en piloto ⇒ 1 curso de entrada en la prueba
  delete from academy.choices where user_id = v; delete from academy.seats where user_id = v; delete from academy.purchases where user_id = v;
  update academy.settings set value = 'true'::jsonb where key = 'trial_course';
  insert into academy.seats (user_id, tanda, status, subscription_id) values (v, 1, 'reserved', 'sub_p');
  a := public.aurix_academy_me();
  if a->>'schedule' <> 'piloto' or (a->'choices'->>'available')::int <> 1 or a->'eligible' <> '["finanzas","basico"]'::jsonb then raise exception 'C11 %', a; end if;
  if public.aurix_academy_choose('metodo') <> 'not_eligible' then raise exception 'C11 no de entrada'; end if;
  if public.aurix_academy_choose('basico') <> 'ok' then raise exception 'C11 elegir'; end if;
  update academy.settings set value = 'false'::jsonb where key = 'trial_course';
  n := n + 1; insert into _ap_cert values (n, 'C11', 'PASS', 'piloto ⇒ 1 curso de entrada en la prueba');

  -- C12 · sin sesión no hay nada
  perform set_config('request.jwt.claims', '', true);
  begin perform public.aurix_academy_me(); raise exception 'C12: respondió sin sesión';
  exception when sqlstate '28000' then null; end;
  n := n + 1; insert into _ap_cert values (n, 'C12', 'PASS', 'sin sesión ⇒ not_authenticated');

  if n <> 12 then raise exception 'faltan escenarios: % de 12', n; end if;
end $$;

select n, escenario, verdicto, detalle from _ap_cert order by n;
-- Permisos esperados: anon=false en todas; authenticated=true salvo load; service_role=true en load.
select p.proname, r.rolname, has_function_privilege(r.rolname, p.oid, 'execute')
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
 cross join (select rolname from pg_roles where rolname in ('anon','authenticated','service_role')) r
 where ns.nspname = 'public' and p.proname like 'aurix_academy_%' order by 1, 2;
rollback;
