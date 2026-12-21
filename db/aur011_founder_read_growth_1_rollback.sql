-- Reversión de db/aur011_founder_read_growth_1.sql: retira la función. /api/read/overview vuelve a devolver
-- growth = { available: false, reason: 'not_applied' } sin romper el contrato.
begin;
drop function if exists public.founder_read_growth();
commit;
