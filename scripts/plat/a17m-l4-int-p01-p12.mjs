// 17M · lote 4 (Espacio) · Plataform — recorrido de navegador con datos FICTICIOS.
// 17M · cierre — integración P01 (lote 0/1) × P12 (lote 4): privacidad de Escenarios. Ejecutar con --root <worktree de integración>.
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
// ── INTEGRACIÓN P01 (lote 0/1) × P12 (lote 4): privacidad de Escenarios con un patrimonio sintético ──
const WEALTH = 34001.09, RE = /34[.,\s]?001|34001/;
for (const eng of ENGINES) for (const L of LANGS) {
  const browser = await pw[eng].launch();
  const tag = `${eng}-${L}-390`;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: eng === 'chromium', reducedMotion: 'reduce', locale: L === 'es' ? 'es-ES' : 'en-GB' });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin === ORIGIN || u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); return r.abort(); });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  try {
    await mount(page, L);
    await page.evaluate(w => { localStorage.setItem('aurix_ws_projects_v1', '[]');
      investableValueBase = () => w; _aurixAssessValuationCompleteness = () => ({ totalActive: 3, complete: true }); lastRefreshAt = Date.now(); baseCurrency = 'EUR';
      if (_aurixPrivOn()) aurixTogglePrivate(); _wsReturnTab = 'tools'; _wsOpenSurface('scenario'); }, WEALTH);
    await page.waitForTimeout(500);
    const dump = () => page.evaluate(() => { const r = document.getElementById('aurixWorkspace'); const inp = document.querySelector('[data-wsb-param="baseManual"]');
      const attrs = [...r.querySelectorAll('*')].map(e => [...e.attributes].map(a => a.value).join(' ')).join(' ');
      return { field: inp ? inp.value : null, text: r.innerText, attrs, svg: [...r.querySelectorAll('svg')].map(s => s.textContent).join(' ') }; });
    let d = await dump();
    ok(tag, '1 · ojo abierto, sin pulsar: el campo no trae el saldo del Panel', !RE.test(d.field || ''), d.field);
    await page.evaluate(() => { const b = document.querySelector('[data-wsb-use-mine]'); if (b) b.click(); }); await page.waitForTimeout(400);
    d = await dump();
    ok(tag, '2 · «Usar mi patrimonio» pone el saldo en el campo', RE.test(d.field || ''), d.field);
    const ids = await page.evaluate(() => _wsbScenarios().map(x => x.id));
    await page.evaluate(id => { const b = document.querySelector(`[data-wsh-save="${id}"]`); if (b) b.click(); }, ids[1]); await page.waitForTimeout(400);
    const saved = await page.evaluate(() => _wshReadStore(_WSH_SCENARIOS_KEY).map(x => x.scenarioId));
    ok(tag, '3 · «Guardar escenario B» guarda B', saved.includes(ids[1]) && !saved.includes(ids[0]), JSON.stringify(saved));
    await page.evaluate(() => aurixTogglePrivate()); await page.waitForTimeout(400);
    d = await dump();
    ok(tag, '4 · al ocultar SIN recargar: ni campo, ni texto, ni atributos (aria), ni gráfico muestran el saldo', !RE.test(d.field || '') && !RE.test(d.text) && !RE.test(d.attrs) && !RE.test(d.svg), [d.field, RE.test(d.text), RE.test(d.attrs), RE.test(d.svg)].join(' | '));
    await page.waitForTimeout(1500); d = await dump();
    ok(tag, '5 · tras terminar lo pendiente sigue oculto', !RE.test(d.field || '') && !RE.test(d.text) && !RE.test(d.attrs) && !RE.test(d.svg));
    await page.evaluate(() => { _wshView = 'home'; _wsTab = 'tools'; renderWorkspaceHome(); }); await page.waitForTimeout(250);
    await page.evaluate(() => { _wsReturnTab = 'tools'; _wsOpenSurface('scenario'); }); await page.waitForTimeout(500);
    d = await dump();
    ok(tag, '6 · al volver atrás y reabrir, sigue oculto', !RE.test(d.field || '') && !RE.test(d.text) && !RE.test(d.attrs) && !RE.test(d.svg), [d.field, RE.test(d.text), RE.test(d.attrs), RE.test(d.svg)].join(' | '));
    const s1 = await page.evaluate(() => _wsbScenarios().map(x => [x.id, x.monthly, !!x.saved]));
    ok(tag, '7 · al reabrir, A sigue intacto y B guardado', JSON.stringify(s1) === JSON.stringify([['A', 200, false], ['B', 500, true], ['C', 800, false]]), JSON.stringify(s1));
    await page.screenshot({ path: path.join(SHOTS, `int-p01-p12-${tag}.png`) }).catch(() => {});
    await page.evaluate(() => { _wsTab = 'space'; _wshView = 'home'; _wshRepaintHome(); }); await page.waitForTimeout(300);
    const ms = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-card')].map(c => ((c.querySelector('.wsh-mse2-body') || {}).innerText || '') + ' ' + (c.getAttribute('aria-label') || '')).join(' '));
    ok(tag, '8 · Mi espacio, oculto: ningún importe del saldo ni del escenario', !RE.test(ms) && !/\d[\d.,]*\s?€|€\d/.test(ms), ms.slice(0, 200));
    ok(tag, 'sin errores de página', errs.length === 0, errs.join(' / '));
  } catch (e) { ok(tag, 'recorrido', false, e.message); }
  await ctx.close(); await browser.close();
}
server.close();
fs.writeFileSync(path.join(SHOTS, 'int-resultado.txt'), RES.join('\n') + '\n');
console.log(RES.join('\n')); console.log(`\nintegración: ${RES.filter(r => r.startsWith('PASS')).length} PASS · ${RES.filter(r => r.startsWith('FAIL')).length} FAIL`);
