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
--   cliente_stripe        billing_customers: se creó el cliente en Stripe. NO prueba que se abriera Checkout
--   redireccion_checkout  funnel_events (checkout_redirect): la app mandó a Stripe; no prueba que la página cargara
--   prueba_iniciada       subscriptions.trial_start (la prueba empezó en Stripe)
--   pago_confirmado       billing_payments: livemode, plan premium, importe > 0 y payment_intent (reglas AUR-007)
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
  select s.user_id from public.subscriptions s join u on u.user_id = s.user_id
  where s.provider = 'stripe' and s.trial_start is not null
),
pa as (
  select distinct p.user_id from public.billing_payments p join u on u.user_id = p.user_id
  where p.provider = 'stripe' and p.livemode = true and p.plan = 'premium'
    and p.amount_paid_cents > 0 and p.payment_intent_id is not null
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
  count(*) filter (where u.user_id in (select user_id from co))                              as cliente_stripe,
  count(*) filter (where u.user_id in (select user_id from fe where step = 'checkout_redirect')) as redireccion_checkout,
  count(*) filter (where u.user_id in (select user_id from tr))                              as prueba_iniciada,
  count(*) filter (where u.user_id in (select user_id from pa))                              as pago_confirmado,
  count(*) filter (where u.user_id in (select f.user_id from fe f where f.step = 'app_return'
                     and f.created_at::date > (select uu.created_at::date from u uu where uu.user_id = f.user_id))) as volvio_otro_dia,
  count(*) filter (where u.user_id in (select user_id from comp))                            as de_ellas_cortesia
from u
group by 1
order by 1 desc;
