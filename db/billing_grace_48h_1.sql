-- ============================================================================
-- billing_grace_48h_1 · margen de 48 h tras un cobro fallido (decisión de Rubén)
-- ============================================================================
-- PROPUESTA · NO APLICADA. Aplicar primero en staging; en producción sólo con el
-- OK expreso de Rubén. Rollback: db/billing_grace_48h_1_rollback.sql.
--
-- Hoy un past_due quita Premium al instante. Con esta migración:
--   1. public.subscriptions.past_due_since guarda cuándo empezó el impago
--      (hora del evento de Stripe, nunca futura) y se borra al salir de past_due.
--      Lo mantiene un trigger: aurix_billing_apply_event NO se toca.
--   2. aurix_entitlements() concede Premium mientras past_due_since + 48 h > now()
--      y publica subscription_status = 'past_due' (la app enseña el aviso).
--   3. Los reintentos de Stripe deben acabar en ~48 h y cancelar después
--      (configuración de Rubén en Stripe); si Stripe tardara más, Aurix corta a las 48 h igual.
-- ============================================================================
begin;

alter table public.subscriptions
  add column if not exists past_due_since timestamptz;

create or replace function public.aurix_subscriptions_past_due_stamp()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $t$
begin
  if new.status = 'past_due' then
    if tg_op = 'INSERT' or old.status is distinct from 'past_due' then
      new.past_due_since := least(coalesce(new.last_event_at, now()), now());
    else
      -- Un segundo fallo NO reinicia el margen. Y una fila que ya estaba en past_due
      -- al aplicar (null) sigue en null: nadie gana un margen retroactivo.
      new.past_due_since := old.past_due_since;
    end if;
  else
    new.past_due_since := null;
  end if;
  return new;
end;
$t$;

revoke all on function public.aurix_subscriptions_past_due_stamp() from public, anon, authenticated;

drop trigger if exists aurix_subscriptions_past_due_stamp on public.subscriptions;
create trigger aurix_subscriptions_past_due_stamp
  before insert or update of status on public.subscriptions
  for each row execute function public.aurix_subscriptions_past_due_stamp();

-- Filas que YA están en past_due al aplicar: sin fecha fiable ⇒ se quedan en null ⇒ Free,
-- exactamente como hoy. Ninguna gana un margen retroactivo inventado.

