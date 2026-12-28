-- ============================================================================
-- aurix_promotions_exposure_1 · el embudo COMPLETO del cartel Founders en Promociones
-- ============================================================================
-- Hasta ahora Founder solo veía a quien llegaba a revelar la oferta (academy.offer_views: la invitación empieza
-- ahí). La pantalla 1 («Tu regalo de bienvenida») no dejaba rastro: no se podía distinguir «el cartel no convence»
-- de «el cartel no sale». La app registra ahora pasos founders_* en public.funnel_events (la tabla y su regla de
-- solo-insertar-lo-propio ya existen; sin datos personales: un paso y la hora) y esta migración los añade, como
-- recuentos de personas distintas y sin cuentas internas, a la lectura de Promociones (`exposure`).
-- Solo AÑADE un campo a aurix_promotions_read: el resto de la respuesta es idéntico, byte a byte.
-- Rollback: aurix_promotions_exposure_1_rollback.sql (la definición anterior, copiada de producción).
-- ============================================================================
begin;
CREATE OR REPLACE FUNCTION public.aurix_promotions_read(p_promotion text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'academy', 'public', 'pg_temp'
AS $function$
declare v_promo academy.promotions%rowtype;
begin
  select * into v_promo from academy.promotions where id = p_promotion;
  if not found then return jsonb_build_object('outcome', 'not_found'); end if;
  return jsonb_build_object(
    'outcome', 'found',
    'serverNow', academy.iso(now()),
    'promotion', jsonb_build_object('id', v_promo.id, 'name', v_promo.name, 'template', v_promo.template,
                                    'state', v_promo.state, 'updatedAt', academy.iso(v_promo.updated_at)),
    'versions', coalesce((select jsonb_agg(jsonb_build_object(
        'version', c.version, 'inviteMinutes', c.invite_minutes, 'reason', c.reason, 'restoredFrom', c.restored_from,
        'createdAt', academy.iso(c.created_at),
        'invitations', (select count(*) from academy.offer_views o where o.promotion_id = c.promotion_id and o.config_version = c.version))
        order by c.version desc) from academy.promo_config_versions c where c.promotion_id = p_promotion), '[]'::jsonb),
    'cohorts', coalesce((select jsonb_agg(jsonb_build_object(
        'tanda', k.tanda, 'capacity', k.capacity, 'openedAt', academy.iso(k.opened_at), 'alertedAt', academy.iso(k.alerted_at))
        order by k.tanda) from academy.cohorts k), '[]'::jsonb),
    'seats', jsonb_build_object(
        'occupied', academy.occupancy(),
        'hold', (select count(*) from academy.seats where status = 'hold' and hold_until > now()),
        'reserved', (select count(*) from academy.seats where status = 'reserved'),
        'confirmed', (select count(*) from academy.seats where status = 'confirmed'),
        'lost', (select count(*) from academy.seats where status = 'lost'),
        'released', (select count(*) from academy.seats where status = 'released'),
        'expiredHolds', (select count(*) from academy.seats where status = 'hold' and hold_until <= now())),
    'invitations', jsonb_build_object(
        'issued', (select count(*) from academy.offer_views where promotion_id = p_promotion),
        'live', (select count(*) from academy.offer_views where promotion_id = p_promotion and accepted_at is null
                   and (expires_at is null or expires_at > now())),
        'expired', (select count(*) from academy.offer_views where promotion_id = p_promotion and accepted_at is null
                   and expires_at <= now()),
        'accepted', (select count(*) from academy.offer_views where promotion_id = p_promotion and accepted_at is not null)),
    -- EXPOSICIÓN DEL CARTEL (aurix_promotions_exposure_1): personas DISTINTAS, sin cuentas internas, desde que se
    -- abrió la primera tanda. Sale de funnel_events (pasos founders_*), que la app escribe como mucho una vez por
    -- visita. Sin ningún paso founders_* registrado todavía, measuredSince es null: «no medido», no «cero».
    'exposure', (with interna as (select distinct user_id from public.entitlement_overrides where reason in ('founder', 'qa')),
                      desde as (select min(opened_at) t from academy.cohorts where opened_at is not null),
                      f as (select fe.user_id, fe.step, fe.created_at from public.funnel_events fe, desde
                             where desde.t is not null and fe.created_at >= desde.t and fe.step like 'founders\_%'
                               and fe.user_id not in (select user_id from interna))
                 select jsonb_build_object(
                   'since', (select academy.iso(t) from desde),
                   'measuredSince', (select academy.iso(min(created_at)) from f),
                   'eligible',        (select count(distinct user_id) from f where step = 'founders_eligible'),
                   'coverShown',      (select count(distinct user_id) from f where step = 'founders_cover_shown'),
                   'coverOpened',     (select count(distinct user_id) from f where step in ('founders_cover_open', 'founders_app_welcome_open')),
                   'coverLater',      (select count(distinct user_id) from f where step = 'founders_cover_later'),
                   'offerShown',      (select count(distinct user_id) from f where step = 'founders_offer_shown'),
                   'offerLater',      (select count(distinct user_id) from f where step = 'founders_offer_later'),
                   'skippedDismissed',(select count(distinct user_id) from f where step = 'founders_skip_dismissed'),
                   'skippedAppWelcome',(select count(distinct user_id) from f where step = 'founders_skip_app_welcome'))),
    'actions', coalesce((select jsonb_agg(x order by (x->>'at') desc) from (
        select jsonb_build_object('actionId', a.action_id, 'at', academy.iso(a.received_at), 'operation', a.operation,
                                  'reason', a.reason, 'outcome', a.outcome, 'code', a.code, 'newVersion', a.new_version) as x
          from public.promotion_actions a where a.promotion_id = p_promotion order by a.received_at desc limit 50) t), '[]'::jsonb));
end $function$;
revoke all on function public.aurix_promotions_read(text) from public, anon, authenticated;
grant execute on function public.aurix_promotions_read(text) to service_role;
commit;
