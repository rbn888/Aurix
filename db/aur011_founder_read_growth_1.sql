-- ============================================================================
-- AUR-011 · founder_read_growth() — cohortes de crecimiento para Founder Platform (aurix.read.v1)
-- ----------------------------------------------------------------------------
-- PREPARADA, NO APLICADA. Requiere OK de Rubén. Reversión: db/aur011_founder_read_growth_1_rollback.sql
-- Solo agregados: ningún id, correo, importe individual ni posición sale de la función.
-- Ejecuta con SECURITY DEFINER y solo la puede llamar service_role (la usa /api/read/overview).
--
-- Definiciones (iguales a docs/AUR-007-MEDICION-VENTAS.md y scripts/mkt/growth-cohorts.mjs):
--   cohorte        semana de alta (lunes) en Europe/Madrid · canal = metadatos de alta (acquisition.channel)
--                  o 'desconocido' · solo registros CONFIRMADOS · fuera fundador y QA · cortesía aparte
--   activación     primera posición Y primer análisis visto (first_intel_shown) en ≤ 7 días desde el alta;
--                  denominador: solo cohortes con ≥ 7 días cumplidos
--   prueba         subscriptions.trial_start no nulo
--   primer cobro   billing_payments livemode, premium, importe > 0 y payment_intent (reglas AUR-007)
--   retorno D1     app_return el día local siguiente al alta · D7 / D30: algún app_return entre el día 1 y el 7 / 30
--                  denominador: altas con N días cumplidos y posteriores al inicio de medición de app_return
-- ============================================================================
begin;

create or replace function public.founder_read_growth()
returns jsonb
language sql
security definer
set search_path = public, pg_temp
stable
as $$
with
ex   as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
comp as (select distinct user_id from public.entitlement_overrides where reason = 'comp'),
hoy  as (select (now() at time zone 'Europe/Madrid')::date as d),
cobertura as (select min((created_at at time zone 'Europe/Madrid')::date) as desde from public.funnel_events where step = 'app_return'),
u as (
  select au.id as user_id,
         (au.created_at at time zone 'Europe/Madrid')::date as alta,
         au.created_at,
         coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,channel}', ''), 'desconocido') as canal,
         (au.id in (select user_id from comp)) as cortesia
  from auth.users au
  where au.email_confirmed_at is not null
    and au.created_at >= now() - interval '26 weeks'
    and au.id not in (select user_id from ex)
),
fp as (select s.user_id, min(s.ts) as t from public.portfolio_snapshots s join u using (user_id)
       where s.asset_count > 0 and s.total_value_usd > 0 group by 1),
fi as (select f.user_id, min(f.created_at) as t from public.funnel_events f join u using (user_id)
       where f.step = 'first_intel_shown' group by 1),
tr as (select s.user_id from public.subscriptions s join u using (user_id) where s.provider = 'stripe' and s.trial_start is not null),
pa as (select distinct p.user_id from public.billing_payments p join u using (user_id)
       where p.provider = 'stripe' and p.livemode and p.plan = 'premium' and p.amount_paid_cents > 0 and p.payment_intent_id is not null),
ret as (select f.user_id, (f.created_at at time zone 'Europe/Madrid')::date as d from public.funnel_events f join u using (user_id) where f.step = 'app_return'),
fila as (
  select date_trunc('week', u.alta)::date as semana, u.canal, u.cortesia,
         (select d from hoy) - u.alta as edad,
         (select desde from cobertura) as desde, u.alta,
         (fp.t is not null)                                                   as primera_posicion,
         (fi.t is not null)                                                   as analisis_visto,
         (fp.t is not null and fi.t is not null
           and fp.t <= u.created_at + interval '7 days' and fi.t <= u.created_at + interval '7 days') as activado_7d,
         (u.user_id in (select user_id from tr))                              as prueba,
         (u.user_id in (select user_id from pa))                              as primer_cobro,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d = u.alta + 1)                       as r1,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d between u.alta + 1 and u.alta + 7)  as r7,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d between u.alta + 1 and u.alta + 30) as r30
  from u left join fp using (user_id) left join fi using (user_id)
)
select jsonb_build_object(
  'zonaHoraria', 'Europe/Madrid',
  'retornoMedidoDesde', (select desde from cobertura),
  'cohortes', coalesce((
    select jsonb_agg(jsonb_build_object(
      'semana', semana, 'canal', canal,
      'registrosConfirmados', count(*) filter (where not cortesia),
      'cortesia', count(*) filter (where cortesia),
      'primeraPosicion', count(*) filter (where not cortesia and primera_posicion),
      'analisisVisto', count(*) filter (where not cortesia and analisis_visto),
      'activacion7d', jsonb_build_object('num', count(*) filter (where not cortesia and edad >= 7 and activado_7d),
                                         'den', count(*) filter (where not cortesia and edad >= 7)),
      'prueba', count(*) filter (where not cortesia and prueba),
      'primerCobro', count(*) filter (where not cortesia and primer_cobro),
      'retornoD1', jsonb_build_object('num', count(*) filter (where not cortesia and desde is not null and alta >= desde and edad >= 1 and r1),
                                      'den', count(*) filter (where not cortesia and desde is not null and alta >= desde and edad >= 1)),
      'retornoD7', jsonb_build_object('num', count(*) filter (where not cortesia and desde is not null and alta >= desde and edad >= 7 and r7),
                                      'den', count(*) filter (where not cortesia and desde is not null and alta >= desde and edad >= 7)),
      'retornoD30', jsonb_build_object('num', count(*) filter (where not cortesia and desde is not null and alta >= desde and edad >= 30 and r30),
                                       'den', count(*) filter (where not cortesia and desde is not null and alta >= desde and edad >= 30))
    ) order by semana desc, canal)
    from fila group by semana, canal
  ), '[]'::jsonb)
);
$$;

revoke all on function public.founder_read_growth() from public, anon, authenticated;
grant execute on function public.founder_read_growth() to service_role;

do $$
begin
  if has_function_privilege('anon', 'public.founder_read_growth()', 'EXECUTE') then raise exception 'anon puede ejecutar founder_read_growth'; end if;
  if has_function_privilege('authenticated', 'public.founder_read_growth()', 'EXECUTE') then raise exception 'authenticated puede ejecutar founder_read_growth'; end if;
end $$;

commit;
