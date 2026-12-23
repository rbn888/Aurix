-- Reversión de db/academy_founders_trial_flag_1.sql: quita el campo trialCourse y deja offer_open como estaba.
begin;
drop function if exists academy.offer_open();
alter function academy.offer_open_core() rename to offer_open;
grant execute on function academy.offer_open() to authenticated;
create or replace function academy.offer_state() returns jsonb
language plpgsql stable security definer set search_path = academy, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return academy.offer_state_of(v_user);
end $$;
grant execute on function academy.offer_state() to authenticated;
drop function if exists academy.trial_course_on();
commit;
