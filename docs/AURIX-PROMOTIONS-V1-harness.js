'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-PROMOTIONS-V1 — centro de promociones controlado desde Founder Platform
// ════════════════════════════════════════════════════════════════════════════
// Ejecuta el handler REAL (`api/_promotions-control.mjs`) a través del router
// único con `fetch` falso, y comprueba la FORMA del SQL. El comportamiento del
// SQL se demuestra contra Postgres real en docs/AURIX-PROMOTIONS-SQL-harness.mjs.
//
//   P · control: credencial, método, validación entera, idempotencia
//   Q · ruta sin función nueva (12 + 1)
//   R · SQL: congelación, solo service_role, nada de Stripe ni precios
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

let pass = 0, fail = 0; const failed = [];
function ok(n, c, info) {
  if (c) { pass++; console.log('  ✓ ' + n); }
  else { fail++; failed.push(n); console.log('  ✗ ' + n + (info ? '  →  ' + info : '')); }
}

(async () => {
console.log('\nP · control · promociones');
{
  const CTRL = 'aurix-promotions-control-token-de-pruebas-0123456789';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-de-pruebas-suficientemente-largo-0000';
  process.env.AURIX_PREMIUM_CONTROL_TOKEN = 'aurix-premium-control-token-de-pruebas-0123456789ab';
  process.env.AURIX_PROMOTIONS_CONTROL_TOKEN = CTRL;
  const C = await import(path.join(root, 'api/_promotions-control.mjs'));
  const R = await import(path.join(root, 'api/read/[surface].mjs'));
  const fakeRes = () => ({ statusCode: null, body: null, headers: {},
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }, end() { return this; } });
  const post = async (b, headers, method) => { const r = fakeRes();
    await R.default({ method: method || 'POST', headers: Object.assign({ authorization: `Bearer ${CTRL}` }, headers || {}),
      query: { surface: 'control-promotions' }, body: b }, r); return r; };
  const H = { contract: 'aurix.promotions-control.v1', actionId: '7f1c2a90-1b2c-4d5e-8f90-0123456789ab',
    issuedAt: '2026-12-22T10:00:00.000Z', promotionId: 'aurix-founders' };
  const readBody = Object.assign({ action: 'promotion.read' }, H);
  const setBody = Object.assign({ action: 'config.apply' }, H, { actionId: '8f1c2a90-1b2c-4d5e-8f90-0123456789ab',
    operation: 'duration.set', expectedVersion: 1, inviteMinutes: 720, restoreVersion: null, tanda: null, reason: '15 → 12 horas' });

  let calls = [];
  const db = (out, status) => { globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify(out), { status: status || 200 }); }; };

  db({ outcome: 'found', serverNow: '2026-12-22T10:00:00.000Z', promotion: { id: 'aurix-founders', state: 'active' },
       versions: [{ version: 1, inviteMinutes: 900 }], cohorts: [], seats: {}, invitations: {}, actions: [] });
  let r = await post(readBody);
  ok('P.1 promotion.read ⇒ 200 con versiones y sin `outcome` interno', r.statusCode === 200 && r.body.found === true &&
     r.body.versions[0].inviteMinutes === 900 && !('outcome' in r.body) && r.body.actionId === H.actionId);
  ok('P.2 lee por la RPC de lectura', /\/rpc\/aurix_promotions_read$/.test(calls[0].url) && calls[0].body.p_promotion === 'aurix-founders');
  ok('P.3 no-store, noindex', r.headers['cache-control'] === 'no-store' && /noindex/.test(r.headers['x-robots-tag']));

  calls = []; db({ outcome: 'applied', code: null, newVersion: 2, at: '2026-12-22T10:00:01.000Z' });
  r = await post(setBody);
  ok('P.4 duration.set ⇒ applied con la versión nueva', r.statusCode === 200 && r.body.result === 'applied' && r.body.newVersion === 2);
  ok('P.5 manda versión esperada, minutos y una huella', calls[0].body.p_expected_version === 1 && calls[0].body.p_invite_minutes === 720 &&
     /^[0-9a-f]{64}$/.test(calls[0].body.p_fingerprint) && calls[0].body.p_reason === '15 → 12 horas');
  db({ outcome: 'replay', result: 'applied', code: null, newVersion: 2, at: '2026-12-22T10:00:01.000Z' });
  r = await post(setBody);
  ok('P.6 un reintento devuelve el resultado guardado (replay)', r.body.replay === true && r.body.newVersion === 2);
  db({ outcome: 'conflict' });
  ok('P.7 mismo actionId con otra huella ⇒ 409', (await post(setBody)).statusCode === 409);
  db({ outcome: 'rejected', code: 'stale', newVersion: null, at: '2026-12-22T10:00:01.000Z' });
  r = await post(setBody);
  ok('P.8 versión que el fundador ya no tenía delante ⇒ rejected stale', r.body.result === 'rejected' && r.body.code === 'stale');

  ok('P.9 sin credencial ⇒ 401', (await post(readBody, { authorization: '' })).statusCode === 401);
  ok('P.10 la credencial de Premium no abre promociones', (await post(readBody, { authorization: 'Bearer ' + process.env.AURIX_PREMIUM_CONTROL_TOKEN })).statusCode === 401);
  ok('P.11 GET ⇒ 405', (await post(readBody, null, 'GET')).statusCode === 405);
  const bad = [
    Object.assign({}, setBody, { inviteMinutes: 4 }),
    Object.assign({}, setBody, { inviteMinutes: 10081 }),
    Object.assign({}, setBody, { inviteMinutes: 60.5 }),
    Object.assign({}, setBody, { tanda: 2 }),
    Object.assign({}, setBody, { expectedVersion: null }),
    Object.assign({}, setBody, { operation: 'price.set' }),
    Object.assign({}, setBody, { reason: 'x' }),
    Object.assign({}, setBody, { extra: 1 }),
    Object.assign({}, setBody, { promotionId: '../x' }),
    Object.assign({}, setBody, { operation: 'cohort.open', expectedVersion: null, inviteMinutes: null, tanda: 0 }),
    Object.assign({}, setBody, { operation: 'duration.restore', inviteMinutes: null, restoreVersion: null }),
    Object.assign({}, readBody, { contract: 'aurix.promotions-control.v0' }),
  ];
  let all400 = true;
  for (const b of bad) { calls = []; const x = await post(b); if (x.statusCode !== 400 || calls.length) all400 = false; }
  ok('P.12 doce cuerpos mal formados ⇒ 400 sin tocar la base', all400);
  ok('P.13 sin caducidad (inviteMinutes null) es válido', C.validatePromotionsBody(Object.assign({}, setBody, { inviteMinutes: null })) !== null);
  ok('P.14 abrir tanda válido', C.validatePromotionsBody(Object.assign({}, setBody, { operation: 'cohort.open', expectedVersion: null, inviteMinutes: null, tanda: 2 })) !== null);
  process.env.AURIX_PROMOTIONS_CONTROL_TOKEN = process.env.AURIX_PREMIUM_CONTROL_TOKEN;
  ok('P.15 si comparte valor con otro secreto, el control se apaga', C.promotionsControlConfigured() === false);
  process.env.AURIX_PROMOTIONS_CONTROL_TOKEN = CTRL;
  db({}, 404);
  ok('P.16 SQL sin aplicar ⇒ 503 NOT_APPLIED', (await post(readBody)).body.error.code === 'NOT_APPLIED');
}

