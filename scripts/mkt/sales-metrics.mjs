// AUR-007 · Motor de referencia de las métricas de venta de Aurix · versión 2 (AUR-013).
//
// Definición EJECUTABLE de cada métrica, gemela de db/aur007_sales_report_readonly.sql: recibe las MISMAS
// tablas y devuelve las MISMAS filas (metrica, moneda, valor, denominador). scripts/mkt/pg/aur013-sales-pg-test.mjs
// ejecuta las dos sobre una base PostgreSQL real escrita por la función real del webhook y exige que coincidan.
// Función pura: no lee red ni base de datos. Las reglas (R1–R13) están descritas en el SQL.
//
// Entradas (filas de cada tabla, con los nombres de columna de la base):
//   users          { id }                                                (auth.users)
//   overrides      { user_id, reason }                                   (entitlement_overrides)
//   customers      { user_id, provider }                                 (billing_customers)
//   subscriptions  { user_id, provider, plan, status, trial_start, trial_end, created_at, provider_subscription_id }
//   payments       { invoice_id, user_id, subscription_id, payment_intent_id, amount_paid_cents, currency,
//                    billing_reason, paid_at, livemode, plan, provider, recorded_at }
//   refunds        { payment_intent_id, amount_refunded_cents, livemode, provider }
//   disputes       { payment_intent_id, status, currency, livemode, provider }
// Sesiones de Checkout: no viven en la base (R10) → checkoutSessions().
const DAY = 86400000;
const t = v => (v == null ? null : Date.parse(v));

