// A17M · Lote 2 · Plataform — infraestructura común de las sondas de navegador (copiada de scripts/plat/a16-app.mjs).
// Sirve la raíz como https://app.aurixsystem.io; Supabase y la API se SIMULAN en memoria y todo host ajeno se ABORTA.
// OTP simulado (123456), cuentas ficticias @example.test. Nada sale de la máquina.
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/private/tmp/aurix-pw/node_modules/');
export const pw = require('playwright-core');
let ROOT = null; export function setRoot(r) { ROOT = r; }
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };
const fileFor = (base, p) => { if (p.endsWith('/')) p += 'index.html'; const f = path.join(base, p); return (f.startsWith(base) && fs.existsSync(f) && !fs.statSync(f).isDirectory()) ? f : null; };
const _ok_unused = (eng, n, c, x = '') => { RES.push(`${c ? 'PASS' : 'FAIL'} [${eng}] ${n}${x ? ' · ' + String(x).slice(0, 260) : ''}`); };
const _note_unused = (eng, n, x) => RES.push(`NOTA [${eng}] ${n} · ${String(x).slice(0, 300)}`);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export function jwt(u) { const now = Math.floor(Date.now() / 1000); return b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now }) + '.firma-ficticia'; }
export function userJson(u) { return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmed, created_at: u.created, user_metadata: { lang: 'es' }, app_metadata: { provider: 'email' } }; }
export function sessionFor(u) { const now = Math.floor(Date.now() / 1000); return { access_token: jwt(u), token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'refresco-ficticio', user: userJson(u) }; }
const USERS = new Map(); let seq = 0;
export function seedUser(email) { const u = { id: '00000000-0000-4000-8000-' + String(++seq).padStart(12, '0'), email, created: new Date(Date.now() - 864e5).toISOString(), confirmed: new Date(Date.now() - 864e5).toISOString() }; USERS.set(email, u); return u; }

export async function ctxFor(browser, { w = 1440, h = 900, dpr = 1, mobile = false, session = null } = {}) {
  const c = await browser.newContext({ locale: 'es-ES', viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile && browser.browserType().name() !== 'firefox', hasTouch: mobile });
  const log = { aborted: [], writes: [] };
  await c.route('**/*', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.hostname === 'app.aurixsystem.io') {
      if (u.pathname.startsWith('/_vercel/')) return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
      const f = fileFor(ROOT, decodeURIComponent(u.pathname));
      if (!f) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ status: 200, contentType: types[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f), headers: { 'cache-control': 'no-store' } });
    }
    if (u.hostname.endsWith('.supabase.co')) {
      const CORS = { 'access-control-allow-origin': 'https://app.aurixsystem.io', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
      const _f = route.fulfill.bind(route); route = Object.assign(Object.create(route), { fulfill: o => _f({ ...o, headers: { ...(o.headers || {}), ...CORS } }) });
      const body = req.postData() || '';
      if (u.pathname === '/auth/v1/otp') { const j = JSON.parse(body || '{}'); if (!USERS.has(j.email)) seedUser(j.email); return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
      if (u.pathname === '/auth/v1/verify') { const j = JSON.parse(body || '{}'); const usr = USERS.get(j.email); if (!usr || j.token !== '123456') return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }) }); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionFor(usr)) }); }
      if (u.pathname === '/auth/v1/user') { const usr = [...USERS.values()].at(-1); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(usr ? userJson(usr) : {}) }); }
      if (u.pathname.startsWith('/auth/v1/')) return route.fulfill({ status: 204, body: '' });
      if (req.method() !== 'GET') log.writes.push(u.pathname);
      if (u.pathname.startsWith('/rest/v1/rpc/')) return route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
      return route.fulfill({ status: req.method() === 'GET' ? 200 : 201, contentType: 'application/json', body: '[]' });
    }
    if (u.hostname === 'isa-portfolio-ten.vercel.app') return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    if (u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    log.aborted.push(u.origin); return route.abort();
  });
  await c.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  if (session) await c.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch (_) {} }, ['sb-ozcasyufbknnuemllwso-auth-token', JSON.stringify(sessionFor(session))]);
  return { c, log };
}
export const STUBS = `(function(){
  var CAT = [
    { name: 'Apple Inc', ticker: 'AAPL', type: 'stock', marketSymbol: 'AAPL', isin: 'US0378331005', px: 200, ccy: 'USD' },
    { name: 'Vanguard FTSE All-World UCITS ETF', ticker: 'VWCE', type: 'etf', marketSymbol: 'VWCE.DE', isin: 'IE00BK5BQT80', px: 120, ccy: 'EUR' },
    { name: 'Microsoft Corp', ticker: 'MSFT', type: 'stock', marketSymbol: 'MSFT', isin: 'US5949181045', px: 400, ccy: 'USD' } ];
  searchAllAssets = async function (q) { q = String(q || '').toUpperCase(); return CAT.filter(function (c) { return c.isin === q || c.ticker === q || c.name.toUpperCase().indexOf(q) >= 0; }).map(function (c) { return { name: c.name, ticker: c.ticker, type: c.type, marketSymbol: c.marketSymbol, isin: c.isin }; }); };
  resolveSymbolQuote = async function (sym) { var c = CAT.find(function (x) { return x.marketSymbol === sym; }); return c ? { price: c.px, currency: c.ccy } : null; };
  try { _aurixPersistenceReady = function () { return true; }; } catch (_) {}
  try { var E = window.AurixOnboarding; if (E) (E.deferOnboarding || E.skipOnboarding).call(E); var ov = document.getElementById('onboardingOverlay'); if (ov) ov.classList.remove('open'); } catch (_) {}
  return true; })()`;
