-- ============================================================================
-- AUR-011 · founder_read_growth() — cohortes de crecimiento para Founder Platform (aurix.read.v1)
-- ----------------------------------------------------------------------------
-- PREPARADA, NO APLICADA. Requiere OK de Rubén. Reversión: db/aur011_founder_read_growth_1_rollback.sql
-- Versión 2 (AUR-013): la v1 no compilaba (agregados anidados: jsonb_agg sobre count(*) FILTER en el mismo
-- nivel). Ejecutada en PostgreSQL real con scripts/mkt/pg/aur013-growth-pg-test.mjs.
-- Solo agregados: ningún id, correo, importe individual ni posición sale de la función.
-- SECURITY DEFINER y solo la puede llamar service_role (la usa /api/read/overview).
--
-- Definiciones (gemelas de scripts/mkt/growth-cohorts.mjs; las comprueba el mismo test con los dos):
--   universo      UNIVERSO COMERCIAL v1 (idéntico en AUR-002, AUR-007 y aquí): fuera fundador y QA;
--                 cortesía contada aparte y nunca dentro de las métricas
--   cohorte       semana local (lunes, Europe/Madrid) del alta CONFIRMADA de las últimas 26 semanas
--   dimensiones   canal interno (acquisition.channel: landing | herramientas | external) · fuente externa
--                 (acquisition.source; sin fuente = 'sin_fuente'; sin metadatos = 'desconocido')
--                 · campaña (acquisition.campaign) en un desglose aparte
--   baja muestra  una fuente o una campaña con menos de 5 altas en la ventana se agrupa en 'otras'
--   país          no se guarda en el alta: no se publica ni se deduce de otra fuente
--   activación    primera posición Y primer análisis visto en ≤ 168 h desde el alta;
--                 denominador: altas con 168 h ya cumplidas
--   prueba        subscriptions.trial_start no nulo
--   primer cobro  cobro confirmado (reglas AUR-007: invoice.paid LIVE, premium, importe > 0, payment intent)
--   retorno       día local EXACTO N (alta + N, N = 1, 7, 30) y, aparte, «volvió en los primeros N días»
--                 (algún día de 1 a N). Denominador: altas posteriores al inicio de la medición de
--                 app_return y con el día N ya CERRADO (hoy local > alta + N)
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
-- UNIVERSO:BEGIN (UNIVERSO COMERCIAL v1 — copia idéntica en aur002 y aur007; lo comprueba el harness)
interna  as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
cortesia as (select distinct user_id from public.entitlement_overrides where reason = 'comp'
             and user_id not in (select user_id from interna)),
-- UNIVERSO:END
hoy  as (select (now() at time zone 'Europe/Madrid')::date as d),
cobertura as (select min((created_at at time zone 'Europe/Madrid')::date) as desde from public.funnel_events where step = 'app_return'),
u0 as (
  select au.id as user_id,
         (au.created_at at time zone 'Europe/Madrid')::date as alta,
         au.created_at,
         coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,channel}', ''), 'desconocido') as canal,
         case when au.raw_user_meta_data #> '{acquisition}' is null then 'desconocido'
              else coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,source}', ''), 'sin_fuente') end as fuente0,
         coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,campaign}', ''), 'sin_campana') as campana0,
         (au.id in (select user_id from cortesia)) as es_cortesia
  from auth.users au
  where au.email_confirmed_at is not null
    and au.created_at >= now() - interval '26 weeks'
    and au.id not in (select user_id from interna)
),
-- Baja muestra: fuentes y campañas con < 5 altas comerciales en la ventana se agrupan.
nf as (select fuente0, count(*) as n from u0 where not es_cortesia group by 1),
nc as (select fuente0, campana0, count(*) as n from u0 where not es_cortesia group by 1, 2),
u as (
  select u0.*,
         case when coalesce(nf.n, 0) >= 5 then u0.fuente0 else 'otras' end as fuente
  from u0 left join nf using (fuente0)
),
fp as (select s.user_id, min(s.ts) as t from public.portfolio_snapshots s join u using (user_id)
       where s.asset_count > 0 and s.total_value_usd > 0 group by 1),
fi as (select f.user_id, min(f.created_at) as t from public.funnel_events f join u using (user_id)
       where f.step = 'first_intel_shown' group by 1),
tr as (select s.user_id from public.subscriptions s join u using (user_id) where s.provider = 'stripe' and s.trial_start is not null),
pa as (select distinct p.user_id from public.billing_payments p join u using (user_id)
       where p.provider = 'stripe' and p.livemode and p.plan = 'premium' and p.amount_paid_cents > 0 and p.payment_intent_id is not null),
