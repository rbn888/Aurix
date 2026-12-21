-- ============================================================================
-- AUR-016 · RADIOGRAFÍA COMERCIAL (SOLO LECTURA)
-- ----------------------------------------------------------------------------
-- Un único SELECT. Solo recuentos agregados: ningún id, correo, importe individual ni posición.
-- UNIVERSO COMERCIAL v1 (el mismo que AUR-002, AUR-007 y Crecimiento): fuera fundador y QA; cortesía aparte.
-- Periodo = altas creadas en la ventana (histórico, 90, 30, 7 días), salvo «actividad», que cuenta personas con
-- algún evento en la ventana. Cada fila dice su fuente y desde cuándo existe esa medición (cobertura_desde):
-- antes de esa fecha el dato NO existe, no es cero.
-- ============================================================================
with
-- UNIVERSO:BEGIN (UNIVERSO COMERCIAL v1)
interna  as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
cortesia as (select distinct user_id from public.entitlement_overrides where reason = 'comp'
             and user_id not in (select user_id from interna)),
-- UNIVERSO:END
-- AUR-028 · huecos de la medición de activación: de la tabla única (la misma que lee Crecimiento v3).
huecos as (select desde, hasta from public.aurix_measurement_gaps where medida = 'activacion'),
cob_act as (select max(hasta) as desde from huecos where desde is null),
periodos(periodo, dias, orden) as (values ('historico', 100000, 1), ('90d', 90, 2), ('30d', 30, 3), ('7d', 7, 4)),
u as (
  select au.id as user_id, au.created_at, au.email_confirmed_at,
         (au.id in (select user_id from cortesia)) as es_cortesia
  from auth.users au where au.id not in (select user_id from interna)
),
fe as (select f.user_id, f.step, f.created_at from public.funnel_events f where f.user_id in (select user_id from u)),
cob as (select step, min(created_at)::date as desde from public.funnel_events group by step),
fp as (select s.user_id, min(s.ts) as t from public.portfolio_snapshots s where s.asset_count > 0 and s.total_value_usd > 0 group by 1),
fi as (select user_id, min(created_at) as t from fe where step = 'first_intel_shown' group by 1),
pay as (select distinct p.user_id from public.billing_payments p
        where p.provider = 'stripe' and p.livemode and p.plan = 'premium' and p.amount_paid_cents > 0 and p.payment_intent_id is not null),
pe as (select * from periodos),
cu as (select pe.periodo, pe.orden, u.* from pe join u on u.created_at >= now() - make_interval(days => pe.dias)),
-- personas con un paso del embudo, entre las altas comerciales del periodo
paso(step, etiqueta) as (values
  ('import_open', 'importacion_abierta'), ('import_done', 'importacion_completada'), ('first_intel_shown', 'intelligence_vista'),
  ('onboarding_completed', 'onboarding_completado'), ('paywall_open', 'premium_visto'), ('plan_month', 'plan_mensual_elegido'),
  ('plan_year', 'plan_anual_elegido'), ('checkout_redirect', 'redireccion_a_stripe'), ('app_return', 'volvio_otro_dia_algun_dia')),
