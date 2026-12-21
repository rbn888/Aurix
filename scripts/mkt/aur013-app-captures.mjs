// AUR-013 · Capturas de la APP real de esta rama, servida en local. Persona SIMULADA por la superficie saneada
// del resolver (mismo montaje que scripts/aurix-dashboard-plans-probe.mjs). Supabase se BLOQUEA: no hay sesión,
// ni lecturas ni escrituras en la base. La API pública de precios (solo GET) sí se usa para resolver la cartera
// FICTICIA de qa-aur003/cartera-prueba.csv. Las emulaciones (teclado, zoom 200 %) se rotulan como tales.
// Uso: node scripts/mkt/aur013-app-captures.mjs <carpeta-salida>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };
const server = createServer(async (req, res) => {
  try { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    const abs = path.normalize(path.join(ROOT, p)); if (!abs.startsWith(ROOT)) return res.writeHead(403).end();
    let body = await readFile(abs);
    if (abs.endsWith('app.js')) body = Buffer.from(String(body).replace('function safeRedirect(path, source) {', 'function safeRedirect(path, source) { return false;').replace(/location\.replace\(base \+ 'login\.html'\)/g, 'void 0'));
    res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
  } catch (_) { res.writeHead(404).end('nf'); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://localhost:${server.address().port}`;
const log = []; const note = (k, v) => { log.push({ k, v }); console.log(k, typeof v === 'string' ? v : JSON.stringify(v)); };
const ROWS = [{ billing_interval: 'year', amount_cents: 6999, currency: 'EUR', trial_days: 30 }, { billing_interval: 'month', amount_cents: 799, currency: 'EUR', trial_days: 30 }];
const b = await chromium.launch();
async function open(name, { vp = { width: 360, height: 640 }, dsf = 2, lng = 'es', mobile = true, query = '' } = {}) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dsf, isMobile: mobile, hasTouch: mobile, locale: lng === 'en' ? 'en-US' : 'es-ES' });
  await ctx.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage();
  await p.addInitScript(`try{ localStorage.setItem('portfolio_lang', ${JSON.stringify(lng)}); }catch(_){}`);
  await p.goto(ORIGIN + '/index.html' + query, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(`typeof openAurixPremiumModal === 'function' && typeof switchTab === 'function'`, null, { timeout: 90000 });
  await p.waitForTimeout(900);
  await p.evaluate(`(function(){ var bl=document.getElementById('bootLoader'); if(bl) bl.remove(); var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
    var ov=document.getElementById('onboardingOverlay'); if(ov) ov.classList.remove('open'); return true; })()`);
  return { ctx, p };
}
const persona = (p, { prem = false, prices = 'loaded', trial = false } = {}) => p.evaluate(`(function(){
  if (${trial}) { _aurixTrialSrv = { loaded:true, eligible:true, days:30, uid:(typeof _aurixWoUid === 'function' ? _aurixWoUid() : null) }; }
  var f = Object.create(null); if (${prem}) _AURIX_ENT_CANON.forEach(function(k){ f[k] = (k !== 'workspace.catalog_preview'); });
  _aurixEnt = { loaded:true, loading:false, error:null, plan:${prem ? "'premium'" : "'free'"}, status:'none', source:'default', validUntil:null, features:f, sources:Object.create(null), fetchedAt:Date.now() };
  _aurixBillingPrices = ${prices === 'loaded' ? `{ loaded:true, loading:false, error:null, rows:${JSON.stringify(ROWS)}, fetchedAt:Date.now() }` : `{ loaded:false, loading:true, error:null, rows:[], fetchedAt:0 }`};
  _aurixBillingPricesLoad = function(){ return new Promise(function(){}); };
  return true; })()`);
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
const text = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);

