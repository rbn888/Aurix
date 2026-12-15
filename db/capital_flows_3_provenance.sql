-- AURIX · capital_flows · paso 3 — PROCEDENCIA de cada movimiento + guarda de revisión (2026-12-15)
-- Para que el servidor reproduzca EXACTAMENTE la rentabilidad de la app (informe mensual) y para que una copia
-- derivada vieja no vuelva a contarse como aportación del usuario en otro dispositivo.
--
-- Qué hace:
--   1. AÑADE columnas opcionales (nullable): no cambia ni borra ningún dato existente.
--   2. Una guarda: si llega una escritura con una REVISIÓN MENOR que la guardada, se conserva la del servidor
--      (en silencio, sin error, para no tumbar la subida del resto de movimientos). Impide que un dispositivo
--      con una copia vieja resucite un movimiento borrado o deshaga una edición.
-- Idempotente: se puede ejecutar más de una vez. Transaccional y autoverificado.
begin;

alter table public.capital_flows
  add column if not exists source            text,              -- 'user' | 'tx-backfill' | 'inferred'
  add column if not exists original_ts       timestamptz,       -- instante de la operación que lo originó
  add column if not exists retime_reason     text,              -- por qué se re-ancló (LEDGER.01)
  add column if not exists retime_confidence double precision,  -- confianza del re-anclaje (0..1)
  add column if not exists matched_step_ts   timestamptz,       -- escalón de la serie con el que casó
  add column if not exists fx_basis          text,              -- base de tipo declarada del importe
  add column if not exists client_v          integer;           -- versión de la app que escribió la fila

create or replace function public.capital_flows_keep_newer_revision()
returns trigger language plpgsql as $$
begin
  if new.revision is not null and old.revision is not null and new.revision < old.revision then
    return old;   -- la del servidor es más nueva: se conserva tal cual
  end if;
  return new;
end $$;

drop trigger if exists capital_flows_keep_newer_revision on public.capital_flows;
create trigger capital_flows_keep_newer_revision
  before update on public.capital_flows
  for each row execute function public.capital_flows_keep_newer_revision();

-- Autoverificación: si algo no quedó creado, la transacción se aborta.
do $$
declare n int;
begin
  select count(*) into n from information_schema.columns
   where table_schema = 'public' and table_name = 'capital_flows'
     and column_name in ('source','original_ts','retime_reason','retime_confidence','matched_step_ts','fx_basis','client_v');
  if n <> 7 then raise exception 'faltan columnas de procedencia (%/7)', n; end if;
  if not exists (select 1 from pg_trigger where tgname = 'capital_flows_keep_newer_revision' and not tgisinternal) then
    raise exception 'falta la guarda de revisión';
  end if;
end $$;

commit;
-- Comprobación posterior (debe devolver 7 filas):
-- select column_name, data_type from information_schema.columns where table_name='capital_flows'
--   and column_name in ('source','original_ts','retime_reason','retime_confidence','matched_step_ts','fx_basis','client_v');
