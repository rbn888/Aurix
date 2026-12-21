// AUR-013 · Ventas en PostgreSQL real (PGlite) con las migraciones reales. Los cobros, reembolsos y disputas
// los ESCRIBE la función real del webhook (aurix_billing_record_payment_event) a partir de eventos de Stripe
// FICTICIOS; después se ejecutan el SQL de AUR-007 v2 y la referencia JS sobre las mismas filas y se exige que
// coincidan. También comprueba que AUR-002 (embudo) usa el mismo universo. Todos los datos son FICTICIOS.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/aur013-sales-pg-test.mjs [--json salida.json]
import fs from 'node:fs';
import { pgEnv, uid } from './pg-env.mjs';
import { salesMetrics, metric } from '../sales-metrics.mjs';

const MIG = ['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql'];
const { db, log, version } = await pgEnv(MIG);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
console.log(version); console.log(log.join('\n'));
const DAY = 86400000, NOW = Date.now(), ago = d => new Date(NOW - d * DAY).toISOString();

// ── Catálogo, personas y mapeo de clientes ──
// Un solo precio ACTIVO por plan e intervalo (billing_prices_active_uidx): el de USD va inactivo; el webhook lo
// resuelve igual por su id.
await db.exec(`insert into public.billing_prices (provider, provider_price_id, plan, billing_interval, amount_cents, currency, trial_days, active) values
  ('stripe','price_m','premium','month',799,'EUR',30,true), ('stripe','price_y','premium','year',6999,'EUR',0,true), ('stripe','price_usd','premium','month',899,'USD',0,false)`);
const people = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'q', 'fo', 'k', 'l', 'm', 'n1', 'n2', 'tr', 'x', 'nocus'];
for (const p of people) await db.query('insert into auth.users (id, created_at, email_confirmed_at) values ($1,$2,$2)', [uid(p), ago(60)]);
for (const p of people.filter(p => p !== 'nocus')) await db.query("insert into public.billing_customers (provider, user_id, provider_customer_id) values ('stripe',$1,$2)", [uid(p), 'cus_' + p]);
for (const [p, r] of [['q', 'qa'], ['fo', 'founder'], ['k', 'comp']]) await db.query("insert into public.entitlement_overrides (user_id, feature_key, reason, granted_by) values ($1,'*',$2,'fixture')", [uid(p), r]);