console.log('\nQ · ruta sin función nueva');
{
  const files = fs.readdirSync(path.join(root, 'api'), { recursive: true }).filter((f) => /\.(m?js|ts)$/.test(f) && !/(^|\/)_/.test(f));
  ok('Q.1 el control es un módulo `_` (no cuenta como función)', fs.existsSync(path.join(root, 'api/_promotions-control.mjs')));
  ok('Q.2 vercel.json reescribe /api/control/promotions', /"\/api\/control\/promotions"[\s\S]*?"\/api\/read\/control-promotions"/.test(read('vercel.json')));
  ok('Q.3 el router lo registra como CONTROL', /'control-promotions': promotionsControlHandler/.test(read('api/read/[surface].mjs')));
  ok('Q.4 funciones de api/ sin aumentar (' + files.length + ')', files.length <= 13);
}

console.log('\nR · SQL');
{
  const sql = read('db/aurix_promotions_1.sql');
  ok('R.1 las versiones son de solo añadir', /promo_config_versions_immutable before update or delete/.test(sql));
  ok('R.2 la invitación congela versión, duración y caducidad', /offer_views_frozen before update or delete/.test(sql) && /offer_views_frozen_chk/.test(sql));
  ok('R.3 founder_hold lee la caducidad CONGELADA, no invite_hours', /v_inv\.expires_at <= now\(\)/.test(sql.split('function academy.founder_hold')[1]) &&
     !/invite_hours/.test(sql.split('function academy.founder_hold')[1].split('$$;')[0]));
  ok('R.4 control y rendimiento solo para service_role', /grant execute on function public\.aurix_promotions_apply\([^)]*\) to service_role/.test(sql) &&
     /grant execute on function public\.aurix_promotions_performance\(text\) to service_role/.test(sql) && !/aurix_promotions_[a-z]+\([^)]*\) to authenticated/.test(sql));
  ok('R.5 no toca precios, Stripe, suscripciones ni derechos', !/(insert into|update|delete from)\s+public\.(subscriptions|billing_|entitlement)/i.test(sql) && !/stripe/i.test(sql.replace(/--.*$/gm, '')));
  ok('R.6 rendimiento sin ids de usuario ni correos', !/'userId'|'email'|user_id', /.test(sql.split('aurix_promotions_performance')[1]));
  ok('R.7 hay reversión', fs.existsSync(path.join(root, 'db/aurix_promotions_1_rollback.sql')));
}

console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed' + (fail ? '\n  ' + failed.join('\n  ') : ''));
process.exit(fail ? 1 : 0);
})();
