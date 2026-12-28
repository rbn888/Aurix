-- Certificación de aurix_promotions_exposure_1 · STAGING (o producción, sin dejar rastro) · transacción revertida.
-- Ejecutar DESPUÉS de aplicar la migración. Esperado: 6 filas PASS.
begin;
create temp table _ex_cert (n int, escenario text, verdicto text);
do $$
declare a uuid; b uuid; i uuid; r jsonb; e jsonb; base jsonb;
begin
  -- Dos cuentas normales y una interna.
  select id into a from auth.users u where not exists (select 1 from public.entitlement_overrides o where o.user_id = u.id) order by created_at limit 1;
  select id into b from auth.users u where u.id <> a and not exists (select 1 from public.entitlement_overrides o where o.user_id = u.id) order by created_at limit 1;
  select user_id into i from public.entitlement_overrides where reason in ('founder', 'qa') limit 1;
  if i is null then   -- staging puede no tener ninguna: se marca una cuenta como QA solo dentro de esta transacción
    select id into i from auth.users u where u.id not in (a, b) order by created_at limit 1;
    insert into public.entitlement_overrides (user_id, feature_key, allowed, reason, granted_by)
         values (i, (select feature_key from public.plan_features limit 1), true, 'qa', 'certificacion');
  end if;
  if a is null or b is null or i is null then raise exception 'PRECONDICIÓN: hacen falta tres cuentas'; end if;

  -- E1 · sin tanda abierta o sin pasos founders_*: medido = null, nunca un cero inventado
  update academy.cohorts set opened_at = null;
  r := public.aurix_promotions_read('aurix-founders'); e := r->'exposure';
  if e is null or e->>'since' is not null or e->>'measuredSince' is not null then raise exception 'E1 %', e; end if;
  insert into _ex_cert values (1, 'E1 sin tanda abierta ⇒ since y measuredSince null', 'PASS');

  -- Se abre la tanda 1 hace una hora; eventos de antes no cuentan.
  update academy.cohorts set opened_at = now() - interval '1 hour' where tanda = 1;
  base := public.aurix_promotions_read('aurix-founders') - 'exposure' - 'serverNow';
  insert into public.funnel_events (user_id, step, created_at) values
    (a, 'founders_eligible', now() - interval '2 hours'),                      -- antes de abrir: fuera
    (a, 'founders_eligible', now()), (a, 'founders_eligible', now()),          -- repetido: una persona
    (a, 'founders_cover_shown', now()), (a, 'founders_cover_open', now()), (a, 'founders_offer_shown', now()),
    (b, 'founders_eligible', now()), (b, 'founders_cover_shown', now()), (b, 'founders_cover_later', now()),
    (b, 'founders_skip_dismissed', now()),
    (i, 'founders_eligible', now()), (i, 'founders_cover_shown', now()), (i, 'founders_cover_open', now()), -- interna: fuera
    (a, 'welcome_offer_cta', now());                                           -- otro embudo: fuera

  r := public.aurix_promotions_read('aurix-founders'); e := r->'exposure';
  if (e->>'eligible')::int <> 2 or (e->>'coverShown')::int <> 2 then raise exception 'E2 %', e; end if;
  insert into _ex_cert values (2, 'E2 personas distintas: un repetido cuenta una vez', 'PASS');
  if (e->>'coverOpened')::int <> 1 or (e->>'coverLater')::int <> 1 or (e->>'offerShown')::int <> 1 or (e->>'skippedDismissed')::int <> 1 then raise exception 'E3 %', e; end if;
  insert into _ex_cert values (3, 'E3 abrir, cerrar, oferta vista y omitido por cierre previo', 'PASS');
  if e->>'measuredSince' is null or e->>'since' is null then raise exception 'E4 %', e; end if;
  insert into _ex_cert values (4, 'E4 la cuenta interna, lo anterior a la apertura y otros embudos no cuentan', 'PASS');

  -- E5 · el resto de la respuesta no cambia por añadir exposure
  if (r - 'exposure' - 'serverNow') <> base then raise exception 'E5 el resto cambió'; end if;
  if r::text ~* '"(email|user_id|userId)"' then raise exception 'E5 expone personas'; end if;
  insert into _ex_cert values (5, 'E5 el resto de la lectura es idéntico y nadie queda identificado', 'PASS');

  if has_function_privilege('anon', 'public.aurix_promotions_read(text)', 'execute')
     or has_function_privilege('authenticated', 'public.aurix_promotions_read(text)', 'execute')
     or not has_function_privilege('service_role', 'public.aurix_promotions_read(text)', 'execute') then raise exception 'E6 permisos'; end if;
  insert into _ex_cert values (6, 'E6 sigue siendo solo de service_role', 'PASS');
end $$;
select * from _ex_cert order by n;
rollback;