// ── Eventos por la función REAL del webhook ──
let n = 0; const outcomes = {};
async function ev(type, f, id) {
  const eid = id || 'evt_' + (++n);
  const r = (await db.query(`select public.aurix_billing_record_payment_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) as r`, [
    'stripe', eid, type, f.at || ago(1), f.live !== false, f.cus ? 'cus_' + f.cus : null, f.inv || null, f.sub || null, f.pi || null, f.ch || null,
    f.price || 'price_m', f.amount ?? null, f.cur || 'eur', f.reason || null, f.paid || f.at || null, f.dis || null, f.status || null])).rows[0].r;
  outcomes[eid] = r.outcome; return r.outcome;
}
const paid = (cus, inv, amount, o = {}) => ev('invoice.paid', { cus, inv, amount, pi: o.pi === undefined ? 'pi_' + inv : o.pi, sub: o.sub || 'sub_' + cus, reason: o.reason || 'subscription_cycle', paid: o.paid || ago(o.d ?? 5), price: o.price, cur: o.cur, live: o.live }, o.id);
// a · prueba de 30 días: factura de 0 al empezar y cobro 1 día después de acabar (dentro del margen de 3 días)
await paid('a', 'in_a0', 0, { pi: null, reason: 'subscription_create', d: 35 });
await paid('a', 'in_a1', 799, { d: 4 });
// b · pago fallido (no escribe nada) y reintento cobrado
const failed = await ev('invoice.payment_failed', { cus: 'b', inv: 'in_b1', amount: 799, sub: 'sub_b' });
await paid('b', 'in_b1', 799, { reason: 'subscription_create', d: 10 });
// c · el mismo evento entregado dos veces y un segundo evento distinto de la misma factura
await paid('c', 'in_c1', 799, { reason: 'subscription_create', d: 9, id: 'evt_c_dup' });
const dup = await paid('c', 'in_c1', 799, { reason: 'subscription_create', d: 9, id: 'evt_c_dup' });
await paid('c', 'in_c1', 1599, { reason: 'subscription_create', d: 9 }); // otro evento: NO cambia el importe guardado
// d · crédito: factura pagada con saldo (amount_paid = 0)
await paid('d', 'in_d1', 0, { pi: null, reason: 'subscription_cycle', d: 8 });
// e · primer cobro y dos renovaciones de la misma suscripción
await paid('e', 'in_e1', 799, { reason: 'subscription_create', d: 50 }); await paid('e', 'in_e2', 799, { d: 20 }); await paid('e', 'in_e3', 799, { d: 1 });
// f · cancela y vuelve con una suscripción NUEVA: el segundo cobro no es renovación
await paid('f', 'in_f1', 799, { reason: 'subscription_create', d: 40, sub: 'sub_f1' }); await paid('f', 'in_f2', 799, { reason: 'subscription_create', d: 3, sub: 'sub_f2' });
// g · cambio de plan con prorrata
await paid('g', 'in_g1', 799, { reason: 'subscription_create', d: 30 }); await paid('g', 'in_g2', 6200, { reason: 'subscription_update', d: 2, price: 'price_y' });
// h · reembolso parcial (dos eventos acumulados, llegados en desorden) · i · reembolso total
await paid('h', 'in_h1', 799, { reason: 'subscription_create', d: 12 });
await ev('charge.refunded', { cus: 'h', pi: 'pi_in_h1', amount: 300, at: ago(6) }); await ev('charge.refunded', { cus: 'h', pi: 'pi_in_h1', amount: 200, at: ago(7) });
await paid('i', 'in_i1', 799, { reason: 'subscription_create', d: 12 }); await ev('charge.refunded', { cus: 'i', pi: 'pi_in_i1', amount: 799, at: ago(6) });
// j · segunda moneda
await paid('j', 'in_j1', 899, { reason: 'subscription_create', d: 7, price: 'price_usd', cur: 'usd' });
// q, fo · internas; k · cortesía (con cobro y disputa que NO deben contar)
await paid('q', 'in_q1', 799, { reason: 'subscription_create', d: 7 }); await paid('fo', 'in_fo1', 799, { reason: 'subscription_create', d: 7 }); await paid('k', 'in_k1', 799, { reason: 'subscription_create', d: 7 });
await ev('charge.dispute.created', { cus: 'q', pi: 'pi_in_q1', dis: 'dp_q', amount: 799, status: 'needs_response', at: ago(5) });
// x · disputa comercial abierta y luego perdida (llegan en orden); y una disputa sin cobro conocido
await paid('x', 'in_x1', 799, { reason: 'subscription_create', d: 15 });
await ev('charge.dispute.created', { cus: 'x', pi: 'pi_in_x1', dis: 'dp_x', amount: 799, status: 'needs_response', at: ago(5) });
await ev('charge.dispute.closed', { cus: 'x', pi: 'pi_in_x1', dis: 'dp_x', amount: 799, status: 'lost', at: ago(2) });
await ev('charge.dispute.created', { pi: 'pi_desconocido', dis: 'dp_z', amount: 500, status: 'needs_response', at: ago(2) });
// l · cobro > 0 sin payment intent (pagado fuera de Stripe): se guarda, queda sin aplicar
const missing = await paid('l', 'in_l1', 799, { pi: null, reason: 'subscription_create', d: 3 });
// m · prueba acabada hace 10 días y cobro 5 días después del fin (fuera del margen)
await paid('m', 'in_m1', 799, { d: 5 });
// factura de modo prueba
await paid('tr', 'in_t1', 799, { live: false, d: 2 });

// ── Suscripciones (estado actual; las escribe otro escritor, aquí van como fixture) ──
const sub = (p, o) => db.query(`insert into public.subscriptions (user_id, plan, status, provider, billing_interval, trial_start, trial_end, current_period_end, price_amount_cents, price_currency, created_at, provider_subscription_id)
  values ($1,'premium',$2,'stripe','month',$3,$4,$5,799,'EUR',$6,$7)`, [uid(p), o.status || 'active', o.ts || null, o.te || null, o.cpe || ago(-20), o.created || new Date().toISOString(), o.subId === undefined ? 'sub_' + p : o.subId]);
