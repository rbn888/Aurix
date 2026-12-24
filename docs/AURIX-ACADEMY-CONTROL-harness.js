'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-ACADEMY-CONTROL — Aurix Academy vista y la comunidad resuelta desde Founder Platform
// ════════════════════════════════════════════════════════════════════════════
// Ejecuta el handler REAL (`api/_academy-control.mjs`) a través del router único
// con `fetch` falso, y comprueba la FORMA del SQL. El comportamiento del SQL se
// certifica contra Postgres real con db/academy_control_1_certification.sql.
//
//   A · control: credencial, método, validación entera, idempotencia
//   B · ruta sin función nueva (12 + 1)
//   C · SQL: solo service_role, traza inmutable, sin correos, nada de Stripe ni plazas
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

let pass = 0, fail = 0; const failed = [];
function ok(n, c, info) {
  if (c) { pass++; console.log('  ✓ ' + n); }
  else { fail++; failed.push(n); console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); }
}

(async () => {
console.log('\nA · control · academia');
{
  const CTRL = 'aurix-academy-control-token-de-pruebas-0123456789ab';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-de-pruebas-suficientemente-largo-0000';
  process.env.AURIX_PROMOTIONS_CONTROL_TOKEN = 'aurix-promotions-control-token-de-pruebas-0123456789';
  process.env.AURIX_ACADEMY_CONTROL_TOKEN = CTRL;
  const C = await import(path.join(root, 'api/_academy-control.mjs'));
  const R = await import(path.join(root, 'api/read/[surface].mjs'));
  const fakeRes = () => ({ statusCode: null, body: null, headers: {},
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }, end() { return this; } });
  const post = async (b, headers, method) => { const r = fakeRes();
    await R.default({ method: method || 'POST', headers: Object.assign({ authorization: `Bearer ${CTRL}` }, headers || {}),
      query: { surface: 'control-academy' }, body: b }, r); return r; };
  const H = { contract: 'aurix.academy-control.v1', actionId: '7f1c2a90-1b2c-4d5e-8f90-0123456789ab', issuedAt: '2026-12-24T10:00:00.000Z' };
  const USER = '3a1c2a90-1b2c-4d5e-8f90-0123456789ab';
  const readBody = Object.assign({ action: 'academy.read' }, H);
  const approve = Object.assign({ action: 'community.resolve' }, H, { actionId: '8f1c2a90-1b2c-4d5e-8f90-0123456789ab',
    operation: 'community.approve', userId: USER, link: 'https://t.me/+AbC_123', reason: 'Bienvenida' });
  const reject = Object.assign({}, approve, { actionId: '9f1c2a90-1b2c-4d5e-8f90-0123456789ab', operation: 'community.reject', link: null, reason: 'No es cliente' });

  let calls = [];
  const db = (out, status) => { globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify(out), { status: status || 200 }); }; };
  const READ_OUT = { outcome: 'found', serverNow: '2026-12-24T10:00:00.000Z', seats: { confirmed: 2 }, learners: { withChoice: 3 },
    purchases: { active: 1, grossCents: 3900 }, courses: [{ id: 'metodo', chosen: 1 }], community: { pending: 1, queue: [{ userId: USER, username: 'ana_1', requestedAt: '2026-12-24T09:00:00Z' }], recent: [] }, actions: [] };

  db(READ_OUT);
  let r = await post(readBody);
  ok('A.1 academy.read ⇒ 200 con recuentos y cola, sin `outcome` interno', r.statusCode === 200 && r.body.found === true &&
     r.body.seats.confirmed === 2 && r.body.community.queue[0].username === 'ana_1' && !('outcome' in r.body) && r.body.actionId === H.actionId);
  ok('A.2 lee por la RPC de lectura, sin argumentos', /\/rpc\/aurix_academy_control_read$/.test(calls[0].url) && Object.keys(calls[0].body).length === 0);
  ok('A.3 no-store, noindex', r.headers['cache-control'] === 'no-store' && /noindex/.test(r.headers['x-robots-tag']));

  calls = []; db({ outcome: 'applied', code: null, at: '2026-12-24T10:00:01.000Z' });
  r = await post(approve);
  ok('A.4 aprobar ⇒ applied', r.statusCode === 200 && r.body.result === 'applied' && r.body.operation === 'community.approve' && r.body.replay === false);
  ok('A.5 manda usuario, enlace, motivo y una huella', calls[0].body.p_user === USER && calls[0].body.p_link === 'https://t.me/+AbC_123' &&
     calls[0].body.p_reason === 'Bienvenida' && /^[0-9a-f]{64}$/.test(calls[0].body.p_fingerprint) && /\/rpc\/aurix_academy_control_apply$/.test(calls[0].url));
  db({ outcome: 'replay', result: 'applied', code: null, at: '2026-12-24T10:00:01.000Z' });
  r = await post(approve);
  ok('A.6 repetición ⇒ el mismo resultado marcado replay', r.statusCode === 200 && r.body.result === 'applied' && r.body.replay === true);
  db({ outcome: 'conflict' });
  r = await post(approve);
  ok('A.7 mismo actionId con otra huella ⇒ 409', r.statusCode === 409 && r.body.error.code === 'ACTION_ID_REUSED');
  db({ outcome: 'rejected', code: 'not_pending', at: '2026-12-24T10:00:02.000Z' });
  r = await post(reject);
  ok('A.8 rechazo de la BD se cuenta con su código', r.statusCode === 200 && r.body.result === 'rejected' && r.body.code === 'not_pending');
  ok('A.9 la huella cambia con el enlace', C.resolveFingerprint(approve) !== C.resolveFingerprint(Object.assign({}, approve, { link: 'https://t.me/+otro' })));

  calls = []; db(READ_OUT);
  r = await post(readBody, { authorization: 'Bearer otra-credencial-de-largo-suficiente-0000000' });
  ok('A.10 credencial ajena ⇒ 401 y no se llama a la BD', r.statusCode === 401 && calls.length === 0);
  r = await post(readBody, {}, 'GET');
  ok('A.11 GET ⇒ 405', r.statusCode === 405);
  const bad = [
    Object.assign({}, approve, { link: 'http://t.me/+x' }),
    Object.assign({}, approve, { link: 'https://evil.com/t.me/x' }),
    Object.assign({}, approve, { link: null }),
    Object.assign({}, reject, { link: 'https://t.me/+x' }),
    Object.assign({}, approve, { userId: 'no-es-uuid' }),
    Object.assign({}, approve, { reason: 'ok' }),
    Object.assign({}, approve, { extra: 1 }),
    Object.assign({}, approve, { operation: 'seat.release' }),
    Object.assign({}, readBody, { contract: 'aurix.promotions-control.v1' }),
  ];
  let all400 = true; calls = [];
  for (const b of bad) { r = await post(b); if (r.statusCode !== 400) all400 = false; }
  ok('A.12 nueve formas inválidas ⇒ 400 sin tocar la BD', all400 && calls.length === 0);
  r = await post('x'.repeat(9000));
  ok('A.13 cuerpo > 8 KB ⇒ 413', r.statusCode === 413);
  process.env.AURIX_ACADEMY_CONTROL_TOKEN = process.env.AURIX_PROMOTIONS_CONTROL_TOKEN;
  ok('A.14 compartir valor con otra credencial deshabilita el control', C.academyControlConfigured() === false);
  process.env.AURIX_ACADEMY_CONTROL_TOKEN = 'corta';
  ok('A.15 credencial corta ⇒ sin configurar', C.academyControlConfigured() === false);
  process.env.AURIX_ACADEMY_CONTROL_TOKEN = CTRL;
  db({ outcome: 'found', seats: {} });
  r = await post(readBody);
  ok('A.16 una lectura incompleta de la BD ⇒ 502, nunca a medias', r.statusCode === 502);
}

