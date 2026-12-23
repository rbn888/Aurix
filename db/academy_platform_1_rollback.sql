-- Rollback de academy_platform_1: retira cursos, lecciones, progreso y su superficie. Plazas y elecciones quedan intactas.
begin;
drop function if exists public.aurix_academy_catalog();
drop function if exists public.aurix_academy_me();
drop function if exists public.aurix_academy_choose(text);
drop function if exists public.aurix_academy_lesson(text);
drop function if exists public.aurix_academy_complete(text);
drop function if exists public.aurix_academy_load(jsonb, jsonb);
drop function if exists academy.access_of(uuid);
drop trigger if exists seats_schedule_default on academy.seats;
drop function if exists academy.seat_schedule_default();
drop table if exists academy.lesson_reads, academy.progress, academy.lesson_bodies, academy.lessons, academy.settings, academy.courses;
commit;
