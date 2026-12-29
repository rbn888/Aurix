-- Rollback de academy_platform_4: retira la medición privada del aprendizaje (las señales guardadas se pierden).
begin;
drop function if exists public.aurix_academy_signal(text, text, text);
drop function if exists public.aurix_academy_learning_report(int);
drop table if exists academy.learning_signals;
commit;