export async function boot(c) {
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://app.aurixsystem.io/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof aurixOpenImport === 'function' && typeof currentUser !== 'undefined' && !!currentUser && window.__AURIX_SPLASH_HIDDEN, null, { timeout: 90000 });
  await p.waitForTimeout(2000); await p.evaluate(STUBS); await p.waitForTimeout(400);
  await p.evaluate(() => { try { switchTab('home'); } catch (_) {} });
  return { p, errs };
}

// Primera posición POR CLICS: «Añadir» → tipo → buscar → sugerencia → cantidad → «Añadir a cartera».
export async function altaManual(p, eng, q, qty, tipo) {
  const steps = [];
  const click = async (sel, label) => { const el = await p.$(sel); if (el && await el.isVisible()) { try { await el.click({ timeout: 4000 }); steps.push(label); return true; } catch (_) { steps.push('·bloqueado ' + label); return false; } } steps.push('·sin ' + label); return false; };
  if (!(await click('#btnAdd', 'btnAdd')) && !(await click('#portfolioFab', 'fab'))) { await p.evaluate(() => openModal()); steps.push('openModal()'); }
  await p.waitForTimeout(500);
  if (!(await p.evaluate(() => !!document.querySelector('#modalOverlay.open')))) await click('#fabMenuGlobal [data-action="asset"]', 'fab-asset');
  await p.waitForTimeout(400);
  await click(`.add-v2-card[data-pick="${tipo}"]`, 'tipo ' + tipo); await p.waitForTimeout(500);
  await p.fill('#assetSearch', q).catch(() => steps.push('·sin buscador')); await p.waitForTimeout(1600);
  const sug = await p.$('#assetSuggestions [data-idx], #assetSuggestions .suggestion-item, #assetSuggestions > *');
  if (sug) { await sug.click(); steps.push('sugerencia'); } else steps.push('·sin sugerencia');
  await p.waitForTimeout(900);
  await p.fill('#assetQty', String(qty)).catch(() => steps.push('·sin cantidad')); await p.waitForTimeout(500);
  await click('#btnSubmitAsset', 'enviar'); await p.waitForTimeout(2200);
  return steps;
}

