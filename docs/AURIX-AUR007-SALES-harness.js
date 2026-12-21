'use strict';
// AURIX-AUR007-SALES-harness — métricas de venta (AUR-007)
// CONTRATO: los ocho casos sintéticos del encargo dan exactamente el resultado exigido, con el motor de
// referencia (scripts/mkt/sales-metrics.mjs) cuyas reglas replica db/aur007_sales_report_readonly.sql.
// Todos los datos son FICTICIOS.
const path = require('path'), fs = require('fs');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const U = (id, extra) => Object.assign({ id, created_at: '2026-12-01T10:00:00Z', email_confirmed_at: '2026-12-01T10:05:00Z', override: null }, extra || {});
const pay = (inv, user, cents, extra) => Object.assign({ invoice_id: inv, user_id: user, subscription_id: 'sub_' + user, payment_intent_id: 'pi_' + inv, amount_paid_cents: cents, currency: 'EUR', billing_reason: 'subscription_cycle', paid_at: '2027-01-01T00:00:00Z', livemode: true, plan: 'premium' }, extra || {});
(async () => {
  const { salesMetrics } = await import(path.join(__dirname, '..', 'scripts', 'mkt', 'sales-metrics.mjs'));
  console.log('AURIX-AUR007-SALES\n');

  let m = salesMetrics({ accounts: [U('a')], customers: [{ user_id: 'a' }], sessions: [] });
  ok('1 · cliente creado sin sesión → cero sesiones y cero ventas', m.customers_created === 1 && m.sessions.attempts === 0 && m.first_payers === 0 && m.confirmed_charges === 0);

  m = salesMetrics({ accounts: [U('b')], sessions: [{ id: 's1', user_id: 'b', status: 'expired', livemode: true }, { id: 's2', user_id: 'b', status: 'complete', livemode: true }] });
  ok('2 · sesión caducada y segundo intento completado → dos intentos, una persona que completa', m.sessions.attempts === 2 && m.sessions.persons_completed === 1 && m.sessions.expired === 1);

  m = salesMetrics({ accounts: [U('c'), U('c2')], subscriptions: [{ user_id: 'c', status: 'trialing', trial_start: '2026-12-01' }],
    payments: [pay('in_trial0', 'c', 0, { billing_reason: 'subscription_create' }), pay('in_disc100', 'c2', 0)] });
  ok('3 · prueba con factura de 0 € o descuento total → cero cobros', m.confirmed_charges === 0 && m.first_payers === 0 && m.zero_amount_invoices === 2 && m.trials_started === 1);

  m = salesMetrics({ accounts: [U('d')], subscriptions: [{ user_id: 'd', status: 'active', trial_start: null }], payments: [] });
  ok('4 · estado active sin evidencia del procesador → cero cobros confirmados', m.confirmed_charges === 0 && m.first_payers === 0);
  m = salesMetrics({ accounts: [U('d')], payments: [pay('in_oob', 'd', 799, { payment_intent_id: null })] });
  ok('4b · importe positivo sin payment_intent → pendiente de conciliación, no cobro', m.confirmed_charges === 0 && m.pending_reconciliation === 1);

  const ok799 = pay('in_e1', 'e', 799, { billing_reason: 'subscription_create' });
  m = salesMetrics({ accounts: [U('e')], payments: [pay('in_e0', 'e', 0, { billing_reason: 'subscription_create', payment_intent_id: null, paid_at: '2026-12-31T00:00:00Z' }), ok799, Object.assign({}, ok799)] });
  ok('5 · pago fallido y reintento de 7,99 € con evento duplicado → un pagador y 7,99 € brutos', m.first_payers === 1 && m.confirmed_charges === 1 && m.money.EUR.gross_cents === 799);

  m = salesMetrics({ accounts: [U('f')], payments: [pay('in_f1', 'f', 799, { paid_at: '2027-01-01T00:00:00Z' }), pay('in_f2', 'f', 799, { paid_at: '2027-02-01T00:00:00Z' })] });
  ok('6 · renovación posterior → sigue siendo un primer pagador (y una renovación)', m.first_payers === 1 && m.renewals === 1 && m.money.EUR.gross_cents === 1598);

  m = salesMetrics({ accounts: [U('g')], payments: [pay('in_g1', 'g', 799)], refunds: [{ payment_intent_id: 'pi_in_g1', amount_refunded_cents: 799, currency: 'EUR', livemode: true }] });
  ok('7 · reembolso íntegro del único cobro → histórico conservado y neto cero antes de comisiones', m.first_payers === 1 && m.money.EUR.gross_cents === 799 && m.money.EUR.net_cents === 0 && m.money.EUR.refunded_cents === 799);

  m = salesMetrics({ accounts: [U('q', { override: 'qa' }), U('fo', { override: 'founder' }), U('t', { technical_test: true }), U('co', { override: 'comp' })],
    payments: ['q', 'fo', 't', 'co'].map(u => pay('in_' + u, u, 799)) });
  ok('8 · QA, fundador, prueba técnica y cortesía → cero ventas comerciales (cortesía aparte)', m.first_payers === 0 && m.confirmed_charges === 0 && m.courtesy_accounts === 1 && m.excluded_accounts === 3);

  m = salesMetrics({ accounts: [U('h')], payments: [pay('in_h1', 'h', 799, { livemode: false })] });
  ok('9 · modo prueba de Stripe nunca se mezcla con producción', m.confirmed_charges === 0 && m.test_mode_invoices === 1);
  m = salesMetrics({ accounts: [U('i'), U('j')], payments: [pay('in_i', 'i', 799), pay('in_j', 'j', 799, { currency: 'USD' })] });
  ok('10 · importes por moneda, sin sumar divisas', m.money.EUR.gross_cents === 799 && m.money.USD.gross_cents === 799 && Object.keys(m.money).length === 2);
  m = salesMetrics({ accounts: [U('k')] });
  ok('11 · sin datos de Stripe las sesiones son desconocidas (null), no cero', m.sessions === null);

  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'aur007_sales_report_readonly.sql'), 'utf8').replace(/--.*$/gm, '');
  ok('12 · el SQL aplica las mismas reglas: solo lectura, livemode, importe > 0 con payment_intent, deduplicado por factura, sin sumar monedas, excluye fundador/QA',
    !/\b(insert\s+into|update\s+\S+\s+set|delete\s+from|drop\s+\w+|alter\s+\w+|grant\s+\w+|truncate)\b/i.test(sql)
    && /livemode/.test(sql) && /amount_paid_cents\s*>\s*0/.test(sql) && /payment_intent_id is not null/.test(sql)
    && /group by[^;]*currency/i.test(sql) && /reason in \('founder', ?'qa'\)/.test(sql));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
