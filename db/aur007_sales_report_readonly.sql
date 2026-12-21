-- ============================================================================
-- AUR-007 · VENTAS REALES (SOLO LECTURA) · versión 2 (AUR-013)
-- ----------------------------------------------------------------------------
-- Un único SELECT que devuelve filas (metrica, moneda, valor, denominador). No crea, no modifica, no concede.
-- Gemela de scripts/mkt/sales-metrics.mjs; las dos se comparan en PostgreSQL real con eventos que pasan por
-- la función REAL del webhook (scripts/mkt/pg/aur013-sales-pg-test.mjs).
--
-- Qué demuestra un cobro (contrato de escritura de billing_payments, db/billing_payments_1.sql):
--   una fila SOLO nace de un evento `invoice.paid` firmado por Stripe (api/billing/webhook.mjs →
--   aurix_billing_record_payment_event); el importe es `invoice.amount_paid` (lo cobrado de verdad: un crédito
--   de saldo o un cupón del 100 % dan 0); el vínculo con la suscripción es el de la propia factura. Un pago
--   fallido (`invoice.payment_failed`) NUNCA escribe fila. Un identificador solo no demuestra nada: el estado
--   lo da el tipo de evento.
--
-- Reglas
--   R1  UNIVERSO COMERCIAL v1 (idéntico en AUR-002 y Crecimiento): fuera fundador y QA en TODAS las fuentes
--       (cobros, reembolsos, disputas, suscripciones); cortesía siempre aparte
--   R3  solo producción (livemode); lo de prueba se cuenta aparte
--   R4  cobro confirmado = invoice.paid LIVE, plan premium, importe > 0 y payment intent. Importe > 0 sin
--       payment intent ⇒ pendiente de conciliación. Importe 0 ⇒ no es cobro
--   R6  una fila por factura (clave primaria); un evento repetido no crea otra
--   R7  tipo de cobro: el primero de la PERSONA = primer cobro; después, renovación SOLO si es
--       `subscription_cycle` de una suscripción que ya tenía un cobro; `subscription_update` = cambio de plan;
--       cualquier otro = «otro, revisar». No se da por renovación todo segundo cobro
--   R8  importes por moneda, nunca sumados entre divisas; neto = bruto − reembolsado (limitado al cobro)
--   R9  disputas por estado y moneda con las MISMAS exclusiones; una disputa sin cobro conocido, aparte
--   R11 (AUR-015) conversión de prueba, tres cifras distintas:
--       A  la prueba concreta: cobro confirmado de SU suscripción (subscriptions.provider_subscription_id =
--          billing_payments.subscription_id) entre el inicio y el fin + 3 días; denominador = pruebas maduras
--          con vínculo reconstruible. Sin identificador ⇒ «pendiente de conciliación», fuera del denominador
--       B  la persona que termina pagando: cualquier cobro confirmado desde el inicio de la prueba
--       C  compra de OTRA suscripción dentro de la ventana: no convierte la prueba
--       Límite: subscriptions guarda UNA fila por persona (la suscripción vigente); una prueba antigua
--       sustituida por otra suscripción ya no se ve y no se puede reconstruir
--   R12 conciliación inversa desde subscriptions (premium activas, en prueba o con pago pendiente):
--       interna · cortesía · en prueba · con evidencia · histórica sin evidencia (creada antes de que
--       billing_payments empezara a registrar) · comercial pendiente. Nunca se atribuye una cuenta a nadie
--       por conjetura
--   R13 clientes de Stripe creados ≠ aperturas de Checkout ni abandonos: no se infiere ninguna de las dos
--   R10 las SESIONES de Checkout no están en la base: las lee Founder de Stripe (clave restringida)
-- Una suscripción por persona en `subscriptions` (clave user_id); en cobros una persona puede tener varias.
-- ============================================================================
with
-- UNIVERSO:BEGIN (UNIVERSO COMERCIAL v1 — copia idéntica en aur002 y aur011; lo comprueba el harness)
interna  as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
cortesia as (select distinct user_id from public.entitlement_overrides where reason = 'comp'
             and user_id not in (select user_id from interna)),