console.log('\nB · ruta sin función nueva');
{
  const v = JSON.parse(read('vercel.json'));
  ok('B.1 /api/control/academy reescrito a la superficie control-academy', v.rewrites.some(x => x.source === '/api/control/academy' && x.destination === '/api/read/control-academy'));
  const fns = fs.readdirSync(path.join(root, 'api'), { recursive: true }).filter(f => /\.(m?js)$/.test(f) && !path.basename(f).startsWith('_'));
  ok('B.2 api/ sigue con 13 funciones (12 + 1 Edge)', fns.length === 13, fns.length + ' → ' + fns.join(','));
  ok('B.3 el módulo lleva prefijo _', fs.existsSync(path.join(root, 'api/_academy-control.mjs')));
}

console.log('\nC · SQL');
{
  const S = read('db/academy_control_1.sql'), RB = read('db/academy_control_1_rollback.sql'), CE = read('db/academy_control_1_certification.sql');
  ok('C.1 lectura y acción sólo para service_role', /revoke all on function public\.aurix_academy_control_read\(\) from public, anon, authenticated/.test(S) &&
     /grant execute on function public\.aurix_academy_control_read\(\) to service_role/.test(S) &&
     /grant execute on function public\.aurix_academy_control_apply\([^)]*\) to service_role/.test(S) && !/to (anon|authenticated)/.test(S));
  ok('C.2 traza inmutable', /academy_control_actions_frozen before update or delete/.test(S));
  ok('C.3 sin correos, Stripe, precios ni plazas en la escritura', !/email|stripe|price_cents/i.test(S) &&
     !/update academy\.(seats|purchases|choices|courses)/i.test(S));
  ok('C.4 fuera las cuentas internas de los recuentos', /reason in \('founder', 'qa'\)/.test(S));
  ok('C.5 sólo se resuelve una solicitud pendiente', /not_pending/.test(S) && /for update/.test(S));
  ok('C.6 rollback y certificación de 9 escenarios', /drop function if exists public\.aurix_academy_control_apply/.test(RB) && (CE.match(/'PASS'\)/g) || []).length === 9 && /rollback;\s*$/.test(CE));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('FALLARON: ' + failed.join(' | ')); process.exit(1); }
})();