export function salesMetrics({ now, users = [], overrides = [], customers = [], subscriptions = [], payments = [], refunds = [], disputes = [] }) {
  const nowMs = t(now);
  // UNIVERSO COMERCIAL v1
  const interna = new Set(overrides.filter(o => o.reason === 'founder' || o.reason === 'qa').map(o => o.user_id));
  const cortesia = new Set(overrides.filter(o => o.reason === 'comp' && !interna.has(o.user_id)).map(o => o.user_id));
  const comerciales = new Set(users.map(u => u.id).filter(id => !interna.has(id) && !cortesia.has(id)));
  const stripePay = payments.filter(p => p.provider === 'stripe');
  const desde = stripePay.length ? Math.min(...stripePay.map(p => t(p.recorded_at))) : null;
  const clase = p => p.livemode !== true ? 'prueba' : p.user_id == null ? 'sin_usuario' : interna.has(p.user_id) ? 'interna'
    : cortesia.has(p.user_id) ? 'cortesia' : (p.plan || '') !== 'premium' ? 'otro_plan' : p.amount_paid_cents <= 0 ? 'importe_cero'
    : p.payment_intent_id == null ? 'pendiente_conciliacion' : 'confirmado';
  const pay = stripePay.map(p => ({ ...p, clase: clase(p) }));
  const ord = (a, b) => t(a.paid_at) - t(b.paid_at) || (a.invoice_id < b.invoice_id ? -1 : a.invoice_id > b.invoice_id ? 1 : 0);
  const conf = pay.filter(p => p.clase === 'confirmado').sort(ord);
  const seenUser = new Map(), seenSub = new Map();
  for (const c of conf) {
    c.n_persona = (seenUser.get(c.user_id) || 0) + 1; seenUser.set(c.user_id, c.n_persona);
    c.n_sub = (seenSub.get(c.subscription_id) || 0) + 1; seenSub.set(c.subscription_id, c.n_sub);
    c.tipo = c.n_persona === 1 ? 'primer_cobro' : c.billing_reason === 'subscription_cycle' && c.subscription_id != null && c.n_sub > 1 ? 'renovacion'
      : c.billing_reason === 'subscription_update' ? 'cambio_de_plan' : 'otro_revisar';
  }
  const ref = new Map();
  for (const r of refunds) if (r.provider === 'stripe' && r.livemode === true) ref.set(r.payment_intent_id, Math.max(ref.get(r.payment_intent_id) || 0, r.amount_refunded_cents));
  const confPI = new Set(conf.map(c => c.payment_intent_id)), anyPI = new Set(pay.map(p => p.payment_intent_id).filter(x => x != null));
  const clientes = new Set(customers.filter(c => c.provider === 'stripe' && comerciales.has(c.user_id)).map(c => c.user_id));
  const trials = subscriptions.filter(s => s.provider === 'stripe' && s.trial_start && s.trial_end && comerciales.has(s.user_id));
  const madura = s => t(s.trial_end) + 3 * DAY <= nowMs;
  // R11 (AUR-015): A = la prueba concreta, con cobro de SU suscripción; B = la persona paga algo; C = otra suscripción.
  const inWin = (s, c) => c.user_id === s.user_id && t(c.paid_at) >= t(s.trial_start) && t(c.paid_at) <= t(s.trial_end) + 3 * DAY;
  const tc = trials.map(s => {
    const sub = s.provider_subscription_id ?? null;
    const convertida = sub != null && conf.some(c => inWin(s, c) && c.subscription_id === sub);
    const sinSub = conf.some(c => inWin(s, c) && c.subscription_id == null);
    return { m: madura(s), convertida,
      pendiente: madura(s) && !convertida && (sub == null || sinSub),
      otra: conf.some(c => inWin(s, c) && c.subscription_id != null && c.subscription_id !== sub),
      persona: conf.some(c => c.user_id === s.user_id && t(c.paid_at) >= t(s.trial_start)),
      reemb: sub != null && conf.some(c => inWin(s, c) && c.subscription_id === sub && (ref.get(c.payment_intent_id) || 0) >= c.amount_paid_cents) };
  });

  const rows = [];
  const add = (metrica, valor, denominador = null, moneda = null) => rows.push({ metrica, moneda, valor, denominador });
  const countBy = (arr, key) => arr.reduce((m, x) => m.set(key(x), (m.get(key(x)) || 0) + 1), new Map());
  add('personas_cliente_stripe', clientes.size);
  add('personas_cortesia', cortesia.size);
  add('personas_prueba_iniciada', trials.length);
  add('conversion_prueba_3d', tc.filter(x => x.m && !x.pendiente && x.convertida).length, tc.filter(x => x.m && !x.pendiente).length);
  add('pruebas_pendiente_conciliacion', tc.filter(x => x.pendiente).length);
  add('pruebas_convertidas_reembolsadas', tc.filter(x => x.m && x.convertida && x.reemb).length);
  add('conversion_persona_tras_prueba', tc.filter(x => x.m && x.persona).length, tc.filter(x => x.m).length);
  add('pruebas_con_compra_de_otra_suscripcion', tc.filter(x => x.m && !x.convertida && !x.pendiente && x.otra).length);
  add('pruebas_en_curso_o_margen', tc.filter(x => !x.m).length);
  add('personas_con_cobro_confirmado', new Set(conf.map(c => c.user_id)).size, clientes.size);
  add('suscripciones_con_cobro_confirmado', new Set(conf.map(c => c.subscription_id).filter(x => x != null)).size);
  add('cobros_confirmados', conf.length);
  for (const [k, n] of countBy(conf, c => c.tipo)) add('cobros_' + k, n);
  for (const [k, n] of countBy(pay.filter(p => p.clase !== 'confirmado'), p => p.clase)) add('facturas_' + k, n);
  const byCur = new Map();
  for (const c of conf) { const m = byCur.get(c.currency) || { b: 0, r: 0 }; m.b += c.amount_paid_cents; m.r += Math.min(ref.get(c.payment_intent_id) || 0, c.amount_paid_cents); byCur.set(c.currency, m); }
  for (const [cur, m] of byCur) { add('bruto_cents', m.b, null, cur); add('reembolsado_cents', m.r, null, cur); add('neto_antes_comisiones_cents', m.b - m.r, null, cur); }
  const dis = disputes.filter(d => d.provider === 'stripe' && d.livemode === true)
    .map(d => ({ ...d, ambito: confPI.has(d.payment_intent_id) ? 'comercial' : anyPI.has(d.payment_intent_id) ? 'excluida' : 'sin_vinculo' }));
  for (const [k, n] of countBy(dis.filter(d => d.ambito === 'comercial'), d => d.status + '\u0000' + d.currency)) { const [st, cur] = k.split('\u0000'); add('disputas_' + st, n, null, cur); }
  for (const [cur, n] of countBy(dis.filter(d => d.ambito === 'sin_vinculo'), d => d.currency)) add('disputas_sin_vinculo', n, null, cur);
  const subs = subscriptions.filter(s => s.provider === 'stripe' && s.plan === 'premium' && ['active', 'trialing', 'past_due'].includes(s.status));
  const cat = s => interna.has(s.user_id) ? 'interna' : cortesia.has(s.user_id) ? 'cortesia' : s.status === 'trialing' ? 'en_prueba'
    : conf.some(c => c.user_id === s.user_id) ? 'con_evidencia' : desde == null || t(s.created_at) < desde ? 'historica_sin_evidencia' : 'comercial_pendiente';
  for (const [k, n] of countBy(subs, cat)) add('suscripciones_' + k, n);
  return rows.sort((a, b) => (a.metrica < b.metrica ? -1 : a.metrica > b.metrica ? 1 : 0) || (a.moneda == null ? -1 : b.moneda == null ? 1 : a.moneda < b.moneda ? -1 : 1));
}

// R10 · Sesiones de Checkout (leídas de Stripe, no de la base). Sin datos → null, nunca cero.
export function checkoutSessions(sessions) {
  if (!Array.isArray(sessions)) return null;
  const live = sessions.filter(s => s.livemode !== false);
  return { intentos: live.length, completadas: live.filter(s => s.status === 'complete').length, caducadas: live.filter(s => s.status === 'expired').length,
    personas_que_completan: new Set(live.filter(s => s.status === 'complete').map(s => s.user_id)).size };
}

// Atajo para leer una métrica de la lista de filas.
export const metric = (rows, m, moneda = null) => rows.find(r => r.metrica === m && r.moneda === moneda) || null;
