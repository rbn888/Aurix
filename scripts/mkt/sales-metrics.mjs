// AUR-007 · Motor de referencia de las métricas de venta de Aurix.
//
// Es la definición EJECUTABLE de cada métrica. db/aur007_sales_report_readonly.sql aplica las mismas reglas
// en la base de datos, y docs/AURIX-AUR007-SALES-harness.js las fija con los casos sintéticos del encargo.
// Función pura: no lee red ni base de datos.
//
// Entradas (arrays de objetos planos; cualquiera puede faltar):
//   accounts       { id, created_at, email_confirmed_at, override: 'founder'|'qa'|'comp'|null, technical_test }
//   customers      { user_id, created_at }                               (billing_customers)
//   sessions       { id, user_id, created, status: 'open'|'complete'|'expired', livemode }   (Stripe API)
//   subscriptions  { user_id, status, trial_start, livemode }           (subscriptions)
//   payments       { invoice_id, user_id, subscription_id, payment_intent_id, amount_paid_cents, currency,
//                    billing_reason, paid_at, livemode, plan }          (billing_payments; puede venir duplicado)
//   refunds        { payment_intent_id, amount_refunded_cents, currency, livemode }  (billing_refunds, acumulado)
//   disputes       { dispute_id, payment_intent_id, status, amount_cents, currency, livemode }
//
// REGLAS (cada una es una decisión explícita, no una suposición):
//   R1  Cuentas excluidas de TODO: override 'founder' o 'qa', y pruebas técnicas marcadas.
//   R2  Cortesía ('comp') nunca es venta: se cuenta aparte.
//   R3  Solo producción (livemode = true). Lo de modo prueba se informa aparte y nunca se mezcla.
//   R4  Cobro confirmado = factura con importe pagado > 0, plan premium y payment_intent del procesador.
//       Importe > 0 SIN payment_intent ⇒ «pendiente de conciliación» (puede ser saldo o pago externo).
//       Importe 0 (prueba, descuento total, saldo a favor) ⇒ no es cobro.
//   R5  Estado «active» o «trialing» sin cobro confirmado ⇒ cero cobros.
//   R6  Deduplicación por factura (invoice_id): un evento repetido no suma dos veces.
//   R7  Primer pagador = la primera factura confirmada de la persona; las demás son renovaciones.
//   R8  Importes por moneda, nunca sumados entre divisas. Neto = bruto − reembolsado (antes de comisiones),
//       con el reembolso limitado al importe de su cobro. El histórico bruto se conserva.
//   R9  Disputas aparte (no restan hasta que se resuelven en contra; se listan con su estado).
//   R10 Sesiones de Checkout: «intento» = sesión creada; «completa» = sesión con estado complete. Una persona
//       que completa cuenta una vez aunque tenga varios intentos. Sin dato de Stripe ⇒ desconocido (null).
export function salesMetrics(input = {}) {
  const A = input.accounts || [], P = input.payments || [], R = input.refunds || [], D = input.disputes || [];
  const S = input.sessions, SUB = input.subscriptions || [], C = input.customers || [];
  const acc = new Map(A.map(a => [a.id, a]));
  const excluded = id => { const a = acc.get(id); return !!a && (a.override === 'founder' || a.override === 'qa' || a.technical_test === true); };
  const comp = id => { const a = acc.get(id); return !!a && a.override === 'comp'; };
  const commercial = id => id != null && !excluded(id) && !comp(id);

  // R6 · una fila por factura (si llega repetida, la primera gana: la tabla real ya es primera-escritura-gana).
  const byInvoice = new Map();
  for (const p of P) if (p && p.invoice_id && !byInvoice.has(p.invoice_id)) byInvoice.set(p.invoice_id, p);
  const invoices = [...byInvoice.values()];

  const live = x => x && x.livemode === true;
  const confirmed = [], pending = [], zero = [], testMode = [];
  for (const p of invoices) {
    if (!live(p)) { testMode.push(p); continue; }                       // R3
    if (!commercial(p.user_id)) continue;                                // R1 / R2
    if (p.plan !== 'premium') continue;
    if (!(p.amount_paid_cents > 0)) { zero.push(p); continue; }          // R4 · 0 € no es cobro
    if (!p.payment_intent_id) { pending.push(p); continue; }             // R4 · sin evidencia del procesador
    confirmed.push(p);
  }
  confirmed.sort((a, b) => String(a.paid_at).localeCompare(String(b.paid_at)) || String(a.invoice_id).localeCompare(String(b.invoice_id)));

  const firstByUser = new Map();
  for (const p of confirmed) if (!firstByUser.has(p.user_id)) firstByUser.set(p.user_id, p);   // R7
  const renewals = confirmed.filter(p => firstByUser.get(p.user_id) !== p);

  // R8 · por moneda.
  const refundByPi = new Map();
  for (const r of R) if (live(r) && r.payment_intent_id) refundByPi.set(r.payment_intent_id, Math.max(refundByPi.get(r.payment_intent_id) || 0, r.amount_refunded_cents || 0));
  const money = {};
  for (const p of confirmed) {
    const m = money[p.currency] || (money[p.currency] = { gross_cents: 0, refunded_cents: 0, net_cents: 0 });
    const ref = Math.min(refundByPi.get(p.payment_intent_id) || 0, p.amount_paid_cents);
    m.gross_cents += p.amount_paid_cents; m.refunded_cents += ref; m.net_cents += p.amount_paid_cents - ref;
  }

  // R10 · sesiones (solo producción, solo comerciales).
  let sessions = null;
  if (Array.isArray(S)) {
    const ss = S.filter(s => live(s) && commercial(s.user_id));
    sessions = {
      attempts: ss.length,
      persons_with_session: new Set(ss.map(s => s.user_id)).size,
      persons_completed: new Set(ss.filter(s => s.status === 'complete').map(s => s.user_id)).size,
      expired: ss.filter(s => s.status === 'expired').length,
      open: ss.filter(s => s.status === 'open').length,
    };
  }

  const trials = new Set(SUB.filter(s => s && s.livemode !== false && s.trial_start && commercial(s.user_id)).map(s => s.user_id));
  return {
    customers_created: new Set(C.filter(c => commercial(c.user_id)).map(c => c.user_id)).size,
    sessions,                                                            // null = desconocido (sin dato de Stripe)
    trials_started: trials.size,
    first_payers: firstByUser.size,
    confirmed_charges: confirmed.length,
    renewals: renewals.length,
    pending_reconciliation: pending.length,
    zero_amount_invoices: zero.length,
    money,                                                               // { EUR: { gross_cents, refunded_cents, net_cents } }
    disputes: D.filter(d => live(d) && commercial(d.user_id ?? null) !== false).map(d => ({ status: d.status, amount_cents: d.amount_cents, currency: d.currency })),
    courtesy_accounts: A.filter(a => a.override === 'comp').length,
    excluded_accounts: A.filter(a => excluded(a.id)).length,
    test_mode_invoices: testMode.length,
  };
}
