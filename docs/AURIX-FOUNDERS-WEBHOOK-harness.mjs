// Pruebas del paso de plaza Founders en el webhook (api/billing/webhook.mjs · founderStep).
// Uso: node docs/AURIX-FOUNDERS-WEBHOOK-harness.mjs
// La base de datos se simula con las MISMAS reglas que academy.founder_transition.
import { founderStep } from '../api/billing/webhook.mjs';

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const U = '11111111-2222-4333-8444-555555555555';
const T = 1766400000;
const CUS = { cus_A: U };   // mapeo billing_customers simulado

function db(initial) {
  const seats = { ...initial };
  const calls = [];
  let down = false;
  const rpc = async (fn, a) => {
    calls.push({ fn, ...a });
    if (down) return { ok: false, status: 503, json: async () => null };
    const user = CUS[a.p_customer];
    const s = user && seats[user];
    let out;
    if (!user) out = 'no_user';
    else if (!s) out = 'no_seat';
    else if (a.p_to === 'reserved' && s.status === 'hold') { s.status = 'reserved'; s.sub = a.p_subscription; out = 'ok'; }
    else if (a.p_to === 'confirmed' && s.status === 'reserved' && s.sub === a.p_subscription) { s.status = 'confirmed'; s.first = a.p_at; out = 'ok'; }
    else if (a.p_to === 'released' && ['hold', 'reserved'].includes(s.status)) { s.status = 'released'; s.reason = a.p_reason; out = 'ok'; }
    else if (a.p_to === 'lost' && s.status === 'confirmed') { s.status = 'lost'; s.reason = a.p_reason; out = 'ok'; }
    else out = `refused_${s.status}_to_${a.p_to}`;
    return { ok: true, status: 200, json: async () => out };
  };
  return { seats, calls, rpc, setDown: v => { down = v; } };
}
const subEv = (type, o) => ({ type, created: T, data: { object: { id: 'sub_1', customer: 'cus_A', ...o } } });
const invEv = (o) => ({ type: 'invoice.paid', created: T, data: { object: { id: 'in_1', customer: 'cus_A', amount_paid: 799, status_transitions: { paid_at: T + 60 },
  parent: { subscription_details: { subscription: 'sub_1', metadata: { aurix_user_id: U } } }, ...o } } });
const run = (ev, d) => founderStep(ev, ev.data.object, d.rpc);

// W1 · hold → reserved al crearse la suscripción en prueba
{ const d = db({ [U]: { status: 'hold' } });
  const r = await run(subEv('customer.subscription.created', { status: 'trialing', trial_end: T + 30 * 86400 }), d);
  ok('W1 hold → reserved', r.ok && r.outcome === 'ok' && d.seats[U].status === 'reserved' && d.seats[U].sub === 'sub_1'); }

// W2 · reserved → confirmed con el primer pago positivo de la MISMA suscripción
{ const d = db({ [U]: { status: 'reserved', sub: 'sub_1' } });
  const r = await run(invEv({}), d);
  ok('W2 primer pago confirma', r.ok && d.seats[U].status === 'confirmed' && d.seats[U].first === new Date((T + 60) * 1000).toISOString()); }

// W3 · factura de 0 € (la de la prueba) NO confirma
{ const d = db({ [U]: { status: 'reserved', sub: 'sub_1' } });
  const r = await run(invEv({ amount_paid: 0 }), d);
  ok('W3 factura de 0 € no confirma', r.ok && r.outcome === 'skip' && d.seats[U].status === 'reserved' && d.calls.length === 0); }

// W4 · pago de OTRA suscripción no confirma
{ const d = db({ [U]: { status: 'reserved', sub: 'sub_1' } });
  await run(invEv({ parent: { subscription_details: { subscription: 'sub_2', metadata: { aurix_user_id: U } } } }), d);
  ok('W4 otra suscripción no confirma', d.seats[U].status === 'reserved'); }

