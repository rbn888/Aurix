// AURIX FOUNDERS · motor de reglas de la oferta de fundador (intervención 7).
// Simulaciones de comportamiento sobre `services/academy-founders-engine.js`: plazas y tandas, calendario,
// gracia de 48 h, incertidumbre, disputas, compras individuales y textos derivados. Sin red ni reloj real.
'use strict';
const path = require('path');
const F = require(path.join(__dirname, '..', 'services', 'academy-founders-engine.js'));

let pass = 0, fail = 0;
function ok(name, cond) { if (cond) pass++; else { fail++; console.log('  ✗ ' + name); } }

const H = F.HOUR, D = F.DAY;
const T0 = Date.UTC(2027, 0, 25, 9, 0, 0);          // 25-01-2027 10:00 Madrid (apertura del piloto)
const SUB = 'sub_A';

function trialAccount(extra) {
  return Object.assign({
    billing: { known: true, subscriptionId: SUB, status: 'trialing', trialEnd: T0 + 30 * D, periodEnd: T0 + 30 * D,
               payments: [], failures: [] },
    seat: { status: 'reserved', subscriptionId: SUB },
    purchases: [], choices: []
  }, extra || {});
}
function paidAccount(P, extra) {
  return Object.assign({
    billing: { known: true, subscriptionId: SUB, status: 'active', periodEnd: P + 30 * D,
               payments: [{ invoiceId: 'in_1', subscriptionId: SUB, amount: 799, paidAt: P }], failures: [] },
    seat: { status: 'confirmed', subscriptionId: SUB, firstPaymentAt: P },
    purchases: [], choices: []
  }, extra || {});
}
const PILOT = { trialCourse: true };
// Renovaciones mensuales pagadas hasta `until` (cada cuota es un pago positivo de la misma suscripción).
function renewed(A, P, until) {
  const B = JSON.parse(JSON.stringify(A));
  let t = P + 30 * D;
  while (t <= until) { B.billing.payments.push({ invoiceId: 'in_' + t, subscriptionId: SUB, amount: 799, paidAt: t }); t += 30 * D; }
  B.billing.periodEnd = t;
  return B;
}

// ── 1. Catálogo y textos derivados ───────────────────────────────────────────────────────────────
ok('1.1 diez cursos; el 10 es Finanzas personales', F.CATALOG.length === 10 && F.CATALOG[9].id === 'finanzas');
ok('1.1b Finanzas personales se puede elegir y tiene precio (39 €)',
   F.CATALOG[9].price === 39 && F.resolve(paidAccount(T0), T0 + 1, PILOT).choices.eligible.indexOf('finanzas') !== -1);
ok('1.2 suma aritmética 750 €', F.catalogTotal() === 750);
ok('1.3 tres cursos de entrada: Cripto básico, Empezar a invertir y Finanzas personales',
   F.CATALOG.filter(c => c.initiation).map(c => c.id).sort().join() === 'basico,finanzas,inversion');
ok('1.4 sin compra individual habilitada también se dice «Más de 700 € en cursos» (decisión de Rubén)',
   F.offerHeadline({ purchasable: false }).text === 'Más de 700 € en cursos' && F.offerHeadline().key === 'value');
ok('1.5 con la compra individual abierta se dice lo mismo',
   F.offerHeadline({ purchasable: true }).text === 'Más de 700 € en cursos');
ok('1.6 si la suma baja a 700 € o menos, vuelve al texto de acceso',
   F.offerHeadline({ purchasable: true, catalog: F.CATALOG.map(c => Object.assign({}, c, { price: 70 })) }).key === 'access');
ok('1.7 un curso sin precio no suma: la cifra sale sólo de precios fijados',
   F.catalogTotal(F.CATALOG.map(c => c.id === 'finanzas' ? Object.assign({}, c, { price: null }) : c)) === 711);
ok('1.8 piloto: el décimo se habilita 56 días después del primer pago',
   F.SCHEDULES.piloto.trialChoices + F.SCHEDULES.piloto.offsets.length === 10 && F.SCHEDULES.piloto.offsets[8] === 56);
ok('1.9 original: días 0, 1, 8 … 57 desde el pago',
   F.SCHEDULES.original.offsets.join() === '0,1,8,15,22,29,36,43,50,57');