create or replace function public.aurix_entitlements()
returns table (
  plan                text,          -- effective COMMERCIAL plan: free | premium
  subscription_status text,          -- sanitized: none | <known status> | unrecognized
  features            jsonb,         -- feature_key -> boolean. Every canonical key, always present.
  feature_sources     jsonb,         -- feature_key -> plan | override | default   (answers "why")
  source              text,          -- how PLAN was decided: subscription | default
  valid_until         timestamptz    -- when the premium entitlement lapses. null = no bound / not premium
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid        uuid := auth.uid();
  v_sub        public.subscriptions;
  v_plan       text    := 'free';
  v_status     text    := 'none';
  v_source     text    := 'default';
  v_until      timestamptz := null;
  v_features   jsonb   := '{}'::jsonb;
  v_sources    jsonb   := '{}'::jsonb;
  v_key        text;
  v_allowed    boolean;
  v_star       boolean;
  v_star_found boolean := false;
  r            record;
begin
  -- ── 1. canonical subscription ─────────────────────────────────────────────
  -- No session ⇒ no uid ⇒ no row ⇒ Free. Never an error, never Premium.
  if v_uid is not null then
    select * into v_sub from public.subscriptions s where s.user_id = v_uid;
  end if;

  if v_sub.user_id is not null then
    -- Sanitize the status BEFORE trusting it. The CHECK constraints in B1 make
    -- an unknown value unreachable today; this function still refuses to assume
    -- that, because fail-closed that depends on a constraint elsewhere is not
    -- fail-closed.
    if v_sub.status not in ('active','trialing','past_due','canceled','expired') then
      v_status := 'unrecognized';
    elsif v_sub.plan <> 'premium' then
      -- CUALIFICADO POR PLAN. B1 crea filas con `plan default 'free', status
      -- default 'active'`, así que publicar 'active' sobre una fila free diría
      -- "tiene una suscripción activa" justo cuando no la tiene — lo contrario de
      -- la verdad, y en la superficie que DECIDE. Sin plan premium no hay
      -- suscripción comercial en vigor: 'none'.
      -- El status crudo no se pierde: sigue disponible en aurix_commercial_state()
      -- de B1, que es donde vive el hecho comercial (lo necesitará B3 para un
      -- "tu plan se canceló"). Aquí se publica la DECISIÓN, no el historial.
      v_status := 'none';
    else
      v_status := v_sub.status;
    end if;

    -- A premium entitlement is valid only when ALL of these hold. Note the
    -- explicit plan whitelist: an unrecognised plan value is not premium.
    -- GRACIA DE 48 h (billing_grace_48h_1). Un cobro de renovación fallido deja la
    -- fila en past_due; durante 48 h desde el PRIMER fallo se mantiene Premium y se
    -- publica subscription_status = 'past_due' para que la app avise. Pasado ese
    -- margen, o sin fecha de inicio fiable, vuelve a Free (fail-closed).
    if v_sub.plan = 'premium'
       and v_status = 'past_due'
       and v_sub.billing_interval is distinct from 'lifetime'
       and v_sub.past_due_since is not null
       and v_sub.past_due_since <= now()
       and v_sub.past_due_since + interval '48 hours' > now()
    then
      v_plan   := 'premium';
      v_source := 'subscription';
      v_until  := v_sub.past_due_since + interval '48 hours';
    end if;

    if v_sub.plan = 'premium'
       and v_status in ('active','trialing')
       -- Either it is a declared lifetime purchase, or the paid period is still
       -- running. `is not distinct from` because billing_interval is nullable and
       -- a NULL comparison must be false here, not unknown — the same 3VL trap
       -- that B1's premium_bound constraint had to close.
       and (v_sub.billing_interval is not distinct from 'lifetime'
            or (v_sub.current_period_end is not null and v_sub.current_period_end > now()))
       -- A row still marked `trialing` after its trial_end is STALE state: the
       -- provider has not told us what happened. Fail-closed ⇒ not premium. This
       -- deliberately prefers "a late webhook briefly degrades access" over
       -- "an unfinished trial grants Premium indefinitely".
       and (v_status <> 'trialing'
            or (v_sub.trial_end is not null and v_sub.trial_end > now()))
    then
      v_plan    := 'premium';
      v_source  := 'subscription';

      -- Lifetime has no bound. Otherwise publish the EARLIEST applicable bound,
      -- so validUntil never over-promises.
      if v_sub.billing_interval is not distinct from 'lifetime' then
        v_until := null;
      elsif v_status = 'trialing' then
        v_until := least(v_sub.trial_end, v_sub.current_period_end);
      else
        v_until := v_sub.current_period_end;
      end if;
    end if;
  end if;

  -- ── 2. plan feature matrix ────────────────────────────────────────────────
  -- The canonical key set comes from plan_features itself, so adding a
  -- capability in B5 flows through with no change here. An empty or unreadable
  -- catalogue yields an empty map, i.e. everything denied.
  for r in
    select distinct pf.feature_key as k from public.plan_features pf
  loop
    v_key := r.k;
    select pf.allowed into v_allowed
      from public.plan_features pf
     where pf.plan = v_plan and pf.feature_key = v_key;
    v_allowed := coalesce(v_allowed, false);          -- absence = denied
    v_features := v_features || jsonb_build_object(v_key, v_allowed);
    v_sources  := v_sources  || jsonb_build_object(v_key, case when v_allowed then 'plan' else 'default' end);
  end loop;

  -- ── 3. applicable overrides: GLOBAL first, then the specific key ──────────
  if v_uid is not null then
    -- 3a. the global '*' grant/denial, if one is in force right now.
    select eo.allowed into v_star
      from public.entitlement_overrides eo
     where eo.user_id = v_uid
       and eo.feature_key = '*'
       and eo.starts_at <= now()
       and (eo.expires_at is null or eo.expires_at > now());
    v_star_found := found;

    -- A GLOBAL DENIAL IS ABSOLUTE, and that is a decision, not an accident.
    -- Specificity-wins was the first version and it broke the only use case the
    -- global denial exists for: support cutting off abuse. A stale per-feature
    -- grant from an old QA session (`intelligence.full`, true, no expiry) would
    -- survive `('*', false, 'support')` and the kill switch would silently not
    -- kill. So a live '*' deny short-circuits: everything denied, per-feature
    -- overrides not even consulted.
    if v_star_found and v_star is false then
      for r in select jsonb_object_keys(v_features) as k loop
        v_features := jsonb_set(v_features, array[r.k], to_jsonb(false));
        v_sources  := jsonb_set(v_sources,  array[r.k], to_jsonb('override'::text));
      end loop;

    else
      -- 3b. A global GRANT opens everything, and then the per-feature decisions
      -- refine it — here specificity DOES win, so '*' allow + a `workspace.loan`
      -- deny removes exactly that one feature. Keys absent from the catalogue are
      -- IGNORED: an override cannot invent a capability that no plan defines.
      if v_star_found and v_star is true then
        for r in select jsonb_object_keys(v_features) as k loop
          v_features := jsonb_set(v_features, array[r.k], to_jsonb(true));
          v_sources  := jsonb_set(v_sources,  array[r.k], to_jsonb('override'::text));
        end loop;
      end if;

      for r in
        select eo.feature_key as k, eo.allowed as a
          from public.entitlement_overrides eo
         where eo.user_id = v_uid
           and eo.feature_key <> '*'
           and eo.allowed is not null
           and eo.starts_at <= now()
           and (eo.expires_at is null or eo.expires_at > now())
      loop
        if v_features ? r.k then
          v_features := jsonb_set(v_features, array[r.k], to_jsonb(r.a));
          v_sources  := jsonb_set(v_sources,  array[r.k], to_jsonb('override'::text));
        end if;
      end loop;
    end if;
  end if;

  -- ── 4. sanitized effective result ─────────────────────────────────────────
  -- What is NOT here is the point: no provider_customer_id, no
  -- provider_subscription_id, no last_event_id, no price, no provider metadata.
  -- The client gets a decision and the reason for it, never the billing system.
  return query select v_plan, v_status, v_features, v_sources, v_source, v_until;
end;
$$;

revoke all     on function public.aurix_entitlements() from public, anon, authenticated;
grant  execute on function public.aurix_entitlements() to   authenticated;

commit;
