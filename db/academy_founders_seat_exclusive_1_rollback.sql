-- Reversión de db/academy_founders_seat_exclusive_1.sql: vuelve a «siguiente plaza libre» (ocupadas + 1).
-- Antes de ejecutarla, reaplicar las funciones de db/aurix_promotions_1.sql (offer_state_of, offer_open, founder_hold)
-- y public.aurix_founders_me de db/academy_founders_public_1.sql, que restauran las versiones anteriores.
-- Después:
begin;
-- Las plazas apartadas por invitación dejan de ocupar plaza (la invitación sigue vigente con las reglas anteriores).
update academy.seats set status = 'expired', updated_at = now() where status = 'invited';
create or replace function academy.occupancy() returns int
language sql stable security definer set search_path = academy, pg_temp as $$
  select count(*)::int from academy.seats
   where status in ('confirmed','lost','reserved') or (status = 'hold' and hold_until > now());
$$;
drop function if exists academy.lowest_free_seat(int);
drop function if exists academy.seat_live(text, timestamptz);
alter table academy.seats drop constraint if exists seats_status_check;
alter table academy.seats add constraint seats_status_check
  check (status in ('hold','reserved','confirmed','released','lost','expired','previo'));
-- seat_no se conserva (inocuo): los fundadores confirmados mantienen su número en el historial.
commit;
