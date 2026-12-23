-- Certificación de academy_platform_3 · STAGING · todo en una transacción revertida. Esperado: 5 PASS.
begin;
create temp table _ap3_cert (n int, escenario text, verdicto text);
do $$
declare v uuid; a jsonb;
begin
  select id into v from auth.users u where not exists (select 1 from academy.seats s where s.user_id = u.id)
     and not exists (select 1 from academy.purchases p where p.user_id = u.id) order by created_at limit 1;
  if v is null then raise exception 'PRECONDICIÓN'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  if public.aurix_academy_community_request('usuario_prueba') <> 'no_course' then raise exception 'E1'; end if;
  insert into _ap3_cert values (1, 'E1 sin curso no puede pedir', 'PASS');
  insert into academy.purchases (user_id, course_id, amount_cents, waiver_at) values (v, (select id from academy.courses limit 1), 3900, now());
  if public.aurix_academy_community_request('x y') <> 'invalid_username' then raise exception 'E2'; end if;
  insert into _ap3_cert values (2, 'E2 usuario inválido', 'PASS');
  if public.aurix_academy_community_request('@usuario_prueba') <> 'ok' then raise exception 'E3'; end if;
  a := public.aurix_academy_me()->'community';
  if a->>'status' <> 'pendiente' or a->>'username' <> 'usuario_prueba' then raise exception 'E3 %', a; end if;
  insert into _ap3_cert values (3, 'E3 solicitud pendiente visible en me', 'PASS');
  if public.aurix_academy_community_resolve(v, true, null) <> 'link_required' then raise exception 'E4 sin enlace'; end if;
  if public.aurix_academy_community_resolve(v, true, 'https://t.me/+abcdef') <> 'ok' then raise exception 'E4'; end if;
  a := public.aurix_academy_me()->'community';
  if a->>'status' <> 'aprobada' or a->>'link' <> 'https://t.me/+abcdef' then raise exception 'E4 %', a; end if;
  insert into _ap3_cert values (4, 'E4 aprobada sólo con enlace', 'PASS');
  if public.aurix_academy_community_request('otro_usuario') <> 'already_approved' then raise exception 'E5'; end if;
  insert into _ap3_cert values (5, 'E5 ya aprobada: no cambia y lo dice', 'PASS');
end $$;
select * from _ap3_cert order by n;
rollback;
