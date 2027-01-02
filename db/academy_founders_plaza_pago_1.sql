-- ============================================================================
-- FOUNDERS · PLAZA AL PRIMER PAGO (plaza para todo el que pague Premium)
-- ----------------------------------------------------------------------------
-- PREPARADA, NO APLICADA. La aplica Ingeniería con OK de Rubén (vía el Jefe). Reversión:
-- db/academy_founders_plaza_pago_1_rollback.sql (devuelve la función de academy_founders_1.sql, idéntica a producción).
-- Decisión de Rubén (01-01 y 02-01): «todo el que pague la suscripción va a … ser founder»; «en cuanto alguien paga,
-- ya debe ser así». Hasta hoy la plaza solo llegaba por la oferta (hold → reserved → confirmed).
--
-- ÚNICO cambio: academy.founder_transition acepta `confirmed` (primer pago > 0, lo llama el webhook) de quien NO
-- tiene plaza viva, y le da el número libre más bajo de la tanda abierta. Todo lo demás, igual:
--   · hold → reserved → confirmed, released y lost: exactamente como en academy_founders_1.sql;
--   · `reserved` (alta con prueba) sin plaza sigue SIN dar plaza: la prueba no es un pago;
--   · `lost` (ex fundador) y `previo` siguen rechazados;
--   · promoción no activa ⇒ 'closed'; tanda llena ⇒ 'full' (sin plaza inventada, sin pasar de la capacidad).
-- `reason` queda vacío: la tabla solo admite ahí los motivos de PÉRDIDA de plaza (trial_canceled, unpaid…).
-- La tanda abierta se bloquea (for update), igual que founder_hold, para que dos pagos a la vez no cojan el mismo número.
-- Sin datos que tocar: hoy no hay ningún pago real en billing_payments (comprobado el 02-01).
-- Probada en PostgreSQL real: scripts/mkt/pg/academy-plaza-pago-pg-test.mjs
-- ============================================================================
begin;

create or replace function academy.founder_transition(p_user uuid, p_to text, p_subscription text,
                                                      p_at timestamptz, p_reason text default null)
returns text
language plpgsql volatile security definer set search_path = academy, pg_temp as $$
declare v_seat academy.seats%rowtype; v_found boolean; v_tanda int; v_cap int; v_no int;
begin
  select * into v_seat from academy.seats where user_id = p_user for update;
  v_found := found;

  -- PLAZA AL PRIMER PAGO: quien paga sin plaza viva (sin fila, o con una plaza que ya no está viva y no es de ex
  -- fundador) recibe el número libre más bajo de la tanda abierta. Quien tiene su plaza viva (invited/hold) la
  -- confirma con SU número.
  if p_to = 'confirmed' and (not v_found or v_seat.status in ('invited', 'hold', 'released', 'expired')) then
    if v_found and v_seat.status in ('invited', 'hold') and academy.seat_live(v_seat.status, v_seat.hold_until)
       and v_seat.seat_no is not null then
      update academy.seats set status = 'confirmed', subscription_id = p_subscription, first_payment_at = p_at,
             hold_until = null, reason = null, updated_at = now() where user_id = p_user;
      return 'ok';
    end if;
    if coalesce((select state from academy.promotions where id = 'aurix-founders'), '') <> 'active' then return 'closed'; end if;
    select tanda, capacity into v_tanda, v_cap from academy.cohorts
     where opened_at is not null order by tanda desc limit 1 for update;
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

  -- A PARTIR DE AQUÍ, IDÉNTICO A academy_founders_1.sql.
  if not v_found then return 'no_seat'; end if;
  if p_to = 'reserved' and v_seat.status = 'hold' then
    update academy.seats set status = 'reserved', subscription_id = p_subscription, trial_end = p_at,
           updated_at = now() where user_id = p_user;
  elsif p_to = 'confirmed' and v_seat.status = 'reserved' and v_seat.subscription_id = p_subscription then
    update academy.seats set status = 'confirmed', first_payment_at = p_at, updated_at = now() where user_id = p_user;
  elsif p_to = 'released' and v_seat.status in ('hold','reserved') then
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
