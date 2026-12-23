-- AURIX FOUNDERS · el estado de la oferta dice si hay curso de regalo en la prueba
-- ESTADO: PROPUESTO. NO APLICADO. Va después de academy_platform_1 (academy.settings) y academy_founders_seat_exclusive_1.
-- Reversión: db/academy_founders_trial_flag_1_rollback.sql
--
-- El cartel adapta sus textos («Empieza hoy con tu primer curso» y las condiciones del calendario piloto) a lo que el
-- servidor aplica de verdad (academy.settings.trial_course), en vez de a un interruptor aparte que podría
-- desincronizarse. Sólo AÑADE el campo `trialCourse`; no cambia ninguna regla.

begin;

create or replace function academy.trial_course_on() returns boolean
language sql stable security definer set search_path = academy, pg_temp as $$
  select coalesce((select (value)::text::boolean from academy.settings where key = 'trial_course'), false);
$$;
revoke all on function academy.trial_course_on() from public, anon, authenticated;

-- Lectura (public.aurix_founders_offer_state → academy.offer_state): mismo resultado + trialCourse.
create or replace function academy.offer_state() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return academy.offer_state_of(v_user) || jsonb_build_object('trialCourse', academy.trial_course_on());
end $$;
revoke all on function academy.offer_state() from public, anon;
grant execute on function academy.offer_state() to authenticated;

-- Emisión (public.aurix_founders_offer_open → academy.offer_open): se envuelve sin tocar su lógica.
do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'academy' and p.proname = 'offer_open_core') then
    alter function academy.offer_open() rename to offer_open_core;
  end if;
end $$;
revoke all on function academy.offer_open_core() from public, anon, authenticated;
create or replace function academy.offer_open() returns jsonb
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
begin
  return academy.offer_open_core() || jsonb_build_object('trialCourse', academy.trial_course_on());
end $$;
revoke all on function academy.offer_open() from public, anon;
grant execute on function academy.offer_open() to authenticated;

commit;

-- CERTIFICACIÓN EN STAGING: offer_state() y offer_open() devuelven trialCourse = true con trial_course = true, y false
-- al ponerlo a false; el resto del objeto es idéntico al de antes (comparar sin la clave trialCourse).