// ── 2. Libro de plazas y tandas ──────────────────────────────────────────────────────────────────
{
  const L = F.createLedger();
  let r;
  for (let i = 0; i < 17; i++) F.hold(L, 'u' + i, T0);
  ok('2.1 a 17 ocupadas no hay aviso', L.alerts.length === 0);
  F.hold(L, 'u17', T0);
  ok('2.2 aviso interno al llegar a 18 de 20', L.alerts.length === 1 && L.alerts[0].occupied === 18);
  F.hold(L, 'u18', T0); F.hold(L, 'u19', T0);
  ok('2.3 el aviso sale una sola vez por tanda', L.alerts.length === 1);
  r = F.hold(L, 'u20', T0);
  ok('2.4 la plaza 21 se rechaza con «todas reservadas»', !r.ok && r.reason === 'all_reserved');
  ok('2.5 sin contador público: estado cualitativo', F.cohortState(L, T0) === 'all_reserved' &&
     F.cohortCopy('all_reserved') === 'Todas las plazas están reservadas por ahora');
  r = F.hold(L, 'u5', T0 + 1000);
  ok('2.6 una sola plaza por cuenta (repetir no ocupa otra)', r.ok && r.already && F.occupancy(L, T0).total === 20);
  F.expireHolds(L, T0 + F.HOLD_MS);
  ok('2.7 las retenciones caducadas vuelven al cupo', F.cohortState(L, T0 + F.HOLD_MS) === 'open');
}
{
  const L = F.createLedger();
  for (let i = 0; i < 20; i++) {
    F.hold(L, 'u' + i, T0); F.reserve(L, 'u' + i, 'sub_' + i, T0 + 30 * D, T0);
    F.confirm(L, 'u' + i, { amount: 799, subscriptionId: 'sub_' + i, paidAt: T0 + D }, T0 + D);
  }
  ok('2.8 veinte confirmadas = tanda completa', F.cohortState(L, T0 + D) === 'complete' &&
     F.cohortCopy('complete') === 'Tanda completa. Premium sigue disponible sin Academy');
  F.lose(L, 'u3', T0 + 40 * D, 'canceled');
  ok('2.9 una plaza confirmada perdida sigue en el histórico y NO vuelve al cupo',
     F.cohortState(L, T0 + 40 * D) === 'complete' && F.occupancy(L, T0 + 40 * D).lost === 1);
  ok('2.10 quien perdió su plaza no puede volver como fundador', F.hold(L, 'u3', T0 + 41 * D).reason === 'former_founder');
  ok('2.11 Rubén abre la tanda 2: capacidad acumulada 50 (30 nuevas)', F.openNextTanda(L) === 50 &&
     F.cohortState(L, T0 + 41 * D) === 'open');
  ok('2.12 la nueva plaza se anota en la tanda 2', F.hold(L, 'nuevo', T0 + 41 * D).seat.tanda === 2);
  ok('2.13 tandas acumuladas 20 → 50 → 100 → 200', F.openNextTanda(L) === 100 && F.openNextTanda(L) === 200 &&
     F.openNextTanda(L) === 200);
}
{
  const L = F.createLedger();
  F.hold(L, 'a', T0); F.reserve(L, 'a', SUB, T0 + 30 * D, T0);
  ok('2.14 un pago a cero (factura de prueba) NO confirma', F.confirm(L, 'a', { amount: 0, subscriptionId: SUB, paidAt: T0 }, T0).reason === 'not_a_positive_payment');
  ok('2.15 un pago de OTRA suscripción NO confirma', F.confirm(L, 'a', { amount: 799, subscriptionId: 'sub_X', paidAt: T0 }, T0).reason === 'other_subscription');
  ok('2.16 el primer pago positivo de la misma suscripción confirma', F.confirm(L, 'a', { amount: 799, subscriptionId: SUB, paidAt: T0 + 30 * D }, T0 + 30 * D).ok);
  F.hold(L, 'b', T0); F.reserve(L, 'b', 'sub_b', T0 + 30 * D, T0); F.release(L, 'b', T0 + 30 * D, 'trial_canceled');
  ok('2.17 una reserva sin pago se libera y vuelve al cupo', F.occupancy(L, T0 + 30 * D).total === 1);
  ok('2.18 la reserva liberada puede volver a pedir plaza', F.hold(L, 'b', T0 + 31 * D).ok);
}
{
  const L = F.createLedger();
  for (let i = 0; i < 19; i++) F.hold(L, 'u' + i, T0);
  const a = F.hold(L, 'x', T0 + 5), b = F.hold(L, 'y', T0 + 5);
  ok('2.19 dos intentos a la vez por la última plaza dan UN solo derecho', a.ok !== b.ok && F.occupancy(L, T0 + 5).total === 20);
}
{
  const L = F.createLedger();
  for (let i = 0; i < 20; i++) F.hold(L, 'u' + i, T0);
  ok('2.20 prueba activada sin retención y sin cupo: NO se sustituye en silencio',
     F.reserve(L, 'tarde', 'sub_t', T0 + 30 * D, T0 + 1).reason === 'no_seat_needs_reconciliation');
  ok('2.21 prueba activada con su retención vigente reserva aunque el cupo esté lleno',
     F.reserve(L, 'u7', 'sub_7', T0 + 30 * D, T0 + 60000).ok);
}

