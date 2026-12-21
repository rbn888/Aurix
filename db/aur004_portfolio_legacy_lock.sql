-- ============================================================================
-- AUR-004 · P0 SEGURIDAD — cerrar la tabla heredada public.portfolio (NO se borra nada)
-- ----------------------------------------------------------------------------
-- Hallazgo (19/20-12-2026, solo lectura): public.portfolio tiene RLS activada, pero una política
-- «allow all operations» FOR ALL con USING (true) y WITH CHECK (true), y `anon` tiene todos los
-- permisos. Con la clave pública (anon) de la app, cualquiera puede LEER, MODIFICAR o BORRAR sus filas.
-- La tabla tiene 2 filas (user_id, assets, holdings; última escritura 02-05-2026) y la app actual NO
-- la usa (ningún from('portfolio') en app.js, services, api ni Edge Functions).
--
-- Qué hace: quita la política abierta y retira los permisos de anon y authenticated. Los datos se
-- conservan intactos (la service role y el editor SQL siguen pudiendo leerlos). Transaccional y
-- autoverificado: si algo no queda como debe, no se aplica nada.
-- REQUIERE EL OK DE RUBÉN ANTES DE EJECUTARLO EN PRODUCCIÓN.
-- ============================================================================
begin;

drop policy if exists "allow all operations" on public.portfolio;
revoke all on public.portfolio from anon, authenticated;
alter table public.portfolio enable row level security;

do $$
declare n_open int; can_anon boolean; can_auth boolean;
begin
  select count(*) into n_open from pg_policies
   where schemaname = 'public' and tablename = 'portfolio' and (qual = 'true' or with_check = 'true');
  select has_table_privilege('anon', 'public.portfolio', 'SELECT,INSERT,UPDATE,DELETE') into can_anon;
  select has_table_privilege('authenticated', 'public.portfolio', 'SELECT,INSERT,UPDATE,DELETE') into can_auth;
  if n_open > 0 then raise exception 'portfolio: sigue habiendo una política abierta'; end if;
  if can_anon or can_auth then raise exception 'portfolio: anon/authenticated conservan permisos'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.portfolio'::regclass) then
    raise exception 'portfolio: RLS no activa';
  end if;
end $$;

commit;

-- Comprobación posterior (solo lectura):
--   select policyname, cmd, qual from pg_policies where schemaname='public' and tablename='portfolio';   -- 0 filas
--   select count(*) from public.portfolio;                                                               -- 2 (intactas)
--
-- REVERSIÓN (deja la tabla exactamente como estaba; NO recomendada):
--   begin;
--   grant all on public.portfolio to anon, authenticated;
--   create policy "allow all operations" on public.portfolio for all using (true) with check (true);
--   commit;
--
-- Decisión posterior (aparte, también con OK): exportar esas 2 filas y eliminar la tabla, o conservarla
-- cerrada como archivo.
