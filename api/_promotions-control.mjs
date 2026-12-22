// ════════════════════════════════════════════════════════════════════════════
// AURIX-PROMOTIONS-V1 · CONTROL: POST /api/control/promotions
// Contrato `aurix.promotions-control.v1` (espejo de founder-core/contracts/
// aurix-promotions-control.ts en Founder Platform).
// ════════════════════════════════════════════════════════════════════════════
// El fundador gestiona las promociones de Aurix desde Founder. Tres acciones:
//   · `promotion.read`    — configuración vigente, versiones, tandas, ocupación
//     (solo recuentos) y su historial de actos. Sin efectos.
//   · `config.apply`      — duration.set | duration.restore | cohort.open |
//     promotion.pause | promotion.resume. La regla vive en la BD
//     (`aurix_promotions_apply`, db/aurix_promotions_1.sql): cada cambio de
//     duración es una VERSIÓN NUEVA y solo vale para las invitaciones que se
//     emitan después; las ya presentadas conservan su caducidad congelada.
//   · `performance.read`  — una fila ANÓNIMA por invitación (sin id ni correo),
//     fuera las cuentas internas y las cortesías. Sin efectos.
//
// Nunca toca precios, la prueba, Stripe ni los derechos de Academy.
// Credencial PROPIA (`AURIX_PROMOTIONS_CONTROL_TOKEN`, ≥ 32, distinta de
// cualquier otro secreto), sin CORS, sin cookies, no-store, cuerpo ≤ 8 KB. Lo
// que no valida se rechaza ENTERO (400). Nada de esto escribe en logs.
//
// RUTA SIN FUNCIÓN NUEVA: vercel.json reescribe /api/control/promotions a
// `api/read/[surface].mjs` (superficie `control-promotions`).
// ════════════════════════════════════════════════════════════════════════════

import { createHash, timingSafeEqual } from 'node:crypto';

export const PROMOTIONS_CONTROL_CONTRACT = 'aurix.promotions-control.v1';
const MIN_LENGTH = 32;
const MAX_BODY = 8 * 1024;
const TIMEOUT_MS = 8_000;
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ozcasyufbknnuemllwso.supabase.co';
export const PROMOTION_OPERATIONS = ['duration.set', 'duration.restore', 'cohort.open', 'promotion.pause', 'promotion.resume'];
export const INVITE_MINUTES_MIN = 5;
export const INVITE_MINUTES_MAX = 7 * 24 * 60;

// Compartir valor con cualquiera de estos deshabilita el control.
const FOREIGN_SECRET_ENVS = [
  'AURIX_FOUNDER_READ_TOKEN',
  'AURIX_AFFILIATE_CONTROL_TOKEN',
  'AURIX_PREMIUM_CONTROL_TOKEN',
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
  const token = process.env.AURIX_PROMOTIONS_CONTROL_TOKEN;
  if (!token || token.length < MIN_LENGTH) return null;
  const shared = FOREIGN_SECRET_ENVS.some((n) => {
    const v = process.env[n];
    return typeof v === 'string' && v.length > 0 && v === token;
  });
  return shared ? null : token;
}

export function promotionsControlConfigured() { return secret() !== null; }

export function verifyPromotionsControlToken(provided) {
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
export function applyFingerprint(v) {
  return createHash('sha256').update(JSON.stringify({
    promotionId: v.promotionId, operation: v.operation, expectedVersion: v.expectedVersion,
    inviteMinutes: v.inviteMinutes, restoreVersion: v.restoreVersion, tanda: v.tanda, reason: v.reason,
  }), 'utf8').digest('hex');
}

// ── Validación estricta ─────────────────────────────────────────────────────
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROMO = /^[a-z0-9][a-z0-9-]{2,39}$/;
const isIso = (v) => typeof v === 'string' && ISO.test(v) && Number.isFinite(Date.parse(v))
  && new Date(v).toISOString() === v;
const exactKeys = (o, keys) => o && typeof o === 'object' && !Array.isArray(o)
  && Object.keys(o).length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));
const head = (b) => b.contract === PROMOTIONS_CONTROL_CONTRACT
  && typeof b.actionId === 'string' && UUID.test(b.actionId) && isIso(b.issuedAt)
  && typeof b.promotionId === 'string' && PROMO.test(b.promotionId);
const intOrNull = (v, lo, hi) => v === null || (Number.isInteger(v) && v >= lo && v <= hi);

