-- ════════════════════════════════════════════════════════════════════════════
-- v885 · REGISTROS VISIBLES — cada alta nueva queda en public.signups — lo aplica el fundador
-- ════════════════════════════════════════════════════════════════════════════
-- Las altas van por OTP a Supabase Auth (auth.users) y la landing ya no tiene formulario de lista de
-- espera, así que la tabla que el fundador miraba dejó de recibir correos. Esta tabla recibe CADA alta
-- automáticamente (trigger sobre auth.users) y trae también las que ya existen (relleno inicial).
--   · Sólo la lee el fundador (editor de tablas / SQL, service role). Nadie puede leerla desde la app:
--     RLS activa SIN políticas y grants revocados a anon y authenticated (las default privileges de este
--     proyecto dan SELECT a anon en tablas nuevas de public: por eso se revoca explícitamente).
--   · El trigger NUNCA puede bloquear un registro: cualquier error dentro se traga (el alta sigue).
--   · Si un usuario se borra en Auth, su fila se borra con él (on delete cascade).
-- Transaccional y autoverificado. RETIRADA al final.

begin;
-- Si auth.users está ocupada, abortar limpio en 5 s (y reintentar) en vez de dejar en cola los logins.
set local lock_timeout = '5s';

create table if not exists public.signups (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  email       text,
  provider    text,
  created_at  timestamptz not null default now()
);
create index if not exists signups_created_at_idx on public.signups (created_at desc);

-- NO forzar RLS en esta tabla (force row level security): el trigger escribe como su dueño y fallaría en silencio.
alter table public.signups enable row level security;
revoke all on public.signups from anon, authenticated;

create or replace function public.aurix_record_signup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  begin
    insert into public.signups (user_id, email, provider, created_at)
    values (new.id, new.email, coalesce(new.raw_app_meta_data ->> 'provider', 'email'), coalesce(new.created_at, now()))
    on conflict (user_id) do nothing;
  exception when others then
    -- registrar el alta es secundario: jamás impide que el usuario entre, pero deja rastro en el log.
    raise warning 'aurix_record_signup: % %', sqlstate, sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function public.aurix_record_signup() from public, anon, authenticated;

drop trigger if exists aurix_record_signup on auth.users;
create trigger aurix_record_signup
  after insert on auth.users
  for each row execute function public.aurix_record_signup();

-- Relleno: todas las cuentas que ya existen.
insert into public.signups (user_id, email, provider, created_at)
select u.id, u.email, coalesce(u.raw_app_meta_data ->> 'provider', 'email'), u.created_at
  from auth.users u
on conflict (user_id) do nothing;

do $$
declare n_users int; n_signups int; can_sel boolean; r text; p text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.signups'::regclass) then
    raise exception 'signups: RLS no activa';
  end if;
  select has_table_privilege('anon', 'public.signups', 'SELECT') into can_sel;
  if can_sel then raise exception 'signups: anon conserva SELECT'; end if;
  foreach r in array array['anon', 'authenticated'] loop
    foreach p in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
      if has_table_privilege(r, 'public.signups', p) then raise exception 'signups: % conserva %', r, p; end if;
    end loop;
  end loop;
  if not exists (select 1 from pg_trigger where tgname = 'aurix_record_signup'
                  and tgrelid = 'auth.users'::regclass and not tgisinternal and tgenabled = 'O') then
    raise exception 'signups: el trigger no quedó creado';
  end if;
  select count(*) into n_users from auth.users;
  select count(*) into n_signups from public.signups;
  if (select relowner from pg_class where oid = 'public.signups'::regclass)
     <> (select proowner from pg_proc where oid = 'public.aurix_record_signup()'::regprocedure) then
    raise exception 'signups: la tabla y la función deben tener el mismo dueño';
  end if;
  if n_signups <> n_users then raise exception 'signups: relleno incompleto (% de %)', n_signups, n_users; end if;
end $$;

commit;

-- ── LECTURA (editor SQL del fundador) ───────────────────────────────────────
-- OJO: una fila aquí = alguien PIDIÓ el código (el alta se crea al pedirlo). «Registro completado» = código
-- verificado, y eso se lee en vivo de auth.users (email_confirmed_at), no se copia:
-- Últimas altas completadas:
--   select s.email, s.created_at from public.signups s join auth.users u on u.id = s.user_id
--    where u.email_confirmed_at is not null order by s.created_at desc limit 50;
-- Altas completadas por día:
--   select date_trunc('day', s.created_at) as dia, count(*) from public.signups s join auth.users u on u.id = s.user_id
--    where u.email_confirmed_at is not null group by 1 order by 1 desc;
-- Solicitudes sin completar (código pedido y nunca verificado):
--   select s.email, s.created_at from public.signups s join auth.users u on u.id = s.user_id
--    where u.email_confirmed_at is null order by s.created_at desc;
-- Nota: si borras un usuario en Auth, su fila también se borra (cascade), coherente con un borrado RGPD.

-- ── RETIRADA ────────────────────────────────────────────────────────────────
-- drop trigger if exists aurix_record_signup on auth.users;
-- drop function if exists public.aurix_record_signup();
-- drop table if exists public.signups;
