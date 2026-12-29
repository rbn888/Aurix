// A16 · Plataform · recorridos de la APP con datos FICTICIOS (16A vista previa + 16B aviso único).
// Sirve la raíz indicada como https://app.aurixsystem.io (route.fulfill). Supabase y la API se SIMULAN en memoria:
// ninguna petición sale de la máquina (todo host no simulado se aborta y se anota). El OTP es simulado (código
// 123456) y la cuenta es ficticia. Infraestructura tomada de scripts/mkt/a15-recorridos.mjs (rama aurix/a15-cartera).
// Uso: PW_NODE_MODULES=/private/tmp/aurix-pw/node_modules/ node scripts/plat/a16-app.mjs --root <dir> --label antes|despues --shots <dir> [--engine chromium|webkit]
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/private/tmp/aurix-pw/node_modules/');
const pw = require('playwright-core');
const HERE = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('--root', path.join(HERE, '../..')));
const LABEL = arg('--label', 'despues');
const ENGINES = arg('--engine') ? [arg('--engine')] : ['chromium', 'webkit'];
const SHOTS = arg('--shots', path.join(HERE, 'a16-capturas')); fs.mkdirSync(SHOTS, { recursive: true });
const FIX = path.join(HERE, 'a16-fixtures');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };
const fileFor = (base, p) => { if (p.endsWith('/')) p += 'index.html'; const f = path.join(base, p); return (f.startsWith(base) && fs.existsSync(f) && !fs.statSync(f).isDirectory()) ? f : null; };
const RES = [];
const ok = (eng, n, c, x = '') => { RES.push(`${c ? 'PASS' : 'FAIL'} [${eng}] ${n}${x ? ' · ' + String(x).slice(0, 260) : ''}`); };
const note = (eng, n, x) => RES.push(`NOTA [${eng}] ${n} · ${String(x).slice(0, 300)}`);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(u) { const now = Math.floor(Date.now() / 1000); return b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now }) + '.firma-ficticia'; }
function userJson(u) { return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmed, created_at: u.created, user_metadata: { lang: 'es' }, app_metadata: { provider: 'email' } }; }
function sessionFor(u) { const now = Math.floor(Date.now() / 1000); return { access_token: jwt(u), token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'refresco-ficticio', user: userJson(u) }; }
const USERS = new Map(); let seq = 0;
function seedUser(email) { const u = { id: '00000000-0000-4000-8000-' + String(++seq).padStart(12, '0'), email, created: new Date(Date.now() - 864e5).toISOString(), confirmed: new Date(Date.now() - 864e5).toISOString() }; USERS.set(email, u); return u; }