// A · Planes en 360×640 (ES y EN): ¿se leen tarjeta, renovación, importe y cancelación ANTES de pagar?
for (const lng of ['es', 'en']) {
  const { ctx, p } = await open('paywall', { lng });
  await persona(p); await p.evaluate(`openAurixPremiumModal({ source: 'capture' })`); await p.waitForTimeout(800);
  await shot(p, `app-planes-360x640-${lng}-arriba`);
  const t = await text(p, '#aurixPremiumOverlay, .aurix-premium-overlay, [id*=remium][class*=overlay]');
  note(`A.${lng} texto de planes`, t);
  const sc = await p.$('.aurix-premium-sheet, .aurix-premium-modal, .aurix-premium-body');
  if (sc) { await sc.evaluate(e => { e.scrollTop = e.scrollHeight; }); await p.waitForTimeout(300); }
  await p.mouse.wheel(0, 2000); await p.waitForTimeout(300); await shot(p, `app-planes-360x640-${lng}-abajo`);
  const chk = t || '';
  note(`A.${lng} ¿se lee?`, { tarjeta: /tarjeta|card/i.test(chk), importe: /7,99|7\.99|69,99|69\.99/.test(chk), cancelacion: /cancel/i.test(chk), renovacion: /renuev|renew|mes a mes|month to month|cada mes|per month|\/mes|\/month|al mes|al año|\/año|\/year/i.test(chk) });
  await ctx.close();
}
// A2 · Lo que ve una cuenta NUEVA con la prueba de 30 días encendida (elegibilidad del servidor SIMULADA)
for (const lng of ['es', 'en']) for (const vp of [{ width: 360, height: 640 }, { width: 1440, height: 900 }]) {
  const { ctx, p } = await open('trial', { lng, vp, mobile: vp.width < 768, dsf: vp.width < 768 ? 2 : 1 });
  await persona(p, { trial: true }); await p.evaluate(`openAurixPremiumModal({ source: 'capture' })`); await p.waitForTimeout(800);
  const tag = `${vp.width}x${vp.height}-${lng}`;
  await shot(p, `app-planes-prueba30-${tag}-arriba`);
  const t = await text(p, '#aurixPremiumOverlay, .aurix-premium-overlay') || '';
  // ¿qué queda dentro de la primera pantalla, antes de cualquier botón de activar?
  const fold = await p.evaluate(() => { const bt = [...document.querySelectorAll('.aurix-premium-overlay button, #aurixPremiumOverlay button')].find(b => /Activar|Activate|Empezar|Start|Probar|Try/i.test(b.innerText));
    const y = bt ? bt.getBoundingClientRect().top : 0; const out = [];
    document.querySelectorAll('.aurix-premium-overlay *, #aurixPremiumOverlay *').forEach(e => { if (e.children.length === 0 && e.innerText && e.getBoundingClientRect().top < y && e.getBoundingClientRect().bottom > 0) out.push(e.innerText.trim()); });
    return { primerBoton: bt ? bt.innerText.trim() : null, textoAntesDelBoton: out.join(' | ') }; });
  note(`A2.${tag} texto`, t); note(`A2.${tag} antes del primer botón`, fold);
  note(`A2.${tag} ¿se lee en la hoja?`, { tarjeta: /te pedimos la tarjeta|we ask for your card/i.test(t), importe: /7,99|7\.99|69,99|69\.99/.test(t), renovacion: /renueva|renews|despu[eé]s|then|mes a mes|month to month/i.test(t), cancelacion: /cancela|cancel/i.test(t), cobro_hoy: /0 €|€0|hoy|today/i.test(t) });
  await p.mouse.wheel(0, 3000); await p.waitForTimeout(300); await shot(p, `app-planes-prueba30-${tag}-abajo`);
  await ctx.close();
}
// B · Precios en carga
{ const { ctx, p } = await open('carga'); await persona(p, { prices: 'loading' }); await p.evaluate(`openAurixPremiumModal({ source: 'capture' })`); await p.waitForTimeout(700);
  await shot(p, 'app-planes-precios-en-carga-360'); note('B precios en carga', await text(p, '#aurixPremiumOverlay, .aurix-premium-overlay')); await ctx.close(); }
// C · Zoom 200 % (EMULADO: escritorio de 1280 px con zoom 200 % = 640 px CSS)
{ const { ctx, p } = await open('zoom', { vp: { width: 640, height: 450 }, dsf: 2, mobile: false }); await persona(p); await p.evaluate(`openAurixPremiumModal({ source: 'capture' })`); await p.waitForTimeout(700);
  await shot(p, 'app-planes-zoom200-emulado'); note('C zoom 200 % overflow horizontal', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)); await ctx.close(); }
