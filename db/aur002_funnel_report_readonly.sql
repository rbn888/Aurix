-- ============================================================================
-- AUR-002 · EMBUDO COMERCIAL COMPLETO (SÓLO LECTURA)
-- ----------------------------------------------------------------------------
-- Pegar en el editor SQL de Supabase. Un único SELECT: no crea, no modifica, no concede.
-- Devuelve SÓLO recuentos de cuentas por paso y semana de alta. Ningún correo, id, importe ni posición.
-- Excluye las cuentas internas (overrides 'founder' y 'qa'). Las de cortesía ('comp') se cuentan aparte.
--
-- De dónde sale cada paso (una sola fuente por paso, sin duplicar):
--   registro_iniciado     auth.users (cuenta creada al pedir el código)
--   registro_confirmado   auth.users.email_confirmed_at
--   primera_posicion      portfolio_snapshots (primera captura con activos)
--   importacion_*         funnel_events (import_open / import_done / import_err_*)
--   intelligence_vista    funnel_events (first_intel_shown)
--   paywall_visto         funnel_events (paywall_open)
--   plan_elegido          funnel_events (plan_month / plan_year)
--   checkout_abierto      billing_customers (lo crea /api/billing/checkout)
--   prueba_iniciada       subscriptions trialing o billing_events customer.subscription.created aplicado
--   pago_confirmado       subscriptions active o billing_events invoice.paid aplicado
--   volvio_otro_dia       funnel_events (app_return en un día distinto al del alta)
-- El CTA de la landing se mide en Vercel Analytics (visitas a /ir/…); no vive en esta base.
-- ============================================================================
with excluded as (
  select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')
),
comp as (
  select distinct user_id from public.entitlement_overrides where reason = 'comp'
),
u as (
  select id as user_id, created_at, email_confirmed_at
  from auth.users
  where created_at >= now() - interval '12 weeks'
    and id not in (select user_id from excluded)
),
fe as (
  select f.user_id, f.step, f.created_at from public.funnel_events f join u on u.user_id = f.user_id
),
fp as (
  select distinct s.user_id from public.portfolio_snapshots s join u on u.user_id = s.user_id
  where s.asset_count > 0 and s.total_value_usd > 0
),
co as (
  select distinct c.user_id from public.billing_customers c join u on u.user_id = c.user_id where c.provider = 'stripe'
),
tr as (
  select s.user_id from public.subscriptions s join u on u.user_id = s.user_id where s.provider = 'stripe' and s.status = 'trialing'
  union
  select e.user_id from public.billing_events e join u on u.user_id = e.user_id
  -- Todos los precios activos llevan 30 días de prueba: una suscripción creada y aplicada empieza en prueba.
  where e.provider = 'stripe' and e.applied and e.event_type = 'customer.subscription.created'
),
pa as (
  select s.user_id from public.subscriptions s join u on u.user_id = s.user_id
  where s.provider = 'stripe' and s.plan = 'premium' and s.status = 'active'
  union
  select e.user_id from public.billing_events e join u on u.user_id = e.user_id
  where e.provider = 'stripe' and e.applied and e.event_type = 'invoice.paid'
)
select
  date_trunc('week', u.created_at)::date                                                     as semana_alta,
  count(*)                                                                                   as registro_iniciado,
  count(*) filter (where u.email_confirmed_at is not null)                                   as registro_confirmado,
  count(*) filter (where u.user_id in (select user_id from fp))                              as primera_posicion,
  count(*) filter (where u.user_id in (select user_id from fe where step = 'import_open'))   as importacion_abierta,
  count(*) filter (where u.user_id in (select user_id from fe where step = 'import_done'))   as importacion_completada,
  count(*) filter (where u.user_id in (select user_id from fe where step like 'import_err_%')) as importacion_con_error,
  count(*) filter (where u.user_id in (select user_id from fe where step = 'first_intel_shown')) as intelligence_vista,
  count(*) filter (where u.user_id in (select user_id from fe where step = 'paywall_open'))  as paywall_visto,
  count(*) filter (where u.user_id in (select user_id from fe where step in ('plan_month', 'plan_year'))) as plan_elegido,
  count(*) filter (where u.user_id in (select user_id from co))                              as checkout_abierto,
  count(*) filter (where u.user_id in (select user_id from tr))                              as prueba_iniciada,
  count(*) filter (where u.user_id in (select user_id from pa))                              as pago_confirmado,
  count(*) filter (where u.user_id in (select f.user_id from fe f where f.step = 'app_return'
                     and f.created_at::date > (select uu.created_at::date from u uu where uu.user_id = f.user_id))) as volvio_otro_dia,
  count(*) filter (where u.user_id in (select user_id from comp))                            as de_ellas_cortesia
from u
group by 1
order by 1 desc;
