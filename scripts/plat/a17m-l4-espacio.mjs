// 17M · lote 4 (Espacio) · Plataform — recorrido de navegador con datos FICTICIOS.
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
// Un documento por experiencia, guardado por el MISMO camino que el botón «Guardar».
const SEED = `(function(){
  localStorage.setItem('aurix_ws_projects_v1','[]'); localStorage.setItem('aurix_ws_goals_v1','[]');
  var mk = function(key, name, inputs){ _wsOpenTool(key, _WS_NEW_DOC); Object.assign(_wsToolInputs, inputs); _wsToolDirty = true; _wsToolCommit(name, true, null); };
  mk('budget', 'Enero 2027', { periodKey: '2027-01', currency: 'EUR', rows: [
    { id: 'i1', type: 'income', label: 'Nómina', amount: 2200 }, { id: 'e1', type: 'expense', label: 'Vivienda', amount: 900 },
    { id: 'e2', type: 'expense', label: 'Comida', amount: 350 }, { id: 'e3', type: 'expense', label: 'Transporte', amount: 120 } ] });
  mk('receivables', 'Clientes enero', { currency: 'EUR', items: [
    { id: 'r1', personOrCompany: 'Cliente A', concept: 'Proyecto', units: 1, unitPrice: 1000, dueDate: '2026-12-05', payments: [{ id: 'p1', amount: 400, date: '2026-12-02' }] },
    { id: 'r2', personOrCompany: 'Cliente B', concept: 'Mantenimiento', units: 1, unitPrice: 500, dueDate: '2027-02-15' } ] });
  mk('compound', 'Plan 20 años', { initial: 1000, monthly: 300, ret: 6, years: 20, currency: 'EUR' });
  mk('loan', 'Hipoteca 30 años', { principal: 180000, rate: 3.25, years: 30, currency: 'EUR' });
  mk('realestate', 'Piso alquilado', { currency: 'EUR', properties: [Object.assign(_wsReNewDraft(), { id: 'p1', name: 'Piso centro', buy: 150000, value: 190000, rent: 900, expenses: 150, payment: 450 })] });
  var now = Date.now();
  _wshWriteStore('aurix_ws_goals_v1', [{ id: 'g1', name: 'Fondo de emergencia', type: 'free', target: 10000, current: 4500, monthly: 400, mode: 'manual', createdAt: now, updatedAt: now }]);
  _wsToolActive = null; _wshView = 'home'; _wsTab = 'space'; renderWorkspaceHome(); return _ws4Projects().length; })()`;
const text = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
const modal = page => text(page, '#wsConfirmModal');
const shot = (page, tag, name) => page.screenshot({ path: path.join(SHOTS, `${LABEL}-${name}-${tag}.png`) }).catch(() => {});