await sub('a', { ts: ago(35), te: ago(5), created: ago(35) });          // convierte dentro del margen
await sub('m', { ts: ago(40), te: ago(10), created: ago(40) });         // cobra fuera del margen
await sub('tr', { status: 'trialing', ts: ago(5), te: ago(-25), created: ago(5) });
await sub('n1', { created: '2026-09-01T00:00:00Z' });                   // anterior a la cobertura de billing_payments
await sub('n2', {});                                                     // posterior y sin cobro
await sub('k', {}); await sub('q', {}); await sub('e', { created: ago(50) });

ok('E1 · el pago fallido no escribe fila (ignored_type)', failed === 'ignored_type' && (await db.query("select count(*)::int n from public.billing_payments where invoice_id = 'in_b1'")).rows[0].n === 1);
ok('E2 · el mismo evento dos veces → duplicate; otro evento de la misma factura no cambia el importe', dup === 'duplicate' && (await db.query("select amount_paid_cents a from public.billing_payments where invoice_id = 'in_c1'")).rows[0].a === 799);
ok('E3 · reembolsos en desorden: se guarda el acumulado mayor (300)', (await db.query("select amount_refunded_cents a from public.billing_refunds where payment_intent_id = 'pi_in_h1'")).rows[0].a === 300);
ok('E4 · cobro sin payment intent: fila guardada y evento sin aplicar (missing_link, Stripe reintenta)', missing === 'missing_link');

// ── SQL de AUR-007 v2 frente a la referencia JS, sobre las MISMAS filas ──
const sqlText = fs.readFileSync(new URL('../../../db/aur007_sales_report_readonly.sql', import.meta.url), 'utf8');
let sqlRows, nowDb;
await db.transaction(async tx => { nowDb = (await tx.query('select now() as n')).rows[0].n; sqlRows = (await tx.query(sqlText)).rows; });
const tbl = async q => (await db.query(q)).rows;
const input = {
  now: new Date(nowDb).toISOString(),
  users: await tbl('select id from auth.users'),
  overrides: await tbl('select user_id, reason from public.entitlement_overrides'),
  customers: await tbl('select user_id, provider from public.billing_customers'),
  subscriptions: (await tbl('select user_id, provider, plan, status, trial_start, trial_end, created_at, provider_subscription_id from public.subscriptions')),
  payments: await tbl('select invoice_id, user_id, subscription_id, payment_intent_id, amount_paid_cents, currency, billing_reason, paid_at, livemode, plan, provider, recorded_at from public.billing_payments'),
  refunds: await tbl('select payment_intent_id, amount_refunded_cents, livemode, provider from public.billing_refunds'),
  disputes: await tbl('select payment_intent_id, status, currency, livemode, provider from public.billing_disputes'),
};
for (const k of ['subscriptions', 'payments']) input[k] = input[k].map(r => Object.fromEntries(Object.entries(r).map(([c, v]) => [c, v instanceof Date ? v.toISOString() : v])));
const norm = rows => rows.map(r => ({ metrica: r.metrica, moneda: r.moneda ?? null, valor: Number(r.valor), denominador: r.denominador == null ? null : Number(r.denominador) }))
  .sort((a, b) => (a.metrica + '|' + (a.moneda || '') < b.metrica + '|' + (b.moneda || '') ? -1 : 1));
