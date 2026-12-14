-- AURIX · SYNC-UNION v1 · paso 3 — columna de LÁPIDAS de activos borrados (2026-12-14)
-- Para que un activo borrado en un dispositivo no resucite desde otro, y para que un dispositivo nunca borre
-- lo que otro añadió (diseño: docs/AURIX-SYNC-UNION-DESIGN.md).
-- Solo AÑADE una columna con valor por defecto: no cambia ni borra ningún dato existente. Las políticas RLS de
-- user_portfolios son por fila (user_id) y cubren la columna nueva sin tocarlas.
-- Idempotente: se puede ejecutar más de una vez.
begin;
alter table public.user_portfolios
  add column if not exists deleted_assets jsonb not null default '[]'::jsonb;
-- Autoverificación: si la columna no quedó creada, la transacción se aborta.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'user_portfolios' and column_name = 'deleted_assets') then
    raise exception 'deleted_assets no se creó';
  end if;
end $$;
commit;
-- Comprobación posterior (debe devolver una fila con jsonb y '[]'::jsonb):
-- select data_type, column_default from information_schema.columns where table_name='user_portfolios' and column_name='deleted_assets';
