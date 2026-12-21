-- AUR-014 · ESTADO DE MIGRACIONES EN PRODUCCIÓN (SOLO LECTURA). Solo catálogo: ningún dato de usuario.
with esperados(migracion, tipo, objeto) as (values
  ('access_email_persist_1','function','persist_access_email'),
  ('advanced_intelligence_u1_1','function','aurix_reject_future_epoch'),
  ('affiliate_attribution_1','table','acquisition_attributions'),
  ('affiliate_attribution_1','function','aurix_affiliate_click'),
  ('affiliate_codes_1','table','affiliate_codes'),
  ('aur011_founder_read_growth_1','function','founder_read_growth'),
  ('billing_payment_breakdown_1','table','billing_payment_breakdowns'),
  ('billing_payments_1','table','billing_payments'),
  ('billing_payments_1','function','aurix_billing_record_payment_event'),
  ('capital_flows_1','table','capital_flows'),
  ('email_campaign_sends','table','email_campaign_sends'),
  ('founder_read_affiliates_1','function','founder_read_affiliates'),
  ('founder_read_aggregates_1','function','founder_read_overview'),
  ('founder_read_aggregates_1','function','founder_read_health'),
  ('funnel_events_1','table','funnel_events'),
  ('intelligence_context_1','table','intelligence_context'),
  ('monetization_commercial_truth_1','table','subscriptions'),
  ('monetization_commercial_truth_1','table','entitlement_overrides'),
  ('monetization_entitlement_resolver_1','function','aurix_entitlements'),
  ('monetization_m04_billing_stripe_1','table','billing_customers'),
  ('monetization_m04_billing_stripe_1','table','billing_prices'),
  ('monetization_m04_billing_stripe_1','table','billing_events'),
  ('portfolio_snapshot_user_health_1','table','portfolio_snapshot_user_health'),
  ('portfolio_snapshot_watchdog_1','table','portfolio_snapshot_health'),
  ('portfolio_snapshots_1','table','portfolio_snapshots'),
  ('premium_access_grants_1','table','premium_access_actions'),
  ('registros_vista_2','table','registros'),
  ('signups_1','table','signups'),
  ('waitlist_1','table','waitlist'),
  ('workspace_documents_1','table','workspace_documents'),
  ('workspace_documents_quota_1','function','aurix_workspace_documents_quota'),
  ('(sin migración en repo)','table','user_onboarding')
)
select e.migracion, e.tipo, e.objeto,
       case when e.tipo = 'function' then exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = e.objeto)
            else exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = e.objeto) end as existe
from esperados e
union all
select 'aur004_portfolio_legacy_lock', 'check', 'public.portfolio · políticas',
       (select count(*) = 0 from pg_policies where schemaname = 'public' and tablename = 'portfolio')
union all
select 'aur004_portfolio_legacy_lock', 'check', 'public.portfolio · anon sin SELECT',
       not coalesce((select has_table_privilege('anon', 'public.portfolio', 'SELECT') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='portfolio'), false)
union all
select 'aur011_founder_read_growth_1', 'check', 'founder_read_growth v2 (versión publicada)',
       coalesce((public.founder_read_growth()->>'version') = '2', false)
order by 1, 3;