const S = norm(sqlRows), J = norm(salesMetrics(input));
const same = JSON.stringify(S) === JSON.stringify(J);
ok('V0 · SQL y JS dan exactamente las mismas filas', same, same ? '' : '\n  SQL ' + JSON.stringify(S) + '\n  JS  ' + JSON.stringify(J));
const v = (m, cur = null) => { const r = metric(S, m, cur); return r ? r.valor : 0; };
const fr = m => { const r = metric(S, m); return r ? `${r.valor}/${r.denominador}` : 'n/a'; };
ok('V1 · fuera fundador y QA en cobros, disputas y suscripciones; cortesía aparte', v('facturas_interna') === 2 && v('facturas_cortesia') === 1 && v('personas_cortesia') === 1 && v('suscripciones_interna') === 1 && v('suscripciones_cortesia') === 1 && v('disputas_needs_response', 'EUR') === 0);
ok('V2 · personas con cobro / clientes comerciales (num/den)', fr('personas_con_cobro_confirmado') === '11/16', fr('personas_con_cobro_confirmado'));
ok('V3 · personas frente a suscripciones (f tiene dos suscripciones)', v('personas_con_cobro_confirmado') === 11 && v('suscripciones_con_cobro_confirmado') === 12);
ok('V4 · tipos: 11 primeros, 2 renovaciones (solo e), 1 cambio de plan (g), 1 «otro, revisar» (f con suscripción nueva)', v('cobros_primer_cobro') === 11 && v('cobros_renovacion') === 2 && v('cobros_cambio_de_plan') === 1 && v('cobros_otro_revisar') === 1);
ok('V5 · el pago fallido no cuenta; el reintento sí (b) y el duplicado no suma', v('cobros_confirmados') === 15);
ok('V6 · crédito y factura de prueba de 0 € no son cobros; modo prueba aparte; sin payment intent pendiente', v('facturas_importe_cero') === 2 && v('facturas_prueba') === 1 && v('facturas_pendiente_conciliacion') === 1);
ok('V7 · importes por moneda: EUR y USD separados; reembolso limitado y neto', v('bruto_cents', 'USD') === 899 && v('reembolsado_cents', 'EUR') === 1099 && v('neto_antes_comisiones_cents', 'EUR') === v('bruto_cents', 'EUR') - 1099);
ok('V8 · disputas: la comercial con su último estado (lost); la de QA fuera; la desconocida aparte', v('disputas_lost', 'EUR') === 1 && v('disputas_sin_vinculo', 'EUR') === 1);
ok('V9 · conversión de prueba con margen de 3 días: a convierte, m no (num/den)', fr('conversion_prueba_3d') === '1/2' && v('pruebas_en_curso_o_margen') === 1, fr('conversion_prueba_3d'));
ok('V10 · conciliación inversa: histórica sin evidencia, comercial pendiente, en prueba y con evidencia', v('suscripciones_historica_sin_evidencia') === 1 && v('suscripciones_comercial_pendiente') === 1 && v('suscripciones_en_prueba') === 1 && v('suscripciones_con_evidencia') === 3);
ok('V11 · clientes de Stripe = personas con cliente; no se infieren aperturas ni abandonos', v('personas_cliente_stripe') === 16 && !S.some(r => /apertur|abandon/.test(r.metrica)));

// ── AUR-002 (embudo) sobre la misma base: mismo universo ──
const f002 = fs.readFileSync(new URL('../../../db/aur002_funnel_report_readonly.sql', import.meta.url), 'utf8');
let f2; try { f2 = (await db.query(f002)).rows; } catch (e) { f2 = e.message; }
ok('F1 · AUR-002 se ejecuta en PostgreSQL real', Array.isArray(f2), Array.isArray(f2) ? '' : f2);
if (Array.isArray(f2)) {
  const tot = k => f2.reduce((s, r) => s + Number(r[k] || 0), 0);
  ok('F2 · AUR-002: cortesía fuera de los totales (aparte) y QA/fundador fuera', tot('registro_iniciado') === 17 && tot('cortesia_aparte') === 1, JSON.stringify({ reg: tot('registro_iniciado'), cort: tot('cortesia_aparte') }));
  ok('F3 · AUR-002 y AUR-007 cuentan los mismos pagadores', tot('pago_confirmado') === v('personas_con_cobro_confirmado'), `${tot('pago_confirmado')} vs ${v('personas_con_cobro_confirmado')}`);
}
const jsonArg = process.argv.indexOf('--json');
if (jsonArg > 0) fs.writeFileSync(process.argv[jsonArg + 1], JSON.stringify({ version, migraciones: log, resultados_eventos: outcomes, sql: S, js: J, aur002: f2, resultados: res }, null, 1));
console.log(res.join('\n'));
console.log(`\n${res.filter(r => r.startsWith('PASS')).length}/${res.length} ${res.some(r => r.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
