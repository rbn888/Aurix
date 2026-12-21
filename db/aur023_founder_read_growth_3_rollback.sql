-- Reversión de la v3 (AUR-023 / AUR-028): retira founder_read_growth(timestamptz) y la tabla de huecos. Para volver
-- a la v2, ejecutar a continuación db/aur011_founder_read_growth_1.sql (crea la v2 sin parámetros con sus permisos).
-- Antes de borrar la tabla, conserva sus filas (select * from public.aurix_measurement_gaps) si se quiere reaplicar.
begin;
drop function if exists public.founder_read_growth(timestamptz);
drop table if exists public.aurix_measurement_gaps;
commit;
