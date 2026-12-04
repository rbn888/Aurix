-- ════════════════════════════════════════════════════════════════════════════
-- v882 · EMBUDO DE VENTA — eventos del recorrido Free → prueba → pago, en el SERVIDOR
-- ════════════════════════════════════════════════════════════════════════════
-- Hasta ahora los pasos del embudo (primer análisis, oferta de bienvenida vista, «ver todo», activar,
-- «ahora no») sólo vivían en el localStorage de cada dispositivo: no se podían medir. Esta tabla los recibe.
--   · Cada usuario sólo puede INSERTAR sus propias filas (user_id = auth.uid()). Nadie puede leer, editar ni
--     borrar desde el cliente: el fundador lee con la service role (SQL de lectura al final).
--   · OJO (lección del proyecto): las default privileges de este proyecto dan SELECT a `anon` en tablas nuevas
--     de `public`; por eso se REVOCA explícitamente y la RLS no tiene política de lectura.
--   · Sin datos personales: un paso (texto corto de una lista cerrada) y la hora.
-- Transaccional y autoverificado: si algo no queda como debe, no se aplica nada.

begin;

create table if not exists public.funnel_events (
  id         bigint generated always as identity primary key,
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  step       text        not null check (step ~ '^[a-z0-9_]{1,40}$'),
  created_at timestamptz not null default now()
);
create index if not exists funnel_events_step_time on public.funnel_events (step, created_at);
create index if not exists funnel_events_user_time on public.funnel_events (user_id, created_at);

alter table public.funnel_events enable row level security;

revoke all on public.funnel_events from anon, authenticated;
grant insert (step) on public.funnel_events to authenticated;

drop policy if exists funnel_events_insert_own on public.funnel_events;
create policy funnel_events_insert_own on public.funnel_events
  for insert to authenticated
  with check (user_id = auth.uid());

-- Autoverificación: RLS activa, una sola política (de inserción) y sin SELECT para anon/authenticated.
do $$
declare n_pol int; can_sel boolean;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.funnel_events'::regclass) then
    raise exception 'funnel_events: RLS no activa';
  end if;
  select count(*) into n_pol from pg_policies where schemaname = 'public' and tablename = 'funnel_events';
  if n_pol <> 1 then raise exception 'funnel_events: se esperaba 1 política, hay %', n_pol; end if;
  select has_table_privilege('anon', 'public.funnel_events', 'SELECT') into can_sel;
  if can_sel then raise exception 'funnel_events: anon conserva SELECT'; end if;
  select has_table_privilege('authenticated', 'public.funnel_events', 'SELECT') into can_sel;
  if can_sel then raise exception 'funnel_events: authenticated conserva SELECT'; end if;
end $$;

commit;

-- ── LECTURA (sólo service role / editor SQL del fundador) ────────────────────
-- Embudo de los últimos 30 días, personas distintas por paso:
-- select step, count(distinct user_id) as personas
--   from public.funnel_events
--  where created_at > now() - interval '30 days'
--  group by step order by personas desc;
-- Inicio de prueba y conversión a pago salen de public.subscriptions (status 'trialing' / 'active').