ret as (select distinct f.user_id, (f.created_at at time zone 'Europe/Madrid')::date as d
        from public.funnel_events f join u using (user_id) where f.step = 'app_return'),
fila as (
  select date_trunc('week', u.alta)::date as semana, u.canal, u.fuente, u.es_cortesia,
         (select d from hoy) - u.alta as edad,
         (select desde from cobertura) as desde, u.alta,
         (now() >= u.created_at + interval '168 hours')                                  as madura_168h,
         (fp.t is not null)                                                             as primera_posicion,
         (fi.t is not null)                                                             as analisis_visto,
         (fp.t is not null and fi.t is not null
           and fp.t <= u.created_at + interval '168 hours' and fi.t <= u.created_at + interval '168 hours') as activado,
         (u.user_id in (select user_id from tr))                                        as prueba,
         (u.user_id in (select user_id from pa))                                        as primer_cobro,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d = u.alta + 1)                        as d1,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d = u.alta + 7)                        as d7,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d = u.alta + 30)                       as d30,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d between u.alta + 1 and u.alta + 7)   as w7,
         exists (select 1 from ret where ret.user_id = u.user_id and ret.d between u.alta + 1 and u.alta + 30)  as w30
  from u left join fp using (user_id) left join fi using (user_id)
),
-- Elegible para retorno a N días: medición ya activa el día del alta y día N cerrado (hoy > alta + N).
grupos as (
  select semana, canal, fuente,
         jsonb_build_object(
           'semana', semana, 'canal', canal, 'fuente', fuente,
           'registrosConfirmados', count(*) filter (where not es_cortesia),
           'cortesia', count(*) filter (where es_cortesia),
           'primeraPosicion', count(*) filter (where not es_cortesia and primera_posicion),
           'analisisVisto', count(*) filter (where not es_cortesia and analisis_visto),
           'activacion7d', jsonb_build_object(
             'num', count(*) filter (where not es_cortesia and madura_168h and activado),
             'den', count(*) filter (where not es_cortesia and madura_168h)),
           'prueba', count(*) filter (where not es_cortesia and prueba),
           'primerCobro', count(*) filter (where not es_cortesia and primer_cobro),
           'retornoD1', jsonb_build_object(
             'num', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 1 and d1),
             'den', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 1)),
           'retornoD7', jsonb_build_object(
             'num', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 7 and d7),
             'den', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 7)),
           'retornoD30', jsonb_build_object(
             'num', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 30 and d30),
             'den', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 30)),
           'volvioPrimeros7', jsonb_build_object(
             'num', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 7 and w7),
             'den', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 7)),
           'volvioPrimeros30', jsonb_build_object(
             'num', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 30 and w30),
             'den', count(*) filter (where not es_cortesia and desde is not null and alta >= desde and edad > 30))
         ) as objeto
  from fila
  group by semana, canal, fuente
),
campanas as (
  select fuente, campana, sum(n)::int as registros
  from (select case when coalesce(nf.n, 0) >= 5 then nc.fuente0 else 'otras' end as fuente,
               case when nc.n >= 5 then nc.campana0 else 'otras' end as campana, nc.n
        from nc left join nf using (fuente0)) x
  group by 1, 2
)
select jsonb_build_object(
  'version', 2,
  'zonaHoraria', 'Europe/Madrid',
  'retornoMedidoDesde', (select desde from cobertura),
  'umbralMuestra', 5,
  'cohortes', coalesce((select jsonb_agg(objeto order by semana desc, canal, fuente) from grupos), '[]'::jsonb),
  'campanas', coalesce((select jsonb_agg(jsonb_build_object('fuente', fuente, 'campana', campana, 'registros', registros)
                                         order by registros desc, fuente, campana) from campanas), '[]'::jsonb)
);
$$;

revoke all on function public.founder_read_growth() from public, anon, authenticated;
grant execute on function public.founder_read_growth() to service_role;

do $$
begin
  if has_function_privilege('anon', 'public.founder_read_growth()', 'EXECUTE') then raise exception 'anon puede ejecutar founder_read_growth'; end if;
  if has_function_privilege('authenticated', 'public.founder_read_growth()', 'EXECUTE') then raise exception 'authenticated puede ejecutar founder_read_growth'; end if;
  if not has_function_privilege('service_role', 'public.founder_read_growth()', 'EXECUTE') then raise exception 'service_role no puede ejecutar founder_read_growth'; end if;
end $$;

commit;