async function ctxFor(browser, { w = 1440, h = 900, dpr = 1, mobile = false, session = null } = {}) {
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
const STUBS = `(function(){
  var CAT = [
    { name: 'Apple Inc', ticker: 'AAPL', type: 'stock', marketSymbol: 'AAPL', isin: 'US0378331005', px: 200, ccy: 'USD' },
    { name: 'Vanguard FTSE All-World UCITS ETF', ticker: 'VWCE', type: 'etf', marketSymbol: 'VWCE.DE', isin: 'IE00BK5BQT80', px: 120, ccy: 'EUR' },
    { name: 'Microsoft Corp', ticker: 'MSFT', type: 'stock', marketSymbol: 'MSFT', isin: 'US5949181045', px: 400, ccy: 'USD' } ];
  searchAllAssets = async function (q) { q = String(q || '').toUpperCase(); return CAT.filter(function (c) { return c.isin === q || c.ticker === q || c.name.toUpperCase().indexOf(q) >= 0; }).map(function (c) { return { name: c.name, ticker: c.ticker, type: c.type, marketSymbol: c.marketSymbol, isin: c.isin }; }); };
  resolveSymbolQuote = async function (sym) { var c = CAT.find(function (x) { return x.marketSymbol === sym; }); return c ? { price: c.px, currency: c.ccy } : null; };
  try { _aurixPersistenceReady = function () { return true; }; } catch (_) {}
  try { var E = window.AurixOnboarding; if (E) (E.deferOnboarding || E.skipOnboarding).call(E); var ov = document.getElementById('onboardingOverlay'); if (ov) ov.classList.remove('open'); } catch (_) {}
  return true; })()`;
async function boot(c) {
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://app.aurixsystem.io/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof aurixOpenImport === 'function' && typeof currentUser !== 'undefined' && !!currentUser && window.__AURIX_SPLASH_HIDDEN, null, { timeout: 90000 });
  await p.waitForTimeout(2000); await p.evaluate(STUBS); await p.waitForTimeout(400);
  await p.evaluate(() => { try { switchTab('home'); } catch (_) {} });
  return { p, errs };
}
const shot = (p, eng, name) => p.screenshot({ path: path.join(SHOTS, `${LABEL}-${name}-${eng}.png`) }).catch(() => {});
const noteState = p => p.evaluate(() => { const e = document.getElementById('a16Note'); return e && !e.hidden ? { kind: e.dataset.kind, txt: e.innerText.replace(/\s+/g, ' ').trim() } : null; });
const toasts = p => p.evaluate(() => [...document.querySelectorAll('#aurixToastHost .aurix-toast')].filter(x => x.getClientRects().length).map(x => x.innerText.trim()));
const overlays = p => p.evaluate(() => [...document.querySelectorAll('#firstIntelOverlay.is-open, #onboardingOverlay.open, .modal-overlay.open, .rec-overlay.open, .aurix-premium-overlay.is-open')].filter(e => e.getClientRects().length).map(e => e.id || e.className.split(' ')[0]));
const noHScroll = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const posCount = p => p.evaluate(() => assets.filter(a => a && a.qty > 0).length);
async function importar(p, f) {
  await p.evaluate(() => aurixOpenImport()); await p.waitForSelector('#impFile', { state: 'attached', timeout: 10000 });
  await p.setInputFiles('#impFile', path.join(FIX, f));
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(300); if (await p.evaluate(() => !!document.querySelector('[data-imp-go]') || !!document.querySelector('#impBody .imp-err'))) break; }
  return p.evaluate(() => ({ marcadas: [...document.querySelectorAll('[data-imp-on]')].map(x => x.checked), texto: (document.getElementById('impBody') || {}).innerText?.replace(/\s+/g, ' ') || '' }));
}
async function confirmar(p) { const b = await p.$('[data-imp-go]'); if (b && !(await b.isDisabled())) { await b.click(); await p.waitForTimeout(1800); return true; } return false; }

