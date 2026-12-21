-- ============================================================================
-- AUR-007 · VENTAS REALES (SOLO LECTURA)
-- ----------------------------------------------------------------------------
-- Un único SELECT que devuelve filas (metrica, moneda, valor). No crea, no modifica, no concede.
-- Las reglas son las de scripts/mkt/sales-metrics.mjs (R1–R10) y las fija docs/AURIX-AUR007-SALES-harness.js.
--   R1  fuera fundador y QA (entitlement_overrides.reason in ('founder','qa')) en TODAS las fuentes
--   R2  cortesía ('comp') nunca es venta: se cuenta aparte
--   R3  solo producción (livemode = true); lo de prueba se cuenta aparte
--   R4  cobro confirmado = factura con amount_paid_cents > 0, plan premium y payment_intent_id is not null.
--       Importe > 0 sin payment_intent ⇒ pendiente de conciliación. Importe 0 ⇒ no es cobro
--   R6  una fila por factura (billing_payments tiene clave primaria (provider, invoice_id))
--   R7  primer pagador = primera factura confirmada de la persona; el resto, renovaciones
--   R8  importes por moneda, nunca sumados entre divisas; neto = bruto − reembolsado (limitado al cobro)
--   R9  disputas aparte, con su estado
--   R10 las SESIONES de Checkout no están en la base: se leen de Stripe (adaptador AUR-011). Aquí: desconocido.
-- Zona horaria de las fechas: UTC (las semanas de cohorte se calculan en Europe/Madrid en Founder).
-- Cobertura: billing_payments existe desde su migración (db/billing_payments_1.sql); antes de esa fecha
-- los cobros no se pueden reconstruir desde la base y NO se inventan.
-- ============================================================================
with ex as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
comp as (select distinct user_id from public.entitlement_overrides where reason = 'comp'),
pay as (
  select p.*,
         case when p.livemode is not true then 'prueba'
              when p.user_id in (select user_id from ex) then 'excluida'
              when p.user_id in (select user_id from comp) then 'cortesia'
              when coalesce(p.plan, '') <> 'premium' then 'otro_plan'
              when p.amount_paid_cents <= 0 then 'importe_cero'
              when p.payment_intent_id is null then 'pendiente_conciliacion'
              else 'confirmado' end as clase
  from public.billing_payments p
  where p.provider = 'stripe'
),
conf as (
  select c.*, row_number() over (partition by c.user_id order by c.paid_at, c.invoice_id) as n
  from pay c where c.clase = 'confirmado' and c.livemode = true and c.amount_paid_cents > 0 and c.payment_intent_id is not null
),
ref as (
  select r.payment_intent_id, max(r.amount_refunded_cents) as refunded
  from public.billing_refunds r where r.provider = 'stripe' and r.livemode = true group by 1
)
select 'clientes_stripe_creados' as metrica, null::text as moneda,
       (select count(distinct c.user_id) from public.billing_customers c
         where c.provider = 'stripe' and c.user_id not in (select user_id from ex) and c.user_id not in (select user_id from comp))::text as valor
union all select 'sesiones_checkout', null, 'desconocido (fuente: Stripe, adaptador AUR-011)'
union all select 'pruebas_iniciadas', null,
       (select count(*) from public.subscriptions s where s.provider = 'stripe' and s.trial_start is not null
         and s.user_id not in (select user_id from ex) and s.user_id not in (select user_id from comp))::text
union all select 'primeros_pagadores', null, (select count(*) from conf where n = 1)::text
union all select 'cobros_confirmados', null, (select count(*) from conf)::text
union all select 'renovaciones', null, (select count(*) from conf where n > 1)::text
union all select 'pendientes_conciliacion', null, (select count(*) from pay where clase = 'pendiente_conciliacion')::text
union all select 'facturas_importe_cero', null, (select count(*) from pay where clase = 'importe_cero')::text
union all select 'facturas_modo_prueba', null, (select count(*) from pay where clase = 'prueba')::text
union all select 'cuentas_cortesia', null, (select count(*) from comp)::text
union all
select 'bruto_cents', conf.currency, sum(conf.amount_paid_cents)::text from conf group by conf.currency
union all
select 'reembolsado_cents', conf.currency, sum(least(coalesce(ref.refunded, 0), conf.amount_paid_cents))::text
  from conf left join ref on ref.payment_intent_id = conf.payment_intent_id group by conf.currency
union all
select 'neto_antes_comisiones_cents', conf.currency, sum(conf.amount_paid_cents - least(coalesce(ref.refunded, 0), conf.amount_paid_cents))::text
  from conf left join ref on ref.payment_intent_id = conf.payment_intent_id group by conf.currency
union all
select 'disputas_' || d.status, d.currency, count(*)::text
  from public.billing_disputes d where d.provider = 'stripe' and d.livemode = true group by d.status, d.currency
order by 1, 2;
