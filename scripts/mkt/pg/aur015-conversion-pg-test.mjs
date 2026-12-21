// AUR-015 · Conversión de prueba vinculada a SU suscripción, en PostgreSQL real (PGlite) con las migraciones reales.
// Los cobros los escribe la función REAL del webhook; SQL (db/aur007) y JS (sales-metrics.mjs) deben coincidir.
// Distingue A (prueba concreta), B (persona que paga) y C (compra de otra suscripción). Datos FICTICIOS.
// Uso: PGLITE_PATH=<node_modules con @electric-sql/pglite> node scripts/mkt/pg/aur015-conversion-pg-test.mjs [--json salida.json]
import fs from 'node:fs';
import { pgEnv, uid } from './pg-env.mjs';
import { salesMetrics, metric } from '../sales-metrics.mjs';
const { db, log } = await pgEnv(['db/monetization_commercial_truth_1.sql', 'db/monetization_m04_billing_stripe_1.sql', 'db/billing_payments_1.sql',
  'db/billing_payment_breakdown_1.sql', 'db/funnel_events_1.sql', 'db/portfolio_snapshots_1.sql']);
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
ok('0 · migraciones reales cargadas', log.every(l => l.startsWith('OK')), log.join(' | '));
const DAY = 86400000, NOW = Date.now(), ago = d => new Date(NOW - d * DAY).toISOString();
await db.exec(`insert into public.billing_prices (provider, provider_price_id, plan, billing_interval, amount_cents, currency, trial_days, active) values
  ('stripe','price_m','premium','month',799,'EUR',30,true), ('stripe','price_y','premium','year',6999,'EUR',0,true)`);
const P = ['audit', 'conv', 'nosubid', 'nullinv', 'refund', 'late', 'change', 'reactiv', 'dup', 'live'];
for (const p of P) { await db.query('insert into auth.users (id, created_at, email_confirmed_at) values ($1,$2,$2)', [uid(p), ago(60)]);
  await db.query("insert into public.billing_customers (provider, user_id, provider_customer_id) values ('stripe',$1,$2)", [uid(p), 'cus_' + p]); }
let n = 0;
const ev = (type, f, id) => db.query(`select public.aurix_billing_record_payment_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) as r`, [
  'stripe', id || 'evt_' + (++n), type, f.at || ago(1), true, 'cus_' + f.cus, f.inv || null, f.sub === undefined ? 'sub_' + f.cus : f.sub, f.pi === undefined ? 'pi_' + f.inv : f.pi, null,
  f.price || 'price_m', f.amount, 'eur', f.reason || 'subscription_cycle', f.paid || null, null, null]);
const sub = (p, o) => db.query(`insert into public.subscriptions (user_id, plan, status, provider, billing_interval, trial_start, trial_end, current_period_end, price_amount_cents, price_currency, provider_subscription_id)
  values ($1,'premium',$2,'stripe','month',$3,$4,$5,799,'EUR',$6)`, [uid(p), o.status || 'active', o.ts, o.te, ago(-20), o.subId === undefined ? 'sub_' + p : o.subId]);
// Todas las pruebas: 30 días, acabadas hace 10 (maduras), salvo «live».
const TS = ago(40), TE = ago(10), INWIN = ago(9);
// 1 · AUDITORÍA: prueba de la suscripción A y, durante ella, pago de la suscripción B ⇒ A no convierte; C sí; B (persona) sí
await sub('audit', { ts: TS, te: TE, subId: 'sub_audit_A' });
await ev('invoice.paid', { cus: 'audit', inv: 'in_audit_B', amount: 6999, sub: 'sub_audit_B', reason: 'subscription_create', price: 'price_y', paid: ago(20) });
// 2 · convierte de verdad: cobro de SU suscripción dentro de la ventana (y el evento llega duplicado y en desorden)
await sub('conv', { ts: TS, te: TE });
await ev('invoice.paid', { cus: 'conv', inv: 'in_conv1', amount: 799, paid: INWIN }, 'evt_conv');
await ev('invoice.paid', { cus: 'conv', inv: 'in_conv1', amount: 799, paid: INWIN }, 'evt_conv');
await ev('invoice.paid', { cus: 'conv', inv: 'in_conv0', amount: 0, pi: null, reason: 'subscription_create', paid: TS }); // factura de 0 al empezar, llegada después
// 3 · la suscripción de la prueba no tiene identificador ⇒ pendiente de conciliación
await sub('nosubid', { ts: TS, te: TE, subId: null });
await ev('invoice.paid', { cus: 'nosubid', inv: 'in_nosubid1', amount: 799, paid: INWIN });
// 4 · cobro en la ventana cuya factura no trae suscripción ⇒ pendiente
await sub('nullinv', { ts: TS, te: TE });
await ev('invoice.paid', { cus: 'nullinv', inv: 'in_nullinv1', amount: 799, sub: null, paid: INWIN });
// 5 · convierte y después se reembolsa entero ⇒ sigue siendo conversión, contada también como reembolsada
await sub('refund', { ts: TS, te: TE });
await ev('invoice.paid', { cus: 'refund', inv: 'in_refund1', amount: 799, paid: INWIN });
await ev('charge.refunded', { cus: 'refund', inv: null, sub: null, pi: 'pi_in_refund1', amount: 799, at: ago(5) });
// 6 · paga su suscripción, pero fuera del margen de 3 días ⇒ A no; B sí
await sub('late', { ts: TS, te: TE });
await ev('invoice.paid', { cus: 'late', inv: 'in_late1', amount: 799, paid: ago(5) });
// 7 · cambio de plan (prorrata) sobre la MISMA suscripción en la ventana ⇒ convierte
await sub('change', { ts: TS, te: TE });
await ev('invoice.paid', { cus: 'change', inv: 'in_change1', amount: 6200, reason: 'subscription_update', price: 'price_y', paid: INWIN });
// 8 · cancela y se reactiva con una suscripción NUEVA: la fila vigente es la nueva (sin prueba); la prueba antigua no se ve
await sub('reactiv', { ts: null, te: null, subId: 'sub_reactiv_2' });
await ev('invoice.paid', { cus: 'reactiv', inv: 'in_reactiv2', amount: 799, sub: 'sub_reactiv_2', reason: 'subscription_create', paid: ago(3) });
// 9 · pago fallido y reintento cobrado de su suscripción ⇒ convierte (el fallido no escribe fila)
await sub('dup', { ts: TS, te: TE });
await ev('invoice.payment_failed', { cus: 'dup', inv: 'in_dup1', amount: 799, paid: ago(10) });
await ev('invoice.paid', { cus: 'dup', inv: 'in_dup1', amount: 799, paid: INWIN });
// 10 · prueba en curso
await sub('live', { status: 'trialing', ts: ago(5), te: ago(-25) });

