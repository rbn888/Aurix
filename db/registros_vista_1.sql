-- ════════════════════════════════════════════════════════════════════════════
-- «registros» — UNA SOLA VISTA con cada persona una vez — lo aplica el fundador
-- ════════════════════════════════════════════════════════════════════════════
-- Junta las cuentas reales (auth.users) y los correos captados («Correos usuario»): cada correo aparece
-- UNA vez, con su origen, si tiene cuenta y desde cuándo. Es una VISTA: no copia, mueve ni borra datos.
-- Nadie de fuera puede leerla: security_invoker + permisos retirados a anon/authenticated (las default
-- privileges del proyecto dan SELECT a anon en lo nuevo de public). Transaccional y autoverificada.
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
  coalesce(nullif(c.name, ''), u.raw_user_meta_data->>'name')             as nombre,
  case
    when c.source = 'landing'   then 'lista de espera (web)'
    when c.source = 'login-otp' then 'acceso a la app'
    when c.source is null       then 'acceso a la app'
    else 'prueba interna'
  end                                                                      as origen,
  case when u.id is not null then 'sí' else 'no' end                       as tiene_cuenta,
  u.created_at                                                             as cuenta_creada,
  least(u.created_at, c.created_at)                                        as primer_contacto
from personas p
left join auth.users u               on lower(u.email) = p.email
left join lateral (
  select x.name, x.source, x.created_at from public."Correos usuario" x
   where lower(x.email) = p.email order by x.created_at limit 1
) c on true                                   -- un correo repetido con otra mayúscula no duplica a la persona
order by coalesce(u.created_at, c.created_at) desc;

revoke all on public.registros from public, anon, authenticated;

comment on view public.registros is
  'TODOS TUS REGISTROS EN UN SOLO SITIO: cada persona una vez, con su origen (lista de espera / acceso a la app / prueba interna), si tiene cuenta y desde cuándo. Sólo lectura.';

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

-- Comprobación: el resumen que debe cuadrar con lo que ya viste.
select origen, tiene_cuenta, count(*) as personas
  from public.registros group by 1, 2 order by 1, 2;
