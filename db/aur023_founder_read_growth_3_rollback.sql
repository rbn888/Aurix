-- Reversión de la v3: retira founder_read_growth(timestamptz). Para volver a la v2, ejecutar a continuación
-- db/aur011_founder_read_growth_1.sql (crea la v2 sin parámetros con sus permisos).
begin;
drop function if exists public.founder_read_growth(timestamptz);
commit;
