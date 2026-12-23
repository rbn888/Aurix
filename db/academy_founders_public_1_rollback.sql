-- Rollback de academy_founders_public_1: retira la superficie pública. `academy` queda intacto.
begin;
drop function if exists public.aurix_founders_offer_open();
drop function if exists public.aurix_founders_offer_state();
drop function if exists public.aurix_founders_offer_event(text);
drop function if exists public.aurix_founders_hold();
drop function if exists public.aurix_founders_me();
drop function if exists public.aurix_founders_transition(text, text, text, text, timestamptz, text);
commit;
