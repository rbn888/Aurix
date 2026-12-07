-- ════════════════════════════════════════════════════════════════════════════
-- Descripciones claras de las tablas de registros — lo aplica el fundador
-- ════════════════════════════════════════════════════════════════════════════
-- Sólo añade una DESCRIPCIÓN (comentario) a cada tabla; Supabase la muestra en el Table Editor.
-- No cambia datos, nombres, permisos ni funcionamiento. Transaccional.
begin;
comment on table public.signups is
  'CUENTAS REALES de Aurix: una fila por cada usuario que ha creado su cuenta (se rellena sola). Para saber cuántos usuarios tienes de verdad, mira aquí.';
comment on table public."Correos usuario" is
  'TODOS LOS CORREOS CAPTADOS: lista de espera antigua de la web + quien escribió su correo en el acceso aunque no terminara de entrar. Son interesados, no todos son cuentas. La usa el correo de bienvenida: no borrar.';
commit;
-- Comprobación: debe devolver las dos descripciones.
select c.relname as tabla, obj_description(c.oid, 'pg_class') as descripcion
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('signups', 'Correos usuario');
