-- Rollback de academy_control_1: retira la lectura y el control de Academy desde Founder.
-- OJO: borra también academy.control_actions (la traza de aprobaciones). Las solicitudes resueltas se quedan como están.
begin;
drop function if exists public.aurix_academy_control_apply(uuid, timestamptz, text, uuid, text, text, text);
drop function if exists public.aurix_academy_control_read();
drop table if exists academy.control_actions;
commit;