/** Devuelve el cuerpo normalizado o null. No hay validación parcial. */
export function validatePromotionsBody(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.action === 'promotion.read' || body.action === 'performance.read') {
    if (!exactKeys(body, ['contract', 'action', 'actionId', 'issuedAt', 'promotionId']) || !head(body)) return null;
    return { ...body };
  }
  if (body.action === 'config.apply') {
    if (!exactKeys(body, ['contract', 'action', 'actionId', 'issuedAt', 'promotionId', 'operation', 'expectedVersion',
      'inviteMinutes', 'restoreVersion', 'tanda', 'reason']) || !head(body)) return null;
    if (!PROMOTION_OPERATIONS.includes(body.operation)) return null;
    const op = body.operation;
    // Cada operación lleva exactamente lo suyo; lo demás, null.
    const isDuration = op === 'duration.set' || op === 'duration.restore';
    if (isDuration ? !(Number.isInteger(body.expectedVersion) && body.expectedVersion >= 1) : body.expectedVersion !== null) return null;
    // duration.set: minutos, o null = sin caducidad temporal.
    if (op === 'duration.set' ? !intOrNull(body.inviteMinutes, INVITE_MINUTES_MIN, INVITE_MINUTES_MAX) : body.inviteMinutes !== null) return null;
    if (op === 'duration.restore' ? !(Number.isInteger(body.restoreVersion) && body.restoreVersion >= 1) : body.restoreVersion !== null) return null;
    if (op === 'cohort.open' ? !(Number.isInteger(body.tanda) && body.tanda >= 1 && body.tanda <= 10) : body.tanda !== null) return null;
    if (typeof body.reason !== 'string') return null;
    const reason = body.reason.trim();
    if (reason.length < 3 || reason.length > 200 || /[\u0000-\u001f\u007f]/.test(reason)) return null;
    return { ...body, reason };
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

export async function promotionsControlHandler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Vary', 'Authorization');

  if (req.method !== 'POST') return fail(res, 405, 'METHOD_NOT_ALLOWED');
  if (!verifyPromotionsControlToken(bearer(req.headers && req.headers.authorization))) {
    return fail(res, 401, 'UNAUTHORIZED');
  }
  const { body, tooLarge } = readBody(req);
  if (tooLarge) return fail(res, 413, 'PAYLOAD_TOO_LARGE');
  const v = validatePromotionsBody(body);
  if (!v) return fail(res, 400, 'INVALID_REQUEST');

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return fail(res, 503, 'NOT_CONFIGURED');

  const base = { contract: PROMOTIONS_CONTROL_CONTRACT, actionId: v.actionId, action: v.action, promotionId: v.promotionId };
  let r;
  try {
    r = v.action === 'promotion.read'
      ? await rpc(key, 'aurix_promotions_read', { p_promotion: v.promotionId })
      : v.action === 'performance.read'
        ? await rpc(key, 'aurix_promotions_performance', { p_promotion: v.promotionId })
        : await rpc(key, 'aurix_promotions_apply', {
            p_action_id: v.actionId, p_issued_at: v.issuedAt, p_promotion: v.promotionId, p_operation: v.operation,
            p_expected_version: v.expectedVersion, p_invite_minutes: v.inviteMinutes, p_restore_version: v.restoreVersion,
            p_tanda: v.tanda, p_reason: v.reason, p_fingerprint: applyFingerprint(v) });
  } catch {
    return fail(res, 502, 'SOURCE_ERROR');
  }
  if (r.status) return fail(res, r.status, r.code);
  const out = r.out;
  if (!out || typeof out !== 'object') return fail(res, 502, 'SOURCE_ERROR');
  if (out.outcome === 'invalid') return fail(res, 400, 'INVALID_REQUEST');
  if (out.outcome === 'conflict') return fail(res, 409, 'ACTION_ID_REUSED');
  if (out.outcome === 'not_found') return res.status(200).json({ ...base, found: false });

  if (v.action === 'promotion.read') {
    if (out.outcome !== 'found' || !out.promotion || !Array.isArray(out.versions) || !Array.isArray(out.cohorts)) {
      return fail(res, 502, 'SOURCE_ERROR');
    }
    const { outcome, ...rest } = out;
    return res.status(200).json({ ...base, found: true, ...rest });
  }
  if (v.action === 'performance.read') {
    if (out.outcome !== 'found' || !Array.isArray(out.invitations)) return fail(res, 502, 'SOURCE_ERROR');
    const { outcome, ...rest } = out;
    return res.status(200).json({ ...base, found: true, ...rest });
  }

  const replay = out.outcome === 'replay';
  const result = replay ? out.result : out.outcome;
  if (result !== 'applied' && result !== 'rejected') return fail(res, 502, 'SOURCE_ERROR');
  return res.status(200).json({
    ...base, operation: v.operation, result, code: out.code ?? null, replay,
    newVersion: Number.isInteger(out.newVersion) ? out.newVersion : null,
    at: new Date(out.at || Date.now()).toISOString(),
  });
}
