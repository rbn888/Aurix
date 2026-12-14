-- Read-only report for the Supabase SQL editor. One row in auth.users is one account.
-- Count only confirmed registrations, never OTP sends, clicks or repeat logins.
-- Acquisition metadata is an analytics signal, not authorization or billing evidence.
select
  date_trunc('month', email_confirmed_at at time zone 'UTC')::date as mes_utc,
  raw_user_meta_data #>> '{acquisition,resource}' as recurso,
  count(*) as registros_confirmados
from auth.users
where email_confirmed_at is not null
  and raw_user_meta_data #>> '{acquisition,channel}' = 'herramientas'
  and raw_user_meta_data #>> '{acquisition,version}' = '1'
group by 1, 2
order by 1 desc, 3 desc, 2;
