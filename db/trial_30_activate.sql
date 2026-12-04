-- ════════════════════════════════════════════════════════════════════════════
-- v882 · ENCENDER LA PRUEBA DE 30 DÍAS (oferta de bienvenida) — lo aplica el fundador
-- ════════════════════════════════════════════════════════════════════════════
-- Antes de aplicarlo:
--   1. Stripe › Settings › Billing › Subscriptions and emails: activar el email de aviso antes del fin de la
--      prueba (la oferta dice «Te avisamos antes»).
--   2. Condiciones de uso actualizadas con la prueba (y revisión legal).
--   3. db/funnel_events_1.sql aplicado, para medir el recorrido desde el primer día.
-- Pone 30 días en las DOS modalidades activas (si sólo fuera una, el control del cobro lo marca como
-- bloqueo y la app no ofrece la prueba). Transaccional y autoverificado.
-- Para APAGARLA: el mismo UPDATE con trial_days = 0.

begin;

update public.billing_prices
   set trial_days = 30
 where provider = 'stripe' and plan = 'premium' and active is true
   and billing_interval in ('year', 'month');

do $$
declare n int; bad int;
begin
  select count(*) into n from public.billing_prices
   where provider = 'stripe' and plan = 'premium' and active is true and billing_interval in ('year','month');
  select count(*) into bad from public.billing_prices
   where provider = 'stripe' and plan = 'premium' and active is true and billing_interval in ('year','month') and trial_days <> 30;
  if n <> 2 then raise exception 'se esperaban 2 precios activos (anual y mensual), hay %', n; end if;
  if bad <> 0 then raise exception 'quedan % precios sin los 30 días', bad; end if;
end $$;

commit;

-- Comprobación posterior: «Estado del cobro» (POST /api/billing/status, cuenta fundadora) no debe listar
-- ningún bloqueo `trial_*`.
