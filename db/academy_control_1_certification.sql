-- Certificación de academy_control_1 · STAGING (o producción, sin dejar rastro) · todo en una transacción revertida.
-- Esperado: 9 filas PASS. Cualquier fallo lanza excepción y no imprime la tabla.
begin;
create temp table _ac_cert (n int, escenario text, verdicto text);
do $$
declare v uuid; w uuid; r jsonb; fp1 text := repeat('a', 64); fp2 text := repeat('b', 64);
  a1 uuid := gen_random_uuid(); a2 uuid := gen_random_uuid(); a3 uuid := gen_random_uuid(); a4 uuid := gen_random_uuid();
begin
  select id into v from auth.users u where not exists (select 1 from academy.community c where c.user_id = u.id) order by created_at limit 1;
  select id into w from auth.users u where u.id <> v and not exists (select 1 from academy.community c where c.user_id = u.id) order by created_at limit 1;
  if v is null or w is null then raise exception 'PRECONDICIÓN: hacen falta dos cuentas sin solicitud'; end if;

  r := public.aurix_academy_control_read();
  if r->>'outcome' <> 'found' or jsonb_typeof(r->'courses') <> 'array' or jsonb_typeof(r->'community'->'queue') <> 'array'
     or (r->'seats') is null or (r->'learners') is null then raise exception 'K1 %', r; end if;
  if r::text ~* '"(email|user_id)"' then raise exception 'K1 expone datos'; end if;
  insert into _ac_cert values (1, 'K1 lectura agregada con forma completa y sin correos', 'PASS');

  r := public.aurix_academy_control_apply(a1, now(), 'community.approve', v, 'https://t.me/+abc', 'Prueba', fp1);
  if r->>'outcome' <> 'rejected' or r->>'code' <> 'no_such_request' then raise exception 'K2 %', r; end if;
  insert into _ac_cert values (2, 'K2 sin solicitud ⇒ rechazado no_such_request', 'PASS');

  insert into academy.community (user_id, username) values (v, 'usuario_prueba'), (w, 'otra_prueba');
  r := public.aurix_academy_control_apply(a2, now(), 'community.approve', v, 'http://malo.com/x', 'Prueba', fp1);
  if r->>'code' <> 'link_required' or (select status from academy.community where user_id = v) <> 'pendiente' then raise exception 'K3 %', r; end if;
  insert into _ac_cert values (3, 'K3 enlace que no es t.me ⇒ rechazado y sigue pendiente', 'PASS');

  r := public.aurix_academy_control_read();
  if (r->'community'->>'pending')::int < 2 or not exists (select 1 from jsonb_array_elements(r->'community'->'queue') q where q->>'username' = 'usuario_prueba')
     then raise exception 'K4 %', r->'community'; end if;
  insert into _ac_cert values (4, 'K4 la cola muestra las solicitudes pendientes', 'PASS');

  r := public.aurix_academy_control_apply(a3, now(), 'community.approve', v, 'https://t.me/+AbC_123', 'Bienvenida', fp1);
  if r->>'outcome' <> 'applied' or (select status || ' ' || invite_link from academy.community where user_id = v) <> 'aprobada https://t.me/+AbC_123'
     then raise exception 'K5 %', r; end if;
  insert into _ac_cert values (5, 'K5 aprobada con su enlace personal', 'PASS');

  r := public.aurix_academy_control_apply(a3, now(), 'community.approve', v, 'https://t.me/+AbC_123', 'Bienvenida', fp1);
  if r->>'outcome' <> 'replay' or r->>'result' <> 'applied' then raise exception 'K6 replay %', r; end if;
  r := public.aurix_academy_control_apply(a3, now(), 'community.reject', v, null, 'Otra cosa', fp2);
  if r->>'outcome' <> 'conflict' then raise exception 'K6 conflict %', r; end if;
  insert into _ac_cert values (6, 'K6 mismo actionId: repetición idéntica no repite, distinta ⇒ conflicto', 'PASS');

  r := public.aurix_academy_control_apply(a4, now(), 'community.reject', v, null, 'Ya aprobada', fp2);
  if r->>'code' <> 'not_pending' or (select status from academy.community where user_id = v) <> 'aprobada' then raise exception 'K7 %', r; end if;
  insert into _ac_cert values (7, 'K7 una solicitud ya resuelta no se vuelve a resolver', 'PASS');

  begin update academy.control_actions set result = 'applied' where action_id = a4; raise exception 'K8: se pudo editar';
  exception when others then if sqlerrm like 'K8%' then raise; end if; end;
  if (select count(*) from academy.control_actions where action_id in (a1, a2, a3, a4)) <> 4 then raise exception 'K8 traza'; end if;
  insert into _ac_cert values (8, 'K8 cada acto queda en la traza y no se edita', 'PASS');

  if has_function_privilege('anon', 'public.aurix_academy_control_read()', 'execute')
     or has_function_privilege('authenticated', 'public.aurix_academy_control_read()', 'execute')
     or has_function_privilege('anon', 'public.aurix_academy_control_apply(uuid, timestamptz, text, uuid, text, text, text)', 'execute')
     or has_function_privilege('authenticated', 'public.aurix_academy_control_apply(uuid, timestamptz, text, uuid, text, text, text)', 'execute')
     or not has_function_privilege('service_role', 'public.aurix_academy_control_apply(uuid, timestamptz, text, uuid, text, text, text)', 'execute')
     then raise exception 'K9 permisos'; end if;
  insert into _ac_cert values (9, 'K9 sólo service_role puede leer y actuar', 'PASS');
end $$;
select * from _ac_cert order by n;
rollback;
