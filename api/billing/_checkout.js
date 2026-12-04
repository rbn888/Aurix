// POST /api/billing/checkout
// ============================================================================
// AURIX-MONETIZATION-M04 · the ONLY way a browser can start a real purchase.
// ----------------------------------------------------------------------------
// What this endpoint may do:  create/reuse the provider customer for the
//                             AUTHENTICATED user and open a Checkout Session.
// What it may never do:       state the outcome of a purchase. It writes nothing
//                             into `subscriptions` and it grants no entitlement.
//                             Premium appears only after Stripe calls the
//                             webhook, which is the only writer.
//
// Everything commercial is read from the DATABASE, never from the request:
//   · the USER comes from the Supabase access token, verified against
//     /auth/v1/user. The body cannot name a user.
//   · the PRICE comes from public.billing_prices for the requested interval.
//     The body cannot name a price, an amount or a currency — the worst a
//     tampered request can do is ask for 'month' instead of 'year'.
//   · the TRIAL comes from billing_prices.trial_days (0 = off). A trial is a
//     commercial decision and turning it on must not need a deploy.
//
// Zero dependencies, like every other function here: plain fetch against the
// Stripe REST API (form-encoded) and the Supabase REST API.
//
// Required env (Vercel):  STRIPE_SECRET_KEY, SUPABASE_URL,
//                         SUPABASE_SERVICE_ROLE_KEY
// Optional env:           SUPABASE_ANON_KEY, BILLING_ALLOWED_ORIGINS,
//                         BILLING_SUCCESS_URL, BILLING_CANCEL_URL
// Until STRIPE_SECRET_KEY exists this endpoint answers 503 `billing_unconfigured`
// and the paywall stays honest instead of half-working.

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ozcasyufbknnuemllwso.supabase.co';
const ANON_KEY     = process.env.SUPABASE_ANON_KEY || 'sb_publishable_wlZsjnPGXay9jsRqcXA08Q_bVhmI7sU';
const APP_ORIGIN   = 'https://app.aurixsystem.io';

const ALLOWED_ORIGINS = (process.env.BILLING_ALLOWED_ORIGINS ||
  APP_ORIGIN)   // M.06 — fuera el host histórico: billing sólo desde el dominio canónico
  .split(',').map(s => s.trim()).filter(Boolean);

const PROVIDER = 'stripe';
const PLAN     = 'premium';
// Se fija la versión de API de NUESTRAS llamadas. La del payload del webhook la
// fija el endpoint en el dashboard y no se puede imponer desde aquí, por eso el
// webhook lee el periodo de las dos formas posibles (ver su cabecera).
const STRIPE_API_VERSION = process.env.STRIPE_API_VERSION || '2024-06-20';
const INTERVALS = ['month', 'year'];

// `provider_error` era OPACO: las dos llamadas a Stripe —crear customer y crear
// sesión— devolvían el mismo cuerpo, así que un rechazo del proveedor obligaba a
// leer los logs de la plataforma para saber cuál de las dos había fallado y por
// qué. Se publican SOLO los identificadores públicos del error de Stripe (`at`,
// su status HTTP y su `code`/`type`, p. ej. `resource_missing` o
// `invalid_api_key`): ni claves, ni mensajes con datos de cuenta, ni el objeto
// del proveedor. El endpoint sigue exigiendo JWT válido y origen permitido, y el
// cliente sigue pintando el mismo aviso genérico — esto es para diagnosticar.
function providerError(at, status, payload) {
  const e = (payload && payload.error) || null;
  return { ok: false, error: 'provider_error', at,
           stripe_status: Number(status) || 0,
           stripe_code: String((e && (e.code || e.type)) || '').slice(0, 64) };
}
function isAllowedOrigin(o) {
  return !!o && (ALLOWED_ORIGINS.includes(o) || /^http:\/\/localhost(:\d+)?$/.test(o));
}
function corsOrigin(req) {
  const o = (req && req.headers && req.headers.origin) || '';
  return isAllowedOrigin(o) ? o : ALLOWED_ORIGINS[0];
}
// Stripe's API is form-encoded, including nested keys (a[b][c]=v).
function form(obj, prefix, out) {
  const p = new URLSearchParams(out || '');
  const walk = (o, pre) => {
    Object.keys(o).forEach(k => {
      const v = o[k];
      if (v === undefined || v === null) return;
      const key = pre ? `${pre}[${k}]` : k;
      if (typeof v === 'object' && !Array.isArray(v)) walk(v, key);
      else if (Array.isArray(v)) v.forEach((it, i) => {
        if (typeof it === 'object') walk(it, `${key}[${i}]`);
        else p.append(`${key}[${i}]`, String(it));
      });
      else p.append(key, String(v));
    });
  };
  walk(obj, prefix || '');
  return p.toString();
}

