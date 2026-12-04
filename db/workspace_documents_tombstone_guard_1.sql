-- ════════════════════════════════════════════════════════════════════════════
-- v884 · WORKSPACE — LO ENTERRADO NO RESUCITA CON UNA COPIA VIEJA — lo aplica el fundador
-- ════════════════════════════════════════════════════════════════════════════
-- El reset de cuenta (y cualquier borrado) deja una LÁPIDA (deleted_at, revisión +1). Pero el cliente sube
-- todos los documentos de una lista a la vez, sin comparar revisión: un segundo dispositivo con la copia
-- anterior abierta podía pisar la lápida con su revisión vieja y `deleted_at = null`, y el borrado se deshacía
-- en todos los dispositivos (hallazgo de la revisión financiera de v884).
-- Regla: una fila enterrada sólo vuelve a estar viva si llega con una revisión MAYOR. Si no, la escritura se
-- ignora (se devuelve la fila tal cual) sin lanzar error, porque el upsert va en lote y un error tiraría
-- también las filas buenas. Restaurar de verdad (con revisión nueva) sigue funcionando.
-- Transaccional y autoverificado. Para retirarlo: drop trigger + drop function (al final).

begin;

create or replace function public.aurix_workspace_documents_tombstone_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.deleted_at is not null and new.deleted_at is null and new.revision <= old.revision then
    return old;   -- copia vieja: no deshace el borrado
  end if;
  return new;
end;
$$;

revoke all on function public.aurix_workspace_documents_tombstone_guard() from public, anon, authenticated;

drop trigger if exists workspace_documents_tombstone_guard on public.workspace_documents;
create trigger workspace_documents_tombstone_guard
  before update on public.workspace_documents
  for each row execute function public.aurix_workspace_documents_tombstone_guard();

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'workspace_documents_tombstone_guard'
                  and tgrelid = 'public.workspace_documents'::regclass and not tgisinternal) then
    raise exception 'tombstone guard: el trigger no quedó creado';
  end if;
end $$;

commit;

-- RETIRADA:
-- drop trigger if exists workspace_documents_tombstone_guard on public.workspace_documents;
-- drop function if exists public.aurix_workspace_documents_tombstone_guard();
