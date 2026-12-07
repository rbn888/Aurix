-- ════════════════════════════════════════════════════════════════════════════
-- «registros» v2 — nombre de la cuenta y cuentas de prueba marcadas — lo aplica el fundador
-- ════════════════════════════════════════════════════════════════════════════
-- Igual que la v1 (una persona por fila, sólo lectura, nadie de fuera puede leerla) más:
--   · NOMBRE: el que la persona escribe en Ajustes, guardado en su cuenta desde v888; si no, el de la lista de espera.
--   · ORIGEN «prueba interna»: cuentas de prueba evidentes (@euploading.com, test@test.com, alias rbn892+…).
--   · ORIGEN «fundador»: tu cuenta principal.
-- No copia, mueve ni borra datos. Transaccional y autoverificada.
begin;

create or replace view public.registros
with (security_invoker = true) as
with personas as (
  select lower(email) as email from auth.users where email is not null
  union
  select lower(email) from public."Correos usuario" where email is not null
)
select
  p.email                                                                  as correo,
  coalesce(nullif(u.raw_user_meta_data->>'display_name', ''),
           nullif(c.name, ''),
           nullif(u.raw_user_meta_data->>'name', ''))                      as nombre,
  case
    when p.email = 'rbn892@gmail.com'                                     then 'fundador'
    when p.email like 'rbn892+%' or p.email like '%@euploading.com'
      or p.email in ('test@test.com')                                     then 'prueba interna'
    when c.source = 'landing'                                             then 'lista de espera (web)'
    when c.source = 'login-otp' or c.source is null                       then 'acceso a la app'
    else 'prueba interna'
  end                                                                      as origen,
  case when u.id is not null then 'sí' else 'no' end                       as tiene_cuenta,
  u.created_at                                                             as cuenta_creada,
  least(u.created_at, c.created_at)                                        as primer_contacto
from personas p
left join auth.users u on lower(u.email) = p.email
left join lateral (
  select x.name, x.source, x.created_at from public."Correos usuario" x
   where lower(x.email) = p.email order by x.created_at limit 1
) c on true                                   -- un correo repetido con otra mayúscula no duplica a la persona
order by coalesce(u.created_at, c.created_at) desc;

revoke all on public.registros from public, anon, authenticated;

comment on view public.registros is
  'TODOS TUS REGISTROS EN UN SOLO SITIO: cada persona una vez, con su nombre, su origen (acceso a la app / lista de espera / prueba interna / fundador), si tiene cuenta y desde cuándo. Sólo lectura.';

do $$
begin
  if has_table_privilege('anon', 'public.registros', 'select')
     or has_table_privilege('authenticated', 'public.registros', 'select')
     or has_any_column_privilege('anon', 'public.registros', 'select')
     or has_any_column_privilege('authenticated', 'public.registros', 'select') then
    raise exception 'la vista quedó legible desde fuera';
  end if;
end $$;

commit;

-- Comprobación: resumen por origen.
select origen, tiene_cuenta, count(*) as personas
  from public.registros group by 1, 2 order by 1, 2;