-- UNIVERSO:END
cobertura as (select min(recorded_at) as desde from public.billing_payments where provider = 'stripe'),
pay as (
  select p.*,
         case when p.livemode is not true then 'prueba'
              when p.user_id is null then 'sin_usuario'
              when p.user_id in (select user_id from interna) then 'interna'
              when p.user_id in (select user_id from cortesia) then 'cortesia'
              when coalesce(p.plan, '') <> 'premium' then 'otro_plan'
              when p.amount_paid_cents <= 0 then 'importe_cero'
              when p.payment_intent_id is null then 'pendiente_conciliacion'
              else 'confirmado' end as clase
  from public.billing_payments p
  where p.provider = 'stripe'
),
conf as (
  select c.*,
         row_number() over (partition by c.user_id order by c.paid_at, c.invoice_id) as n_persona,
         row_number() over (partition by c.subscription_id order by c.paid_at, c.invoice_id) as n_sub
  from pay c where c.clase = 'confirmado'
),
tipo as (
  select conf.*,
         case when n_persona = 1 then 'primer_cobro'
              when billing_reason = 'subscription_cycle' and subscription_id is not null and n_sub > 1 then 'renovacion'
              when billing_reason = 'subscription_update' then 'cambio_de_plan'
              else 'otro_revisar' end as tipo
  from conf
),
ref as (
  select r.payment_intent_id, max(r.amount_refunded_cents) as refunded
  from public.billing_refunds r where r.provider = 'stripe' and r.livemode = true group by 1
),
dis as (
  select d.status, d.currency,
         case when d.payment_intent_id in (select payment_intent_id from conf) then 'comercial'
              when d.payment_intent_id in (select payment_intent_id from pay where payment_intent_id is not null) then 'excluida'
              else 'sin_vinculo' end as ambito
  from public.billing_disputes d where d.provider = 'stripe' and d.livemode = true
),
comerciales as (
  select id as user_id from auth.users
  where id not in (select user_id from interna) and id not in (select user_id from cortesia)
),
trials as (
  select s.user_id, s.trial_start, s.trial_end, s.provider_subscription_id as sub_id,
         (s.trial_end + interval '3 days' <= now()) as madura
  from public.subscriptions s
  where s.provider = 'stripe' and s.trial_start is not null and s.trial_end is not null
    and s.user_id in (select user_id from comerciales)
),
-- R11 (AUR-015) · la conversión de UNA prueba exige un cobro confirmado de SU suscripción dentro de la ventana.
tconv as (
  select t.*,
         exists (select 1 from conf c where c.user_id = t.user_id and c.subscription_id = t.sub_id
                   and c.paid_at >= t.trial_start and c.paid_at <= t.trial_end + interval '3 days') as convertida,
         exists (select 1 from conf c where c.user_id = t.user_id and c.subscription_id is null
                   and c.paid_at >= t.trial_start and c.paid_at <= t.trial_end + interval '3 days') as cobro_sin_suscripcion,
         exists (select 1 from conf c where c.user_id = t.user_id and c.subscription_id is not null
                   and c.subscription_id is distinct from t.sub_id
                   and c.paid_at >= t.trial_start and c.paid_at <= t.trial_end + interval '3 days') as cobro_otra_suscripcion,
         exists (select 1 from conf c where c.user_id = t.user_id and c.paid_at >= t.trial_start) as persona_pago_despues,
         exists (select 1 from conf c join ref on ref.payment_intent_id = c.payment_intent_id
                 where c.user_id = t.user_id and c.subscription_id = t.sub_id and ref.refunded >= c.amount_paid_cents
                   and c.paid_at >= t.trial_start and c.paid_at <= t.trial_end + interval '3 days') as reembolsada
  from trials t
),
-- Sin identificador de la suscripción de la prueba, o con un cobro sin suscripción en la ventana, el vínculo
-- no se puede reconstruir: pendiente de conciliación (fuera del denominador de A).
tclase as (
  select tconv.*, (madura and not convertida and (sub_id is null or cobro_sin_suscripcion)) as pendiente
  from tconv
),
subcat as (
  select case when s.user_id in (select user_id from interna) then 'interna'
              when s.user_id in (select user_id from cortesia) then 'cortesia'
              when s.status = 'trialing' then 'en_prueba'
              when exists (select 1 from conf where conf.user_id = s.user_id) then 'con_evidencia'
              when (select desde from cobertura) is null or s.created_at < (select desde from cobertura) then 'historica_sin_evidencia'
              else 'comercial_pendiente' end as categoria
  from public.subscriptions s
  where s.provider = 'stripe' and s.plan = 'premium' and s.status in ('active', 'trialing', 'past_due')
),
clientes as (
  select distinct c.user_id from public.billing_customers c
  where c.provider = 'stripe' and c.user_id in (select user_id from comerciales)
),
filas (metrica, moneda, valor, denominador) as (
            select 'personas_cliente_stripe', null::text, (select count(*) from clientes), null::bigint
  union all select 'personas_cortesia', null, (select count(*) from cortesia), null
  union all select 'personas_prueba_iniciada', null, (select count(*) from trials), null
  -- A · conversión de la prueba concreta (cobro de SU suscripción en la ventana)
  union all select 'conversion_prueba_3d', null,
              (select count(*) from tclase where madura and not pendiente and convertida),
              (select count(*) from tclase where madura and not pendiente)
  union all select 'pruebas_pendiente_conciliacion', null, (select count(*) from tclase where pendiente), null
  union all select 'pruebas_convertidas_reembolsadas', null, (select count(*) from tclase where madura and convertida and reembolsada), null
  -- B · conversión comercial de la persona (paga algo después de empezar la prueba, sea la suscripción que sea)
  union all select 'conversion_persona_tras_prueba', null,
              (select count(*) from tclase where madura and persona_pago_despues), (select count(*) from tclase where madura)
  -- C · compra independiente de OTRA suscripción durante la ventana de la prueba (no convierte la prueba)
  union all select 'pruebas_con_compra_de_otra_suscripcion', null,
              (select count(*) from tclase where madura and not convertida and not pendiente and cobro_otra_suscripcion), null
  union all select 'pruebas_en_curso_o_margen', null, (select count(*) from trials where not madura), null
  union all select 'personas_con_cobro_confirmado', null, (select count(distinct user_id) from conf),
              (select count(*) from clientes)
  union all select 'suscripciones_con_cobro_confirmado', null, (select count(distinct subscription_id) from conf), null
  union all select 'cobros_confirmados', null, (select count(*) from conf), null
  union all select 'cobros_' || t.tipo, null, count(*), null from tipo t group by t.tipo
  union all select 'facturas_' || p.clase, null, count(*), null from pay p where p.clase <> 'confirmado' group by p.clase
  union all select 'bruto_cents', conf.currency, sum(conf.amount_paid_cents), null from conf group by conf.currency
  union all select 'reembolsado_cents', conf.currency, sum(least(coalesce(ref.refunded, 0), conf.amount_paid_cents)), null
              from conf left join ref on ref.payment_intent_id = conf.payment_intent_id group by conf.currency
  union all select 'neto_antes_comisiones_cents', conf.currency, sum(conf.amount_paid_cents - least(coalesce(ref.refunded, 0), conf.amount_paid_cents)), null
              from conf left join ref on ref.payment_intent_id = conf.payment_intent_id group by conf.currency
  union all select 'disputas_' || dis.status, dis.currency, count(*), null from dis where dis.ambito = 'comercial' group by dis.status, dis.currency
  union all select 'disputas_sin_vinculo', dis.currency, count(*), null from dis where dis.ambito = 'sin_vinculo' group by dis.currency
  union all select 'suscripciones_' || subcat.categoria, null, count(*), null from subcat group by subcat.categoria
)
select metrica, moneda, valor, denominador from filas
order by metrica, moneda nulls first;
