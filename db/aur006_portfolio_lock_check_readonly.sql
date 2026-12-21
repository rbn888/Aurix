-- ============================================================================
-- AUR-006 · COMPROBACIÓN DE SOLO LECTURA — el cierre de public.portfolio sigue en pie
-- ----------------------------------------------------------------------------
-- Solo mira el CATÁLOGO (políticas, permisos y RLS). NO lee ni cuenta filas de la tabla y NO
-- modifica nada. Resultado esperado: cerrada = true en todas las columnas.
-- El cierre se aplicó el 20-12-2026 con OK del fundador (db/aur004_portfolio_legacy_lock.sql).
-- ============================================================================
select
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'portfolio') = 0           as sin_politicas,
  not has_table_privilege('anon', 'public.portfolio', 'SELECT,INSERT,UPDATE,DELETE')                         as anon_sin_permisos,
  not has_table_privilege('authenticated', 'public.portfolio', 'SELECT,INSERT,UPDATE,DELETE')                as authenticated_sin_permisos,
  (select relrowsecurity from pg_class where oid = 'public.portfolio'::regclass)                              as rls_activa;

-- ¿Se puede saber si alguien accedió ANTES del cierre? (revisión autorizada, no hecha aquí)
--   · Supabase → Logs Explorer, fuente «API / PostgREST»: peticiones a /rest/v1/portfolio con la clave anon.
--     En el plan Free la retención de registros es corta (en torno a 1 día): lo anterior no es recuperable.
--   · pgaudit no está activado en el proyecto, así que la base no guarda un histórico propio de lecturas.
--   · Conclusión prudente: el cierre técnico está verificado; NO hay evidencia ni a favor ni en contra
--     de accesos pasados, y con la retención actual probablemente no pueda obtenerse.
