'use strict';
// AURIX-TRIAL-ELIGIBILITY-harness — v882 (revisión financiera: lo que la app promete = lo que el cobro aplica)
// CONTRATO: `/api/billing/trial` responde con la MISMA regla del checkout (`trialEligibility`): prueba sólo si
// la cuenta nunca tuvo suscripción (tabla o proveedor, status=all) y las DOS modalidades tienen los mismos días.
// Sin sesión 401; sin poder comprobarlo 503 (la app no promete). No escribe nada.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const TRIAL = fs.readFileSync(path.join(root, 'api', 'billing', '_trial.js'), 'utf8');
const CO = fs.readFileSync(path.join(root, 'api', 'billing', '_checkout.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const _ei = CO.indexOf('export async function trialEligibility(');
const _bi = CO.indexOf(') {', _ei) + 2;   // el primer «{» es el de los parámetros desestructurados: el cuerpo empieza tras «) {»
const elig = (CO.slice(_ei, _bi) + braceSlice(CO, _bi).slice(0)).replace(/^export\s+/, '').replace(') {{', ') {');
function load(o) {
  const calls = [];
  const fakeFetch = async (url, init) => {
    const u = String(url); calls.push({ u, method: (init && init.method) || 'GET' });
    if (u.includes('/auth/v1/user')) return o.user === null ? { ok: false, status: 401, json: async () => null } : { ok: true, status: 200, json: async () => ({ id: 'user-1' }) };
    if (u.includes('/billing_prices')) return { ok: true, status: 200, json: async () => o.prices };
    if (u.includes('/billing_customers')) return { ok: true, status: 200, json: async () => (o.customer ? [{ provider_customer_id: o.customer }] : []) };
    if (u.includes('/rest/v1/subscriptions')) return o.dbFail ? { ok: false, status: 500, json: async () => null } : { ok: true, status: 200, json: async () => (o.own || []) };
    if (u.includes('api.stripe.com/v1/subscriptions')) return o.stFail ? { ok: false, status: 503, json: async () => null } : { ok: true, status: 200, json: async () => ({ data: o.provSubs || [] }) };
    return { ok: false, status: 404, json: async () => null };
  };
  const body = TRIAL.replace(/^import .*$/gm, elig).replace(/export\s+default\s+async\s+function\s+handler/, 'module.handler = async function handler');
  const sb = { module: {}, console: { log() {}, warn() {}, error() {} }, fetch: fakeFetch, encodeURIComponent, process: { env: { STRIPE_SECRET_KEY: 'sk_test_x', SUPABASE_SERVICE_ROLE_KEY: 'srv', SUPABASE_URL: 'https://db.test' } } };
  vm.createContext(sb); vm.runInContext(body, sb);
  return { handler: sb.module.handler, calls };
}
async function call(o) {
  const { handler, calls } = load(o);
  const res = { code: 0, body: null, setHeader() {}, status(n) { res.code = n; return res; }, json(b) { res.body = b; return res; }, end() { return res; } };
  await handler({ method: 'POST', headers: { origin: 'https://app.aurixsystem.io', authorization: o.noAuth ? '' : 'Bearer ' + 'x'.repeat(30) }, query: {} }, res);
  return { code: res.code, body: res.body, calls };
}
const P = d => [{ billing_interval: 'year', trial_days: d[0] }, { billing_interval: 'month', trial_days: d[1] }];
console.log('AURIX-TRIAL-ELIGIBILITY\n');
(async () => {
  let r = await call({ prices: P([30, 30]) });
  ok('1 · cuenta nueva, 30 días en las dos modalidades ⇒ elegible, 30 días', r.code === 200 && r.body.eligible === true && r.body.trial_days === 30, JSON.stringify(r.body));
  r = await call({ prices: P([0, 0]) });
  ok('2 · prueba apagada ⇒ no elegible (y no se consulta a nadie más)', r.body.eligible === false && !r.calls.some(c => c.u.includes('/subscriptions')));
  r = await call({ prices: P([30, 0]) });
  ok('3 · días distintos entre modalidades ⇒ no se promete', r.body.eligible === false);
  r = await call({ prices: P([30, 30]), own: [{ trial_end: null, provider_subscription_id: 'sub_old' }] });
  ok('4 · ya tuvo suscripción (nuestra tabla, aunque esté cancelada) ⇒ no elegible', r.body.eligible === false && r.body.trial_days === 0);
  r = await call({ prices: P([30, 30]), customer: 'cus_1', provSubs: [{ id: 'sub_x', status: 'canceled' }] });
  ok('5 · ya tuvo suscripción en el proveedor (status=all) ⇒ no elegible', r.body.eligible === false && r.calls.some(c => /status=all/.test(c.u)));
  r = await call({ prices: P([30, 30]), customer: 'cus_1', stFail: true });
  ok('6 · sin poder comprobarlo ⇒ 503 (la app no promete)', r.code === 503);
  r = await call({ prices: P([30, 30]), noAuth: true });
  ok('7 · sin sesión ⇒ 401', r.code === 401);
  r = await call({ prices: P([30, 30]), customer: 'cus_1' });
  ok('8 · sólo lectura: nada de POST/DELETE ni sesiones de pago', r.calls.every(c => c.method === 'GET') && !r.calls.some(c => /checkout\/sessions/.test(c.u)));
  ok('9 · la regla es UNA: el checkout llama a la misma función', /await trialEligibility\(\{ sb, stripeGet, userId: user\.id, customerId \}\)/.test(CO) && /import \{ trialEligibility \} from '\.\/_checkout\.js';/.test(TRIAL));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})();
