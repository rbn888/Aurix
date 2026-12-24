// ════════════════════════════════════════════════════════════════════════════
// AURIX-ACADEMY-CONTROL-V1 · CONTROL: POST /api/control/academy
// Contrato `aurix.academy-control.v1` (espejo de founder-core/contracts/
// aurix-academy-control.ts en Founder Platform).
// ════════════════════════════════════════════════════════════════════════════
// El fundador ve Aurix Academy desde Founder y resuelve las solicitudes de la
// comunidad de Telegram. Dos acciones:
//   · `academy.read`       — recuentos agregados (plazas, elecciones, compras,
//     actividad, certificados, por curso; sin identificar a nadie y sin cuentas
//     internas) y la cola de solicitudes de la comunidad. Sin efectos.
//   · `community.resolve`  — aprobar (con el enlace personal https://t.me/…) o
//     rechazar UNA solicitud pendiente. La regla vive en la BD
//     (`aurix_academy_control_apply`, db/academy_control_1.sql): idempotente por
//     actionId + huella y cada acto queda en academy.control_actions.
//
// Nunca toca plazas, compras, Stripe, precios ni el contenido de los cursos.
// Credencial PROPIA (`AURIX_ACADEMY_CONTROL_TOKEN`, ≥ 32, distinta de
// cualquier otro secreto), sin CORS, sin cookies, no-store, cuerpo ≤ 8 KB. Lo
// que no valida se rechaza ENTERO (400). Nada de esto escribe en logs.
//
// RUTA SIN FUNCIÓN NUEVA: vercel.json reescribe /api/control/academy a
// `api/read/[surface].mjs` (superficie `control-academy`).
// ════════════════════════════════════════════════════════════════════════════

import { createHash, timingSafeEqual } from 'node:crypto';

export const ACADEMY_CONTROL_CONTRACT = 'aurix.academy-control.v1';
const MIN_LENGTH = 32;
const MAX_BODY = 8 * 1024;
const TIMEOUT_MS = 8_000;
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ozcasyufbknnuemllwso.supabase.co';
export const COMMUNITY_OPERATIONS = ['community.approve', 'community.reject'];
export const TELEGRAM_LINK = /^https:\/\/t\.me\/[A-Za-z0-9_+/-]+$/;

// Compartir valor con cualquiera de estos deshabilita el control.
const FOREIGN_SECRET_ENVS = [
  'AURIX_FOUNDER_READ_TOKEN',
  'AURIX_AFFILIATE_CONTROL_TOKEN',
  'AURIX_PREMIUM_CONTROL_TOKEN',
  'AURIX_PROMOTIONS_CONTROL_TOKEN',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_KEY',
  'RESEND_API_KEY',
  'TWELVE_API_KEY',
  'COINGECKO_DEMO_API_KEY',
  'CRON_SECRET',
  'PIN_HASH',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
];

function secret() {
  const token = process.env.AURIX_ACADEMY_CONTROL_TOKEN;
  if (!token || token.length < MIN_LENGTH) return null;
  const shared = FOREIGN_SECRET_ENVS.some((n) => {
    const v = process.env[n];
    return typeof v === 'string' && v.length > 0 && v === token;
  });
  return shared ? null : token;
}

export function academyControlConfigured() { return secret() !== null; }

export function verifyAcademyControlToken(provided) {
  const token = secret();
  if (!token || typeof provided !== 'string') return false;
  const a = Buffer.from(token), b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function bearer(header) {
  if (!header || typeof header !== 'string') return null;
  const parts = header.trim().split(/\s+/);
  if ((parts[0] || '').toLowerCase() !== 'bearer') return null;
  const v = parts.slice(1).join(' ');
  return v.length ? v : null;
}

// Huella de la operación: mismo actionId con otra huella ⇒ 409.
export function resolveFingerprint(v) {
  return createHash('sha256').update(JSON.stringify({
    operation: v.operation, userId: v.userId, link: v.link, reason: v.reason,
  }), 'utf8').digest('hex');
}

// ── Validación estricta ─────────────────────────────────────────────────────
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isIso = (v) => typeof v === 'string' && ISO.test(v) && Number.isFinite(Date.parse(v))
  && new Date(v).toISOString() === v;
const exactKeys = (o, keys) => o && typeof o === 'object' && !Array.isArray(o)
  && Object.keys(o).length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));
const head = (b) => b.contract === ACADEMY_CONTROL_CONTRACT
  && typeof b.actionId === 'string' && UUID.test(b.actionId) && isIso(b.issuedAt);