filas(seccion, metrica, periodo, orden, numerador, denominador, fuente, cobertura_desde) as (
  select 'registro', 'registros_iniciados', periodo, orden, count(*) filter (where not es_cortesia), null::bigint, 'auth.users', null::date from cu group by periodo, orden
  union all
  select 'registro', 'registros_confirmados', periodo, orden, count(*) filter (where not es_cortesia and email_confirmed_at is not null),
         count(*) filter (where not es_cortesia), 'auth.users', null from cu group by periodo, orden
  union all
  select 'registro', 'cortesias_creadas', periodo, orden, count(*) filter (where es_cortesia), null, 'auth.users + entitlement_overrides', null from cu group by periodo, orden
  union all
  select 'activacion', 'primera_inversion', periodo, orden, count(*) filter (where not es_cortesia and email_confirmed_at is not null and user_id in (select user_id from fp)),
         count(*) filter (where not es_cortesia and email_confirmed_at is not null), 'portfolio_snapshots', (select min(ts)::date from public.portfolio_snapshots) from cu group by periodo, orden
  union all
  select 'activacion', 'activacion_7d_posicion_y_analisis', periodo, orden,
         count(*) filter (where not es_cortesia and email_confirmed_at is not null and now() >= cu.created_at + interval '168 hours'
                          and exists (select 1 from fp where fp.user_id = cu.user_id and fp.t <= cu.created_at + interval '168 hours')
                          and exists (select 1 from fi where fi.user_id = cu.user_id and fi.t <= cu.created_at + interval '168 hours')),
         count(*) filter (where not es_cortesia and email_confirmed_at is not null and now() >= cu.created_at + interval '168 hours'),
         'portfolio_snapshots + funnel_events', (select desde from cob where step = 'first_intel_shown') from cu group by periodo, orden
  union all
  select case when p.etiqueta in ('premium_visto','plan_mensual_elegido','plan_anual_elegido','redireccion_a_stripe') then 'monetizacion'
              when p.etiqueta like 'volvio%' then 'retencion' else 'activacion' end,
         p.etiqueta, cu.periodo, cu.orden,
         count(*) filter (where not cu.es_cortesia and cu.email_confirmed_at is not null and exists (select 1 from fe where fe.user_id = cu.user_id and fe.step = p.step
                            and (p.step <> 'app_return' or (fe.created_at at time zone 'Europe/Madrid')::date > (cu.created_at at time zone 'Europe/Madrid')::date))),
         count(*) filter (where not cu.es_cortesia and cu.email_confirmed_at is not null),
         'funnel_events', (select desde from cob where cob.step = p.step)
  from cu cross join paso p group by p.step, p.etiqueta, cu.periodo, cu.orden
  union all
  select 'activacion', 'importacion_con_error', periodo, orden,
         count(*) filter (where not es_cortesia and exists (select 1 from fe where fe.user_id = cu.user_id and fe.step like 'import_err_%')),
         count(*) filter (where not es_cortesia and exists (select 1 from fe where fe.user_id = cu.user_id and fe.step = 'import_open')),
         'funnel_events', (select min(desde) from cob where step like 'import_%') from cu group by periodo, orden
  union all
  select 'monetizacion', 'cliente_stripe_creado', periodo, orden,
         count(*) filter (where not es_cortesia and user_id in (select user_id from public.billing_customers where provider = 'stripe')),
         count(*) filter (where not es_cortesia and email_confirmed_at is not null), 'billing_customers', null from cu group by periodo, orden
  union all
  select 'monetizacion', 'prueba_iniciada', periodo, orden,
         count(*) filter (where not es_cortesia and user_id in (select user_id from public.subscriptions where provider = 'stripe' and trial_start is not null)),
         count(*) filter (where not es_cortesia and email_confirmed_at is not null), 'subscriptions', null from cu group by periodo, orden
  union all
  select 'monetizacion', 'primer_cobro_confirmado', periodo, orden,
         count(*) filter (where not es_cortesia and user_id in (select user_id from pay)),
         count(*) filter (where not es_cortesia and email_confirmed_at is not null), 'billing_payments (invoice.paid)', (select min(recorded_at)::date from public.billing_payments) from cu group by periodo, orden
  union all
  -- ACTIVIDAD: personas comerciales con cualquier evento del embudo en la ventana (proxy de uso; no hay sesiones en la base)
  select 'retencion', 'activos_con_evento', pe.periodo, pe.orden,
         (select count(distinct fe.user_id) from fe join u using (user_id) where not u.es_cortesia and fe.created_at >= now() - make_interval(days => least(pe.dias, 100000))),
         (select count(*) from u where not es_cortesia and email_confirmed_at is not null), 'funnel_events (cualquier paso)', (select min(desde) from cob)
  from pe
  union all
  -- AUR-023 / AUR-028 · SERIE COMPARABLE (la histórica de arriba mezcla periodos sin la señal). Cinco filas por periodo.
  select 'activacion_comparable', x.estado, cu.periodo, cu.orden, count(*) filter (where x.estado is not null), null, 'auth.users + snapshots + funnel_events (v882→)', (select desde::date from cob_act)
  from cu cross join lateral (select case
      when cu.email_confirmed_at is null or cu.es_cortesia then null
      when exists (select 1 from huecos h where (h.desde is null or cu.created_at >= h.desde) and (h.hasta is null or cu.created_at < h.hasta)) then '1_sin_cobertura'
      -- la ventana [alta, alta + 168 h) se solapa con un hueco: no comparable, aparte
      when exists (select 1 from huecos h where (h.desde is null or h.desde < cu.created_at + interval '168 hours') and (h.hasta is null or h.hasta > cu.created_at)) then '1b_ventana_parcial'
      when now() < cu.created_at + interval '168 hours' then '2_inmaduras'
      when exists (select 1 from fp where fp.user_id = cu.user_id and fp.t >= cu.created_at and fp.t <= cu.created_at + interval '168 hours')
       and exists (select 1 from fi where fi.user_id = cu.user_id and fi.t >= cu.created_at and fi.t <= cu.created_at + interval '168 hours') then '4_activadas'
      else '3_elegibles_no_activadas' end as estado) x
  group by x.estado, cu.periodo, cu.orden having x.estado is not null
  union all
  -- Exposición ≠ lectura: análisis disponible / mostrado / abierto (personas comerciales confirmadas, histórico)
  select 'analisis', e.etiqueta, 'historico', 1,
         (select count(distinct fe.user_id) from fe join u using (user_id) where not u.es_cortesia and u.email_confirmed_at is not null and fe.step = any(e.steps)),
         (select count(*) from u where not es_cortesia and email_confirmed_at is not null), 'funnel_events', (select desde::date from cob_act)
  from (values ('disponible', array['first_intel_available']), ('mostrado', array['first_intel_shown']), ('abierto', array['first_intel_cta', 'first_intel_entered'])) e(etiqueta, steps)
  union all
  -- Conciliación con Crecimiento: la función solo mira 26 semanas; las altas anteriores explican la diferencia.
  select 'conciliacion', 'confirmadas_fuera_de_26_semanas', 'historico', 1,
         (select count(*) from u where not es_cortesia and email_confirmed_at is not null and created_at < now() - interval '26 weeks'), null, 'auth.users', null
  union all
  select 'activacion', 'mediana_horas_hasta_primer_analisis', 'historico', 1,
         (select round(percentile_cont(0.5) within group (order by extract(epoch from fi.t - u.created_at) / 3600))::bigint
            from fi join u using (user_id) where not u.es_cortesia),
         (select count(*) from fi join u using (user_id) where not u.es_cortesia), 'funnel_events first_intel_shown', (select desde from cob where step = 'first_intel_shown')
)
select seccion, metrica, periodo, numerador, denominador, fuente, cobertura_desde from filas
order by seccion, metrica, orden;
