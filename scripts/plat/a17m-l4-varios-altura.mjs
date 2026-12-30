// 17M · lote 4 (Espacio) · Plataform — recorrido de navegador con datos FICTICIOS.
// 17M · cierre — altura de la tarjeta de Mi espacio con VARIOS documentos (base frente a rama). Escribe <label>-varios.json.
// Sirve la raíz indicada en 127.0.0.1 (sin red externa: todo lo que no es local se aborta), inyecta el
// derecho Premium en la página como `scripts/aurix-ws-save-flow-probe.mjs` y crea los documentos por el
// camino real de guardado (`_wsToolCommit`). Ninguna cuenta real, ninguna escritura remota.
// Uso: PW_NODE_MODULES=/private/tmp/aurix-pw/node_modules/ node scripts/plat/a17m-l4-espacio.mjs \
//        --root <dir> --label antes|despues --shots <dir> [--engine chromium|webkit] [--lang es|en]
import { createRequire } from 'module';
import { createServer } from 'node:http';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/private/tmp/aurix-pw/node_modules/');
const pw = require('playwright-core');
const HERE = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('--root', path.join(HERE, '../..')));
const LABEL = arg('--label', 'despues');
const ENGINES = arg('--engine') ? [arg('--engine')] : ['chromium', 'webkit'];
const LANGS = arg('--lang') ? [arg('--lang')] : ['es', 'en'];
const SHOTS = arg('--shots', path.join(HERE, 'a17m-l4-capturas')); fs.mkdirSync(SHOTS, { recursive: true });
// «720z» = 1440 px al 200 % de zoom (viewport de 720 a densidad 2); «844x390» = horizontal corta.
const WIDTHS = (arg('--widths', '320,360,390,430,768,1024,1440,720z,844x390')).split(',');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
const server = createServer((req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    const abs = path.normalize(path.join(ROOT, p)); if (!abs.startsWith(ROOT) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) return res.writeHead(404).end();
    let body = fs.readFileSync(abs);
    if (abs.endsWith('app.js')) body = Buffer.from(String(body)
      .replace('function safeRedirect(path, source) {', 'function safeRedirect(path, source) { return false;')
      .replace(/location\.replace\(base \+ 'login\.html'\)/g, 'void 0'));
    res.writeHead(200, { 'content-type': MIME[path.extname(abs)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
  } catch (_) { res.writeHead(500).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const RES = [];
const HEIGHTS = {};
const BASE_H = (() => { try { return JSON.parse(fs.readFileSync(path.join(SHOTS, 'antes-alturas.json'), 'utf8')); } catch (_) { return null; } })();
const ok = (tag, n, c, x = '') => { RES.push(`${c ? 'PASS' : 'FAIL'} [${tag}] ${n}${x ? ' · ' + String(x).replace(/\s+/g, ' ').slice(0, 220) : ''}`); };
const note = (tag, n, x) => RES.push(`NOTA [${tag}] ${n} · ${String(x).replace(/\s+/g, ' ').slice(0, 260)}`);

async function mount(page, L) {
  await page.addInitScript(l => { try { localStorage.setItem('portfolio_lang', l); sessionStorage.setItem('aurix_lang_choice', l); } catch (_) {} }, L);
  await page.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(`typeof renderWorkspaceHome === 'function' && typeof _wsToolCommit === 'function'`, null, { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.evaluate(`(function(){
    var bl=document.getElementById('bootLoader'); if(bl) bl.remove();
    var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
    var f=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ f[k] = (k !== 'workspace.catalog_preview'); });
    _aurixEnt={loaded:true,loading:false,error:null,plan:'premium',status:'active',source:'plan',validUntil:null,features:f,sources:Object.create(null),fetchedAt:Date.now()};
    _wsDocTableState='yes'; switchTab('workspace'); return true; })()`);
  await page.waitForTimeout(300);
}
const out = {};
for (const eng of ENGINES) for (const L of LANGS) {
  const browser = await pw[eng].launch();
  for (const spec of WIDTHS) {
    const zoom = /z$/.test(spec), land = /x/.test(spec);
    const w = parseInt(spec, 10), h = land ? Number(spec.split('x')[1]) : (w < 768 ? 844 : 900);
    const touch = (w <= 1024 && !zoom) || land;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: (touch || zoom) ? 2 : 1, isMobile: touch && eng === 'chromium', hasTouch: touch, reducedMotion: 'reduce', locale: L === 'es' ? 'es-ES' : 'en-GB' });
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin === ORIGIN || u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); return r.abort(); });
    const page = await ctx.newPage();
    await mount(page, L);
    const r = await page.evaluate(() => { localStorage.setItem('aurix_ws_projects_v1', '[]');
      const mk = (name, pk, rows) => { _wsOpenTool('budget', _WS_NEW_DOC); Object.assign(_wsToolInputs, { periodKey: pk, currency: 'EUR', rows }); _wsToolDirty = true; _wsToolCommit(name, true, null); };
      mk('Enero 2027', '2027-01', [{ id: 'i1', type: 'income', amount: 2200 }, { id: 'e1', type: 'expense', amount: 1370 }]);
      mk('Febrero 2027', '2027-02', [{ id: 'i1', type: 'income', amount: 2200 }, { id: 'e1', type: 'expense', amount: 1000 }]);
      _wsToolActive = null; _wshView = 'home'; _wsTab = 'space'; renderWorkspaceHome(); return true; });
    await page.waitForTimeout(400);
    out[`${eng}-${L}-${spec}`] = await page.evaluate(() => { const c = document.querySelector('.wsh-mse2-card[data-wsmse-cap="budget"]'); return c ? Math.round(c.getBoundingClientRect().height) + ' · ' + c.innerText.replace(/\s+/g, ' ') : null; });
    await page.screenshot({ path: path.join(SHOTS, `${LABEL}-varios-${eng}-${L}-${spec}.png`) }).catch(() => {});
    await ctx.close();
  }
  await browser.close();
}
server.close();
fs.writeFileSync(path.join(SHOTS, `${LABEL}-varios.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
