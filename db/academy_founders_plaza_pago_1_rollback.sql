-- ============================================================================
-- FOUNDERS · PLAZA AL PRIMER PAGO · REVERSIÓN: founder_transition vuelve a la de academy_founders_1.sql y seat_live a la de
-- academy_founders_seat_exclusive_1.sql
-- (la de producción antes de aplicar), offer_ineligible a la de aurix_promotions_1.sql y borra founder_excluded. Las plazas
-- asignadas por el primer pago se quedan como están (confirmed, con su número); solo las PERDIDAS cuyo número se reasignó
-- pierden el número (ver abajo).
-- ============================================================================
begin;

-- Antes de devolver seat_live (donde 'lost' vuelve a ocupar número): una plaza perdida cuyo número ya se ha dado a otro
-- pierde el número (y, si varias perdidas comparten número, solo lo conserva la más reciente), para que no queden dos
-- plazas vivas con el mismo. OJO: con el seat_live antiguo esa plaza perdida
-- vuelve a CONTAR en la ocupación, así que la ocupación puede superar la capacidad en tantas plazas perdidas como se
-- hayan reasignado. No se emite ninguna plaza de más (lowest_free_seat no encuentra número libre); no se cambia su estado,
-- porque un ex fundador no debe volver a ser elegible.
update academy.seats l set seat_no = null, updated_at = now()
 where l.status = 'lost' and l.seat_no is not null
   and exists (select 1 from academy.seats o where o.user_id <> l.user_id and o.seat_no = l.seat_no
                 and (o.status in ('confirmed','reserved','invited','hold')
                      or (o.status = 'lost' and (o.updated_at, o.user_id) > (l.updated_at, l.user_id))));

create or replace function academy.offer_ineligible(p_user uuid) returns boolean
language sql stable security definer set search_path = public, academy, pg_temp as $$
  select exists (select 1 from public.subscriptions s where s.user_id = p_user
                  and (s.trial_start is not null or (s.plan = 'premium' and s.status in ('active','trialing','past_due'))))
      or exists (select 1 from public.billing_payments b where b.user_id = p_user and b.amount_paid_cents > 0);
$$;
revoke all on function academy.offer_ineligible(uuid) from public, anon, authenticated;
drop function if exists academy.founder_excluded(uuid);

create or replace function academy.seat_live(p_status text, p_hold_until timestamptz) returns boolean
language sql stable as $$
  select p_status in ('confirmed','lost','reserved') or (p_status in ('invited','hold') and p_hold_until > now());
$$;
revoke all on function academy.seat_live(text, timestamptz) from public, anon, authenticated;


create or replace function academy.founder_transition(p_user uuid, p_to text, p_subscription text,
                                                      p_at timestamptz, p_reason text default null)
returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_seat academy.seats%rowtype;
begin
  select * into v_seat from academy.seats where user_id = p_user for update;
  if not found then return 'no_seat'; end if;
  if p_to = 'reserved' and v_seat.status = 'hold' then
    update academy.seats set status = 'reserved', subscription_id = p_subscription, trial_end = p_at,
           updated_at = now() where user_id = p_user;
  elsif p_to = 'confirmed' and v_seat.status = 'reserved' and v_seat.subscription_id = p_subscription then
    update academy.seats set status = 'confirmed', first_payment_at = p_at, updated_at = now() where user_id = p_user;
  elsif p_to = 'released' and v_seat.status in ('hold','reserved') then
    update academy.seats set status = 'released', reason = p_reason, updated_at = now() where user_id = p_user;
  elsif p_to = 'lost' and v_seat.status = 'confirmed' then
    update academy.seats set status = 'lost', reason = p_reason, updated_at = now() where user_id = p_user;
  else
    return 'refused_' || v_seat.status || '_to_' || p_to;
  end if;
  return 'ok';
end $$;
revoke all on function academy.founder_transition(uuid, text, text, timestamptz, text) from public, anon, authenticated;

commit;
