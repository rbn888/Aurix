// Arranca un PostgreSQL DESECHABLE (PGlite) con el shim de Supabase y las migraciones reales indicadas.
// PGLITE_PATH = carpeta node_modules donde está @electric-sql/pglite (no es dependencia del repo).
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
export async function pgEnv(migrations) {
  const req = createRequire(path.join(process.env.PGLITE_PATH || '', 'x.js'));
  const { PGlite } = await import(req.resolve('@electric-sql/pglite'));
  const db = new PGlite();
  const log = [];
  try { await db.exec(fs.readFileSync(path.join(ROOT, 'scripts/mkt/pg/supabase-shim.sql'), 'utf8')); log.push('OK   shim'); }
  catch (e) { log.push('FAIL shim · ' + e.message); }
  for (const m of migrations) {
    // Marcador de una migración aún sin el instante real (se rellena antes de aplicarla): valor de prueba fijo.
    try { await db.exec(fs.readFileSync(path.join(ROOT, m), 'utf8').replace(/'__HASTA_V936__'/g, "'2026-12-21T18:00:00Z'")); log.push('OK   ' + m); }
    catch (e) { log.push('FAIL ' + m + ' · ' + e.message); try { await db.exec('rollback'); } catch (_) {} }
  }
  const version = (await db.query('select version()')).rows[0].version;
  return { db, log, version };
}

// Identificadores de fixture legibles ('a', 'qa1'…) → uuid determinista. Todo es FICTICIO.
export const uid = s => '00000000-0000-4000-8000-' + Buffer.from(String(s)).toString('hex').padStart(12, '0').slice(-12);
const T = ['billing_disputes', 'billing_refunds', 'billing_payments', 'billing_events', 'billing_customers', 'subscriptions',
  'entitlement_overrides', 'funnel_events', 'portfolio_snapshots', 'billing_prices'];
export async function reset(db) { await db.exec(`truncate ${T.map(t => 'public.' + t).join(', ')} cascade; delete from auth.users;`); }
// Los valores por defecto se aplican UNA vez aquí, para que SQL y JS reciban exactamente los mismos datos.
export function normalize(fx) {
  return { ...fx,
    subscriptions: (fx.subscriptions || []).map(s => ({ provider: 'stripe', plan: 'premium', status: 'active', ...s })),
    payments: (fx.payments || []).map((p, i) => ({ provider: 'stripe', plan: 'premium', livemode: true, invoice_id: 'in_fx_' + i, ...p })) };
}
export async function load(db, fx0) {
  const fx = normalize(fx0);
  // AUR-028 · huecos de medición: si el fixture los declara, sustituyen a los de la migración (SQL y JS leen los mismos).
  if (fx.huecos) { await db.exec('delete from public.aurix_measurement_gaps');
    for (const h of fx.huecos) await db.query("insert into public.aurix_measurement_gaps (id, medida, desde, hasta, motivo) values ($1,'activacion',$2,$3,$4)", [h.id, h.desde, h.hasta, h.motivo]); }
  for (const u of fx.users || []) await db.query('insert into auth.users (id, created_at, email_confirmed_at, raw_user_meta_data) values ($1,$2,$3,$4)',
    [uid(u.id), u.created_at, u.email_confirmed_at || null, JSON.stringify(u.raw_user_meta_data || {})]);
  for (const o of fx.overrides || []) await db.query("insert into public.entitlement_overrides (user_id, feature_key, allowed, reason, granted_by) values ($1,'*',$2,$3,'fixture')",
    [uid(o.user_id), o.reason !== 'qa', o.reason]);
  for (const s of fx.snapshots || []) await db.query('insert into public.portfolio_snapshots (user_id, ts, total_value_usd, asset_count) values ($1,$2,$3,$4)',
    [uid(s.user_id), s.ts, s.total_value_usd, s.asset_count]);
  for (const e of fx.events || []) await db.query('insert into public.funnel_events (user_id, step, created_at) values ($1,$2,$3)', [uid(e.user_id), e.step, e.created_at]);
  for (const s of fx.subscriptions || []) await db.query(`insert into public.subscriptions (user_id, plan, status, provider, billing_interval, trial_start, trial_end,
      current_period_start, current_period_end, price_amount_cents, price_currency, provider_subscription_id, created_at)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,coalesce($13::timestamptz, now()))`,
    [uid(s.user_id), s.plan || 'premium', s.status || 'active', s.provider || 'stripe', s.billing_interval || 'month', s.trial_start || null, s.trial_end || null,
     s.current_period_start || null, s.current_period_end || '2099-01-01T00:00:00Z', s.price_amount_cents ?? 799, s.price_currency || 'EUR', s.subscription_id || null, s.created_at || null]);
  for (const p of fx.payments || []) await db.query(`insert into public.billing_payments (provider, invoice_id, user_id, subscription_id, payment_intent_id, plan,
      amount_paid_cents, currency, billing_reason, paid_at, livemode, event_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [p.provider || 'stripe', p.invoice_id, uid(p.user_id), p.subscription_id || null, p.payment_intent_id || null,
     p.plan, p.amount_paid_cents, p.currency || 'EUR', p.billing_reason || null, p.paid_at || '2026-12-01T00:00:00Z', p.livemode !== false, 'evt_fx']);
}