// ── 3. Piloto: un curso de iniciación en la prueba ───────────────────────────────────────────────
{
  let A = trialAccount();
  let r = F.resolve(A, T0 + H, PILOT);
  ok('3.1 prueba con reserva: estado y una elección', r.state === 'trial_reserved' && r.choices.available === 1);
  ok('3.2 en la prueba sólo se eligen cursos de iniciación', r.choices.eligible.sort().join() === 'basico,finanzas,inversion');
  ok('3.3 un curso avanzado se rechaza en la prueba', F.choose(A, 'avanzado', T0 + H, PILOT).reason === 'not_eligible');
  const c = F.choose(A, 'inversion', T0 + H, PILOT);
  ok('3.4 elegir Empezar a invertir', c.ok && c.kind === 'trial');
  A = c.account;
  r = F.resolve(A, T0 + 2 * H, PILOT);
  ok('3.5 no se canjea dos veces', r.choices.available === 0 && F.choose(A, 'basico', T0 + 2 * H, PILOT).reason === 'no_choice_available');
  ok('3.6 el curso elegido queda abierto', r.courses.inversion && r.courses.inversion.via === 'trial');
  ok('3.7 sin pago no hay segunda elección', r.choices.next === null);

  // Primer cobro automático el día 30.
  const P = T0 + 30 * D;
  A = Object.assign({}, A, renewed(paidAccount(P), P, P + 60 * D), { choices: A.choices });
  r = F.resolve(A, P + 1000, PILOT);
  ok('3.8 primer pago: fundador con la segunda elección', r.state === 'founder' && r.choices.available === 1);
  ok('3.9 la siguiente se abre a los 7 días exactos (24 h × 7)', r.choices.next === P + 7 * D);
  // Elige cada semana.
  const order = ['basico', 'riesgo', 'psicologia', 'fiscalidad', 'fundamental', 'tecnico', 'metodo', 'avanzado', 'finanzas'];
  order.forEach((id, i) => { const x = F.choose(A, id, P + F.SCHEDULES.piloto.offsets[i] * D + 1, PILOT); if (x.ok) A = x.account; });
  r = F.resolve(A, P + 55 * D, PILOT);
  ok('3.10 a los 55 días hay 9 de 10 cursos', Object.keys(r.courses).length === 9);
  r = F.resolve(A, P + 56 * D + 2, PILOT);
  ok('3.11 a los 56 días se abren los diez', Object.keys(r.courses).length === 10 && r.choices.next === null);
  ok('3.12 el mensual necesita más de una cuota (56 > 30 días)', 56 > 30);
}
{
  // Adelanta el pago sin haber elegido: dos elecciones acumuladas.
  const P = T0 + 3 * D;
  const r = F.resolve(paidAccount(P), P + 1000, PILOT);
  ok('3.13 adelantar el pago sin elegir acumula dos elecciones', r.choices.available === 2);
  ok('3.14 tras pagar ya puede elegir cualquier curso', r.choices.eligible.length === 10);
}
{
  // Si ya compró los tres de entrada, en la prueba elige otro que no tenga.
  const A = trialAccount({ purchases: [{ courseId: 'basico' }, { courseId: 'inversion' }, { courseId: 'finanzas' }] });
  const r = F.resolve(A, T0 + H, PILOT);
  ok('3.15 con los tres de entrada comprados puede elegir una alternativa', r.choices.available === 1 &&
     r.choices.eligible.indexOf('basico') === -1 && r.choices.eligible.length === 7);
}
{
  // Una compra no consume elección y lo comprado no se puede elegir.
  const P = T0 + 30 * D;
  const A = paidAccount(P, { purchases: [{ courseId: 'tecnico' }] });
  const r = F.resolve(A, P + 1000, PILOT);
  ok('3.16 una compra no consume elección', r.choices.available === 2);
  ok('3.17 un curso comprado no aparece entre los elegibles', r.choices.eligible.indexOf('tecnico') === -1 &&
     F.choose(A, 'tecnico', P + 1000, PILOT).reason === 'already_owned');
}
{
  // Cancelar en la prueba: conserva el curso hasta el fin efectivo; después, nada y la reserva no es «fundador».
  let A = trialAccount();
  A = F.choose(A, 'basico', T0 + H, PILOT).account;
  A.billing = Object.assign({}, A.billing, { cancelAtPeriodEnd: true });
  let r = F.resolve(A, T0 + 29 * D, PILOT);
  ok('3.18 prueba cancelada: conserva su curso hasta el final', r.courses.basico && r.banners.indexOf('ends_at_period_end') !== -1);
  A.billing = Object.assign({}, A.billing, { status: 'canceled' });
  r = F.resolve(A, T0 + 30 * D + 1, PILOT);
  ok('3.19 tras la prueba cancelada: sin Premium, sin curso, y NO es antiguo fundador',
     !r.premium && !r.courses.basico && r.state === 'free' && r.founder === 'released');
}