/** Devuelve el cuerpo normalizado o null. No hay validación parcial. */
export function validateAcademyBody(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.action === 'academy.read') {
    if (!exactKeys(body, ['contract', 'action', 'actionId', 'issuedAt']) || !head(body)) return null;
    return { ...body };
  }
  if (body.action === 'community.resolve') {
    if (!exactKeys(body, ['contract', 'action', 'actionId', 'issuedAt', 'operation', 'userId', 'link', 'reason']) || !head(body)) return null;
    if (!COMMUNITY_OPERATIONS.includes(body.operation)) return null;
    if (typeof body.userId !== 'string' || !UUID.test(body.userId)) return null;
    // Aprobar lleva el enlace personal; rechazar, null.
    if (body.operation === 'community.approve'
      ? !(typeof body.link === 'string' && body.link.length <= 200 && TELEGRAM_LINK.test(body.link))
      : body.link !== null) return null;
    if (typeof body.reason !== 'string') return null;
    const reason = body.reason.trim();
    if (reason.length < 3 || reason.length > 200 || /[\u0000-\u001f\u007f]/.test(reason)) return null;
    return { ...body, userId: body.userId.toLowerCase(), reason };
  }
  return null;
}

function readBody(req) {
  const len = Number((req.headers && req.headers['content-length']) || 0);
  if (len > MAX_BODY) return { tooLarge: true };
  let b = req.body;
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') {
    if (Buffer.byteLength(b, 'utf8') > MAX_BODY) return { tooLarge: true };
    try { b = JSON.parse(b); } catch { return { body: null }; }
  } else if (b && typeof b === 'object') {
    if (Buffer.byteLength(JSON.stringify(b), 'utf8') > MAX_BODY) return { tooLarge: true };
  } else {
    b = null;
  }
  return { body: b };
}

const fail = (res, status, code) => res.status(status).json({ error: { code } });

async function rpc(key, fn, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) return { status: r.status === 404 ? 503 : 502, code: r.status === 404 ? 'NOT_APPLIED' : 'SOURCE_ERROR' };
  return { out: await r.json() };
}

export async function academyControlHandler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Vary', 'Authorization');

  if (req.method !== 'POST') return fail(res, 405, 'METHOD_NOT_ALLOWED');
  if (!verifyAcademyControlToken(bearer(req.headers && req.headers.authorization))) {
    return fail(res, 401, 'UNAUTHORIZED');
  }
  const { body, tooLarge } = readBody(req);
  if (tooLarge) return fail(res, 413, 'PAYLOAD_TOO_LARGE');
  const v = validateAcademyBody(body);
  if (!v) return fail(res, 400, 'INVALID_REQUEST');

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return fail(res, 503, 'NOT_CONFIGURED');

  const base = { contract: ACADEMY_CONTROL_CONTRACT, actionId: v.actionId, action: v.action };
  let r;
  try {
    r = v.action === 'academy.read'
      ? await rpc(key, 'aurix_academy_control_read', {})
      : await rpc(key, 'aurix_academy_control_apply', {
          p_action_id: v.actionId, p_issued_at: v.issuedAt, p_operation: v.operation, p_user: v.userId,
          p_link: v.link, p_reason: v.reason, p_fingerprint: resolveFingerprint(v) });
  } catch {
    return fail(res, 502, 'SOURCE_ERROR');
  }
  if (r.status) return fail(res, r.status, r.code);
  const out = r.out;
  if (!out || typeof out !== 'object') return fail(res, 502, 'SOURCE_ERROR');
  if (out.outcome === 'invalid') return fail(res, 400, 'INVALID_REQUEST');
  if (out.outcome === 'conflict') return fail(res, 409, 'ACTION_ID_REUSED');

  if (v.action === 'academy.read') {
    if (out.outcome !== 'found' || !out.seats || !out.learners || !out.purchases || !Array.isArray(out.courses)
      || !out.community || !Array.isArray(out.community.queue) || !Array.isArray(out.actions)) {
      return fail(res, 502, 'SOURCE_ERROR');
    }
    const { outcome, ...rest } = out;
    return res.status(200).json({ ...base, found: true, ...rest });
  }

  const replay = out.outcome === 'replay';
  const result = replay ? out.result : out.outcome;
  if (result !== 'applied' && result !== 'rejected') return fail(res, 502, 'SOURCE_ERROR');
  return res.status(200).json({
    ...base, operation: v.operation, result, code: out.code ?? null, replay,
    at: new Date(out.at || Date.now()).toISOString(),
  });
}
