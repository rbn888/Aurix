-- ============================================================================
-- AUR-023 · founder_read_growth() v3 — PREPARADA, NO APLICADA (requiere OK de Rubén)
-- ----------------------------------------------------------------------------
-- Sobre la v2 (aplicada el 21-12): añade la serie de activación COMPARABLE (sin cobertura / inmaduras / elegibles /
-- activadas, señales posteriores al alta y dentro de 168 h), separa análisis disponible / mostrado / abierto y acepta
-- la hora de cálculo como parámetro (p_ahora, por defecto now()) para poder probarla con fecha fija.
-- La serie histórica (activacion7d) se conserva tal cual, rotulada como histórica en Founder.
-- Origen del reloj: auth.users.created_at (igual que la v2). Diferencia con email_confirmed_at: quien confirma tarde
-- tiene menos tiempo efectivo dentro de las 168 h; se documenta, no se corrige en silencio.
-- Reversión: db/aur023_founder_read_growth_3_rollback.sql (vuelve a la v2).
-- Probada en PostgreSQL real: scripts/mkt/pg/aur023-activation-pg-test.mjs
-- ============================================================================
begin;
-- La v2 no tiene parámetros; una v3 con parámetro por defecto convivirían y la llamada sin argumentos sería ambigua.
drop function if exists public.founder_read_growth();

create function public.founder_read_growth(p_ahora timestamptz default now())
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
hoy  as (select (p_ahora at time zone 'Europe/Madrid')::date as d),
-- AUR-023 · COBERTURA FIABLE DE LA ACTIVACIÓN (ambas señales). first_intel_* y onboarding_completed llegan al servidor
-- desde la publicación de la v882 (aurix-app-site 2a799fe, 04-12-2026 18:52:27 Madrid). Las posiciones (snapshots del
-- servidor) existen desde el 17-08-2026, así que manda la fecha más tardía.
cob_act as (select timestamptz '2026-12-04 17:52:27+00' as desde),
-- Interrupciones conocidas: con la v936 (Pages 21-12-2026 13:23:36 UTC) quien importaba no recibía «Tu primer análisis»
-- (defecto de AUR-009, corregido en AUR-024). `hasta` se rellena con la hora de publicación de la corrección.
interrupciones(desde, hasta) as (values (timestamptz '2026-12-21 13:23:36+00', null::timestamptz)),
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
    and au.created_at >= p_ahora - interval '26 weeks'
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
         (p_ahora >= u.created_at + interval '168 hours')                                  as madura_168h,
         (u.created_at >= (select desde from cob_act)
           and not exists (select 1 from interrupciones i where u.created_at >= i.desde and (i.hasta is null or u.created_at < i.hasta))) as cubierta,
         (fp.t is not null and fi.t is not null and fp.t >= u.created_at and fi.t >= u.created_at
           and fp.t <= u.created_at + interval '168 hours' and fi.t <= u.created_at + interval '168 hours') as activado_estricto,
         exists (select 1 from public.funnel_events f where f.user_id = u.user_id and f.step = 'first_intel_available') as an_disponible,
         exists (select 1 from public.funnel_events f where f.user_id = u.user_id and f.step in ('first_intel_cta', 'first_intel_entered')) as an_abierto,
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
           -- AUR-023 · serie COMPARABLE: solo altas con cobertura fiable de ambas señales y sin interrupción conocida.
           'activacionComparable', jsonb_build_object(
             'sinCobertura', count(*) filter (where not es_cortesia and not cubierta),
             'inmaduras', count(*) filter (where not es_cortesia and cubierta and not madura_168h),
             'elegibles', count(*) filter (where not es_cortesia and cubierta and madura_168h),
             'activadas', count(*) filter (where not es_cortesia and cubierta and madura_168h and activado_estricto)),
           -- Exposición ≠ lectura: disponible (había lectura útil), mostrado (se abrió la ventana) y abierto (pulsó o entró).
           'analisis', jsonb_build_object(
             'disponible', count(*) filter (where not es_cortesia and an_disponible),
             'mostrado', count(*) filter (where not es_cortesia and analisis_visto),
             'abierto', count(*) filter (where not es_cortesia and an_abierto)),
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
  'version', 3,
  'activacionCoberturaDesde', (select to_char(desde at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from cob_act),
  'interrupciones', (select jsonb_agg(jsonb_build_object('desde', to_char(desde at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'hasta', to_char(hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))) from interrupciones),
  'zonaHoraria', 'Europe/Madrid',
  'retornoMedidoDesde', (select desde from cobertura),
  'umbralMuestra', 5,
  'cohortes', coalesce((select jsonb_agg(objeto order by semana desc, canal, fuente) from grupos), '[]'::jsonb),
  'campanas', coalesce((select jsonb_agg(jsonb_build_object('fuente', fuente, 'campana', campana, 'registros', registros)
                                         order by registros desc, fuente, campana) from campanas), '[]'::jsonb)
);
$$;

revoke all on function public.founder_read_growth(timestamptz) from public, anon, authenticated;
grant execute on function public.founder_read_growth(timestamptz) to service_role;

do $$
begin
  if has_function_privilege('anon', 'public.founder_read_growth(timestamptz)', 'EXECUTE') then raise exception 'anon puede ejecutar founder_read_growth'; end if;
  if has_function_privilege('authenticated', 'public.founder_read_growth(timestamptz)', 'EXECUTE') then raise exception 'authenticated puede ejecutar founder_read_growth'; end if;
  if not has_function_privilege('service_role', 'public.founder_read_growth(timestamptz)', 'EXECUTE') then raise exception 'service_role no puede ejecutar founder_read_growth'; end if;
end $$;

commit;