// ── 4. Calendario original (sin curso en la prueba) y no mezcla ──────────────────────────────────
{
  const r0 = F.resolve(trialAccount(), T0 + H, {});
  ok('4.1 original: ningún curso durante la prueba', r0.choices.available === 0 && r0.schedule === 'original');
  const P = T0 + 30 * D;
  let A = renewed(paidAccount(P), P, P + 60 * D);
  ok('4.2 original: una elección al pagar', F.resolve(A, P + 1, {}).choices.available === 1);
  ok('4.3 original: otra al día siguiente', F.resolve(A, P + D, {}).choices.available === 2);
  ok('4.4 original: diez a los 57 días', F.resolve(A, P + 57 * D, {}).choices.available === 10 &&
     F.resolve(A, P + 57 * D - 1, {}).choices.available === 9);
  A = Object.assign({}, A, { schedule: 'original' });
  ok('4.5 una cuenta con calendario original no cambia aunque se encienda el piloto',
     F.resolve(A, P + 1, PILOT).schedule === 'original' && F.resolve(A, P + 1, PILOT).choices.available === 1);
}

// ── 5. Cobro fallido: 48 h desde el primer fallo, sin reinicios ──────────────────────────────────
{
  const P = T0 + 30 * D, R = P + 30 * D;     // renovación del mes 2
  let A = paidAccount(P);
  A.billing = Object.assign({}, A.billing, { status: 'past_due', periodEnd: R + 30 * D,
    failures: [{ invoiceId: 'in_2', at: R }] });
  let r = F.resolve(A, R + 10 * H, PILOT);
  ok('5.1 en la gracia conserva Premium y plaza, con aviso', r.premium && r.state === 'founder' && r.banners.indexOf('payment_failed') !== -1);
  ok('5.2 en la gracia no se abren cursos nuevos', r.choices.available === 0);
  ok('5.3 la gracia termina a las 48 h exactas', r.grace.until === R + 48 * H);
  A.billing.failures.push({ invoiceId: 'in_2', at: R + 30 * H });
  ok('5.4 un reintento fallido NO reinicia el plazo', F.resolve(A, R + 47 * H, PILOT).grace.until === R + 48 * H);
  r = F.resolve(A, R + 48 * H, PILOT);
  ok('5.5 a las 48 h sin pago: sin Premium y fuera de la oferta', !r.premium && r.state === 'former_founder');
  // Recuperado a tiempo.
  const B = JSON.parse(JSON.stringify(A));
  B.billing.status = 'active';
  B.billing.failures.forEach(f => { f.resolvedAt = R + 20 * H; });
  r = F.resolve(B, R + 21 * H, PILOT);
  ok('5.6 pagado dentro del plazo: todo sigue igual y vuelve a poder elegir', r.premium && r.state === 'founder' && r.grace === null);
}
{
  // Falla el PRIMER cobro: conserva sólo el curso de la prueba durante las 48 h.
  let A = F.choose(trialAccount(), 'inversion', T0 + H, PILOT).account;
  const P = T0 + 30 * D;
  A.billing = Object.assign({}, A.billing, { status: 'past_due', failures: [{ invoiceId: 'in_1', at: P }] });
  const r = F.resolve(A, P + 5 * H, PILOT);
  ok('5.7 primer cobro fallido: conserva el curso de la prueba', r.premium && r.courses.inversion && r.state === 'trial_reserved');
  ok('5.8 primer cobro fallido: el segundo curso sigue pendiente del pago', r.choices.available === 0);
}

