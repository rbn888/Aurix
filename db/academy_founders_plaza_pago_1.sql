-- ============================================================================
-- FOUNDERS · PLAZA AL PRIMER PAGO (plaza para todo el que pague Premium)
-- ----------------------------------------------------------------------------
-- PREPARADA, NO APLICADA. La aplica Ingeniería con OK de Rubén (vía el Jefe). Reversión:
-- db/academy_founders_plaza_pago_1_rollback.sql (devuelve founder_transition de academy_founders_1.sql y seat_live de
-- academy_founders_seat_exclusive_1.sql, idénticas a producción).
-- Decisión de Rubén (01-01 y 02-01): «todo el que pague la suscripción va a … ser founder»; «en cuanto alguien paga,
-- ya debe ser así». Hasta hoy la plaza solo llegaba por la oferta (hold → reserved → confirmed).
--
-- Cambios (revisión independiente del 02-01, FAIL en la 1.ª versión, corregido):
--   1. `confirmed` (primer invoice.paid > 0) de quien NO tiene plaza viva ⇒ número libre más bajo de la tanda abierta.
--      Quien tiene su plaza viva (reserved, o invited/hold sin caducar) la confirma con SU número, si nadie más lo tiene.
--   2. La tanda se bloquea ANTES de leer la plaza en reserved y confirmed: dos eventos a la vez se ordenan.
--   3. Una retención CADUCADA ya no pasa a reserved (antes se quedaba su número aunque ya lo tuviera otro y se podía
--      superar la capacidad; el fallo existía en producción). Al pagar recibe el número libre más bajo.
--   4. En la vía nueva (pagar sin plaza), las cuentas internas (founder, qa) y las cortesías de Premium VIGENTES (comp)
--      ⇒ 'excluded'; la oferta usa el mismo criterio (offer_ineligible) para no ofrecer lo que luego no se da. Quien ya
--      aceptó la oferta no se toca (como hoy). Una invitación nunca aceptada no se confirma con la promoción en pausa.
--   6. La plaza propia se mira viva en el momento del pago (paid_at), no en el de proceso.
--   5. «Si dejas de pagar, la plaza la pierdes» (Rubén, 02-01): 'lost' deja de ocupar número (academy.seat_live).
--   Igual que antes: la prueba (reserved) sin plaza no da plaza; lost y previo no vuelven a entrar; tanda llena ⇒ 'full';
--   promoción cerrada o sin tanda abierta ⇒ 'closed'; released y lost, idénticos.
--   Fuera de esta migración (el webhook no trata charge.refunded ni disputas): anotado aparte.
-- Datos: no reescribe ninguna fila. Producción (02-01): plazas hold 1 e invited 1, ninguna 'lost', 0 pagos reales; el cambio
-- de seat_live no libera ni ocupa ningún número existente.
-- Probada en PostgreSQL real: scripts/mkt/pg/academy-plaza-pago-pg-test.mjs
-- ============================================================================
begin;

-- «Si dejas de pagar, la plaza la pierdes» (Rubén, 02-01): una plaza PERDIDA deja de ocupar número. Antes 'lost'
-- contaba como viva para siempre y cada baja gastaba una de las 20. El resto de estados, igual que antes.
create or replace function academy.seat_live(p_status text, p_hold_until timestamptz) returns boolean
language sql stable as $$
  select p_status in ('confirmed','reserved') or (p_status in ('invited','hold') and p_hold_until > now());
$$;
revoke all on function academy.seat_live(text, timestamptz) from public, anon, authenticated;

-- Quién NO puede ser fundador por pago ni recibir la oferta: las cuentas internas (founder, qa) siempre, y una cortesía
-- de Premium completo (comp, feature '*', permitida) solo MIENTRAS está vigente. Quien fue cortesía y hoy paga, cuenta.
create or replace function academy.founder_excluded(p_user uuid) returns boolean
language sql stable security definer set search_path = public, academy, pg_temp as $$
  select exists (select 1 from public.entitlement_overrides o where o.user_id = p_user
                  and (o.reason in ('founder', 'qa')
                       or (o.reason = 'comp' and o.allowed and o.feature_key = '*'
                           and (o.starts_at is null or o.starts_at <= now())
                           and (o.expires_at is null or o.expires_at > now()))));
$$;
revoke all on function academy.founder_excluded(uuid) from public, anon, authenticated;

-- La OFERTA usa el mismo criterio: no se aparta número ni se enseña «Plaza n de 20» a quien luego no la recibiría.
-- Igual que en aurix_promotions_1.sql más la exclusión.
create or replace function academy.offer_ineligible(p_user uuid) returns boolean
language sql stable security definer set search_path = public, academy, pg_temp as $$
  select exists (select 1 from public.subscriptions s where s.user_id = p_user
                  and (s.trial_start is not null or (s.plan = 'premium' and s.status in ('active','trialing','past_due'))))
      or exists (select 1 from public.billing_payments b where b.user_id = p_user and b.amount_paid_cents > 0)
      or academy.founder_excluded(p_user);
$$;
revoke all on function academy.offer_ineligible(uuid) from public, anon, authenticated;

create or replace function academy.founder_transition(p_user uuid, p_to text, p_subscription text,
                                                      p_at timestamptz, p_reason text default null)
returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_seat academy.seats%rowtype; v_found boolean; v_tanda int; v_cap int; v_no int;
begin
  -- 1. La tanda abierta se bloquea ANTES de leer la plaza en todo lo que puede dar u ocupar un número (reserved y
  --    confirmed): así dos eventos a la vez —dos pagos, o el mismo invoice.paid entregado dos veces— se ordenan y el
  --    segundo ve lo que escribió el primero. Mismo orden de bloqueo que founder_hold y offer_open.
  if p_to in ('reserved', 'confirmed') then
    select tanda, capacity into v_tanda, v_cap from academy.cohorts
     where opened_at is not null order by tanda desc limit 1 for update;
  end if;
  select * into v_seat from academy.seats where user_id = p_user for update;
  v_found := found;

  -- 2. Alta con prueba (reserved): solo desde una retención VIVA cuyo número no tenga nadie más. Una retención caducada
  --    ya no es suya (offer_open puede haber dado ese número a otro): no pasa a reserved y, si paga, el paso 3 le da
  --    el número libre más bajo. (Aquí `p_at` es el fin de la prueba, no el momento del evento: se mira con now().)
  if p_to = 'reserved' then
    if v_found and v_seat.status = 'hold' and academy.seat_live(v_seat.status, v_seat.hold_until)
       and not exists (select 1 from academy.seats s where s.seat_no = v_seat.seat_no and s.user_id <> p_user
                         and academy.seat_live(s.status, s.hold_until)) then
      update academy.seats set status = 'reserved', subscription_id = p_subscription, trial_end = p_at,
             updated_at = now() where user_id = p_user;
      return 'ok';
    end if;
    if not v_found then return 'no_seat'; end if;
    return 'refused_' || v_seat.status || '_to_reserved';
  end if;

  -- 3. Primer pago (confirmed). La plaza propia se considera viva en el MOMENTO DEL PAGO (p_at = paid_at): un cobro hecho
  --    dentro de la retención y procesado tarde (reintento de Stripe) conserva su número si nadie más lo tiene.
  if p_to = 'confirmed' then
    if v_found and v_seat.status in ('confirmed', 'lost', 'previo') then return 'refused_' || v_seat.status || '_to_confirmed'; end if;
    if v_found and v_seat.status = 'reserved' and v_seat.subscription_id is distinct from p_subscription then
      return 'refused_reserved_to_confirmed';
    end if;
    -- Conserva SU número solo si su plaza está viva (reserved, o invited/hold sin caducar) y nadie más lo tiene. Una
    -- invitación que nunca aceptó (invited) solo vale con la promoción activa; quien la aceptó (hold, reserved) conserva lo suyo.
    if v_found and v_seat.seat_no is not null
       and (v_seat.status = 'reserved' or (v_seat.status in ('invited', 'hold') and v_seat.hold_until > coalesce(p_at, now())))
       and (v_seat.status <> 'invited' or coalesce((select state from academy.promotions where id = 'aurix-founders'), '') = 'active')
       and (v_seat.status <> 'invited' or not academy.founder_excluded(p_user))
       and not exists (select 1 from academy.seats s where s.seat_no = v_seat.seat_no and s.user_id <> p_user
                         and academy.seat_live(s.status, s.hold_until)) then
      update academy.seats set status = 'confirmed', subscription_id = p_subscription, first_payment_at = p_at,
             hold_until = null, reason = null, updated_at = now() where user_id = p_user;
      return 'ok';
    end if;
    -- Si no, el número libre más bajo de la tanda abierta (bloqueada en el paso 1). Solo en ESTA vía nueva se excluye a
    -- las cuentas internas y a las cortesías vigentes («las cortesías no cuentan»); quien ya aceptó la oferta (su plaza
    -- viva, arriba) sigue exactamente como hoy en producción.
    if academy.founder_excluded(p_user) then return 'excluded'; end if;
    if coalesce((select state from academy.promotions where id = 'aurix-founders'), '') <> 'active' then return 'closed'; end if;
    if v_tanda is null then return 'closed'; end if;
    v_no := academy.lowest_free_seat(v_cap);
    if v_no is null then return 'full'; end if;
    insert into academy.seats (user_id, tanda, status, subscription_id, first_payment_at, seat_no, reason)
    values (p_user, v_tanda, 'confirmed', p_subscription, p_at, v_no, null)
    on conflict (user_id) do update set tanda = excluded.tanda, status = 'confirmed', subscription_id = excluded.subscription_id,
           first_payment_at = excluded.first_payment_at, seat_no = excluded.seat_no, hold_until = null,
           reason = null, updated_at = now();
    return 'ok';
  end if;

  -- 4. Bajas: idénticas a academy_founders_1.sql.
  if not v_found then return 'no_seat'; end if;
  if p_to = 'released' and v_seat.status in ('hold','reserved') then
    update academy.seats set status = 'released', reason = p_reason, updated_at = now() where user_id = p_user;
  elsif p_to = 'lost' and v_seat.status = 'confirmed' then
    update academy.seats set status = 'lost', reason = p_reason, updated_at = now() where user_id = p_user;
  else
    return 'refused_' || v_seat.status || '_to_' || p_to;
  end if;
  return 'ok';
end $$;
revoke all on function academy.founder_transition(uuid, text, text, timestamptz, text) from public, anon, authenticated;

commit;