// D · Importación única (cartera FICTICIA) y, después, primera lectura
{ const { ctx, p } = await open('import', { vp: { width: 390, height: 844 } }); await persona(p);
  await p.evaluate(`aurixOpenImport()`); await p.waitForTimeout(600); await shot(p, 'app-importar-1-elegir-390');
  await p.setInputFiles('#impFile', path.join(ROOT, 'qa-aur003', 'cartera-prueba.csv'));
  for (let i = 0; i < 60; i++) { if (await p.$('[data-imp-go]')) break; await p.waitForTimeout(500); }
  await p.waitForTimeout(1500); await shot(p, 'app-importar-2-revisar-390'); note('D revisión', await text(p, '#impBody'));
  // SIMULADO: sin sesión la barrera de escritura nunca se abre (correcto). Para ver el final de la importación se
  // declara lista en la página; las escrituras a Supabase siguen bloqueadas y nada sale del equipo.
  await p.evaluate(`_aurixPersistenceReady = function(){ return true; }`);
  const commit = await p.$('[data-imp-go]'); if (commit) { await commit.click(); await p.waitForTimeout(3000); }
  const sheets = await p.evaluate(() => [...document.querySelectorAll('.rec-overlay.open, .modal.open, [class*=overlay].open, .modal-overlay.active, [class*=overlay].active')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id || e.className));
  await shot(p, 'app-importar-3-tras-anadir-390'); note('D tras añadir: hojas abiertas (debe haber como mucho una)', sheets);
  note('D activos en la cartera local tras añadir', await p.evaluate(`(typeof assets !== 'undefined' && Array.isArray(assets)) ? assets.length : (Eng && Eng.getAssets ? Eng.getAssets().length : 'n/d')`).catch(e => 'n/d'));
  try { await p.evaluate(`switchTab('dashboard')`); await p.waitForTimeout(1500); await shot(p, 'app-panel-tras-importar-390'); } catch (_) {}
  try { await p.evaluate(`switchTab('intelligence')`); await p.waitForTimeout(2500); await shot(p, 'app-primera-lectura-intelligence-390'); note('D primera lectura', (await text(p, '#intelligenceSection, #tab-intelligence, main')) ?.slice(0, 400)); } catch (e) { note('D primera lectura', 'no capturada: ' + e.message); }
  await ctx.close(); }
// E · Recuperación ante error (archivo que no es una cartera)
{ const { ctx, p } = await open('error'); await persona(p); await p.evaluate(`aurixOpenImport()`); await p.waitForTimeout(500);
  const bad = path.join(OUT, '_archivo-no-valido.csv'); fs.writeFileSync(bad, 'hola;esto\nno es;una cartera\n');
  await p.setInputFiles('#impFile', bad); await p.waitForTimeout(2500); await shot(p, 'app-importar-error-360'); note('E error', await text(p, '#impBody'));
  note('E ¿se puede reintentar?', !!(await p.$('#impFile'))); fs.unlinkSync(bad); await ctx.close(); }
// F · Teclado abierto (EMULADO: 360×640 con el teclado ocupa ~310 px → área visible 360×330)
{ const { ctx, p } = await open('teclado', { vp: { width: 360, height: 330 } }); await persona(p); await p.evaluate(`aurixOpenImport()`); await p.waitForTimeout(500);
  await shot(p, 'app-importar-teclado-emulado-360x330'); note('F teclado: overflow horizontal', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)); await ctx.close(); }
// G · Retorno desde Stripe (éxito y salida) — sin servidor de cobro: se ve el estado de espera, no una activación
for (const flag of ['success', 'cancelled']) { const { ctx, p } = await open('ret', { query: '?billing=' + flag }); await persona(p); await p.waitForTimeout(1200);
  // Sin sesión el arranque no llega a _aurixBillingReturnFlow: se INVOCA A MANO (rotulado) para ver lo que muestra.
  await p.evaluate(`_aurixBillingReturnFlow()`); await p.waitForTimeout(900);
  await shot(p, `app-retorno-stripe-${flag}-360-invocado`); note(`G retorno ${flag}`, await p.evaluate(() => [...document.querySelectorAll('.aurix-toast, [class*=toast]')].map(e => e.innerText.trim()).filter(Boolean)));
  note(`G retorno ${flag}: el parámetro se borra de la URL`, !(await p.url()).includes('billing=')); await ctx.close(); }
await b.close(); server.close();
fs.writeFileSync(path.join(OUT, 'capturas-app.json'), JSON.stringify(log, null, 1));
