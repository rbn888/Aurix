// AUR-024 · Recorrido de primer valor en la APP real servida en local (persona Free SIMULADA, Supabase bloqueado,
// persistencia declarada lista solo para poder guardar en local). Cuenta nueva → importación (cartera ficticia) o
// alta manual → ¿se programa y se muestra «Tu primer análisis»? → ¿el botón lleva a Intelligence?
// Uso: node scripts/mkt/aur024-first-value.mjs <raíz-del-repo> <salida> [etiqueta]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const [, , ROOTARG, OUT, LABEL = 'rama'] = process.argv; const ROOT = path.resolve(ROOTARG); fs.mkdirSync(OUT, { recursive: true });
const CSV = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../qa-aur003/cartera-prueba.csv');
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
const out = { etiqueta: LABEL, raiz: ROOT, casos: {} };
const b = await chromium.launch();
async function caso(nombre, { lng = 'es', vp = { width: 390, height: 844 }, mobile = true, onb = 'abierto', via = 'import', previo = null, recarga = false }) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, locale: lng === 'en' ? 'en-US' : 'es-ES' });
  await ctx.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // Identidad local ficticia (sin sesión real): el estado del primer análisis se guarda por cuenta.
  await p.addInitScript(`try{ localStorage.setItem('portfolio_lang', ${JSON.stringify(lng)}); }catch(_){}`);
  const prep = async () => {
    await p.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(`typeof aurixOpenImport === 'function' && typeof switchTab === 'function' && window._aurixFirstIntel`, null, { timeout: 90000 });
    await p.waitForTimeout(900);
    await p.evaluate(`(function(){ var bl=document.getElementById('bootLoader'); if(bl) bl.remove(); var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
      window.__AURIX_SPLASH_HIDDEN = true; try { _aurixActiveUserId = _aurixActiveUserId || 'cuenta-ficticia-1'; } catch(_){}
      try { currentUser = currentUser || { id: 'cuenta-ficticia-1' }; } catch(_){}
      _aurixPersistenceReady = function(){ return true; };
      var f = Object.create(null); _aurixEnt = { loaded:true, loading:false, error:null, plan:'free', status:'none', source:'default', validUntil:null, features:f, sources:Object.create(null), fetchedAt:Date.now() };
      return true; })()`);
  };
  await prep();
  if (previo) await p.evaluate(`localStorage.setItem('aurix_first_intel_v1', JSON.stringify({ s: ${JSON.stringify(previo)}, uid: 'cuenta-ficticia-1', ts: 1 }))`);
  const onbState = await p.evaluate(`(function(){ var E = window.AurixOnboarding; if (!E) return 'sin motor';
    ${onb === 'saltado' ? "try { (E.deferOnboarding || E.skipOnboarding).call(E); } catch(_){}" : ''}
    try { var ov=document.getElementById('onboardingOverlay'); if (ov) ov.classList.remove('open'); } catch(_){}
    return E.getSnapshot().state + (E.getSnapshot().completed ? ' (completado)' : ''); })()`);
  const t0 = Date.now();
  if (via === 'import') {
    await p.evaluate(`aurixOpenImport()`); await p.waitForTimeout(500);
    await p.setInputFiles('#impFile', CSV);
    for (let i = 0; i < 60 && !(await p.$('[data-imp-go]')); i++) await p.waitForTimeout(500);
    await p.click('[data-imp-go]');
  } else if (via === 'recuperacion') {
    await p.evaluate(`(function(){ try { currentUser.created_at = '2026-12-21T16:00:00Z'; } catch(_){} try { _aurixCanonicalHistoryLoaded = true; } catch(_){}
      assets.push({ id: 'r1', name: 'Microsoft', ticker: 'MSFT', type: 'stocks', qty: 3, price: 320, costBasis: 960, assetCurrency: 'USD', transactions: [] });
      assets.push({ id: 'r2', name: 'Bitcoin', ticker: 'BTC', type: 'crypto', qty: 0.01, price: 90000, costBasis: 900, assetCurrency: 'USD', transactions: [] });
      render(true); window.dispatchEvent(new CustomEvent('aurix:portfolio-ready')); })()`);
  } else {
    // Alta manual mínima por el mismo camino de guardado del usuario (mutation): un activo con precio.
    await p.evaluate(`(function(){ try { _aurixSyncState.lastSaveContext = 'mutation'; } catch(_){}
      var prev = assets.length; assets.push({ id: 'm1', name: 'Microsoft', ticker: 'MSFT', type: 'stocks', qty: 3, price: 320, costBasis: 960, assetCurrency: 'USD', transactions: [] });
      assets.push({ id: 'm2', name: 'Bitcoin', ticker: 'BTC', type: 'crypto', qty: 0.01, price: 90000, costBasis: 900, assetCurrency: 'USD', transactions: [] });
      save(); render(true); window.dispatchEvent(new CustomEvent('aurix:asset-added', { detail: { prev: prev } })); })()`);
  }
  await p.waitForTimeout(800);
  const tras = await p.evaluate(`JSON.stringify(window._aurixFirstIntel.debug())`).then(JSON.parse);
  try { await p.evaluate(`switchTab('home')`); } catch (_) {}
  let shownAt = null;
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); if (await p.evaluate(`!!document.querySelector('.fintel-overlay.is-open, #fintelOverlay.is-open, [class*=fintel].is-open')`)) { shownAt = Date.now() - t0; break; } }
  await p.screenshot({ path: path.join(OUT, `${LABEL}-${nombre}.png`) });
  let entro = null;
  if (shownAt) { await p.click('#fintelCta'); await p.waitForTimeout(1500); entro = await p.evaluate(`typeof currentTab !== 'undefined' ? currentTab : null`);
    await p.screenshot({ path: path.join(OUT, `${LABEL}-${nombre}-intelligence.png`) }); }
  let reaparece = null;
  const evs = () => p.evaluate(`(function(){ var o=[]; for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if (/funnel/i.test(k)) { try { (JSON.parse(localStorage.getItem(k))||[]).forEach(function(e){ o.push(e.step); }); } catch(_){} } } return o; })()`);
  if (recarga) {
    const antes = await evs();
    await p.reload({ waitUntil: 'domcontentloaded' }); await prep();
    await p.evaluate(`(function(){ try { _aurixCanonicalHistoryLoaded = true; currentUser.created_at = '2026-12-21T16:00:00Z'; } catch(_){} if (!assets.length) assets.push({ id: 'x1', name: 'Microsoft', ticker: 'MSFT', type: 'stocks', qty: 3, price: 320, costBasis: 960, assetCurrency: 'USD', transactions: [] }, { id: 'x2', name: 'Bitcoin', ticker: 'BTC', type: 'crypto', qty: 0.01, price: 90000, costBasis: 900, assetCurrency: 'USD', transactions: [] }); render(true); window.dispatchEvent(new CustomEvent('aurix:portfolio-ready')); try { switchTab('home'); } catch(_){} })()`);
    reaparece = false;
    for (let i = 0; i < 16; i++) { await p.waitForTimeout(500); if (await p.evaluate(`!!document.querySelector('#firstIntelOverlay.is-open')`)) { reaparece = true; break; } }
    await p.screenshot({ path: path.join(OUT, `${LABEL}-${nombre}-tras-recargar.png`) });
  }
  const ev = await p.evaluate(`(function(){ var o=[]; for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if (/funnel/i.test(k)) { try { (JSON.parse(localStorage.getItem(k))||[]).forEach(function(e){ o.push(e.step); }); } catch(_){} } } return o; })()`);
  out.casos[nombre] = { onboarding_al_empezar: onbState, primer_analisis_tras_incorporar: tras.state, lectura_util: tras.reading, ventana_mostrada: !!shownAt, ms_hasta_ventana: shownAt, boton_lleva_a: entro, ventanas_mostradas: ev.filter(s => s === 'first_intel_shown').length, reaparece_tras_recargar: reaparece, estado_final: await p.evaluate(`window._aurixFirstIntel.debug().state`), eventos_locales: ev, errores_js: errs.slice(0, 3) };
  console.log(LABEL, nombre, JSON.stringify(out.casos[nombre]));
  await ctx.close();
}
await caso('import-onboarding-abierto-movil-es', {});
await caso('import-onboarding-saltado-movil-es', { onb: 'saltado' });
await caso('manual-onboarding-saltado-escritorio-en', { lng: 'en', vp: { width: 1440, height: 900 }, mobile: false, onb: 'saltado', via: 'manual' });
await caso('ya-recibido-consumido-anade-activo-movil-es', { via: 'manual', previo: 'consumed' });
await caso('recarga-y-sin-duplicados-movil-es', { via: 'manual', onb: 'saltado', recarga: true });
await caso('recuperacion-incidencia-cartera-previa-movil-es', { via: 'recuperacion', recarga: true });
await caso('recuperacion-pero-ya-descartada-movil-es', { via: 'recuperacion', previo: 'consumed' });
await b.close(); server.close();
fs.writeFileSync(path.join(OUT, `${LABEL}.json`), JSON.stringify(out, null, 1));