// Primera posición POR CLICS: «Añadir» → tipo → buscar → sugerencia → cantidad → «Añadir a cartera».
async function altaManual(p, eng, q, qty, tipo) {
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

for (const E of ENGINES) {
  const browser = await pw[E].launch();
  // ── 0 · OTP simulado con una cuenta EXISTENTE ──
  { const existing = seedUser(`existente.${E}@example.test`);
    const { c } = await ctxFor(browser); const p = await c.newPage();
    await p.goto('https://app.aurixsystem.io/login.html?lang=es', { waitUntil: 'load' }); await p.waitForTimeout(800);
    let r = 'sin formulario';
    try {
      await p.fill('#email', existing.email); await p.click('#auth-submit');
      await p.waitForSelector('#otpSection', { state: 'visible', timeout: 15000 });
      await p.fill('#otp-code', '000000'); await p.click('#otp-submit').catch(() => {}); await p.waitForTimeout(900);
      const err = ((await p.textContent('#otp-error').catch(() => '')) || '').trim();
      const live = await p.evaluate(() => { const e = document.getElementById('otp-error'); return e ? (e.getAttribute('role') || e.getAttribute('aria-live') || (e.closest('[aria-live],[role=alert],[role=status]') ? 'región viva (padre)' : '')) : ''; });
      ok(E, '0a · OTP erróneo: se muestra el mensaje y no entra', !!err && /login/.test(p.url()), err);
      ok(E, '0a2 · OTP erróneo: el lector de pantalla lo anuncia (#otp-error con role=alert o aria-live=assertive)', live === 'alert' || live === 'assertive', live || 'NO: #otp-error no tiene role=alert ni aria-live');
      await p.fill('#otp-code', '123456'); await p.click('#otp-submit').catch(() => {});
      await p.waitForURL(/index\.html|\/$/, { timeout: 20000 }); r = p.url();
      ok(E, '0b · OTP correcto con cuenta existente ⇒ entra en la app', /app\.aurixsystem\.io/.test(r) && !/login/.test(r), r);
    } catch (e) { ok(E, '0 · recorrido OTP', false, e.message); }
    await c.close(); }

  // ── 1 · 0 posiciones en 320 / 390 / 768 / 1440 y zoom 200 % ──
  for (const [w, h, dpr, tag] of [[320, 640, 2, '320'], [390, 844, 3, '390'], [768, 1024, 2, '768'], [1440, 900, 1, '1440'], [720, 450, 2, '1440-zoom200']]) {
    const usr = seedUser(`vacia.${E}.${tag}@example.test`);
    const { c } = await ctxFor(browser, { w, h, dpr, mobile: w < 768, session: usr }); const { p, errs } = await boot(c);
    await p.waitForTimeout(1500);
    ok(E, `1 · ${tag}: 0 posiciones, sin aviso A16 y sin desborde horizontal`, !(await noteState(p)) && await noHScroll(p), JSON.stringify(errs.slice(0, 2)));
    await shot(p, E, `0-posiciones-${tag}`); await c.close();
  }

  // ── 2 · 1 posición POR CLICS, recargar, cancelar ──
  for (const [w, h, dpr, tag] of [[1440, 900, 1, '1440'], [390, 844, 3, '390']]) {
    const usr = seedUser(`una.${E}.${tag}@example.test`);
    const { c, log } = await ctxFor(browser, { w, h, dpr, mobile: w < 768, session: usr }); const { p, errs } = await boot(c);
    const steps = await altaManual(p, E, 'Apple', 3, 'stocks');
    const n = await posCount(p);
    ok(E, `2a · ${tag}: primera posición por clics`, n === 1, steps.join(' › '));
    await p.evaluate(() => { try { switchTab('home'); } catch (_) {} }); await p.waitForTimeout(1500);
    const ns = await noteState(p), ts = await toasts(p), ov = await overlays(p);
    if (LABEL === 'despues') ok(E, `2b · ${tag}: aviso «Has añadido una posición. Aún faltan precios…»`, ns && ns.kind === 'one' && /Has añadido una posición\. Aún faltan precios para calcular su evolución\./.test(ns.txt), JSON.stringify(ns));
    else note(E, `2b · ${tag}: aviso tras la 1.ª posición (antes)`, JSON.stringify(ns));
    ok(E, `2c · ${tag}: como mucho una confirmación a la vez y ningún diálogo encima`, ts.length <= 1 && !ov.length, JSON.stringify({ ts, ov }));
    const salud = await p.evaluate(() => ((document.querySelector('#appRoot') || document.body).innerText.match(/Salud:\s*\S+/) || [''])[0]);
    note(E, `2d · ${tag}: lo que dice la Salud con 1 posición (motor sin tocar)`, salud || '(no visible)');
    await shot(p, E, `1-posicion-${tag}`);
    if (w < 768) {
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(700);
      const tapa = await p.evaluate(() => {
        const nav = document.getElementById('bottomNav'); if (!nav || !nav.getClientRects().length) return 'sin barra';
        const navTop = nav.getBoundingClientRect().top, fixed = e => { for (let x = e; x; x = x.parentElement) { const ps = getComputedStyle(x).position; if (ps === 'fixed' || ps === 'sticky') return true; } return false; };
        const leaves = [...document.querySelectorAll('body *')].filter(e => !e.children.length && (e.textContent || '').trim() && e.getClientRects().length && !fixed(e));
        const under = leaves.filter(e => { const r = e.getBoundingClientRect(); return r.bottom > navTop + 1 && r.top < window.innerHeight && r.left < window.innerWidth && r.right > 0; });
        return { navTop: Math.round(navTop), tapados: under.slice(0, 3).map(e => e.textContent.trim().slice(0, 30)) };
      });
      await p.waitForTimeout(500);
      ok(E, `2e · ${tag}: con la página al final, la barra inferior no tapa ningún texto`, typeof tapa === 'string' || !tapa.tapados.length, JSON.stringify(tapa));
      await shot(p, E, `1-posicion-final-${tag}`);
    }
    // Teclado: cerrar el aviso con el teclado y adónde va el foco.
    if (LABEL === 'despues' && ns) {
      await p.focus('#a16Note .a16-note-x'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      const f = await p.evaluate(() => ({ hidden: document.getElementById('a16Note').hidden, focus: document.activeElement && (document.activeElement.className || document.activeElement.id || document.activeElement.tagName) }));
      ok(E, `2f · ${tag}: cerrar el aviso con teclado lo oculta y deja el foco en el Panel (no en <body>)`, f.hidden && f.focus !== 'BODY', JSON.stringify(f));
    }
    // Cancelar: abrir el alta y cerrarla con Escape; el foco vuelve a quien la abrió.
    const trig = (await p.$('#btnAdd')) && await (await p.$('#btnAdd')).isVisible() ? '#btnAdd' : '#portfolioFab';
    await p.focus(trig).catch(() => {}); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    const back = await p.evaluate(() => ({ open: !!document.querySelector('#modalOverlay.open, #fabMenuGlobal.open'), focus: document.activeElement && (document.activeElement.id || document.activeElement.tagName) }));
    ok(E, `2g · ${tag}: cancelar el alta con Escape la cierra sin escribir`, !back.open && (await posCount(p)) === 1, JSON.stringify(back));
    ok(E, `2h · ${tag}: al cerrar el alta con Escape el foco vuelve a quien la abrió (${trig}), no a <body>`, back.focus === trig.slice(1), back.focus);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof aurixOpenImport === 'function' && !!currentUser && window.__AURIX_SPLASH_HIDDEN, null, { timeout: 90000 }); await p.waitForTimeout(2500);
    const n2 = await posCount(p), ns2 = await noteState(p);
    ok(E, `2i · ${tag}: recargar conserva 1 posición y no repite el aviso de recién añadida`, n2 === 1 && !(ns2 && ns2.kind === 'one'), JSON.stringify({ n2, ns2 }));
    // Segunda visita: otra pestaña (otra sesión del navegador) del mismo dispositivo.
    const p2 = await c.newPage(); await p2.goto('https://app.aurixsystem.io/index.html', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => typeof aurixOpenImport === 'function' && !!currentUser && window.__AURIX_SPLASH_HIDDEN, null, { timeout: 90000 }); await p2.waitForTimeout(2500);
    await p2.evaluate(() => { try { switchTab('home'); render(); } catch (_) {} }); await p2.waitForTimeout(800);
    const ns3 = await noteState(p2);
    if (LABEL === 'despues') ok(E, `2j · ${tag}: segunda visita ⇒ desglose de hoy y «Revisar mis saldos», sin cifra de cambio`, ns3 && ns3.kind === 'second' && /Revisar mis saldos/.test(ns3.txt) && !/%|desde tu última/i.test(ns3.txt), JSON.stringify(ns3));
    else note(E, `2j · ${tag}: segunda visita (antes)`, JSON.stringify(ns3));
    await shot(p2, E, `segunda-visita-${tag}`);
    if (LABEL === 'despues' && ns3) { await p2.click('#a16Note [data-a16="pos"]'); await p2.waitForTimeout(1500);
      const step = await p2.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^aurix_funnel_v1/.test(k)) try { (JSON.parse(localStorage.getItem(k)) || []).forEach(e => o.push(e.step)); } catch (_) {} } return o; });
      ok(E, `2k · ${tag}: «Revisar mis saldos» lleva a las posiciones y se anota sólo al verlas`, step.includes('a16_saldos_visto'), JSON.stringify(step.slice(-4))); }
    ok(E, `2l · ${tag}: sin errores de JS; toda petición a terceros se BLOQUEA aquí (no sale)`, !errs.length, JSON.stringify({ bloqueadas: [...new Set(log.aborted)].slice(0, 4), errs: errs.slice(0, 2) }));
    await c.close();
  }

  // ── 3 · 3 posiciones (importación) en 1440 y 390: primer análisis = el único aviso; cuenta que ya lo vio ⇒ «Ya tienes 3» ──
  for (const [w, h, dpr, tag] of [[1440, 900, 1, '1440'], [390, 844, 3, '390'], [768, 1024, 2, '768'], [320, 640, 2, '320']]) {
    for (const yaVisto of [false, true]) {
      const usr = seedUser(`tres.${E}.${tag}.${yaVisto}@example.test`);
      const { c } = await ctxFor(browser, { w, h, dpr, mobile: w < 768, session: usr });
      if (yaVisto) await c.addInitScript(uid => { try { localStorage.setItem('aurix_first_intel_v1', JSON.stringify({ uid, s: 'consumed' })); } catch (_) {} }, usr.id);
      const { p } = await boot(c);
      await importar(p, 'tres-posiciones.csv'); await confirmar(p);
      await p.evaluate(() => { try { switchTab('home'); } catch (_) {} }); await p.waitForTimeout(4500);
      const ns = await noteState(p), ov = await overlays(p), ts = await toasts(p);
      const avisos = (ns ? 1 : 0) + (ov.includes('firstIntelOverlay') ? 1 : 0);
      ok(E, `3a · ${tag}${yaVisto ? ' (primer análisis ya visto)' : ''}: 3 posiciones ⇒ un único aviso`, avisos <= 1 && ts.length <= 1, JSON.stringify({ ns, ov, ts }));
      if (LABEL === 'despues' && yaVisto) ok(E, `3b · ${tag}: «Ya tienes 3 posiciones.» + «Ver cómo se reparte mi cartera»`, ns && ns.kind === 'many' && /Ya tienes 3 posiciones\./.test(ns.txt) && /Ver cómo se reparte mi cartera/.test(ns.txt), JSON.stringify(ns));
      if (!yaVisto) note(E, `3c · ${tag}: con el primer análisis pendiente`, JSON.stringify({ ns, ov }));
      ok(E, `3d · ${tag}: sin desborde horizontal`, await noHScroll(p));
      await shot(p, E, `3-posiciones-${tag}${yaVisto ? '-visto' : ''}`);
      if (LABEL === 'despues' && ns && ns.kind === 'many') {
        const before = await p.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^aurix_funnel_v1/.test(k)) try { (JSON.parse(localStorage.getItem(k)) || []).forEach(e => o.push(e.step)); } catch (_) {} } return o.includes('a16_reparto_visto'); });
        await p.focus('#a16Note [data-a16="mix"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
        const after = await p.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^aurix_funnel_v1/.test(k)) try { (JSON.parse(localStorage.getItem(k)) || []).forEach(e => o.push(e.step)); } catch (_) {} } return { seen: o.includes('a16_reparto_visto'), focus: document.activeElement && (document.activeElement.id || document.activeElement.className) }; });
        ok(E, `3e · ${tag}: el reparto se anota sólo tras el clic y al verse (teclado)`, !before && after.seen, JSON.stringify(after));
        await shot(p, E, `3-posiciones-reparto-${tag}`);
      }
      await c.close();
    }
  }

  // ── 4 · Vista previa 16A: ETF en dos cuentas, filas dudosas, cancelar y volver ──
  for (const [w, h, dpr, tag] of [[1440, 900, 1, '1440'], [390, 844, 3, '390'], [320, 640, 2, '320'], [720, 450, 2, '1440-zoom200']]) {
    const usr = seedUser(`etf.${E}.${tag}@example.test`);
    const { c } = await ctxFor(browser, { w, h, dpr, mobile: w < 768, session: usr }); const { p } = await boot(c);
    await importar(p, 'etf-cuenta-a.csv'); await confirmar(p);
    const r = await importar(p, 'etf-cuenta-b.csv');
    await shot(p, E, `etf-cuenta-b-revision-${tag}`);
    ok(E, `4a · ${tag}: la segunda cuenta sale desmarcada`, r.marcadas.length === 1 && !r.marcadas[0], JSON.stringify(r.marcadas));
    if (LABEL === 'despues') {
      await p.check('[data-imp-on]'); await p.waitForTimeout(300);
      const t2 = await p.evaluate(() => document.getElementById('impBody').innerText.replace(/\s+/g, ' '));
      ok(E, `4b · ${tag}: al marcar, 20,25 con desglose y «Tienes un ETF en dos cuentas»`, /tendrás 20,25 \(12,5 que ya tienes \+ 7,75/.test(t2) && /Tienes un ETF en dos cuentas/.test(t2), t2.slice(0, 300));
      ok(E, `4c · ${tag}: la revisión no desborda`, await noHScroll(p));
      await shot(p, E, `etf-cuenta-b-marcada-${tag}`);
      await p.uncheck('[data-imp-on]');
    } else note(E, `4b · ${tag}: texto de la revisión (antes)`, r.texto.slice(0, 260));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    const q = await p.evaluate(() => assets.map(a => a.qty));
    ok(E, `4d · ${tag}: cancelar con Escape no escribe (12,5)`, JSON.stringify(q) === '[12.5]', JSON.stringify(q));
    const d = await importar(p, 'filas-dudosas.csv');
    await shot(p, E, `filas-dudosas-${tag}`);
    if (LABEL === 'despues') ok(E, `4e · ${tag}: filas idénticas y filas ilegibles se dicen antes de añadir`, /2 filas idénticas de 4/.test(d.texto) && /2 filas no se han podido leer \(filas 4, 5\)/.test(d.texto) && d.marcadas.every(x => !x), d.texto.slice(0, 300));
    else note(E, `4e · ${tag}: filas dudosas (antes)`, JSON.stringify(d.marcadas) + ' ' + d.texto.slice(0, 200));
    const alerta = await p.evaluate(() => { aurixOpenImport(); return true; });
    await p.waitForTimeout(300); await p.setInputFiles('#impFile', { name: 'roto.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from([0xD0, 0xCF, 0x11, 0xE0]) }); await p.waitForTimeout(800);
    const err = await p.evaluate(() => { const e = document.querySelector('#impBody .imp-err'); return e ? { role: e.getAttribute('role'), txt: e.textContent } : null; });
    ok(E, `4f · ${tag}: un archivo que no se puede leer se anuncia (role=alert)`, alerta && err && err.role === 'alert', JSON.stringify(err));
    await p.click('[data-imp-close]').catch(() => {}); await p.waitForTimeout(300);
    const left = await p.evaluate(() => ({ body: (document.getElementById('impBody') || {}).innerHTML || '', st: typeof _aurixImp !== 'undefined' && !!_aurixImp }));
    if (LABEL === 'despues') ok(E, `4g · ${tag}: cerrar descarta el archivo (nada en memoria ni en la página)`, !left.body && !left.st, JSON.stringify({ body: left.body.length, st: left.st }));
    else note(E, `4g · ${tag}: tras cerrar (antes)`, JSON.stringify({ body: left.body.length, st: left.st }));
    await c.close();
  }
  // ── 5 · [cerrada 0 + abierta 10] del mismo ISIN (datos antiguos o del sync) y un alta nueva de 5 ──
  // El alta va a la ABIERTA: no reactiva la cerrada ni le toca historia, lotes ni flujos. Tres caminos de alta.
  for (const via of ['buscador', 'isin-manual', 'importacion']) {
    const usr = seedUser(`cerrada.${E}.${via}@example.test`);
    const { c } = await ctxFor(browser, { session: usr }); const { p, errs } = await boot(c);
    await p.evaluate(() => {
      const ISIN = 'US0378331005', d = Date.now() - 864e5 * 30, base = { name: 'Apple Inc', ticker: 'AAPL', type: 'stock', isin: ISIN, marketSymbol: 'AAPL', assetCurrency: 'USD', price: 200, change24h: null, prevPrice: null, location: null, coinId: null, image: null };
      assets.push(Object.assign({}, base, { id: 'a16cerrada', qty: 0, costBasis: 0, lifecycleStatus: 'closed', closedAt: d + 864e5, realizedPnL: 40,
        transactions: [{ type: 'buy', qty: 2, price: 150, ts: d, pv: 2, pvPrice: 150 }, { type: 'sell', qty: 2, price: 170, ts: d + 864e5, pv: 2, pvPrice: 170 }] }));
      assets.push(Object.assign({}, base, { id: 'a16abierta', qty: 10, costBasis: 1800, transactions: [{ type: 'buy', qty: 10, price: 180, ts: d + 2 * 864e5, pv: 2, pvPrice: 180 }] }));
      save(); render(true);
      window.__a16Flows = []; const o = _ledgerTrade; _ledgerTrade = function (a) { window.__a16Flows.push(a && a.id); return o.apply(this, arguments); };
    });
    const before = await p.evaluate(() => JSON.stringify(assets.find(a => a.id === 'a16cerrada')));
    let steps = [];
    if (via === 'buscador') steps = await altaManual(p, E, 'Apple', 5, 'stocks');
    else if (via === 'isin-manual') {
      await p.evaluate(() => { openModal({ skipPicker: true }); enterManualMode('US0378331005', { type: 'stock', currency: 'USD' }); }); await p.waitForTimeout(500);
      await p.fill('#isinInput', 'US0378331005').catch(() => steps.push('·sin isin')); await p.fill('#manualName', 'Apple Inc').catch(() => steps.push('·sin nombre'));
      await p.fill('#assetQty', '5').catch(() => steps.push('·sin cantidad')); await p.fill('#manualPrice', '200').catch(() => steps.push('·sin precio'));
      await p.click('#btnSubmitAsset').catch(e => steps.push('·enviar ' + e.message.slice(0, 60))); await p.waitForTimeout(1500);
    } else { await importar(p, 'cerrada-abierta.csv'); await p.check('[data-imp-on]').catch(() => steps.push('·sin casilla')); await confirmar(p); }
    const r = await p.evaluate(() => { const x = assets.filter(a => a && a.isin === 'US0378331005'); return { filas: x.map(a => [a.id.slice(0, 12), a.qty, a.lifecycleStatus || 'active', (a.transactions || []).length]), cerrada: JSON.stringify(assets.find(a => a.id === 'a16cerrada')), abierta: (assets.find(a => a.id === 'a16abierta') || {}).qty, flows: window.__a16Flows }; });
    const caso = `5 · alta por ${via}: [cerrada 0 + abierta 10] + 5`;
    const limite = via === 'importacion' ? ' · LÍMITE CONOCIDO: el arreglo exige cambiar _impCommit (fuera de este encargo)' : '';
    // El alta manual por ISIN sobre una fila YA existente no apunta lote y syncQtyFromTransactions devuelve la cantidad
    // a la suma de lotes: la compra se pierde y el flujo queda. Ya pasaba antes de este cambio (misma base, 997e7a68).
    const previo = via === 'isin-manual' ? ' · HALLAZGO PREVIO: sin lote, syncQtyFromTransactions deshace la compra y el flujo queda' : '';
    ok(E, `${caso} ⇒ la cerrada no cambia (historia, lotes, flujos)${limite}`, r.cerrada === before && !r.flows.includes('a16cerrada'), JSON.stringify({ filas: r.filas, flows: r.flows, steps }));
    ok(E, `${caso} ⇒ la abierta pasa a 15 y sigue habiendo UNA abierta${limite}${previo}`, r.abierta === 15 && r.filas.filter(f => f[2] !== 'closed' && f[1] > 0).length === 1 && r.flows.length === 1, JSON.stringify({ filas: r.filas, flows: r.flows }));
    ok(E, `${caso} ⇒ sin errores de JS`, !errs.length, JSON.stringify(errs.slice(0, 2)));
    await c.close();
  }
  await browser.close();
}
console.log(RES.join('\n'));
const P = RES.filter(r => r.startsWith('PASS')).length, F = RES.filter(r => r.startsWith('FAIL')).length;
console.log(`\n${P} PASS · ${F} FAIL · ${RES.filter(r => r.startsWith('NOTA')).length} NOTA`);
process.exit(F ? 1 : 0);