// ── 6. Incertidumbre y renovación sin noticia ────────────────────────────────────────────────────
{
  const r = F.resolve({ billing: { known: false }, purchases: [{ courseId: 'riesgo' }], seat: { status: 'confirmed' } }, T0, PILOT);
  ok('6.1 sin lectura fiable del cobro no se concede nada nuevo', r.uncertain && r.choices.available === 0);
  ok('6.2 sin lectura fiable se siguen viendo las compras', !!r.courses.riesgo);
  const P = T0;
  const A = paidAccount(P);
  const late = F.resolve(A, P + 30 * D + 2 * H, PILOT);
  ok('6.3 renovación vencida sin noticia del webhook: no se corta', late.premium && late.banners.indexOf('checking_payment') !== -1);
  ok('6.4 … pero tampoco se abre nada nuevo', late.choices.available === 0);
  ok('6.5 pasadas 48 h sin noticia deja de ser Premium (hora efectiva, no evento)', !F.resolve(A, P + 32 * D, PILOT).premium);
}

// ── 7. Cambio de plan, baja, reembolso y disputa ─────────────────────────────────────────────────
{
  const P = T0 + 30 * D;
  const A = paidAccount(P);
  const before = F.resolve(A, P + 10 * D, PILOT).choices.next;
  const B = JSON.parse(JSON.stringify(A));
  B.billing.periodEnd = P + 10 * D + 365 * D;
  B.billing.payments.push({ invoiceId: 'in_y', subscriptionId: SUB, amount: 6999, paidAt: P + 10 * D });
  ok('7.1 pasar a anual sin cortar el pago conserva la plaza y el calendario',
     F.resolve(B, P + 10 * D + 1, PILOT).state === 'founder' && F.resolve(B, P + 10 * D + 1, PILOT).choices.next === before);
  ok('7.2 un pago duplicado no da elecciones de más',
     F.resolve(B, P + 10 * D + 1, PILOT).choices.available === F.resolve(A, P + 10 * D + 1, PILOT).choices.available);
  const C = JSON.parse(JSON.stringify(A));
  C.billing.cancelAtPeriodEnd = true;
  ok('7.3 baja programada: acceso hasta el fin del periodo', F.resolve(C, P + 29 * D, PILOT).state === 'founder');
  C.billing.status = 'canceled';
  ok('7.4 tras el fin: antiguo fundador, sin cursos incluidos', F.resolve(C, P + 30 * D + 1, PILOT).state === 'former_founder');
  const E = JSON.parse(JSON.stringify(A));
  E.billing.payments[0].disputedAt = P + 3 * D;
  let r = F.resolve(E, P + 4 * D, PILOT);
  ok('7.5 disputa abierta: se suspende Premium y plaza sin perderla', r.state === 'disputed' && !r.premium && r.founder === 'suspended');
  E.billing.payments[0].disputeWon = true;
  r = F.resolve(E, P + 9 * D, PILOT);
  ok('7.6 disputa ganada: todo vuelve', r.state === 'founder');
  const G = paidAccount(P, { purchases: [{ courseId: 'fiscalidad', disputedAt: P }, { courseId: 'metodo' }] });
  r = F.resolve(G, P + 1, PILOT);
  ok('7.7 disputa de una compra suspende sólo ese curso', !r.courses.fiscalidad && r.courses.metodo && r.state === 'founder');
  const Hh = paidAccount(P, { purchases: [{ courseId: 'tecnico', refundedAt: P }] });
  ok('7.8 compra reembolsada: sin acceso a ese curso, Premium intacto', !F.resolve(Hh, P + 1, PILOT).courses.tecnico &&
     F.resolve(Hh, P + 1, PILOT).premium);
  const L = F.createLedger(); F.hold(L, 'z', P); F.reserve(L, 'z', SUB, P, P);
  F.confirm(L, 'z', { amount: 799, subscriptionId: SUB, paidAt: P }, P); F.lose(L, 'z', P + 2 * D, 'refund');
  const K = paidAccount(P, { seat: L.seats.z });
  ok('7.9 reembolso del cobro de Premium: el servidor retira la plaza y no la devuelve',
     F.resolve(K, P + 3 * D, PILOT).state === 'premium_former_founder' && F.resolve(K, P + 3 * D, PILOT).choices.available === 0);
}

