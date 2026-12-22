-- Reversión de db/academy_founders_1.sql. Borra el esquema `academy` entero (plazas, elecciones y compras).
-- Sólo antes del lanzamiento: con alumnos reales, apagar la oferta por el selector en vez de borrar.
begin;
drop schema if exists academy cascade;
commit;