// W5 · cancelar siendo fundador confirmado ⇒ pierde la plaza
{ const d = db({ [U]: { status: 'confirmed', sub: 'sub_1' } });
  const r = await run(subEv('customer.subscription.deleted', { status: 'canceled', canceled_at: T + 9 }), d);
  ok('W5 confirmado que cancela ⇒ lost', r.ok && d.seats[U].status === 'lost' && d.seats[U].reason === 'canceled'); }

// W6 · cancelar en la prueba (sin pago) ⇒ plaza liberada
{ const d = db({ [U]: { status: 'reserved', sub: 'sub_1' } });
  const r = await run(subEv('customer.subscription.deleted', { status: 'canceled' }), d);
  ok('W6 cancela en prueba ⇒ released', r.ok && d.seats[U].status === 'released' && d.seats[U].reason === 'trial_canceled'); }

// W7 · past_due no toca la plaza (la gracia la marcan los reintentos de Stripe)
{ const d = db({ [U]: { status: 'confirmed', sub: 'sub_1' } });
  const r = await run(subEv('customer.subscription.updated', { status: 'past_due' }), d);
  ok('W7 past_due no toca la plaza', r.ok && r.outcome === 'skip' && d.seats[U].status === 'confirmed' && d.calls.length === 0); }

// W8 · usuario sin plaza: inocuo
{ const d = db({});
  const r = await run(subEv('customer.subscription.created', { status: 'active' }), d);
  ok('W8 sin plaza ⇒ no_seat, sin error', r.ok && r.outcome === 'no_seat'); }

// W9 · la metadata NO decide: un evento sin customer no llama a la base de datos aunque traiga un usuario
{ const d = db({ [U]: { status: 'hold' } });
  const ev = subEv('customer.subscription.created', { status: 'active', customer: null, metadata: { aurix_user_id: U } });
  const r = await run(ev, d);
  ok('W9 sin customer ⇒ no_user, la metadata se ignora', r.ok && r.outcome === 'no_user' && d.calls.length === 0 && d.seats[U].status === 'hold'); }

// W9b · customer sin mapeo ⇒ no_user, sin tocar ninguna plaza
{ const d = db({ [U]: { status: 'hold' } });
  const r = await run(subEv('customer.subscription.created', { status: 'active', customer: 'cus_X' }), d);
  ok('W9b customer desconocido ⇒ no_user', r.ok && r.outcome === 'no_user' && d.seats[U].status === 'hold'); }

// W10 · repetir el mismo evento es inocuo
{ const d = db({ [U]: { status: 'hold' } });
  const ev = subEv('customer.subscription.created', { status: 'trialing', trial_end: T + 1 });
  await run(ev, d); const r = await run(ev, d);
  ok('W10 evento repetido inocuo', r.ok && r.outcome === 'refused_reserved_to_reserved' && d.seats[U].status === 'reserved'); }

// W11 · fallo de transporte ⇒ ok:false (el webhook devuelve 500 y Stripe reintenta)
{ const d = db({ [U]: { status: 'hold' } }); d.setDown(true);
  const r = await run(subEv('customer.subscription.created', { status: 'active' }), d);
  ok('W11 caída de la base de datos ⇒ reintento', r.ok === false && d.seats[U].status === 'hold'); }

// W12 · pago confirmado y luego otro pago: el ancla no se mueve
{ const d = db({ [U]: { status: 'reserved', sub: 'sub_1' } });
  await run(invEv({}), d); const first = d.seats[U].first;
  await run(invEv({ id: 'in_2', status_transitions: { paid_at: T + 40 * 86400 } }), d);
  ok('W12 segundo pago no mueve el primer pago', d.seats[U].first === first && d.seats[U].status === 'confirmed'); }

console.log(fail ? `FAIL — ${pass} passed, ${fail} failed` : `PASS — ${pass} passed, 0 failed`);
process.exit(fail ? 1 : 0);