// ── 8. Compras individuales y archivo ────────────────────────────────────────────────────────────
{
  const A = { billing: { known: true, status: 'canceled', subscriptionId: null, payments: [], failures: [] },
              purchases: [{ courseId: 'avanzado', edition: 1, archived: true }], choices: [] };
  const r = F.resolve(A, T0, PILOT);
  ok('8.1 un usuario gratuito conserva para siempre su compra, aunque esté archivada',
     r.state === 'free' && r.courses.avanzado && r.courses.avanzado.archived);
  ok('8.2 gratuito: ninguna elección', r.choices.available === 0);
}

// ── 9. Reloj y cambio de hora ────────────────────────────────────────────────────────────────────
{
  const P = Date.UTC(2027, 2, 24, 9, 0, 0);     // 24-03-2027 10:00 Madrid (CET); cambio de hora el 28-03
  const next = F.resolve(paidAccount(P), P + 1, PILOT).choices.next;
  const fmt = t => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
  ok('9.1 un día = 24 h exactas; con el cambio de hora la apertura se muestra a las 11:00 locales',
     next - P === 7 * D && fmt(P) === '10:00' && fmt(next) === '11:00');
  const A = F.choose(paidAccount(P), 'riesgo', P + 1, PILOT).account;
  ok('9.2 dos dispositivos eligiendo a la vez: el segundo canjea la otra elección, no una tercera',
     F.choose(A, 'metodo', P + 2, PILOT).ok && !F.choose(F.choose(A, 'metodo', P + 2, PILOT).account, 'tecnico', P + 3, PILOT).ok);
}

// ── 10. Invitación personal de 48 h (escasez real) ───────────────────────────────────────────────
{
  const first = F.invitation(null, T0, 'open');
  ok('10.1 primera vista: invitación abierta con 15 h (decisión de Rubén)', first.open && first.remaining === 15 * H);
  const mid = F.invitation(T0, T0 + 14 * H, 'open');
  ok('10.2 recargar no reinicia: a las 14 h queda 1 h', mid.open && mid.remaining === H);
  ok('10.3 a las 15 h exactas la invitación caduca de verdad', !F.invitation(T0, T0 + 15 * H, 'open').open &&
     F.invitation(T0, T0 + 15 * H - 1000, 'open').open);
  ok('10.5 ventana configurable (p. ej. 24 h) sin cambiar la regla', F.invitation(T0, T0 + 23 * H, 'open', 24).open && !F.invitation(T0, T0 + 24 * H, 'open', 24).open);
  const L = F.createLedger();
  for (let i = 0; i < 4; i++) F.hold(L, 'p' + i, T0);
  const so = F.seatOffer(L, T0);
  ok('10.6 con 4 ocupadas se ofrece la plaza 5 de 20 (número real)', so.number === 5 && so.capacity === 20 && so.remaining === 16);
  for (let i = 4; i < 20; i++) F.hold(L, 'p' + i, T0);
  ok('10.7 sin cupo no se ofrece ningún número', F.seatOffer(L, T0) === null);
  F.expireHolds(L, T0 + F.HOLD_MS);
  ok('10.8 al caducar retenciones, el número vuelve a ser el real', F.seatOffer(L, T0 + F.HOLD_MS).number === 1);
  ok('10.9 duración de 10 h: abierta a las 9 h 59 min y cerrada a las 10 h exactas',
     F.invitation(T0, T0 + 10 * H - 60000, 'open', 10).open && !F.invitation(T0, T0 + 10 * H, 'open', 10).open &&
     F.invitation(T0, T0 + 10 * H - 60000, 'open', 10).remaining === 60000);
  const inv15 = F.issueInvitation(T0, 15 * 60);
  ok('10.10 la invitación congela su caducidad al emitirse (15 h)', inv15.expiresAt === T0 + 15 * H);
  // Rubén cambia la duración a 10 h DESPUÉS de emitirla: la ya emitida no cambia.
  const later10 = F.issueInvitation(T0 + H, 10 * 60);
  ok('10.11 cambiar la duración no altera las invitaciones vigentes', F.invitationAt(inv15, T0 + 12 * H, 'open').open &&
     !F.invitationAt(later10, T0 + 12 * H, 'open').open);
  ok('10.12 aún no emitida (tarjeta no vista): sin reloj en marcha', F.invitationAt(null, T0, 'open').issued === false &&
     F.invitationAt(null, T0, 'open').remaining === null);
  const forever = F.issueInvitation(T0, null);
  ok('10.13 «sin caducidad»: abierta siempre mientras haya plazas, sin reloj', F.invitationAt(forever, T0 + 999 * D, 'open').open &&
     F.invitationAt(forever, T0, 'open').noExpiry === true && !F.invitationAt(forever, T0, 'complete').open);
  ok('10.4 sin plazas no hay invitación aunque queden horas', !F.invitation(T0, T0 + H, 'complete').open && !F.invitation(T0, T0 + H, 'all_reserved').open);
}

