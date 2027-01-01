-- ============================================================================
-- AUR-031 · founder_read_growth() v3 + `retorno7a13` en cada objeto de `recursos`
-- ----------------------------------------------------------------------------
-- PREPARADA, NO APLICADA. La aplica Ingeniería con OK de Rubén. Reversión: db/aur031_founder_read_growth_retorno_rollback.sql
-- (vuelve a AUR-030, que es lo que hay hoy en producción). Cambio ADITIVO sobre db/aur030: misma firma, mismos permisos,
-- misma salida + la clave `retorno7a13: { activados, maduros, vuelven }` dentro de cada recurso. `version` sigue en 3.
-- Pedido por Marketing (enero-01/medicion): recuentos absolutos, sin tasas, sin cortesía, solo agregados.
-- Probada en PostgreSQL real: scripts/mkt/pg/aur031-retorno-pg-test.mjs
-- ============================================================================
begin;

create or replace function public.founder_read_growth(p_ahora timestamptz default now())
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
-- AUR-028 · huecos de la medición de activación, de la tabla única.
huecos as (select id, desde, hasta, motivo from public.aurix_measurement_gaps where medida = 'activacion'),
cobertura as (select min((created_at at time zone 'Europe/Madrid')::date) as desde from public.funnel_events where step = 'app_return'),
u0 as (
  select au.id as user_id,
         (au.created_at at time zone 'Europe/Madrid')::date as alta,
         au.created_at,
         coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,channel}', ''), 'desconocido') as canal,
         case when au.raw_user_meta_data #> '{acquisition}' is null then 'desconocido'
              else coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,source}', ''), 'sin_fuente') end as fuente0,
         coalesce(nullif(au.raw_user_meta_data #>> '{acquisition,campaign}', ''), 'sin_campana') as campana0,
         -- AUR-030 · herramienta de entrada. El catálogo es cerrado en el navegador, pero los metadatos del alta los escribe
         -- el cliente: un valor fuera de la forma de un identificador del catálogo se agrupa en 'otras'.
         -- Una herramienta que la app aún no conoce (services/seo-resources.js sin publicar) llega como canal 'external' con
         -- fuente 'herramientas' y sin recurso: es entrada por herramienta, sin identificar ⇒ 'sin_recurso'.
         (au.raw_user_meta_data #>> '{acquisition,channel}' = 'herramientas'
           or (au.raw_user_meta_data #>> '{acquisition,channel}' = 'external' and au.raw_user_meta_data #>> '{acquisition,source}' = 'herramientas')) as por_herramienta,
         case when au.raw_user_meta_data #>> '{acquisition,resource}' is null then 'sin_recurso'
              when au.raw_user_meta_data #>> '{acquisition,resource}' ~ '^[a-z0-9][a-z0-9-]{0,79}$'
                then au.raw_user_meta_data #>> '{acquisition,resource}'
              else 'otras' end as recurso,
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
  select date_trunc('week', u.alta)::date as semana, u.canal, u.fuente, u.recurso, u.por_herramienta, u.es_cortesia,
         (select d from hoy) - u.alta as edad,
         (select desde from cobertura) as desde, u.alta,
         (p_ahora >= u.created_at + interval '168 hours')                                  as madura_168h,
         not exists (select 1 from huecos h where (h.desde is null or u.created_at >= h.desde)
                                             and (h.hasta is null or u.created_at < h.hasta))      as cubierta,
         exists (select 1 from huecos h where (h.desde is null or h.desde < u.created_at + interval '168 hours')
                                         and (h.hasta is null or h.hasta > u.created_at))          as toca_hueco,
         (fp.t is not null and fi.t is not null and fp.t >= u.created_at and fi.t >= u.created_at
           and fp.t <= u.created_at + interval '168 hours' and fi.t <= u.created_at + interval '168 hours') as activado_estricto,
         exists (select 1 from public.funnel_events f where f.user_id = u.user_id and f.step = 'first_intel_available') as an_disponible,
         exists (select 1 from public.funnel_events f where f.user_id = u.user_id and f.step in ('first_intel_cta', 'first_intel_entered')) as an_abierto,
         -- AUR-031 · día de activación (Madrid) = el más tardío de primera posición y primer análisis, los mismos
         -- instantes de `activado_estricto`; y si vuelve (app_return) entre el día 7 y el 13 desde ese día.
         (greatest(fp.t, fi.t) at time zone 'Europe/Madrid')::date                         as act_d,
         exists (select 1 from ret where ret.user_id = u.user_id
                   and ret.d between (greatest(fp.t, fi.t) at time zone 'Europe/Madrid')::date + 7
                                 and (greatest(fp.t, fi.t) at time zone 'Europe/Madrid')::date + 13)      as vuelve7a13,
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
             'ventanaParcial', count(*) filter (where not es_cortesia and cubierta and toca_hueco),
             'ventanaParcialActivadas', count(*) filter (where not es_cortesia and cubierta and toca_hueco and activado_estricto),
             'inmaduras', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and not madura_168h),
             'elegibles', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h),
             'activadas', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h and activado_estricto)),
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
-- AUR-030 · embudo por herramienta de entrada (por_herramienta): mismas señales y mismas reglas que las cohortes, sin semana.
-- Sin agrupar por baja muestra: el identificador sale de un catálogo cerrado, no de texto libre como utm_*; la tasa
-- solo se publica en Founder a partir de `umbralMuestra` elegibles.
recursos as (
  select recurso,
         jsonb_build_object(
           'recurso', recurso,
           'registrosConfirmados', count(*) filter (where not es_cortesia),
           'primeraPosicion', count(*) filter (where not es_cortesia and primera_posicion),
           'analisisVisto', count(*) filter (where not es_cortesia and analisis_visto),
           'activacionComparable', jsonb_build_object(
             'elegibles', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h),
             'activadas', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h and activado_estricto)),
           'prueba', count(*) filter (where not es_cortesia and prueba),
           'primerCobro', count(*) filter (where not es_cortesia and primer_cobro),
           -- AUR-031 · retorno del día 7 al 13 tras ACTIVAR, en recuentos (sin tasas). activados = las mismas activadas
           -- comparables; maduros = con el día 13 cerrado (hoy ≥ activación + 14) y el retorno ya medido ese día;
           -- vuelven = de los maduros, los que abrieron la app algún día entre el 7 y el 13. vuelven ⊆ maduros ⊆ activados.
           'retorno7a13', jsonb_build_object(
             'activados', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h and activado_estricto),
             'maduros', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h and activado_estricto
                                           and desde is not null and act_d >= desde and (select d from hoy) - act_d >= 14),
             'vuelven', count(*) filter (where not es_cortesia and cubierta and not toca_hueco and madura_168h and activado_estricto
                                           and desde is not null and act_d >= desde and (select d from hoy) - act_d >= 14 and vuelve7a13))
         ) as objeto,
         count(*) filter (where not es_cortesia) as n
  from fila
  where por_herramienta
  group by recurso
  having count(*) filter (where not es_cortesia) > 0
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
  'activacionCoberturaDesde', (select to_char(max(hasta) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from huecos where desde is null),
  'interrupciones', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'motivo', motivo,
      'desde', to_char(desde at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'hasta', to_char(hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by desde) from huecos where desde is not null), '[]'::jsonb),
  'zonaHoraria', 'Europe/Madrid',
  'retornoMedidoDesde', (select desde from cobertura),
  'umbralMuestra', 5,
  'cohortes', coalesce((select jsonb_agg(objeto order by semana desc, canal, fuente) from grupos), '[]'::jsonb),
  'recursos', coalesce((select jsonb_agg(objeto order by n desc, recurso) from recursos), '[]'::jsonb),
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
  if has_table_privilege('anon', 'public.aurix_measurement_gaps', 'SELECT') then raise exception 'anon puede leer aurix_measurement_gaps'; end if;
  if has_table_privilege('authenticated', 'public.aurix_measurement_gaps', 'SELECT') then raise exception 'authenticated puede leer aurix_measurement_gaps'; end if;
end $$;

commit;
