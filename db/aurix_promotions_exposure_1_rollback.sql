-- Rollback de aurix_promotions_exposure_1: aurix_promotions_read vuelve EXACTAMENTE a la definición de producción
-- anterior (copiada de pg_get_functiondef el 28-12-2026). Los eventos founders_* de funnel_events se quedan: son datos.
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
    'actions', coalesce((select jsonb_agg(x order by (x->>'at') desc) from (
        select jsonb_build_object('actionId', a.action_id, 'at', academy.iso(a.received_at), 'operation', a.operation,
                                  'reason', a.reason, 'outcome', a.outcome, 'code', a.code, 'newVersion', a.new_version) as x
          from public.promotion_actions a where a.promotion_id = p_promotion order by a.received_at desc limit 50) t), '[]'::jsonb));
end $function$;
commit;
