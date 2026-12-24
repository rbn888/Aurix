-- ============================================================================
-- Certificación de billing_grace_48h_1 · ejecutar en STAGING tras aplicar la migración.
-- Todo dentro de una transacción que se revierte: no deja filas. Sujeto = una cuenta
-- sin estado comercial (mismo criterio que monetization_b2_resolver_certification.sql).
-- Esperado: 7 filas PASS. Cualquier fallo lanza excepción y no imprime la tabla.
-- ============================================================================
begin;

create temp table _g48_cert (n int, escenario text, verdicto text, detalle text);

do $$
declare
  v_a      uuid;
  e        record;
  n_pass   int := 0;
  v_since  timestamptz;
  v_future timestamptz := now() + interval '30 days';
begin
  select id into v_a from auth.users u
   where not exists (select 1 from public.subscriptions s where s.user_id = u.id)
     and not exists (select 1 from public.entitlement_overrides o where o.user_id = u.id)
   order by created_at limit 1;
  if v_a is null then raise exception 'PRECONDICIÓN: hace falta una cuenta sin estado comercial'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role','authenticated')::text, true);

  insert into public.subscriptions (user_id, plan, status, provider, billing_interval,
    current_period_start, current_period_end, price_amount_cents, price_currency)
    values (v_a, 'premium','active','stripe','month', now(), v_future, 799, 'EUR');

  -- G1 · activa ⇒ premium y sin fecha de impago
  select * into e from public.aurix_entitlements();
  if e.plan <> 'premium' then raise exception 'G1: plan=%', e.plan; end if;
  if (select past_due_since from public.subscriptions where user_id = v_a) is not null then raise exception 'G1: past_due_since no nulo'; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G1', 'PASS', 'active ⇒ premium, past_due_since nulo');

  -- G2 · primer fallo ⇒ sigue premium, publica past_due y valid_until = inicio + 48 h
  update public.subscriptions set status = 'past_due', last_event_at = now() - interval '1 hour' where user_id = v_a;
  select past_due_since into v_since from public.subscriptions where user_id = v_a;
  if v_since is null or abs(extract(epoch from (v_since - (now() - interval '1 hour')))) > 1 then raise exception 'G2: past_due_since=%', v_since; end if;
  select * into e from public.aurix_entitlements();
  if e.plan <> 'premium' or e.subscription_status <> 'past_due' then raise exception 'G2: plan=% status=%', e.plan, e.subscription_status; end if;
  if e.valid_until <> v_since + interval '48 hours' then raise exception 'G2: valid_until=%', e.valid_until; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G2', 'PASS', 'past_due reciente ⇒ premium con aviso, 48 h desde el fallo');

  -- G3 · segundo evento en past_due NO reinicia el margen
  update public.subscriptions set status = 'past_due', last_event_at = now() where user_id = v_a;
  if (select past_due_since from public.subscriptions where user_id = v_a) <> v_since then raise exception 'G3: el margen se reinició'; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G3', 'PASS', 'segundo fallo conserva el inicio');

  -- G4 · pasadas 48 h ⇒ free
  update public.subscriptions set past_due_since = now() - interval '49 hours' where user_id = v_a;
  select * into e from public.aurix_entitlements();
  if e.plan <> 'free' then raise exception 'G4: plan=%', e.plan; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G4', 'PASS', '49 h en past_due ⇒ free');

  -- G5 · past_due sin fecha (fila previa a la migración) ⇒ free, como hoy
  update public.subscriptions set past_due_since = null where user_id = v_a;
  select * into e from public.aurix_entitlements();
  if e.plan <> 'free' then raise exception 'G5: plan=%', e.plan; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G5', 'PASS', 'past_due sin fecha ⇒ free (fail-closed)');

  -- G6 · el cobro se recupera ⇒ premium y fecha borrada
  update public.subscriptions set status = 'active' where user_id = v_a;
  select * into e from public.aurix_entitlements();
  if e.plan <> 'premium' or (select past_due_since from public.subscriptions where user_id = v_a) is not null then raise exception 'G6: plan=%', e.plan; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G6', 'PASS', 'recuperado ⇒ premium, past_due_since nulo');

  -- G7 · una fecha de evento futura no alarga el margen
  update public.subscriptions set status = 'past_due', last_event_at = now() + interval '10 days' where user_id = v_a;
  if (select past_due_since from public.subscriptions where user_id = v_a) > now() then raise exception 'G7: fecha futura aceptada'; end if;
  n_pass := n_pass + 1; insert into _g48_cert values (n_pass, 'G7', 'PASS', 'evento con fecha futura ⇒ se usa now()');

  if n_pass <> 7 then raise exception 'faltan escenarios: % de 7', n_pass; end if;
end $$;

select n, escenario, verdicto, detalle from _g48_cert order by n;

rollback;
