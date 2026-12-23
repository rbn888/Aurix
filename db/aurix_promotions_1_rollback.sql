-- Reversión de db/aurix_promotions_1.sql. Devuelve el esquema `academy` a academy_founders_1.
-- Con invitaciones reales emitidas, NO revertir: pausar la promoción desde Founder (promotion.pause).
begin;
drop function if exists public.aurix_promotions_performance(text);
drop function if exists public.aurix_promotions_apply(uuid, timestamptz, text, text, int, int, int, int, text, text);
drop function if exists public.aurix_promotions_read(text);
drop table if exists public.promotion_actions;
drop function if exists academy.offer_event(text);
drop function if exists academy.offer_state();
drop function if exists academy.offer_open();
drop function if exists academy.offer_state_of(uuid);
drop function if exists academy.offer_ineligible(uuid);
drop table if exists academy.offer_events;
drop trigger if exists offer_views_frozen on academy.offer_views;
drop function if exists academy.offer_views_guard();
alter table academy.offer_views
  drop constraint if exists offer_views_version_fk,
  drop constraint if exists offer_views_frozen_chk,
  drop column if exists accepted_at, drop column if exists tanda, drop column if exists expires_at,
  drop column if exists invite_minutes, drop column if exists config_version,
  drop column if exists promotion_id, drop column if exists invitation_id;
drop function if exists academy.promo_current(text);
drop table if exists academy.promo_config_versions;
drop function if exists academy.forbid_change();
drop table if exists academy.promotions;
drop function if exists academy.iso(timestamptz);
commit;
-- Después, volver a ejecutar las definiciones de offer_first_seen, offer_status y founder_hold de
-- db/academy_founders_1.sql (secciones homónimas) para recuperar su versión original.
