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
// Altura de la tarjeta con VARIOS documentos en la base (sin cifra), medida aparte: `antes-varios.json`.
const BASE_MANY = (() => { try { const j = JSON.parse(fs.readFileSync(path.join(SHOTS, 'antes-varios.json'), 'utf8')); return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, parseInt(v, 10)])); } catch (_) { return null; } })();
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
        ok(tag, 'E cobros: lo vencido y el próximo cobro con fecha inequívoca; lo pendiente en su nombre accesible', rc && /(Vencido|Overdue)/.test(rc.kpi) && /(próximo|next) 15 (feb|Feb)\.? 2027/.test(rc.meta) && /(pendiente|pending)/.test(rc.aria), rc && rc.kpi + ' / ' + rc.meta + ' / ' + rc.aria);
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
        await page.waitForTimeout(300);
        // ── Las nueve, ACREDITADAS: qué dice la tarjeta (cifra y contexto) con datos conocidos ──
        const nine = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-card[data-wsmse-type="cap"]')].map(c => [c.getAttribute('data-wsmse-cap'),
          ((c.querySelector('.wsh-mse2-kpi') || {}).innerText || '').replace(/\s+/g, ' ').trim(), ((c.querySelector('.wsh-mse2-meta') || {}).innerText || '').trim()]));
        note(tag, 'nueve · tarjeta [experiencia, cifra, contexto]', JSON.stringify(nine));
        const byCap = Object.fromEntries(nine.map(x => [x[0], x]));
        const has = (c, re) => !!byCap[c] && re.test(byCap[c][1] + ' ' + byCap[c][2]);
        ok(tag, 'nueve · Presupuesto: disponible 830 € de ene 2027', has('budget', /(Disponible|Available) (830[.,]00 €|€830\.00).*(ene|Jan)\.? 2027/), JSON.stringify(byCap.budget));
        ok(tag, 'nueve · Inmuebles: flujo neto +300 € al mes, vacancia e inmueble', has('realestate', /(Flujo neto|Net flow) \+(300[.,]00 €|€300\.00).*(al mes|per month).*(vacancia|vacancy) 0 %.*Piso centro/), JSON.stringify(byCap.realestate));
        ok(tag, 'nueve · Interés compuesto: capital final y horizonte de 20 años', has('compound', /(Capital final|Final capital).*20 (años|yrs)/), JSON.stringify(byCap.compound));
        ok(tag, 'nueve · Préstamos: cuota y frecuencia', has('loan', /(Cuota|Payment) (78\d[.,]\d\d €|€78\d\.\d\d).*(al mes|per month)/), JSON.stringify(byCap.loan));
        // ── Privacidad: «Ocultar importes» con Mi espacio a la vista, por el MISMO botón del usuario ──
        await page.evaluate(() => { if (!_aurixPrivOn()) aurixTogglePrivate(); });
        await page.waitForTimeout(300);
        // Se mira el cuerpo de la tarjeta y su nombre accesible. La ilustración de la plantilla (fija y
        // aria-hidden, con importes de EJEMPLO, no del usuario) se anota aparte.
        const priv = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-card')].map(c => ((c.querySelector('.wsh-mse2-body') || {}).innerText || '').replace(/\s+/g, ' ') + ' ¦ ' + (c.getAttribute('aria-label') || '')).join(' ‖ '));
        const illus = await page.evaluate(() => [...document.querySelectorAll('.wsh-mse2-card .wsh-mse2-pv')].map(x => (x.getAttribute('aria-hidden') === 'true' ? 'aria-hidden: ' : 'VISIBLE AL LECTOR: ') + x.innerText.replace(/\s+/g, ' ').trim()).filter(x => /\d/.test(x)));
        note(tag, 'privacidad · ilustraciones de plantilla con importes de ejemplo (no del usuario)', illus.join(' | ') || 'ninguna');
        ok(tag, 'privacidad · las ilustraciones con importes de ejemplo no llegan al lector de pantalla', illus.every(x => x.startsWith('aria-hidden')), illus.join(' | '));
        const leak = (priv.match(/\d[\d.,]*\s?€|€\d|[+−]\d/g) || []);
        ok(tag, 'privacidad · «Ocultar importes» enmascara las cifras de Mi espacio en texto y nombre accesible, sin repintar a mano', leak.length === 0, leak.join(' | ') || priv.slice(0, 200));
        note(tag, 'privacidad · Mi espacio oculto', priv.slice(0, 400));
        await shot(page, tag, 'mi-espacio-privado');
        await page.evaluate(() => { if (_aurixPrivOn()) aurixTogglePrivate(); });
        await page.waitForTimeout(300);
        const back = await page.evaluate(() => ((document.querySelector('.wsh-mse2-card[data-wsmse-cap="budget"] .wsh-mse2-kpi') || {}).innerText || '').replace(/\s+/g, ' '));
        ok(tag, 'privacidad · al mostrar de nuevo vuelve la cifra', /830/.test(back), back);
        // ── Las nueve AL ABRIR (escritorio): lo que no cabe en la tarjeta está en el primer bloque ──
        if (spec === '1440') {
          const opened = {};
          for (const cap of ['budget', 'receivables', 'realestate', 'compound', 'loan', 'goals']) {
            opened[cap] = await page.evaluate(cap => { try { const d = (_wsCapDocs(cap) || [])[0]; _wsCapOpenDoc(cap, d ? d.id : _WS_NEW_DOC, 'space'); } catch (e) { return 'error: ' + e.message; } return ''; }, cap);
            await page.waitForTimeout(450);
            opened[cap] = (opened[cap] || '') + await page.evaluate(() => (document.getElementById('aurixWorkspace') || {}).innerText.replace(/\s+/g, ' ').slice(0, 900));
            await shot(page, tag, 'al-abrir-' + cap);
            await page.evaluate(() => { _wsToolActive = null; _wsTab = 'space'; _wshView = 'home'; _wshRepaintHome(); }); await page.waitForTimeout(250);
          }
          Object.entries(opened).forEach(([c, x]) => note(tag, 'nueve · al abrir ' + c, x));
          ok(tag, 'nueve · al abrir Interés compuesto: aportado y crecimiento por separado', /(Aportado|Aportaciones|Contributed|Contributions)/i.test(opened.compound) && /(Crecimiento|Intereses|Rendimiento|Growth|Interest|Returns)/i.test(opened.compound), opened.compound.slice(0, 300));
          ok(tag, 'nueve · al abrir Préstamos: intereses separados del total pagado', /(Intereses|Interest)/i.test(opened.loan) && /(Total devuelto|Total repaid|Total paid)/i.test(opened.loan), opened.loan.slice(0, 300));
        }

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
        // ── P10 · matriz: crear otro y cancelar sin pérdida · varios · cero ──
        const budSnap = () => page.evaluate(() => JSON.stringify(_ws4Projects().filter(p => p.type === 'monthly_budget').map(p => [p.id, p.name, (p.inputs && p.inputs.rows || []).map(r => r.amount)])));
        const b0 = await budSnap();
        await page.evaluate(() => { _wsToolActive = null; _wsTab = 'templates'; _wshView = 'home'; renderWorkspaceHome(); _wsTplEntry('budget'); }); await page.waitForTimeout(300);
        const clickChoice = re => page.evaluate(src => { const re = new RegExp(src); const b = [...document.querySelectorAll('#wsConfirmModal [data-wschoice]')].find(x => re.test(x.innerText.trim())); if (b) b.click(); return !!b; }, re);
        await clickChoice('^(Crear otro|Create another)$'); await page.waitForTimeout(400);
        const fresh = await page.evaluate(() => ({ tool: _wsToolActive, id: _wsToolEditId || null }));
        ok(tag, 'P10 «Crear otro» abre un documento NUEVO (no el guardado)', fresh.tool === 'budget' && !fresh.id, JSON.stringify(fresh));
        await page.evaluate(() => { const b = document.querySelector('[data-wsh-nav="back"],[data-wsh-back],.wsh-bar-back'); if (b) b.click(); }); await page.waitForTimeout(400);
        const conf = await modal(page); if (conf) { note(tag, 'P10 al cancelar el nuevo', conf); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
        const b1 = await budSnap();
        ok(tag, 'P10 cancelar el nuevo: el guardado sigue igual y no aparece otro', b1 === b0, b0 + ' → ' + b1);
        await page.evaluate(() => { _wsToolActive = null; _wsOpenTool('budget', _WS_NEW_DOC); Object.assign(_wsToolInputs, { periodKey: '2027-02', currency: 'EUR', rows: [
          { id: 'i1', type: 'income', label: 'Nómina', amount: 2200 }, { id: 'e1', type: 'expense', label: 'Vivienda', amount: 1000 } ] }); _wsToolDirty = true; _wsToolCommit('Febrero 2027', true, null);
          _wsToolActive = null; _wsTab = 'templates'; _wshView = 'home'; renderWorkspaceHome(); _wsTplEntry('budget'); }); await page.waitForTimeout(350);
        const mMany = await modal(page);
        ok(tag, 'P10 con varios: el catálogo ofrece abrir uno guardado o crear otro, sin «(s)»', /(Crear otro|Create another)/.test(mMany) && !/\(s\)/.test(mMany), mMany);
        await clickChoice('^(Abrir guardado|Open saved)'); await page.waitForTimeout(350);
        const mPick = await modal(page);
        ok(tag, 'P10 con varios: el selector lista los dos documentos', /Enero 2027/.test(mPick) && /Febrero 2027/.test(mPick), mPick);
        await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        await page.evaluate(() => { _wsToolActive = null; _wsTab = 'space'; _wshView = 'home'; _wshRepaintHome(); }); await page.waitForTimeout(350);
        const many = await page.evaluate(() => { const c = document.querySelector('.wsh-mse2-card[data-wsmse-cap="budget"]'); return c ? { kpi: (c.querySelector('.wsh-mse2-kpi') || {}).innerText || '', meta: (c.querySelector('.wsh-mse2-meta') || {}).innerText || '', aria: c.getAttribute('aria-label') || '', h: Math.round(c.getBoundingClientRect().height) } : null; });
        ok(tag, 'Mi espacio con varios: la cifra del más reciente en su línea, de cuál sale y cuántos hay; sin crecer frente a la base', many && !many.kpi && /1[.,]?200/.test(many.meta) && /Febrero 2027/.test(many.meta) && /2 (documentos|documents)/.test(many.meta) && /(cifra de|figure from) Febrero 2027/.test(many.aria) && (!BASE_MANY || !BASE_MANY[tag] || many.h <= BASE_MANY[tag] + 1), many && JSON.stringify(many).slice(0, 300) + ' vs ' + (BASE_MANY && BASE_MANY[tag]));
        await shot(page, tag, 'mi-espacio-varios');
        await page.evaluate(() => { const raw = JSON.parse(localStorage.getItem('aurix_ws_projects_v1') || '[]'); _wshWriteStore('aurix_ws_projects_v1', raw.filter(p => p && p.type !== 'monthly_budget'));
          _wsToolActive = null; _wsTab = 'templates'; _wshView = 'home'; renderWorkspaceHome(); _wsTplEntry('budget'); }); await page.waitForTimeout(350);
        const zero = await page.evaluate(() => ({ tool: _wsToolActive, id: _wsToolEditId || null, modal: !!document.querySelector('#wsConfirmModal') && getComputedStyle(document.querySelector('#wsConfirmModal')).display !== 'none' && (document.querySelector('#wsConfirmModal').innerText || '').trim() !== '' }));
        ok(tag, 'P10 con cero: abre la plantilla directamente, sin preguntar', zero.tool === 'budget' && !zero.id && !zero.modal, JSON.stringify(zero));
        await page.keyboard.press('Escape'); await page.evaluate(() => { _wsToolActive = null; _wshView = 'home'; });
      } else { await page.keyboard.press('Escape'); }
      // ── P12 · Escenarios ─────────────────────────────────────────────────
      await page.evaluate(() => { _wsReturnTab = 'tools'; _wsOpenSurface('scenario'); }); await page.waitForTimeout(400);
      const baseIn = await page.$('[data-wsb-param="baseManual"]');
      if (baseIn) { await baseIn.fill('25000'); await baseIn.press('Tab'); await page.waitForTimeout(400); }
      const sbtn = await page.evaluate(() => [...document.querySelectorAll('[data-wsh-save]')].map(b => [b.innerText.trim(), b.getAttribute('aria-label') || '']));
      const s2 = await page.evaluate(() => { const b = document.querySelector('[data-wsb2-save]'); return b ? b.innerText.trim() : ''; });
      note(tag, 'Escenarios: botones', JSON.stringify(sbtn) + ' · ' + s2);
      if (LABEL === 'despues' && sbtn.length) ok(tag, 'P12 «Guardar escenario B» con su alcance', sbtn.some(b => /(Guardar escenario|Save scenario) B/.test(b[0])), JSON.stringify(sbtn));
      if (LABEL === 'despues' && sbtn.length) {
        const snapS = () => page.evaluate(() => JSON.stringify(_wsbScenarios().map(x => [x.id, x.name, x.monthly, x.annualReturn == null ? null : x.annualReturn, x.years == null ? null : x.years])));
        const s0 = await snapS();
        const ids = await page.evaluate(() => _wsbScenarios().map(x => x.id));
        const helps0 = await page.evaluate(() => document.querySelectorAll('#aurixWorkspace details.wsh-bar-help').length);
        const saveErr = await page.evaluate(id => { try { const b = document.querySelector(`[data-wsh-save="${id}"]`); if (!b) return 'sin botón'; b.scrollIntoView({ block: 'center' }); b.click(); return ''; } catch (e) { return e.message; } }, ids[1]);
        await page.waitForTimeout(500);
        note(tag, 'P12 al pulsar «Guardar escenario B»', (saveErr || 'pulsado') + ' · ' + (await modal(page)));
        const savedIds = await page.evaluate(() => _wshReadStore(_WSH_SCENARIOS_KEY).map(x => x && x.scenarioId));
        ok(tag, 'P12 «Guardar escenario B» guarda B y sólo B', savedIds.includes(ids[1]) && !savedIds.includes(ids[0]), JSON.stringify(savedIds));
        await page.evaluate(() => { _wshView = 'home'; _wsTab = 'tools'; renderWorkspaceHome(); }); await page.waitForTimeout(250);
        await page.evaluate(() => { _wsReturnTab = 'tools'; _wsOpenSurface('scenario'); }); await page.waitForTimeout(400);
        const s1 = await snapS();
        ok(tag, 'P12 al reabrir, A sigue intacto (y B también)', s1 === s0, s0 + ' → ' + s1);
        const bBtn = await page.evaluate(id => { const b = document.querySelector(`[data-wsh-save="${id}"]`); return b ? [b.innerText.trim(), b.disabled] : null; }, ids[1]);
        ok(tag, 'P12 al reabrir, B dice que ya está guardado', bBtn && bBtn[1] === true, JSON.stringify(bBtn));
        const helps = await page.evaluate(() => document.querySelectorAll('#aurixWorkspace details.wsh-bar-help').length);
        ok(tag, 'P12 un solo aviso de ayuda y supuestos por simulación (antes y después de guardar)', helps0 <= 1 && helps <= 1, helps0 + ' / ' + helps);
      }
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
      if (LABEL === 'despues') {
        // Referencia VÁLIDA con serie ficticia del proveedor, y luego un periodo SIN tramo común.
        const cmpRun = async mode => {
          await page.evaluate(mode => {
            const d0 = Date.now() - 30 * 864e5;
            window.__cmpMode = mode;
            window.AurixChartAdapters = Object.assign({}, window.AurixChartAdapters || {}, { yahooHistoryAdapter: async ({ symbol }) => ({ series:
              (window.__cmpMode === 'old' && symbol === '^GSPC')
                ? Array.from({ length: 31 }, (_, i) => ({ time: d0 - 400 * 864e5 + i * 864e5, value: 4000 + i }))
                : Array.from({ length: 31 }, (_, i) => ({ time: d0 + i * 864e5, value: symbol === '^GSPC' ? 4000 * (1 + i * 0.002) : 1.1 })) }) });
            // El estado del comparador se guarda POR CUENTA (`_aurixIntelWriteOwned`); la sonda no tiene
            // sesión, así que esa persistencia se simula en memoria, como la de una cuenta de prueba.
            if (!window.__own) { window.__own = {}; _aurixIntelReadOwned = (k, d) => (k in window.__own ? window.__own[k] : d); _aurixIntelWriteOwned = (k, v) => { window.__own[k] = v; return true; }; }
            // Por el camino del usuario: elegir la referencia en el selector; el periodo, con su botón.
            const opt = document.querySelector('[data-cmp-opt="sp500"]'); if (opt && mode === 'ok') opt.click();
            const rb = document.querySelector('[data-cmp-range="' + (mode === 'old' ? '90d' : 'all') + '"]'); if (rb && mode === 'old') rb.click();
            // Espacio repinta el comparador al reabrirlo (lo mismo que hace el usuario al volver a él).
            _wsReturnTab = 'tools'; _wsOpenTool('comparator'); renderWorkspaceHome();
          }, mode);
          await page.waitForTimeout(1500);
          return page.evaluate(() => { const c = document.querySelector('.intv14-cmp'); const pl = document.querySelector('[data-cmp-plot]'); const d = document.querySelector('[data-diff-pp]');
            return { state: c ? c.getAttribute('data-state') : null, reason: c ? (c.getAttribute('data-reason') || '') : '', pp: d ? d.getAttribute('data-diff-pp') : null, aria: pl ? pl.getAttribute('aria-label') : '', text: c ? c.innerText.replace(/\s+/g, ' ').slice(0, 300) : '' }; });
        };
        const v = await cmpRun('ok');
        note(tag, 'P11 referencia válida', JSON.stringify(v));
        ok(tag, 'P11 referencia válida: diferencia en pp sobre el periodo común', v.pp !== null && v.pp !== '' && Number.isFinite(Number(v.pp)) && /(pp|p\.p\.|puntos|points)/i.test(v.text) && /S&P 500/.test(v.aria), JSON.stringify(v).slice(0, 300));
        await shot(page, tag, 'comparador-valido');
        const inc = await cmpRun('old');
        note(tag, 'P11 periodo incompatible', JSON.stringify(inc));
        ok(tag, 'P11 periodo incompatible: ninguna diferencia vacía ni inventada, y se dice por qué', (inc.pp === null || inc.pp === '') && !!inc.reason, JSON.stringify(inc).slice(0, 300));
        await shot(page, tag, 'comparador-incompatible');
      }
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