for (const eng of ENGINES) for (const L of LANGS) {
  const browser = await pw[eng].launch();
  for (const spec of WIDTHS) {
    const tag = `${eng}-${L}-${spec}`;
    const zoom = /z$/.test(spec), land = /x/.test(spec);
    const w = parseInt(spec, 10), h = land ? Number(spec.split('x')[1]) : (w < 768 ? 844 : 900);
    // Táctil: móvil, tabletas (768 y 1024) y horizontal corta; 1440 y su zoom, con ratón.
    const touch = (w <= 1024 && !zoom) || land;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: (touch || zoom) ? 2 : 1, isMobile: touch && eng === 'chromium', hasTouch: touch, reducedMotion: 'reduce', locale: L === 'es' ? 'es-ES' : 'en-GB' });
    const aborted = new Set();
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin === ORIGIN || u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); aborted.add(u.origin); return r.abort(); });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    try {
      await mount(page, L);
      const n = await page.evaluate(SEED);
      ok(tag, 'siembra: cinco documentos y un objetivo por el camino real de guardado', n === 5, n);
      await page.waitForTimeout(250);
      // ── Mi espacio: la cifra protagonista de cada tarjeta ─────────────────
      const cards = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-card')].map(c => ({ cut: (m => m ? m.scrollWidth > m.clientWidth + 1 : false)(c.querySelector('.wsh-mse2-meta')),
        cap: c.getAttribute('data-wsmse-cap'), aria: c.getAttribute('aria-label'),
        kpi: (c.querySelector('.wsh-mse2-kpi') || {}).innerText || '', meta: (c.querySelector('.wsh-mse2-meta') || {}).innerText || '',
        h: Math.round(c.getBoundingClientRect().height), sw: c.scrollWidth, cw: c.clientWidth })));
      note(tag, 'tarjetas', JSON.stringify(cards.map(c => [c.cap, c.kpi.replace(/\n/g, ' | '), c.meta])));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      ok(tag, 'sin desbordamiento horizontal de la página', !overflow);
      const smallTargets = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-menu')].filter(b => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length);
      note(tag, 'botones ⋯ por debajo de 44 px', smallTargets);
      // La distribución de la tarjeta: ¿la cifra baja a otra fila? Se mide en antes y en después.
      const split = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-kpi')].filter(k => { const i = k.querySelector('i'), b = k.querySelector('b'); return i && b && Math.abs(i.getBoundingClientRect().top - b.getBoundingClientRect().top) > 12; }).map(k => k.innerText.replace(/\s+/g, ' ')));
      note(tag, 'cifras que bajan de línea', split.length + ' de ' + cards.filter(c => c.kpi).length + (split.length ? ' · ' + split.join(' | ') : ''));
      note(tag, 'altura de las tarjetas', cards.map(c => c.cap + ':' + c.h).join(' '));
      note(tag, 'líneas de contexto cortadas con …', cards.filter(c => c.cut).map(c => c.cap + ' «' + c.meta + '»').join(' | ') || 'ninguna');
      // ALTURA: la tarjeta no crece. «antes» guarda sus alturas; «después» las compara (1 px de margen).
      HEIGHTS[tag] = Object.fromEntries(cards.map(c => [c.cap, c.h]));
      if (LABEL === 'despues' && BASE_H && BASE_H[tag]) {
        const grown = cards.filter(c => BASE_H[tag][c.cap] != null && c.h > BASE_H[tag][c.cap] + 1).map(c => `${c.cap} ${BASE_H[tag][c.cap]}→${c.h}`);
        ok(tag, 'las tarjetas de Mi espacio conservan su altura (±1 px)', grown.length === 0, grown.join(', '));
      }
      await shot(page, tag, 'mi-espacio');
      if (LABEL === 'despues') {
        const bud = cards.find(c => c.cap === 'budget');
        ok(tag, 'P10 tarjeta con uno: nombre accesible «Abrir Enero 2027»', bud && /^(Abrir|Open) Enero 2027/.test(bud.aria), bud && bud.aria);
        ok(tag, 'P10 tarjeta con uno: sin «1 documento»; el nombre en su nombre accesible', bud && !/1 (documento|document)/.test(bud.meta) && /Enero 2027/.test(bud.aria), bud && bud.meta + ' / ' + bud.aria);
        ok(tag, 'E presupuesto: disponible con mes', bud && /(Disponible|Available)/.test(bud.kpi) && /(ene|Jan)\.? 2027/i.test(bud.meta), bud && bud.kpi + ' / ' + bud.meta);
        const rc = cards.find(c => c.cap === 'receivables');
        ok(tag, 'E cobros: lo vencido, y lo pendiente en su nombre accesible', rc && /(Vencido|Overdue)/.test(rc.kpi) && /(pendiente|pending)/.test(rc.aria), rc && rc.kpi + ' / ' + rc.aria);
        const gl = cards.find(c => c.cap === 'goals');
        ok(tag, 'E objetivos: progreso y meses en su línea (sin bloque de cifra nuevo)', gl && !gl.kpi && /45\s?%/.test(gl.meta) && /(meses|mo)\b/.test(gl.meta), gl && gl.kpi + ' / ' + gl.meta);
        // Revisión financiera (17M): 9.960 de 10.000 no es «100 %», y un objetivo ligado al patrimonio
        // sin patrimonio leído dice «sin dato». La tarjeta sigue con su altura (±1 px). Con Mi espacio ya
        // pintado, `renderWorkspaceHome` sólo refresca métricas: se repinta con `_wshRepaintHome`.
        const goalCard = async g => {
          await page.evaluate(g => { const now = Date.now();
            _wshWriteStore('aurix_ws_goals_v1', [Object.assign({ id: 'g1', name: 'Fondo de emergencia', type: 'free', target: 10000, monthly: 100, createdAt: now, updatedAt: now }, g)]);
            _wshRepaintHome(); }, g);
          await page.waitForTimeout(300);
          return page.evaluate(() => { const c = document.querySelector('.wsh-mse2-card[data-wsmse-cap="goals"]');
            return c ? { meta: (c.querySelector('.wsh-mse2-meta') || {}).innerText || '', h: Math.round(c.getBoundingClientRect().height) } : null; });
        };
        const near = await goalCard({ current: 9960, mode: 'manual' });
        ok(tag, 'F objetivos: 9.960 de 10.000 se publica 99 %, no 100 %', near && /99\s?%/.test(near.meta) && !/100\s?%/.test(near.meta) && Math.abs(near.h - gl.h) <= 1, near && near.meta + ' / ' + near.h + ' vs ' + gl.h);
        await shot(page, tag, 'objetivo-99');
        const sync = await goalCard({ current: 0, mode: 'sync' });
        ok(tag, 'F objetivos: ligado al patrimonio sin leerlo, «sin dato» y ningún 0 %', sync && /^(sin dato|no data)$/.test(sync.meta.trim()) && !/\d/.test(sync.meta) && Math.abs(sync.h - gl.h) <= 1, sync && sync.meta + ' / ' + sync.h + ' vs ' + gl.h);
        await shot(page, tag, 'objetivo-sin-dato');
        await page.evaluate(() => { const now = Date.now(); _wshWriteStore('aurix_ws_goals_v1', [{ id: 'g1', name: 'Fondo de emergencia', type: 'free', target: 10000, current: 4500, monthly: 400, mode: 'manual', createdAt: now, updatedAt: now }]); _wshRepaintHome(); });

      }
      // ── P10 · menú ⋯ con un documento ────────────────────────────────────
      const menuBtn = await page.$('.wsh-mse2-card[data-wsmse-cap="budget"] .wsh-mse2-menu');
      if (menuBtn) {
        await menuBtn.click(); await page.waitForTimeout(250);
        const items = await page.evaluate(() => [...document.querySelectorAll('#wsCapMenu [role="menuitem"], #wsCapMenu button')].map(b => b.innerText.trim()));
        note(tag, 'menú ⋯ de Presupuesto', items.join(' | '));
        if (LABEL === 'despues') ok(tag, 'P10 menú: «Abrir Enero 2027» y «Crear otro»', /^(Abrir|Open) Enero 2027$/.test(items[0] || '') && items.some(x => /^(Crear otro|Create another)$/.test(x)), items.join(' | '));
        await shot(page, tag, 'menu-un-documento');
        await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      }
      // ── P10 · catálogo (Plantillas → Presupuesto) con un documento ───────
      await page.evaluate(() => { _wsTab = 'templates'; _wshView = 'home'; renderWorkspaceHome(); });
      await page.waitForTimeout(250);
      await page.evaluate(() => { _wsTplEntry('budget'); }); await page.waitForTimeout(300);
      const m1 = await modal(page);
      note(tag, 'catálogo con uno', m1);
      if (LABEL === 'despues') {
        ok(tag, 'P10 catálogo con uno: «Abrir Enero 2027» y «Crear otro», sin «(s)»', /(Abrir|Open) Enero 2027/.test(m1) && /(Crear otro|Create another)/.test(m1) && !/\(s\)|1 guardado|1 saved/.test(m1), m1);
        const btns = await page.evaluate(() => [...document.querySelectorAll('#wsConfirmModal button')].map(b => { const r = b.getBoundingClientRect(); return Math.round(r.height); }));
        if (touch) ok(tag, 'P10 objetivos táctiles del modal ≥ 44 px', btns.every(h => h >= 44), btns.join(',')); else note(tag, 'alturas de botón del modal con ratón', btns.join(','));
      }
      await shot(page, tag, 'catalogo-un-documento');
      if (LABEL === 'despues') {
        await page.click('#wsConfirmModal [data-wschoice="0"]'); await page.waitForTimeout(400);
        const open = await page.evaluate(() => ({ tool: _wsToolActive, id: _wsToolEditId, view: _wshView, name: (typeof _wsToolDocName === 'function') ? _wsToolDocName() : '' }));
        ok(tag, 'P10 «Abrir Enero 2027» abre ese documento', open.tool === 'budget' && !!open.id && open.view === 'tool', JSON.stringify(open));
        // Volver al mismo origen (Plantillas).
        await page.evaluate(() => { const b = document.querySelector('[data-wsh-nav="back"],[data-wsh-back],.wsh-bar-back'); if (b) b.click(); });
        await page.waitForTimeout(300);
        const back = await page.evaluate(() => ({ view: _wshView, tab: _wsTab }));
        note(tag, 'volver tras abrir desde Plantillas', JSON.stringify(back));
      } else { await page.keyboard.press('Escape'); }
      // ── P12 · Escenarios ─────────────────────────────────────────────────
      await page.evaluate(() => { _wsReturnTab = 'tools'; _wsOpenSurface('scenario'); }); await page.waitForTimeout(400);
      const baseIn = await page.$('[data-wsb-param="baseManual"]');
      if (baseIn) { await baseIn.fill('25000'); await baseIn.press('Tab'); await page.waitForTimeout(400); }
      const sbtn = await page.evaluate(() => [...document.querySelectorAll('[data-wsh-save]')].map(b => [b.innerText.trim(), b.getAttribute('aria-label') || '']));
      const s2 = await page.evaluate(() => { const b = document.querySelector('[data-wsb2-save]'); return b ? b.innerText.trim() : ''; });
      note(tag, 'Escenarios: botones', JSON.stringify(sbtn) + ' · ' + s2);
      if (LABEL === 'despues' && sbtn.length) ok(tag, 'P12 «Guardar escenario B» con su alcance', sbtn.some(b => /(Guardar escenario|Save scenario) B/.test(b[0])), JSON.stringify(sbtn));
      await page.evaluate(() => { const b = document.querySelector('[data-wsh-save]'); if (b) b.scrollIntoView({ block: 'center' }); });
      await shot(page, tag, 'escenarios');
      // ── P11 · Comparador sin referencia ──────────────────────────────────
      await page.evaluate(() => {
        // Serie FICTICIA de la cartera (solo en esta sonda): sin ella no hay gráfico que nombrar.
        const d0 = Date.now() - 30 * 864e5;
        _wsCmpNoAssets = () => false;
        _aurixInvestablePerformance = () => ({ valid: true, index: { basis: 'flow_neutral_index',
          timestamps: Array.from({ length: 31 }, (_, i) => d0 + i * 864e5), values: Array.from({ length: 31 }, (_, i) => 100 + i * 0.3 + Math.sin(i) * 0.8) } });
        try { _intv14CmpSetState({ benchmarkId: null, range: 'all' }); } catch (_) {}
        _wsReturnTab = 'tools'; _wsOpenTool('comparator'); renderWorkspaceHome(); });
      await page.waitForTimeout(500);
      const cmp = await page.evaluate(() => { const c = document.querySelector('.intv14-cmp'); const pl = document.querySelector('[data-cmp-plot]');
        const em = document.querySelector('.wscmp-empty'); return { state: c ? c.getAttribute('data-state') : null, aria: pl ? pl.getAttribute('aria-label') : '', prompt: !!document.querySelector('[data-cmp-pick-prompt]'), empty: em ? em.innerText.trim() : '' }; });
      note(tag, 'Comparador', JSON.stringify(cmp));
      if (LABEL === 'despues') ok(tag, 'P11 sin referencia: «Elige con qué comparar tu cartera», sin «Sin comparación»', cmp.prompt && /(Elige con qué comparar tu cartera|Choose what to compare your portfolio with)/.test(cmp.aria) && !/(Sin comparación|No comparison)/.test(cmp.aria), cmp.aria);
      else ok(tag, 'P11 línea base: el gráfico anuncia la comparación con «Sin comparación»', /(Sin comparación|No comparison)/.test(cmp.aria), cmp.aria);
      await shot(page, tag, 'comparador');
      ok(tag, 'sin errores de página', errs.length === 0, errs.join(' / '));
      note(tag, 'peticiones externas abortadas', [...aborted].join(' ') || 'ninguna');
    } catch (e) { ok(tag, 'recorrido completo', false, e.message); }
    await ctx.close();
  }
  await browser.close();
}
server.close();
fs.writeFileSync(path.join(SHOTS, `${LABEL}-alturas.json`), JSON.stringify(HEIGHTS, null, 1));
if (LABEL === 'despues' && !BASE_H) RES.push('NOTA [todas] altura · falta antes-alturas.json: ejecutar primero --label antes con las mismas --shots');
const out = path.join(SHOTS, `${LABEL}-resultado.txt`);
fs.writeFileSync(out, RES.join('\n') + '\n');
const f = RES.filter(r => r.startsWith('FAIL')).length, p = RES.filter(r => r.startsWith('PASS')).length;
console.log(RES.join('\n')); console.log(`\n${LABEL}: ${p} PASS · ${f} FAIL → ${out}`);
process.exit(f ? 1 : 0);
