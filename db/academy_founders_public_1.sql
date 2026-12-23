-- ============================================================================
-- academy_founders_public_1 · envoltorios en `public` para la oferta Aurix Founders
-- ============================================================================
-- PROPUESTA · NO APLICADA. Requiere academy_founders_1 + aurix_promotions_1 (ya en producción).
-- Aplicar primero en aurix-staging; en producción sólo con el OK expreso de Rubén.
-- Rollback: db/academy_founders_public_1_rollback.sql.
--
-- El esquema `academy` no está expuesto en la API de Supabase. Estos envoltorios son la ÚNICA
-- superficie que ve la app. Reglas:
--   · Cada envoltorio delega en la función de `academy` que ya decide; aquí no se añade lógica de
--     negocio, sólo la puerta.
--   · Los de usuario se ejecutan con su JWT (auth.uid()) y sólo los puede llamar `authenticated`.
--   · La transición de plaza sólo la llama el webhook (service_role); nunca el navegador.
--   · Nada de lo que devuelven expone otra cuenta ni identificadores de Stripe.
-- ============================================================================
begin;

-- ── Usuario: oferta ────────────────────────────────────────────────────────
create or replace function public.aurix_founders_offer_open() returns jsonb
language sql volatile security definer set search_path = academy, pg_temp
as $$ select academy.offer_open() $$;

create or replace function public.aurix_founders_offer_state() returns jsonb
language sql stable security definer set search_path = academy, pg_temp
as $$ select academy.offer_state() $$;

create or replace function public.aurix_founders_offer_event(p_kind text) returns boolean
language sql volatile security definer set search_path = academy, pg_temp
as $$ select academy.offer_event(p_kind) $$;

create or replace function public.aurix_founders_hold() returns text
language sql volatile security definer set search_path = academy, pg_temp
as $$ select academy.founder_hold() $$;

-- ── Usuario: su propia plaza y sus cursos elegidos (sólo lectura) ─────────
create or replace function public.aurix_founders_me() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid(); v_seat academy.seats%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_seat from academy.seats where user_id = v_user;
  return jsonb_build_object(
    'seat', case when v_seat.user_id is null then null else jsonb_build_object(
              'status', v_seat.status, 'tanda', v_seat.tanda, 'schedule', v_seat.schedule,
              'firstPaymentAt', v_seat.first_payment_at, 'trialEnd', v_seat.trial_end,
              'holdUntil', v_seat.hold_until) end,
    'choices', coalesce((select jsonb_agg(jsonb_build_object('course', c.course_id, 'kind', c.kind, 'at', c.chosen_at)
                                          order by c.chosen_at)
                           from academy.choices c where c.user_id = v_user), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(jsonb_build_object('course', p.course_id, 'edition', p.edition)
                                            order by p.course_id)
                             from academy.purchases p where p.user_id = v_user and p.refunded_at is null), '[]'::jsonb),
    'serverNow', now());
end $$;

-- ── Webhook (service_role): transición de plaza ───────────────────────────
-- QUIÉN se resuelve igual que en aurix_billing_apply_event: desde el customer de Stripe y nuestro
-- propio mapeo (public.billing_customers). Nunca desde la metadata del evento.
create or replace function public.aurix_founders_transition(p_provider text, p_customer text, p_to text,
                                                            p_subscription text, p_at timestamptz,
                                                            p_reason text default null)
returns text
language plpgsql volatile security definer set search_path = public, academy, pg_temp as $$
declare v_user uuid;
begin
  if p_customer is null then return 'no_user'; end if;
  select bc.user_id into v_user from public.billing_customers bc
   where bc.provider = p_provider and bc.provider_customer_id = p_customer;
  if v_user is null then return 'no_user'; end if;
  return academy.founder_transition(v_user, p_to, p_subscription, p_at, p_reason);
end $$;

-- ── Permisos: nombres de rol explícitos (Supabase concede EXECUTE por defecto) ─
revoke all on function public.aurix_founders_offer_open()          from public, anon, authenticated;
revoke all on function public.aurix_founders_offer_state()         from public, anon, authenticated;
revoke all on function public.aurix_founders_offer_event(text)     from public, anon, authenticated;
revoke all on function public.aurix_founders_hold()                from public, anon, authenticated;
revoke all on function public.aurix_founders_me()                  from public, anon, authenticated;
revoke all on function public.aurix_founders_transition(text, text, text, text, timestamptz, text) from public, anon, authenticated;

grant execute on function public.aurix_founders_offer_open()      to authenticated;
grant execute on function public.aurix_founders_offer_state()     to authenticated;
grant execute on function public.aurix_founders_offer_event(text) to authenticated;
grant execute on function public.aurix_founders_hold()            to authenticated;
grant execute on function public.aurix_founders_me()              to authenticated;
grant execute on function public.aurix_founders_transition(text, text, text, text, timestamptz, text) to service_role;

commit;

-- VERIFICACIÓN (staging):
-- select p.proname, r.rolname, has_function_privilege(r.rolname, p.oid, 'execute')
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  cross join (select rolname from pg_roles where rolname in ('anon','authenticated','service_role')) r
--  where n.nspname = 'public' and p.proname like 'aurix_founders_%' order by 1, 2;
-- Esperado: anon=false en todas; authenticated=true salvo transition; service_role=true en transition.
