'use strict';
// AURIX-AUR007-SALES-harness — métricas de venta v2 (AUR-007 / AUR-013)
// CONTRATO: la referencia scripts/mkt/sales-metrics.mjs (gemela de db/aur007_sales_report_readonly.sql) aplica
// el universo comercial común, distingue personas de suscripciones, clasifica los cobros por motivo y
// suscripción, mide la conversión de prueba con 3 días de margen y concilia desde las suscripciones.
// La comparación con el SQL ejecutado en PostgreSQL real está en scripts/mkt/pg/aur013-sales-pg-test.mjs.
// Todos los datos son FICTICIOS.
const path = require('path'), fs = require('fs');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const NOW = '2027-03-01T00:00:00Z';
const pay = (inv, user, cents, extra) => Object.assign({ provider: 'stripe', invoice_id: inv, user_id: user, subscription_id: 'sub_' + user, payment_intent_id: 'pi_' + inv,
  amount_paid_cents: cents, currency: 'EUR', billing_reason: 'subscription_cycle', paid_at: '2027-01-01T00:00:00Z', livemode: true, plan: 'premium', recorded_at: '2026-12-01T00:00:00Z' }, extra || {});
const users = ids => ids.map(id => ({ id }));
(async () => {
  const { salesMetrics, checkoutSessions, metric } = await import(path.join(__dirname, '..', 'scripts', 'mkt', 'sales-metrics.mjs'));
  const v = (rows, m, cur = null) => { const r = metric(rows, m, cur); return r ? r.valor : 0; };
  console.log('AURIX-AUR007-SALES (v2)\n');
  let m = salesMetrics({ now: NOW, users: users(['a']), customers: [{ user_id: 'a', provider: 'stripe' }] });
  ok('1 · cliente creado sin sesiones ni cobro → 0 cobros; ni aperturas ni abandonos inferidos', v(m, 'cobros_confirmados') === 0 && v(m, 'personas_cliente_stripe') === 1 && !m.some(r => /apertur|abandon/.test(r.metrica)));
  const s = checkoutSessions([{ user_id: 'b', status: 'expired' }, { user_id: 'b', status: 'complete' }]);
  ok('2 · sesión caducada y segundo intento completado → 2 intentos, 1 persona que completa', s.intentos === 2 && s.personas_que_completan === 1 && s.caducadas === 1);
  ok('2b · sin datos de Stripe las sesiones son desconocidas (null), no cero', checkoutSessions(undefined) === null);
  m = salesMetrics({ now: NOW, users: users(['c', 'c2']), payments: [pay('in_trial0', 'c', 0, { billing_reason: 'subscription_create', payment_intent_id: null }), pay('in_cred', 'c2', 0, { payment_intent_id: null })] });
  ok('3 · factura de prueba de 0 € o pagada con crédito → cero cobros', v(m, 'cobros_confirmados') === 0 && v(m, 'facturas_importe_cero') === 2);
  m = salesMetrics({ now: NOW, users: users(['d']), payments: [pay('in_oob', 'd', 799, { payment_intent_id: null })], subscriptions: [{ user_id: 'd', provider: 'stripe', plan: 'premium', status: 'active', created_at: '2027-01-01T00:00:00Z' }] });
  ok('4 · importe > 0 sin payment intent → pendiente de conciliación; la suscripción queda «comercial pendiente»', v(m, 'cobros_confirmados') === 0 && v(m, 'facturas_pendiente_conciliacion') === 1 && v(m, 'suscripciones_comercial_pendiente') === 1);
  m = salesMetrics({ now: NOW, users: users(['e']), subscriptions: [{ user_id: 'e', provider: 'stripe', plan: 'premium', status: 'active', created_at: '2026-09-01T00:00:00Z' }], payments: [pay('in_x', 'zz', 0, { livemode: false })] });
  ok('4b · suscripción activa anterior a la cobertura y sin cobro → «histórica sin evidencia», nunca atribuida a nadie', v(m, 'suscripciones_historica_sin_evidencia') === 1);
  m = salesMetrics({ now: NOW, users: users(['f']), payments: [pay('in_f1', 'f', 799, { billing_reason: 'subscription_create', paid_at: '2027-01-01T00:00:00Z' }), pay('in_f2', 'f', 799, { paid_at: '2027-02-01T00:00:00Z' })] });
  ok('5 · renovación de la misma suscripción → 1 primer cobro + 1 renovación', v(m, 'cobros_primer_cobro') === 1 && v(m, 'cobros_renovacion') === 1 && v(m, 'bruto_cents', 'EUR') === 1598);
  m = salesMetrics({ now: NOW, users: users(['g']), payments: [pay('in_g1', 'g', 799, { subscription_id: 'sub_1', billing_reason: 'subscription_create' }), pay('in_g2', 'g', 799, { subscription_id: 'sub_2', billing_reason: 'subscription_create', paid_at: '2027-02-01T00:00:00Z' })] });
  ok('6 · segundo cobro de una suscripción NUEVA → «otro, revisar», no renovación; 1 persona y 2 suscripciones', v(m, 'cobros_otro_revisar') === 1 && v(m, 'cobros_renovacion') === 0 && v(m, 'personas_con_cobro_confirmado') === 1 && v(m, 'suscripciones_con_cobro_confirmado') === 2);
  m = salesMetrics({ now: NOW, users: users(['h']), payments: [pay('in_h1', 'h', 799)], refunds: [{ provider: 'stripe', payment_intent_id: 'pi_in_h1', amount_refunded_cents: 999, livemode: true }] });
  ok('7 · reembolso (limitado al cobro) → histórico conservado y neto cero', v(m, 'bruto_cents', 'EUR') === 799 && v(m, 'reembolsado_cents', 'EUR') === 799 && v(m, 'neto_antes_comisiones_cents', 'EUR') === 0);
  m = salesMetrics({ now: NOW, users: users(['q', 'fo', 'co']), overrides: [{ user_id: 'q', reason: 'qa' }, { user_id: 'fo', reason: 'founder' }, { user_id: 'co', reason: 'comp' }],
    payments: ['q', 'fo', 'co'].map(u => pay('in_' + u, u, 799)), disputes: [{ provider: 'stripe', payment_intent_id: 'pi_in_q', status: 'lost', currency: 'EUR', livemode: true }] });
  ok('8 · QA, fundador y cortesía → cero ventas; sus disputas tampoco cuentan; cortesía aparte', v(m, 'cobros_confirmados') === 0 && v(m, 'facturas_interna') === 2 && v(m, 'facturas_cortesia') === 1 && v(m, 'personas_cortesia') === 1 && v(m, 'disputas_lost', 'EUR') === 0);
  m = salesMetrics({ now: NOW, users: users(['i', 'j']), payments: [pay('in_i', 'i', 799), pay('in_j', 'j', 899, { currency: 'USD' }), pay('in_t', 'i', 799, { livemode: false })] });
  ok('9 · monedas separadas y modo prueba aparte', v(m, 'bruto_cents', 'EUR') === 799 && v(m, 'bruto_cents', 'USD') === 899 && v(m, 'facturas_prueba') === 1);
  const sub = (u, ts, te) => ({ user_id: u, provider: 'stripe', plan: 'premium', status: 'active', trial_start: ts, trial_end: te, created_at: ts, provider_subscription_id: 'sub_' + u });
  m = salesMetrics({ now: NOW, users: users(['t1', 't2', 't3']), subscriptions: [sub('t1', '2027-01-01T00:00:00Z', '2027-01-31T00:00:00Z'), sub('t2', '2027-01-01T00:00:00Z', '2027-01-31T00:00:00Z'), sub('t3', '2027-02-01T00:00:00Z', '2027-02-27T00:00:00Z')],
    payments: [pay('in_t1', 't1', 799, { paid_at: '2027-02-02T12:00:00Z' }), pay('in_t2', 't2', 799, { paid_at: '2027-02-05T00:00:00Z' })] });
  const c = metric(m, 'conversion_prueba_3d');
  ok('10 · conversión con 3 días de margen: t1 a los 2,5 días sí; t2 a los 5 no; t3 aún en margen → 1/2', c.valor === 1 && c.denominador === 2 && v(m, 'pruebas_en_curso_o_margen') === 1);
  // AUR-015 · la conversión de UNA prueba exige el cobro de SU suscripción
  const tr = (u, subId) => ({ user_id: u, provider: 'stripe', plan: 'premium', status: 'active', trial_start: '2027-01-01T00:00:00Z', trial_end: '2027-01-31T00:00:00Z', created_at: '2027-01-01T00:00:00Z', provider_subscription_id: subId });
  m = salesMetrics({ now: NOW, users: users(['u']), subscriptions: [tr('u', 'sub_A')], payments: [pay('in_b', 'u', 6999, { subscription_id: 'sub_B', paid_at: '2027-01-15T00:00:00Z' })] });
  ok('12 · AUDITORÍA: prueba A y pago de la suscripción B ⇒ A 0/1 (no 1/1); C = 1; la persona sí paga (B 1/1)',
    metric(m, 'conversion_prueba_3d').valor === 0 && metric(m, 'conversion_prueba_3d').denominador === 1 && v(m, 'pruebas_con_compra_de_otra_suscripcion') === 1 && metric(m, 'conversion_persona_tras_prueba').valor === 1);
  m = salesMetrics({ now: NOW, users: users(['w']), subscriptions: [tr('w', null)], payments: [pay('in_w', 'w', 799, { subscription_id: 'sub_w', paid_at: '2027-01-15T00:00:00Z' })] });
  ok('13 · sin identificador de suscripción en la prueba ⇒ pendiente de conciliación, fuera del denominador y fuera de C',
    v(m, 'pruebas_pendiente_conciliacion') === 1 && metric(m, 'conversion_prueba_3d').denominador === 0 && v(m, 'pruebas_con_compra_de_otra_suscripcion') === 0);
  m = salesMetrics({ now: NOW, users: users(['x']), subscriptions: [tr('x', 'sub_x')], payments: [pay('in_x', 'x', 799, { subscription_id: 'sub_x', paid_at: '2027-01-20T00:00:00Z' })] });
  ok('14 · cobro de SU suscripción en la ventana ⇒ convierte (1/1)', metric(m, 'conversion_prueba_3d').valor === 1 && metric(m, 'conversion_prueba_3d').denominador === 1);
  const uni = f => { const t = fs.readFileSync(path.join(__dirname, '..', 'db', f), 'utf8'); const mm = t.match(/-- UNIVERSO:BEGIN[^\n]*\n([\s\S]*?)-- UNIVERSO:END/); return mm && mm[1].replace(/\s+/g, ' ').trim(); };
  ok('11 · el SQL usa el universo común y es solo lectura', uni('aur007_sales_report_readonly.sql') === uni('aur011_founder_read_growth_1.sql')
    && !/\b(insert\s+into|update\s+\S+\s+set|delete\s+from|drop\s+\w+|alter\s+\w+|grant\s+\w+|truncate)\b/i.test(fs.readFileSync(path.join(__dirname, '..', 'db', 'aur007_sales_report_readonly.sql'), 'utf8').replace(/--.*$/gm, '')));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
