// ════════════════════════════════════════════════════════════════════════════
// v882 · ¿PUEDE ESTA CUENTA USAR LA PRUEBA? — sólo lectura, para que la app no prometa lo que el cobro niega
// ════════════════════════════════════════════════════════════════════════════
// La oferta de bienvenida y la etiqueta «30 días gratis» del Panel preguntan aquí antes de mostrarse. La
// respuesta sale de la MISMA regla que aplica el checkout (`trialEligibility`, una prueba por cuenta) y del
// MISMO catálogo: prueba sólo si las DOS modalidades tienen los mismos días (si no, el usuario podría elegir la
// que cobra hoy). Prefijo `_`: entra por `[op].js` (el plan de Vercel está en el tope de funciones).
// No abre sesiones, no escribe nada y no expone ningún identificador del proveedor.
import { trialEligibility } from './_checkout.js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ozcasyufbknnuemllwso.supabase.co';
const ANON_KEY     = process.env.SUPABASE_ANON_KEY || 'sb_publishable_wlZsjnPGXay9jsRqcXA08Q_bVhmI7sU';
// Mismo origen permitido que el checkout (M.06: sólo el dominio canónico salvo configuración explícita).
const ALLOWED_ORIGINS = (process.env.BILLING_ALLOWED_ORIGINS || 'https://app.aurixsystem.io')
  .split(',').map(s => s.trim()).filter(Boolean);
const STRIPE_API_VERSION = process.env.STRIPE_API_VERSION || '2024-06-20';

function isAllowedOrigin(o) { return !!o && (ALLOWED_ORIGINS.includes(o) || /^http:\/\/localhost(:\d+)?$/.test(o)); }

export default async function handler(req, res) {
  const o = (req.headers && req.headers.origin) || '';
  res.setHeader('Access-Control-Allow-Origin', isAllowedOrigin(o) ? o : ALLOWED_ORIGINS[0]);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  if (!isAllowedOrigin(o)) return res.status(403).json({ ok: false, error: 'forbidden_origin' });

  const STRIPE_KEY  = String(process.env.STRIPE_SECRET_KEY || '').trim();
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!STRIPE_KEY || !SERVICE_KEY || /^pk_/.test(STRIPE_KEY)) return res.status(503).json({ ok: false, error: 'billing_unconfigured' });

  const auth = (req.headers && req.headers.authorization) || '';
  const token = /^Bearer\s+(.+)$/i.test(auth) ? auth.replace(/^Bearer\s+/i, '').trim() : '';
  if (!token || token.length < 20) return res.status(401).json({ ok: false, error: 'unauthenticated' });
  let user = null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` } });
    if (r.ok) user = await r.json().catch(() => null);
  } catch (_) { user = null; }
  if (!user || !user.id) return res.status(401).json({ ok: false, error: 'unauthenticated' });

  const sb = (path) => fetch(`${SUPABASE_URL}/rest/v1${path}`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` } });
  const stripeGet = (path) => fetch(`https://api.stripe.com/v1${path}`, { headers: { Authorization: `Bearer ${STRIPE_KEY}`, 'Stripe-Version': STRIPE_API_VERSION } });

  try {
    // Catálogo: los días de prueba de las DOS modalidades activas. Distintos o cero ⇒ no hay oferta.
    const rp = await sb(`/billing_prices?provider=eq.stripe&plan=eq.premium&active=is.true&select=billing_interval,trial_days`);
    const rows = rp.ok ? await rp.json().catch(() => null) : null;
    if (!Array.isArray(rows)) throw new Error(`prices ${rp.status}`);
    const days = ['year', 'month'].map(iv => { const x = rows.find(r => r && r.billing_interval === iv); return x ? Math.floor(Number(x.trial_days) || 0) : 0; });
    const trialDays = (days[0] > 0 && days[0] === days[1]) ? days[0] : 0;
    if (!trialDays) return res.status(200).json({ ok: true, eligible: false, trial_days: 0 });
    const rc = await sb(`/billing_customers?provider=eq.stripe&user_id=eq.${user.id}&select=provider_customer_id`);
    const cs = rc.ok ? await rc.json().catch(() => null) : null;
    if (!Array.isArray(cs)) throw new Error(`customers ${rc.status}`);
    const customerId = (cs[0] && cs[0].provider_customer_id) || null;
    const eligible = await trialEligibility({ sb, stripeGet, userId: user.id, customerId });
    return res.status(200).json({ ok: true, eligible: !!eligible, trial_days: eligible ? trialDays : 0 });
  } catch (e) {
    console.error('[billing/trial] check failed', (e && e.message) || e);
    // Sin poder comprobarlo, la app NO ofrece la prueba (fail closed hacia no prometer).
    return res.status(503).json({ ok: false, error: 'check_failed' });
  }
}