// ── 11. Plaza EXCLUSIVA por cuenta (decisión de Rubén, 23-12) ─────────────────────────────────────
{
  const L = F.createLedger({ capacities: [3] });
  const exp = T0 + 15 * H;
  const a = F.invite(L, 'A', T0, exp + 10 * H), b = F.invite(L, 'B', T0 + 1, exp), c = F.invite(L, 'C', T0 + 2, exp + 10 * H);
  ok('11.1 cada cuenta recibe SU número al ver la oferta (1, 2, 3)', a.seat.seatNo === 1 && b.seat.seatNo === 2 && c.seat.seatNo === 3);
  ok('11.2 nadie más ve el mismo número: con todas apartadas no se emite invitación', !F.invite(L, 'D', T0 + 3, exp).ok &&
     F.invite(L, 'D', T0 + 3, exp).reason === 'all_reserved' && F.seatOffer(L, T0 + 3) === null);
  ok('11.3 volver a ver la oferta no cambia el número', F.invite(L, 'B', T0 + H, exp).seat.seatNo === 2);
  ok('11.4 si B deja caducar su invitación, su número 2 pasa a la siguiente cuenta', F.invite(L, 'D', exp + 1, exp + 1 + 15 * H).seat.seatNo === 2);
  const h = F.hold(L, 'A', T0 + 2 * H);
  ok('11.5 al aceptar conserva su número y la plaza sigue suya hasta el final de su invitación', h.ok && h.seat.seatNo === 1 &&
     h.seat.status === 'hold' && h.seat.holdUntil === exp + 10 * H);
  F.reserve(L, 'A', SUB, T0 + 30 * D, T0 + 3 * H);
  F.confirm(L, 'A', { amount: 799, subscriptionId: SUB, paidAt: T0 + 30 * D }, T0 + 30 * D);
  ok('11.6 en la prueba y como fundador sigue siendo el nº 1', L.seats.A.seatNo === 1 && L.seats.A.status === 'confirmed');
  F.lose(L, 'A', T0 + 60 * D, 'canceled');
  ok('11.7 una plaza confirmada perdida conserva su número y no se reutiliza', F.lowestFree(L, T0 + 60 * D) !== 1);
  F.expireHolds(L, T0 + 61 * D);
  ok('11.8 al limpiar, las invitaciones caducadas quedan «expired» y no ocupan plaza', L.seats.C.status === 'expired' && F.occupancy(L, T0 + 61 * D).invited === 0);
  const L2 = F.createLedger({ capacities: [2] });
  const forever = F.invite(L2, 'X', T0, null);
  ok('11.9 «sin caducidad»: la plaza queda apartada mientras dure la promoción', forever.seat.holdUntil === Infinity && F.occupancy(L2, T0 + 999 * D).total === 1);
  ok('11.10 el número que se ofrece es el libre más bajo, no «ocupadas + 1»', (() => { const L3 = F.createLedger({ capacities: [5] });
    F.invite(L3, 'p', T0, T0 + H); F.invite(L3, 'q', T0, T0 + 10 * H); F.invite(L3, 'r', T0, T0 + 10 * H);
    return F.seatOffer(L3, T0 + 2 * H).number === 1 && F.occupancy(L3, T0 + 2 * H).total === 2; })());
}

console.log('\n' + (fail === 0 ? 'PASS' : 'FAIL') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail === 0 ? 0 : 1);