// ════════════════════════════════════════════════════════════════════════════
// v882 · UNA PRUEBA POR CUENTA — la MISMA regla para el checkout y para lo que la app promete
// ════════════════════════════════════════════════════════════════════════════
// Vive aquí y la importa `_trial.js` (que le dice a la app si puede ofrecerla); `_checkout.js` la aplica. Si las dos decisiones vivieran en
// sitios distintos, la oferta podría prometer «30 días gratis» a quien el checkout cobra hoy.
//
// Elegible = la cuenta NUNCA tuvo suscripción: ni en nuestra tabla (una fila con suscripción del proveedor o
// con `trial_end`) ni en el proveedor (`status=all` incluye canceladas, incomplete_expired y terminadas).
// Sin customer en el proveedor sólo cuenta la tabla. Un customer que el proveedor ya no tiene (404) no tiene
// historia que mirar allí. Cualquier otro fallo LANZA: quien llama decide (fail closed).
export async function trialEligibility({ sb, stripeGet, userId, customerId }) {
  const rDb = await sb(`/subscriptions?user_id=eq.${userId}&select=trial_end,provider_subscription_id`);
  const dbRows = rDb.ok ? await rDb.json().catch(() => null) : null;
  if (!Array.isArray(dbRows)) throw new Error(`db ${rDb.status}`);
  if (dbRows.some(x => x && (x.trial_end || x.provider_subscription_id))) return false;
  if (!customerId) return true;
  const rSt = await stripeGet(`/subscriptions?customer=${encodeURIComponent(customerId)}&status=all&limit=1`);
  if (rSt.status === 404) return true;
  const jSt = await rSt.json().catch(() => null);
  if (!rSt.ok || !jSt || !Array.isArray(jSt.data)) throw new Error(`stripe ${rSt.status}`);
  return jSt.data.length === 0;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', corsOrigin(req));
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method_not_allowed' });

  const origin = (req.headers && req.headers.origin) || '';
  if (!isAllowedOrigin(origin)) return res.status(403).json({ ok: false, error: 'forbidden_origin' });

  // `.trim()` porque una clave pegada en el panel de la plataforma arrastra
  // espacios o un salto de línea con una facilidad incómoda, y Stripe la
  // rechazaría sin decir que el problema era invisible.
  const STRIPE_KEY  = String(process.env.STRIPE_SECRET_KEY || '').trim();
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  // FAIL CLOSED AND SAY SO. A missing secret must not degrade into a broken
  // checkout that looks like a payment problem.
  // Una PUBLISHABLE key (`pk_…`) en esta variable no es una configuración
  // válida: Stripe la rechaza con 403 `secret_key_required` DESPUÉS de la
  // llamada, y eso llega al usuario como "no hemos podido abrir el pago", que
  // culpa al pago de un error de configuración. Se declara aquí, antes de
  // hablar con el proveedor. `sk_` y `rk_` (restringida) sí son válidas.
  if (!STRIPE_KEY || !SERVICE_KEY || /^pk_/.test(STRIPE_KEY)) {
    return res.status(503).json({ ok: false, error: 'billing_unconfigured' });
  }

  // ── 1 · WHO. The token decides; the body never does. ──────────────────────
  const auth = (req.headers && req.headers.authorization) || '';
  const token = /^Bearer\s+(.+)$/i.test(auth) ? auth.replace(/^Bearer\s+/i, '').trim() : '';
  if (!token || token.length < 20) return res.status(401).json({ ok: false, error: 'unauthenticated' });

  let user = null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
    });
    if (r.ok) user = await r.json().catch(() => null);
  } catch (_) { user = null; }
  if (!user || !user.id) return res.status(401).json({ ok: false, error: 'unauthenticated' });

  const body = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) ? req.body : {};
  const interval = INTERVALS.includes(String(body.interval)) ? String(body.interval) : 'year';

  const sb = (path, opts = {}) => fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...opts,
    headers: {
      apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json', ...(opts.headers || {}),
    },
  });

  // ── 2 · WHAT. The price of record, from the catalogue. ────────────────────
  let price = null;
  try {
    const r = await sb(`/billing_prices?provider=eq.${PROVIDER}&plan=eq.${PLAN}` +
      `&billing_interval=eq.${interval}&active=is.true` +
      `&select=provider_price_id,amount_cents,currency,trial_days,billing_interval`);
    if (r.ok) { const rows = await r.json().catch(() => []); price = Array.isArray(rows) ? rows[0] : null; }
  } catch (_) { price = null; }
  // No mapped price ⇒ nothing to sell. This is the state before the founder
  // creates the Stripe products, and it must not become a broken session.
  if (!price || !price.provider_price_id) {
    return res.status(503).json({ ok: false, error: 'price_unavailable' });
  }

  // Los dos clientes del proveedor se declaran ANTES del bloque 3 porque la
  // comprobación de mapeo obsoleto (3a) ya necesita leer del proveedor.
  const stripe = (path, payload, idem) => fetch(`https://api.stripe.com/v1${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${STRIPE_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // Versión FIJADA: la forma de las respuestas que consumimos no puede cambiar
      // bajo nuestros pies cuando Stripe actualice el default de la cuenta.
      'Stripe-Version': STRIPE_API_VERSION,
      ...(idem ? { 'Idempotency-Key': idem } : {}),
    },
    body: form(payload),
  });
  const stripeGet = (path) => fetch(`https://api.stripe.com/v1${path}`, {
    headers: { Authorization: `Bearer ${STRIPE_KEY}`, 'Stripe-Version': STRIPE_API_VERSION },
  });

  // ── 2b · LO QUE SE MUESTRA ES LO QUE SE COBRA, O NO SE COBRA ─────────────
  // Hasta aquí el catálogo propio decidía DOS cosas que nadie contrastaba entre
  // sí: el importe que el paywall PINTA (`amount_cents`) y el precio que Stripe
  // COBRA (`provider_price_id`). Son dos columnas de la misma fila y nada las
  // ataba: basta con cambiar el importe y olvidar el id —o al revés, reapuntar
  // el id a otro precio— para que la pantalla diga 69,99 € y el cargo sea otro.
  // No es hipotético: este SPEC cambia el precio anual y los dos valores viajan
  // por caminos distintos (una migración de BD y un precio creado en Stripe).
  //
  // Así que antes de abrir una sesión se lee el precio EN EL PROVEEDOR y se
  // contrasta importe, divisa, recurrencia, que esté activo y que su modo
  // coincida con la clave. Cualquier discrepancia FALLA CERRADO: no se crea
  // sesión, no se cobra, y el motivo queda en el log del servidor. Cobrar de más
  // es peor que no cobrar, y cobrar algo distinto de lo anunciado no es una
  // incidencia técnica.
  //
  // Coste: un GET de sólo lectura por intento de compra. Es el precio de no
  // tener que confiar en que dos sistemas se hayan actualizado a la vez.
  {
    const wantCents = Number(price.amount_cents);
    const wantCur   = String(price.currency || '').toLowerCase();
    let sp = null, spStatus = 0;
    try {
      const r = await stripeGet('/prices/' + encodeURIComponent(price.provider_price_id));
      spStatus = r.status;
      sp = await r.json().catch(() => null);
      if (!r.ok || !sp || !sp.id) sp = null;
    } catch (_) { sp = null; }
    // No poder comprobarlo NO es poder cobrarlo: sin lectura del proveedor no se
    // abre la sesión. Es el mismo criterio que el guard anti-doble-cargo.
    if (!sp) {
      console.error('[billing/checkout] price verify unreadable', interval, spStatus);
      return res.status(503).json({ ok: false, error: 'price_verification_unavailable' });
    }
    const rec = sp.recurring || {};
    const mismatch = [];
    if (Number(sp.unit_amount) !== wantCents) mismatch.push('amount');
    if (String(sp.currency || '').toLowerCase() !== wantCur) mismatch.push('currency');
    if (rec.interval !== interval || (Number(rec.interval_count) || 1) !== 1) mismatch.push('recurrence');
    if (sp.active !== true) mismatch.push('inactive');
    // Un precio de TEST con una clave LIVE (o al revés) no es un desajuste de
    // importe, es un desajuste de ENTORNO, y la mezcla de entornos es justo lo
    // que el cutover tiene que impedir.
    if (sp.livemode !== /^(sk|rk)_live_/.test(STRIPE_KEY)) mismatch.push('mode');
    if (mismatch.length) {
      console.error('[billing/checkout] price mismatch', interval, mismatch.join(','),
        'db=' + wantCents + wantCur, 'stripe=' + sp.unit_amount + String(sp.currency || ''));
      return res.status(409).json({ ok: false, error: 'price_mismatch', fields: mismatch });
    }
  }

  // ── 3 · CUSTOMER. Reuse before create, and link server-side. ─────────────
  let customerId = null;
  try {
    const r = await sb(`/billing_customers?provider=eq.${PROVIDER}&user_id=eq.${user.id}` +
      `&select=provider_customer_id`);
    if (r.ok) { const rows = await r.json().catch(() => []); customerId = (rows[0] || {}).provider_customer_id || null; }
  } catch (_) { customerId = null; }

  // ── 3a · ¿EXISTE ESE CLIENTE EN ESTE MODO? EL DEFECTO DEL CUTOVER ────────
  // Un `cus_…` de TEST no existe para una clave LIVE: Stripe responde
  // `resource_missing`. Sin esta comprobación, la llamada que de verdad lo
  // descubría era el guard anti-doble-cargo de 3b, que falla CERRADO y devuelve
  // 503 `check_failed` — correcto para un fallo de red, y catastrófico aquí:
  // TODA cuenta con mapeo de TEST (las de QA y la del founder, que son
  // exactamente las que harán la primera compra real) quedaría sin poder
  // comprar, con un error que además parece un problema de pago.
  //
  // Un cliente que NO EXISTE no puede tener suscripciones, así que aquí no hay
  // riesgo de doble cargo que proteger: el mapeo está obsoleto y lo correcto es
  // retirarlo y crear uno nuevo por el MISMO camino de siempre (3b más abajo).
  // Se distingue con cuidado de un fallo de transporte: sólo un 404 del
  // proveedor —o un cliente marcado `deleted`— invalida el mapeo. Cualquier otra
  // cosa lo deja intacto y deja que 3b decida.
  if (customerId) {
    let stale = false;
    try {
      const r = await stripeGet(`/customers/${encodeURIComponent(customerId)}`);
      if (r.status === 404) stale = true;
      else if (r.ok) { const c = await r.json().catch(() => null); if (c && c.deleted === true) stale = true; }
    } catch (_) { /* transporte: no se toca el mapeo */ }
    if (stale) {
      // `aurix_billing_link_customer` devuelve el handle EXISTENTE y nunca
      // re-apunta —es su guard contra la fuga entre usuarios—, así que la única
      // forma de recolocar el mapeo es retirar la fila de ESTE usuario. El
      // borrado está acotado por `provider` y `user_id`: no puede alcanzar la
      // fila de nadie más, y el guard de conflicto sigue intacto para el enlace.
      try {
        const d = await sb(`/billing_customers?provider=eq.${PROVIDER}&user_id=eq.${user.id}`, { method: 'DELETE' });
        if (!d.ok) {
          console.error('[billing/checkout] stale customer unlink failed', d.status);
          return res.status(503).json({ ok: false, error: 'check_failed' });
        }
      } catch (e) {
        console.error('[billing/checkout] stale customer unlink error', (e && e.message) || e);
        return res.status(503).json({ ok: false, error: 'check_failed' });
      }
      console.error('[billing/checkout] stale customer mapping replaced');
      customerId = null;
    }
  }

  if (!customerId) {
    try {
      // The idempotency key is derived from the user, so a double click cannot
      // create two customers (and therefore cannot create two subscriptions).
      const r = await stripe('/customers', {
        email: user.email || undefined,
        metadata: { aurix_user_id: user.id },
      }, `aurix_cust_${user.id}`);
      const c = await r.json().catch(() => null);
      if (!r.ok || !c || !c.id) {
        console.error('[billing/checkout] customer create failed', r.status);
        return res.status(502).json(providerError('customer', r.status, c));
      }
      customerId = c.id;
    } catch (e) {
      console.error('[billing/checkout] customer error', (e && e.message) || e);
      return res.status(502).json({ ok: false, error: 'provider_error' });
    }
    // Linking is a DB decision: it refuses to re-point a customer that already
    // belongs to another user instead of silently overwriting the mapping.
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/aurix_billing_link_customer`, {
        method: 'POST',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_user_id: user.id, p_provider: PROVIDER, p_customer_id: customerId }),
      });
      if (!r.ok) {
        console.error('[billing/checkout] link failed', r.status);
        return res.status(409).json({ ok: false, error: 'customer_conflict' });
      }
    } catch (e) {
      console.error('[billing/checkout] link error', (e && e.message) || e);
      return res.status(502).json({ ok: false, error: 'link_failed' });
    }
  }

  // ── 3b · UNA SUSCRIPCIÓN, NO DOS. El guard contra el doble cargo. ────────
  // Un customer de Stripe admite N suscripciones, y `subscriptions` es UNA FILA
  // POR USUARIO: si el usuario acaba con dos vivas, la segunda no "gana", sino que
  // el estado depende de qué evento llegó último. El caso real es incómodo y
  // probable: paga, el webhook tarda unos segundos, la app todavía dice Free, el
  // usuario vuelve al paywall y paga OTRA VEZ. Y después, al cancelar la
  // duplicada, el `deleted` de esa le quitaba el acceso que sí está pagando.
  //
  // Se comprueban las DOS fuentes, y en este orden:
  //   · nuestra propia fila (rápido, y ya cubre el caso normal);
  //   · el proveedor (imprescindible: es la que ve la suscripción que acaba de
  //     crearse y cuyo webhook aún no ha llegado — exactamente la carrera).
  // Si ya hay una viva se responde 409 `already_subscribed`, y el cliente manda al
  // portal en vez de crear otra sesión.
  // `incomplete` NO entra en esta lista, y es una exclusión deliberada: significa
  // que la suscripción se creó pero el primer pago NUNCA se cobró (típicamente un
  // 3DS abandonado o fallido, el modo de fallo más común de un checkout en EUR).
  // Bloquear ahí no evita ningún doble cargo —no hubo cargo— y en cambio dejaba al
  // usuario en un callejón sin salida: el paywall le ofrecía comprar, el checkout
  // le respondía 409, y el portal tampoco estaba disponible porque su fila queda en
  // plan free. Hasta que Stripe expira el `incomplete` (~23 h). Reintentar es
  // exactamente lo que debe poder hacer.
  const liveStatuses = ['active', 'trialing', 'past_due', 'unpaid'];
  try {
    const r = await sb(`/subscriptions?user_id=eq.${user.id}&select=plan,status,billing_interval,current_period_end,trial_end`);
    if (r.ok) {
      const rows = await r.json().catch(() => []);
      const row = Array.isArray(rows) ? rows[0] : null;
      // VIGENTE, con la MISMA condición que aurix_entitlements(). Una fila 'active'
      // cuyo periodo ya venció —p. ej. una suscripción de TEST que dejó de recibir
      // eventos tras el cutover— no es una suscripción que proteger: bloquear aquí
      // dejaba a un usuario Free sin poder comprar nunca. Si no es vigente, decide
      // el proveedor, abajo, que es quien ve lo que de verdad se está cobrando.
      const until = row && row.current_period_end ? Date.parse(row.current_period_end) : NaN;
      const trialUntil = row && row.trial_end ? Date.parse(row.trial_end) : NaN;
      const vigente = !!row && row.plan === 'premium' && ['active', 'trialing'].includes(row.status) &&
        (row.billing_interval === 'lifetime' || (Number.isFinite(until) && until > Date.now())) &&
        (row.status !== 'trialing' || (Number.isFinite(trialUntil) && trialUntil > Date.now()));
      if (vigente) {
        return res.status(409).json({ ok: false, error: 'already_subscribed' });
      }
    }
  } catch (_) { /* la comprobación del proveedor, abajo, es la que manda */ }
  try {
    const r = await stripeGet(`/subscriptions?customer=${encodeURIComponent(customerId)}&limit=10`);
    const j = await r.json().catch(() => null);
    if (r.ok && j && Array.isArray(j.data) &&
        j.data.some(su => su && liveStatuses.includes(String(su.status)))) {
      // Una renovación fallida (past_due / unpaid) NO es "ya tienes Premium" ni "tu
      // pago se está confirmando": es una tarjeta que actualizar en el portal. Sigue
      // siendo 409 —no se abre una segunda suscripción—, pero con su propio código
      // para que el cliente lleve al portal en vez de prometer una confirmación.
      const recovery = !j.data.some(su => su && ['active', 'trialing'].includes(String(su.status)));
      return res.status(409).json({ ok: false, error: recovery ? 'payment_recovery' : 'already_subscribed' });
    }
    if (!r.ok) {
      // FAIL CLOSED: si no se puede comprobar, no se abre una segunda sesión de
      // pago. Es preferible un "inténtalo de nuevo" a un doble cargo.
      console.error('[billing/checkout] subscription check failed', r.status);
      return res.status(503).json({ ok: false, error: 'check_failed' });
    }
  } catch (e) {
    console.error('[billing/checkout] subscription check error', (e && e.message) || e);
    return res.status(503).json({ ok: false, error: 'check_failed' });
  }

  // ── 3c · UNA SESIÓN DE PAGO ABIERTA, NO DOS. ──────────────────────────────
  // El guard 3b mira SUSCRIPCIONES, y una sesión de Checkout no crea la suscripción
  // hasta que se paga. Dos pestañas (o un doble clic) abrían dos sesiones válidas a
  // la vez y las dos se podían pagar: el webhook dejaba bien el ACCESO (la segunda
  // queda en `other_subscription`), pero el cliente pagaba dos veces. Antes de crear
  // una sesión se caducan las abiertas de este customer; si no se puede comprobar,
  // no se abre otra (fail closed, igual que 3b).
  const openSessions = async () => {
    const r = await stripeGet(`/checkout/sessions?customer=${encodeURIComponent(customerId)}&status=open&limit=100`);
    const j = await r.json().catch(() => null);
    // Más de 100 abiertas no es un estado que este código haya creado: no se adivina.
    if (!r.ok || !j || !Array.isArray(j.data) || j.has_more) throw new Error(`list ${r.status}`);
    return j.data.filter(s => s && s.id && s.status === 'open');
  };
  const expireSession = async (id) => {
    const r = await stripe(`/checkout/sessions/${encodeURIComponent(id)}/expire`, {});
    if (r.ok) return;
    // Un 400 puede ser "ya no estaba abierta" o cualquier otra negativa. No se presupone:
    // se lee su estado. Sólo `expired` deja seguir. `complete` significa que el usuario
    // ACABA DE PAGAR esa sesión: abrir otra sería invitar al segundo cargo. Cualquier otro
    // estado (sigue abierta, no se pudo leer) falla cerrado.
    if (r.status === 400) {
      const g = await stripeGet(`/checkout/sessions/${encodeURIComponent(id)}`);
      const gj = await g.json().catch(() => null);
      if (g.ok && gj && gj.status === 'expired') return;
      if (g.ok && gj && gj.status === 'complete') { const e = new Error('session complete'); e.complete = true; throw e; }
    }
    throw new Error(`expire ${r.status}`);
  };
  let seenOpen = [];
  try {
    seenOpen = await openSessions();
    for (const s of seenOpen) await expireSession(s.id);
  } catch (e) {
    if (e && e.complete) return res.status(409).json({ ok: false, error: 'already_subscribed' });
    console.error('[billing/checkout] open session check failed', (e && e.message) || e);
    return res.status(503).json({ ok: false, error: 'check_failed' });
  }

  // ── 4 · SESSION. The success URL proves nothing and is treated as such. ──
  const successUrl = (process.env.BILLING_SUCCESS_URL || `${APP_ORIGIN}/?billing=success`);
  const cancelUrl  = (process.env.BILLING_CANCEL_URL  || `${APP_ORIGIN}/?billing=cancelled`);
  let trialDays  = Number(price.trial_days) > 0 ? Math.floor(Number(price.trial_days)) : 0;
  // ── 4a · UNA PRUEBA POR CUENTA (decisión del founder, v882: 30 días, oferta de bienvenida). ──
  // El catálogo enciende la prueba para TODAS las sesiones; sin esta regla, quien cancela y vuelve
  // tendría otra. Sólo hay prueba si esta cuenta NUNCA tuvo suscripción: ni en nuestra tabla (una
  // fila con suscripción del proveedor o con `trial_end`) ni en el proveedor (cualquier estado,
  // canceladas incluidas). Si no se puede comprobar, no se abre la sesión (fail closed, como 3b/3c):
  // abrirla sin prueba cobraría hoy a quien esperaba 30 días gratis.
  if (trialDays) {
    try {
      if (!(await trialEligibility({ sb, stripeGet, userId: user.id, customerId }))) trialDays = 0;
    } catch (e) {
      console.error('[billing/checkout] trial eligibility check failed', (e && e.message) || e);
      return res.status(503).json({ ok: false, error: 'check_failed' });
    }
  }

  try {
    const payload = {
      mode: 'subscription',
      customer: customerId,
      client_reference_id: user.id,
      success_url: successUrl,
      cancel_url: cancelUrl,
      line_items: [{ price: price.provider_price_id, quantity: 1 }],
      // The webhook resolves the user from the customer mapping; this metadata is
      // for human forensics in the Stripe dashboard, not for authorisation.
      subscription_data: Object.assign(
        { metadata: { aurix_user_id: user.id } },
        trialDays ? { trial_period_days: trialDays } : {}
      ),
      // No coupons, no promotion codes: there is no discount product, and an open
      // promo field is a way to be charged an amount this catalogue never declared.
      allow_promotion_codes: false,
      locale: (String(body.locale) === 'es') ? 'es' : 'en',
      // Para la convergencia (3c): qué precio cobra esta sesión, sin expandir line_items.
      metadata: { aurix_user_id: user.id, aurix_price: price.provider_price_id },
    };
    // SEGUNDA CAPA, ATÓMICA EN EL PROVEEDOR. La clave de idempotencia depende de lo que
    // esta petición VIO (usuario, precio, idioma, minuto y las sesiones abiertas que
    // encontró): dos peticiones simultáneas que vieron lo mismo envían la MISMA clave y
    // Stripe devuelve una sola sesión, aunque la lista o la caducidad hubieran fallado
    // en silencio. Una petición posterior ve otro conjunto (o otro minuto) y crea la suya.
    const seenIds = seenOpen.map(x => x.id).sort().join(',');
    let h = 0x811c9dc5;                       // FNV-1a 32 bits: sólo para acortar la clave
    for (let i = 0; i < seenIds.length; i++) { h ^= seenIds.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    const idemKey = `aurix_cs_${user.id}_${price.provider_price_id}_${payload.locale}_${Math.floor(Date.now() / 60000)}_${h.toString(36)}`;
    let r = await stripe('/checkout/sessions', payload, idemKey);
    if (r.status === 409) {
      // La petición gemela sigue en vuelo con la misma clave: se espera y se pide la
      // respuesta que Stripe guardó para ella (la misma sesión).
      await new Promise(res => setTimeout(res, 800));
      r = await stripe('/checkout/sessions', payload, idemKey);
    }
    const s = await r.json().catch(() => null);
    if (!r.ok || !s || !s.url) {
      console.error('[billing/checkout] session failed', r.status, (s && s.error && s.error.code) || '');
      return res.status(502).json(providerError('session', r.status, s));
    }
    // CONVERGENCIA. Dos peticiones simultáneas pueden pasar 3c a la vez (ninguna ve
    // la sesión de la otra) y crear dos. Tras crear, se vuelve a mirar: sobrevive UNA
    // —la más reciente, desempate por id, el mismo criterio en las dos peticiones—,
    // las demás se caducan y las dos respuestas devuelven la misma URL. Si esta
    // relectura falla, la sesión recién creada sigue siendo válida: se devuelve.
    let url = s.url;
    try {
      const open = await openSessions();
      if (open.length > 1) {
        open.sort((a, b) => (Number(b.created) - Number(a.created)) || (a.id < b.id ? 1 : -1));
        const keep = open[0];
        try {
          for (const o of open.slice(1)) await expireSession(o.id);
        } catch (e) {
          if (!(e && e.complete)) throw e;
          // La sesión gemela se acaba de PAGAR: la recién creada no puede quedar abierta.
          try { await stripe(`/checkout/sessions/${encodeURIComponent(s.id)}/expire`, {}); } catch (_) {}
          return res.status(409).json({ ok: false, error: 'already_subscribed' });
        }
        if (keep.id !== s.id) {
          // Sobrevive la de la petición gemela. Si es del MISMO precio, es la misma
          // compra: se devuelve su URL. Si es de OTRO precio (mensual y anual a la vez),
          // nunca se manda a pagar un importe que el usuario no eligió: 409, sin URL.
          const samePrice = keep.metadata && keep.metadata.aurix_price === price.provider_price_id;
          if (!samePrice || !keep.url) return res.status(409).json({ ok: false, error: 'checkout_superseded' });
          url = keep.url;
        }
      }
    } catch (e) {
      console.error('[billing/checkout] post-create convergence skipped', (e && e.message) || e);
    }
    // Only the redirect URL leaves this function. No keys, no customer id, no
    // price object: the client has no use for them and every one of them is a leak.
    return res.status(200).json({ ok: true, url });
  } catch (e) {
    console.error('[billing/checkout] session error', (e && e.message) || e);
    return res.status(502).json({ ok: false, error: 'provider_error' });
  }
}
