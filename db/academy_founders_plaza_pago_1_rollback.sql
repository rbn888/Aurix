-- ============================================================================
-- FOUNDERS · PLAZA AL PRIMER PAGO · REVERSIÓN: academy.founder_transition vuelve a la de academy_founders_1.sql
-- (la de producción antes de aplicar). Las plazas ya asignadas por el primer pago NO se tocan: se quedan como
-- están (confirmed, con su número). No toca ningún otro objeto.
-- ============================================================================
begin;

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