const sql = fs.readFileSync(new URL('../../../db/aur007_sales_report_readonly.sql', import.meta.url), 'utf8');
let rows, now; await db.transaction(async tx => { now = (await tx.query('select now() as n')).rows[0].n; rows = (await tx.query(sql)).rows; });
const tbl = async q => (await db.query(q)).rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])));
const js = salesMetrics({ now: new Date(now).toISOString(), users: await tbl('select id from auth.users'), overrides: [], customers: await tbl('select user_id, provider from public.billing_customers'),
  subscriptions: await tbl('select user_id, provider, plan, status, trial_start, trial_end, created_at, provider_subscription_id from public.subscriptions'),
  payments: await tbl('select invoice_id, user_id, subscription_id, payment_intent_id, amount_paid_cents, currency, billing_reason, paid_at, livemode, plan, provider, recorded_at from public.billing_payments'),
  refunds: await tbl('select payment_intent_id, amount_refunded_cents, livemode, provider from public.billing_refunds'), disputes: [] });
const norm = rs => rs.map(r => ({ metrica: r.metrica, moneda: r.moneda ?? null, valor: Number(r.valor), denominador: r.denominador == null ? null : Number(r.denominador) }))
  .sort((a, b) => (a.metrica + '|' + (a.moneda || '') < b.metrica + '|' + (b.moneda || '') ? -1 : 1));
const S = norm(rows), J = norm(js);
ok('1 · SQL y JS dan exactamente las mismas filas', JSON.stringify(S) === JSON.stringify(J), '\n  SQL ' + JSON.stringify(S) + '\n  JS  ' + JSON.stringify(J));
const fr = m => { const r = metric(S, m); return r ? `${r.valor}/${r.denominador}` : 'n/a'; }, v = m => (metric(S, m) || { valor: 0 }).valor;
ok('2 · A · conversión de la prueba concreta = conv, refund, change, dup de 6 vinculables (audit y late no)', fr('conversion_prueba_3d') === '4/6', fr('conversion_prueba_3d'));
ok('3 · el caso de la auditoría ya NO da 1/1: la prueba A no convierte por el pago de la suscripción B', v('pruebas_con_compra_de_otra_suscripcion') === 1);
ok('4 · sin identificador de suscripción (prueba o factura) ⇒ pendiente de conciliación, fuera del denominador', v('pruebas_pendiente_conciliacion') === 2);
ok('5 · B · la persona termina pagando: 8 de 8 pruebas maduras', fr('conversion_persona_tras_prueba') === '8/8', fr('conversion_persona_tras_prueba'));
ok('6 · reembolso total: la conversión se mantiene y se cuenta aparte', v('pruebas_convertidas_reembolsadas') === 1);
ok('7 · prueba en curso fuera de los denominadores', v('pruebas_en_curso_o_margen') === 1);
ok('8 · reactivación con suscripción nueva: la prueba antigua no existe en subscriptions (límite declarado)', !(await db.query("select 1 from public.subscriptions where user_id = $1 and trial_start is not null", [uid('reactiv')])).rows.length);
const jsonArg = process.argv.indexOf('--json'); if (jsonArg > 0) fs.writeFileSync(process.argv[jsonArg + 1], JSON.stringify({ sql: S, js: J, resultados: res }, null, 1));
console.log(res.join('\n')); console.log(`\n${res.filter(r => r.startsWith('PASS')).length}/${res.length} ${res.some(r => r.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
