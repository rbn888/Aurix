#!/usr/bin/env node
/**
 * AURIX 17M · CIERRE — sonda de la ventana de reparto (P05 + §1 + §4 + Free/Premium)
 * ════════════════════════════════════════════════════════════════════════════
 * Navegador real sobre la app servida en local, personas compartidas con la V2
 * (`aurix-intelligence-personas.mjs`). A diferencia de la V2, aquí la sesión está
 * AUTENTICADA (`currentUser`) y la memoria por posición se hidrata con el owner
 * REAL (`_aurixHydrateAssetMemory`) sobre un cliente simulado con latencia: es la
 * única forma de ejercitar el estado «pendiente» de Explora y Tu evolución.
 *
 *   P0 · placeholders: hidratación tardía, fuentes fallidas, cuenta que cambia en
 *        vuelo (respuesta obsoleta), regreso, recarga y repintado.
 *   Presentación: etiquetas sin X y estables, KPIs completos (sin elipsis),
 *        «Último dato», jerga prohibida, null ≠ 0, precio ≠ contribución.
 *
 *   ENGINES=CR,WK · WIDTHS=390,1024,1440,360 · LANGS=es,en · PERSONAS=real,qa14,…
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, readFileSync } from "node:fs"; import * as fs from "node:fs";
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { persona } from './aurix-intelligence-personas.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const OUT = process.env.AURIX_V3_SHOTS || join(ROOT, 'docs', 'intelligence-acceptance', 'v3');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const AUTH_PATCH = x => String(x)
  .replace('function safeRedirect(path, source) {', 'function safeRedirect(path, source) { return false;')
  .replace(/location\.replace\(base \+ 'login\.html'\)/g, 'void 0');
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    const abs = normalize(join(ROOT, p)); if (!abs.startsWith(ROOT)) return res.writeHead(403).end();
    let body = await readFile(abs);
    if (abs.endsWith('app.js')) body = Buffer.from(AUTH_PATCH(String(body)));
    res.writeHead(200, { 'content-type': MIME[extname(abs)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch (_) { res.writeHead(404).end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const PW = process.env.AURIX_PW || '/tmp/aurix-pw/node_modules/playwright/index.mjs';
let PWm;
try { PWm = await import(PW); } catch (e) { console.error('\n✗ SIN MOTOR\nRESULT: NO EJECUTADO (entorno, no candidato)'); process.exit(2); }
let pass = 0; const fails = [];
const ok = (n, c, info) => { if (c) { pass++; if (process.env.VERBOSE) console.log('  ✓ ' + n); }
  else { fails.push(n); console.log('  ✗ ' + n + (info ? '  [' + String(info).slice(0, 500) + ']' : '')); } };
mkdirSync(OUT, { recursive: true });

// Sesión autenticada + cliente Supabase simulado: `portfolio_snapshots` responde
// con las filas de memoria de la persona tras `delay` ms (o falla). Cada consulta
// registra la cuenta para la que se pidió, de modo que un cambio de cuenta en vuelo
// devuelve filas de la cuenta ANTERIOR.
const SESSION = (P, uid, opt) => `(function(){
  var bl=document.getElementById('bootLoader'); if(bl) bl.remove(); var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
  var fe=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ fe[k]=(k!=='workspace.catalog_preview'); });
  _aurixEnt={loaded:true,loading:false,error:null,plan:'premium',status:'active',source:'default',validUntil:null,features:fe,sources:Object.create(null),fetchedAt:Date.now()};
  currentUser = { id: ${JSON.stringify(uid)} };
  try { _aurixActiveUserId=${JSON.stringify(uid)}; _aurixStampCacheOwner(); } catch(_) {}
  // La persona trae sus precios y la red de precios está cortada: se marca como la app al recibirlos
  // (igual que la sonda V2); si no, Salud espera su tope de 6 s y repinta en mitad de una prueba.
  try { _aurixPricesReady = true; } catch(_) {}
  _aurixRemoteLoadOutcome = 'ok-row'; _aurixCanonicalHistoryLoaded = true;
  window.__memRows = window.__memRows || {}; window.__memRows[${JSON.stringify(uid)}] = ${JSON.stringify(P.memRows)};
  window.__memDelay = ${Number(opt.delay) || 0}; window.__memFail = ${opt.fail ? 'true' : 'false'}; window.__memCalls = 0;
  supabaseClient = { from: function(t){
    var asked = currentUser && currentUser.id, rows = (window.__memRows[asked] || []).slice();
    var q = { _asc: true, _gte: 0,
      select: function(){ return q; }, eq: function(){ return q; }, not: function(){ return q; },
      gte: function(k, v){ if (k === 'ts') q._gte = Date.parse(v); return q; },
      order: function(k, o){ q._asc = !!(o && o.ascending); return q; },
      limit: function(){ return q; },
      then: function(res, rej){ window.__memCalls++; var d = window.__memDelay, f = window.__memFail;
        var hit = rows.filter(function(r){ return r.ts >= q._gte; }).sort(function(a,b){ return q._asc ? a.ts-b.ts : b.ts-a.ts; }).slice(0, 1)
          .map(function(r){ return { ts: new Date(r.ts).toISOString(), asset_values: r.values, real_estate: r.re, schema_version: 2 }; });
        return new Promise(function(ok2){ setTimeout(function(){ ok2(f ? { error: { message: 'x' }, data: null } : { error: null, data: hit }); }, d); }).then(res, rej); } };
    return q; } };
  var srv=${JSON.stringify(P.server)}; if (srv.length) { _aurixBackendSnapshots = srv; }
  _aurixAssetMemory = { userId: null, rows: [], state: 'idle', at: 0 };
  ${opt.backend === 'failed' ? "_aurixSetBackendSnapshotsState('failed');" : (opt.backend === 'loading' ? "_aurixSetBackendSnapshotsState('loading');" : "_aurixSetBackendSnapshotsState('ready');")}
  if (${P.lineage}) { var rec=_aurixLineageRead(); rec.since=Date.now()-16*864e5; rec.adoptedAt=rec.since; _aurixLineageWrite(rec); _aurixLineageColumnSeen=true; }
  return true; })()`;

async function boot(page, P, lng) {
  await page.addInitScript(`try{ localStorage.setItem('portfolio_lang', ${JSON.stringify(lng)});
    localStorage.setItem('portfolio_assets', ${JSON.stringify(JSON.stringify(P.assets))});
    localStorage.setItem('portfolio_history', ${JSON.stringify(JSON.stringify(P.hist))});
    localStorage.setItem('category_history', ${JSON.stringify(JSON.stringify(P.cats))}); }catch(_){}`);
  // Tras cientos de páginas el servidor local de la sonda puede tardar: margen amplio y un reintento.
  try { await page.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded', timeout: 90000 }); }
  catch (_) { await page.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded', timeout: 90000 }); }
  await page.waitForFunction(`typeof switchTab === 'function' && typeof _renderIntelligenceCommandCenter === 'function'`, null, { timeout: 60000 });
  await page.waitForTimeout(900);
}
const STATE = `(function(){
  var vis=function(e){ if(!e) return false; var r=e.getBoundingClientRect(); return r.width>0 && r.height>0; };
  var pend=[].slice.call(document.querySelectorAll('[data-pending="1"]')).filter(vis).map(function(e){ return e.className.split(' ').slice(0,3).join('.'); });
  var ex=document.querySelector('.intcc-explore:not(.is-pending)'), evo=document.querySelector('.intv21-evo:not(.is-pending)');
  var err=[].slice.call(document.querySelectorAll('[data-intv3-error]')).filter(vis).length;
  return JSON.stringify({ pend: pend, explore: ex ? ex.getAttribute('data-explore') : null, evo: evo ? (evo.getAttribute('data-metric')+'|'+evo.getAttribute('data-win')) : null,
    err: err, mem: _aurixAssetMemory.state + ':' + _aurixAssetMemory.userId, calls: window.__memCalls,
    trace: (window.__aurixIntelTrace||[]).slice() }); })()`;
const st = async (page) => JSON.parse(await page.evaluate(STATE));
// Un clic que no depende de que termine un desplazamiento suave ajeno (navegación de
// una etiqueta) ni del levantamiento por hover: espera hasta 10 s y, si el control
// sigue moviéndose, lo pulsa igualmente. Las aserciones de altura no cambian.
const clickSettled = async (loc) => { try { await loc.click({ timeout: 10000 }); } catch (_) { await loc.click({ force: true }); } };
// Jerga prohibida por el SPEC §8/§11 (visible, no atributos).
const JARGON = /cartera invertible|investable portfolio|frente a su propia historia|against its own history|flow-neutral|\bventana\b|\bwindow\b|\blectura\b|\breading\b|como si tuvieras|as if you had/i;
const PRES = `(function(){
  var vis=function(e){ if(!e) return false; var r=e.getBoundingClientRect(); var cs=getComputedStyle(e); return r.width>0 && r.height>0 && cs.display!=='none' && cs.visibility!=='hidden'; };
  var txt=function(e){ return e ? e.textContent.replace(/\\s+/g,' ').trim() : ''; };
  var root=document.querySelector('.aurix-intcc'); var kids=root ? [].slice.call(root.children).filter(vis) : [];
  var cards=kids.map(function(e){ var r=e.getBoundingClientRect(); return { c: e.className.split(' ').slice(0,2).join('.'), l:r.left, r:r.right, t:r.top+scrollY, b:r.bottom+scrollY }; });
  var ov=[]; for (var i=0;i<cards.length;i++) for (var j=i+1;j<cards.length;j++){ var a=cards[i], b=cards[j]; if (a.l<b.r-1 && b.l<a.r-1 && a.t<b.b-1 && b.t<a.b-1) ov.push(a.c+'×'+b.c); }
  var tags=[].slice.call(document.querySelectorAll('.intv21-tag')).filter(vis);
  var kpi=[].slice.call(document.querySelectorAll('.intv22-stats dd')).filter(vis).filter(function(d){ var cs=getComputedStyle(d); return d.scrollWidth > d.clientWidth + 1 || cs.textOverflow === 'ellipsis' && d.scrollWidth > d.clientWidth; }).map(txt);
  var evo=[].slice.call(document.querySelectorAll('.intv21-evo')).filter(vis)[0];
  var rad=[].slice.call(document.querySelectorAll('svg.intcc-radar-svg')).filter(vis)[0];
  var radar=null; if (rad) { var poly=rad.querySelector('polygon.intcc-radar-area'); var stage=rad.parentNode;
    var nums=[].slice.call(rad.querySelectorAll('.intcc-radar-area, .intcc-radar-dot, .intcc-radar-edge')).map(function(e){ return [e.getAttribute('points'), e.getAttribute('cx'), e.getAttribute('cy'), e.getAttribute('x1'), e.getAttribute('y2')].join(' '); }).join(' ').match(/-?[\\d.]+(e-?\\d+)?|NaN|Infinity/g)||[];
    var keys=[].slice.call(rad.querySelectorAll('.intcc-radar-dot')).map(function(d){ return d.getAttribute('data-axis'); });
    radar={ axes: stage.querySelectorAll('.intcc-radar-label').length, dots: keys.length, uniq: new Set(keys).size, closed: !!poly, finite: nums.length>0 && nums.every(function(n){ return isFinite(Number(n)); }) }; }
  var walker=document.createTreeWalker(root||document.body, NodeFilter.SHOW_TEXT); var jar=[]; var re=${JARGON.toString()};
  while (walker.nextNode()) { var n=walker.currentNode; if (n.parentElement && vis(n.parentElement) && re.test(n.nodeValue)) jar.push(n.nodeValue.trim().slice(0,90)); }
  var reg=(typeof debugAurixIntelFacts==='function') ? debugAurixIntelFacts() : null;
  return JSON.stringify({ pend: [].slice.call(document.querySelectorAll('[data-pending="1"]')).filter(vis).length,
    hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, overlaps: ov,
    tagX: [].slice.call(document.querySelectorAll('.intv21-tag-x, [data-intv21-hide]')).filter(vis).length,
    tags: tags.map(function(t){ return t.getAttribute('data-tag'); }), kpiClip: kpi,
    evo: evo ? { metric: evo.getAttribute('data-metric'), head: txt(evo.querySelector('.intv22-head')), stats: txt(evo.querySelector('.intv22-stats')), deltaCls: (evo.querySelector('.intv22-stats div:last-child dd')||{}).className || '' } : null,
    radar: radar, jargon: jar, qs: [].slice.call(document.querySelectorAll('.intcc-explore .intcc-x-q')).filter(vis).map(txt),
    dups: reg ? reg.duplicates : null,
    text: kids.map(function(k){ return '['+k.className.split(' ').slice(0,2).join('.')+'] '+txt(k); }).join('\\n') }); })()`;
const memRows = (page) => page.evaluate(`JSON.stringify((_aurixAssetMemory.rows||[]).map(function(r){ return r.ts; }))`);

// ───────────────────────── 17M · cierre: ventana de reparto ─────────────────────────
// Navegador real, persona sintética. ENGINES=chromium,webkit. Mide en cada tamaño (y en horizontal): ventana
// dentro de pantalla, cierre visible y sin tapar, anillo sin cortar ni solapar la tabla o la lectura, última fila
// alcanzable, filas ≥ 44 px, sin scroll horizontal y por encima de la barra inferior. Además: apertura desde el
// donut y desde «Ver reparto», selección por lista/gráfico/teclado, Escape en dos pasos y foco de vuelta;
// Premium → Free con la ventana abierta; 0, 1 y todas las categorías; nombres largos; pesos < 0,1 %; redondeo.
const SHOTS = process.env.SHOTDIR || join(ROOT, 'docs', 'a17m-composition');
mkdirSync(SHOTS, { recursive: true });
const SIZES = (process.env.SIZES || '320x568,360x740,390x844,430x932,768x1024,1024x768,1440x900,844x390,667x375').split(',').map(s => s.split('x').map(Number));
const ENGINES = (process.env.ENGINES || 'chromium,webkit').split(',');
const DPR = Number(process.env.DPR || 1);
const MEASURE = `(function(){
  var ov=document.getElementById('compositionOverlay'), md=ov.querySelector('.modal'), r=md.getBoundingClientRect();
  var q=function(s){ var e=md.querySelector(s); return e ? e.getBoundingClientRect() : null; };
  var x=document.getElementById('compositionClose').getBoundingClientRect(), hd=q('.modal-header'), ch=q('.aurix-composition-chart'), lg=q('.aurix-composition-legend'), rd=q('.aurix-composition-read');
  var hit=function(rc){ var e=document.elementFromPoint(rc.left+rc.width/2, rc.top+rc.height/2); return e; };
  var cx=hit(x); var inter=function(a,b){ return !!(a&&b&&a.width&&b.width&&a.height&&b.height) && a.left<b.right-1 && b.left<a.right-1 && a.top<b.bottom-1 && b.top<a.bottom-1; };
  var rows=[].slice.call(md.querySelectorAll('#compositionLegend .acl-row'));
  var nav=document.querySelector('.bottom-nav'); var zOv=+getComputedStyle(ov).zIndex, zNav= nav ? +getComputedStyle(nav).zIndex : null;
  return { vw: innerWidth, vh: innerHeight, modal: [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],
    inView: r.left>=-0.5 && r.right<=innerWidth+0.5 && r.top>=-0.5 && r.bottom<=innerHeight+0.5,
    closeOk: x.top>=0 && x.bottom<=innerHeight && x.width>=32 && !!cx && (cx.id==='compositionClose' || !!cx.closest('#compositionClose')),
    chart: ch ? [Math.round(ch.width), Math.round(ch.top), Math.round(ch.bottom)] : null,
    chartInModal: !!ch && ch.top >= r.top-0.5 && ch.bottom <= r.bottom+0.5 && ch.left >= r.left-0.5 && ch.right <= r.right+0.5,
    chartBelowHeader: !!ch && !!hd && ch.top >= hd.bottom-0.5,
    chartXlegend: inter(ch, lg), chartXread: inter(ch, rd), legendXread: inter(lg, rd),
    minRow: rows.length ? Math.min.apply(null, rows.map(function(b){ return Math.round(b.getBoundingClientRect().height); })) : null,
    hscroll: document.documentElement.scrollWidth > innerWidth + 1 || md.scrollWidth > md.clientWidth + 1,
    aboveNav: zNav==null || zOv > zNav, rows: rows.length }; })()`;
// Desplaza el contenedor que de verdad se desplaza hasta el final y comprueba que la última fila y la lectura se ven sin tapar.
// A100-02 · I01 — la Radiografía directa va DEBAJO de la lectura: bajar del todo la muestra a ella, así que la
// última fila y la lectura ya no caben a la vez en el fondo. El contrato sigue siendo «todo alcanzable»: se
// comprueba cada pieza llevándola a la vista dentro de la ventana, y la Radiografía en el fondo.
const BOTTOM = `(function(){
  var md=document.querySelector('#compositionOverlay .modal'), body=md.querySelector('.aurix-composition-body');
  var m=md.getBoundingClientRect();
  var inModal=function(el){ var r=el.getBoundingClientRect(); return r.bottom <= m.bottom + 0.5 && r.top >= m.top; };
  var bring=function(el){ try { el.scrollIntoView({ block: 'nearest' }); } catch(_){} };
  var rows=[].slice.call(md.querySelectorAll('#compositionLegend .acl-row')); var last=rows[rows.length-1];
  var lastOk=true;
  if (last) { bring(last); var r=last.getBoundingClientRect(); var e=document.elementFromPoint(r.left+Math.min(40,r.width/2), r.top+r.height/2);
    lastOk = inModal(last) && !!e && !!e.closest && e.closest('.acl-row') === last; }
  var rd=md.querySelector('.aurix-composition-read'); var readOk=!rd.innerHTML; if (!readOk) { bring(rd); readOk = inModal(rd); }
  [md, body].forEach(function(e){ e.scrollTop = e.scrollHeight; });
  var xr=md.querySelector('.aurix-xray'); var xrayOk = !xr || inModal(xr) || xr.getBoundingClientRect().bottom <= m.bottom + 0.5;
  var x=document.getElementById('compositionClose').getBoundingClientRect(); var cx=document.elementFromPoint(x.left+x.width/2, x.top+x.height/2);
  return { lastOk: lastOk, readOk: readOk && xrayOk, xrayOk: xrayOk,
    closeAfterScroll: !!cx && !!cx.closest && !!cx.closest('#compositionClose'), scrolled: md.scrollTop + body.scrollTop }; })()`;
const FREE = `(function(){ var fe=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ fe[k]=false; });
  _aurixEnt=Object.assign({}, _aurixEnt, { plan:'free', status:'none', features: fe }); _aurixEntApplyToUi(fe); return true; })()`;
const READ = `(function(){ var r=document.getElementById('compositionRead'); var ov=document.getElementById('compositionOverlay');
  var aria=[].slice.call(ov.querySelectorAll('[aria-label],[title]')).map(function(e){ return (e.getAttribute('aria-label')||'')+' '+(e.getAttribute('title')||''); }).join(' ');
  return { html: r.innerHTML, text: r.textContent, scn: !!r.querySelector('[data-comp-scn]'), cta: r.querySelectorAll('[data-comp-premium]').length, aria: aria }; })()`;

const PWb = {};
for (const eng of ENGINES) {
  const browser = await PWm[eng].launch({ headless: true });
  const open = async (W, H, opts) => {
    opts = opts || {};
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: (opts && opts.dpr) || 1, reducedMotion: 'reduce' });
    await ctx.route(/coingecko|finnhub|yahoo|stooq|frankfurter|exchangerate|binance|alphavantage|twelvedata/i, r => r.abort());
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    const P = persona('real');
    await boot(page, P, opts.lang || 'es');
    await page.evaluate(SESSION(P, 'uA', { delay: 0 }));
    await page.evaluate(`(function(){ assets.forEach(function(a){ _aurixQuoteFreshAt[String(a.id)] = Date.now(); }); _aurixCapitalFlowsIncomplete = false; switchTab('dashboard'); setActiveCategory(null); window.scrollTo(0,0); })()`);
    await page.waitForTimeout(1500);
    return { ctx, page, errs };
  };
  const openModal = async (page, W) => {
    const sel = W <= 768 ? '#compositionOpenMobile' : '#microCompositionDonut';
    const el = page.locator(sel).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await el.click({ timeout: 8000 }).catch(async () => { await el.click({ force: true }); });
    await page.mouse.move(1, 1); await page.waitForTimeout(500);
    return sel;
  };
  for (const [W, H] of SIZES) {
    const tag = `${eng} ${W}×${H}`;
    const { ctx, page, errs } = await open(W, H, { lang: W === 390 || W === 1440 ? 'en' : 'es', dpr: DPR });
    // SIX=1 · universo de seis categorías (la versión conjunta lo usa): la tabla más larga que admite el modelo.
    if (process.env.SIX) { await page.evaluate(`(function(){ var B={}; assets.forEach(function(a){ if (!B[a.type]) B[a.type]={ a: JSON.parse(JSON.stringify(a)), v: assetValueUSD(a) }; });
      var mk=function(type,name,v){ var b=B[type]||B.stock; var a=JSON.parse(JSON.stringify(b.a)); a.type=type; a.id='s6-'+type+'-'+name.length; a.name=name; var k=v/b.v;
        ['qty','amount','balance','value','grams','units'].forEach(function(f){ if (typeof a[f]==='number') a[f]=a[f]*k; }); if (typeof a.costBasis==='number') a.costBasis*=k; a.transactions=[]; return a; };
      assets=[mk('crypto','Bitcoin',38000),mk('etf','Vanguard FTSE All-World UCITS ETF',27000),mk('stock','Compañía Internacional de Infraestructuras',21000),mk('other','Reloj',8000),mk('metal','Oro físico',5990),mk('cash','Cuenta',10)];
      assets.forEach(function(a){ _aurixQuoteFreshAt[String(a.id)] = Date.now(); }); try { render(false); } catch(_){} window.scrollTo(0,0); return true; })()`); await page.waitForTimeout(800); }
    const sel = await openModal(page, W);
    const isOpen = await page.evaluate(`document.getElementById('compositionOverlay').classList.contains('open')`);
    ok(`${tag} · se abre desde ${sel === '#compositionOpenMobile' ? '«Ver reparto»' : 'el donut'}`, isOpen);
    ok(`${tag} · el foco entra en el cierre`, await page.evaluate(`document.activeElement && document.activeElement.id === 'compositionClose'`));
    const m = await page.evaluate(MEASURE);
    ok(`${tag} · ventana dentro de pantalla`, m.inView, JSON.stringify(m));
    ok(`${tag} · cierre visible y sin tapar`, m.closeOk, JSON.stringify(m));
    ok(`${tag} · anillo entero dentro de la ventana y bajo la cabecera`, m.chartInModal && m.chartBelowHeader, JSON.stringify(m));
    ok(`${tag} · anillo, tabla y lectura sin solaparse`, !m.chartXlegend && !m.chartXread && !m.legendXread, JSON.stringify(m));
    ok(`${tag} · filas ≥ 44 px y sin scroll horizontal`, m.minRow >= 44 && !m.hscroll, JSON.stringify(m));
    ok(`${tag} · por encima de la barra inferior`, m.aboveNav);
    await page.screenshot({ path: `${SHOTS}/${eng}_${W}x${H}_top.png` });
    const b = await page.evaluate(BOTTOM); await page.waitForTimeout(150);
    ok(`${tag} · última fila y lectura alcanzables al desplazar, cierre aún visible`, b.lastOk && b.readOk && b.closeAfterScroll, JSON.stringify(b));
    await page.screenshot({ path: `${SHOTS}/${eng}_${W}x${H}_bottom.png` });
    fs.appendFileSync(`${SHOTS}/medidas.txt`, tag + ' ' + JSON.stringify(Object.assign({}, m, b)) + '\n');
    // Teclado: Tab a la primera fila, Intro fija, Escape quita la selección, Escape cierra, foco al origen.
    await page.evaluate(`(function(){ var md=document.querySelector('#compositionOverlay .modal'); md.scrollTop=0; md.querySelector('.aurix-composition-body').scrollTop=0; })()`);
    await page.keyboard.press('Tab');
    const f1 = await page.evaluate(`(document.activeElement && document.activeElement.className) || ''`);
    ok(`${tag} · Tab lleva del cierre a la primera fila`, /acl-row/.test(f1), f1);
    // Trampa de foco: Mayús+Tab desde la primera fila vuelve al cierre y otro Mayús+Tab da la vuelta al final de la ventana.
    await page.keyboard.press('Shift+Tab'); const fb1 = await page.evaluate(`document.activeElement && document.activeElement.id`);
    await page.keyboard.press('Shift+Tab'); const fb2 = await page.evaluate(`!!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#compositionOverlay'))`);
    ok(`${tag} · el foco no sale de la ventana (Mayús+Tab cicla dentro)`, fb1 === 'compositionClose' && fb2, JSON.stringify([fb1, fb2]));
    await page.evaluate(`document.getElementById('compositionClose').focus()`); await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    const s1 = await page.evaluate(`({ sel: _aurixCompSel, pressed: (document.querySelector('#compositionLegend .acl-row[aria-pressed="true"]')||{}).dataset, assets: document.querySelectorAll('#compositionLegend .acl-assets li').length, focus: document.activeElement && document.activeElement.className })`);
    ok(`${tag} · Intro fija la categoría, despliega sus activos y conserva el foco`, !!s1.sel && s1.assets > 0 && /acl-row/.test(s1.focus || ''), JSON.stringify(s1));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok(`${tag} · Escape quita primero la selección`, await page.evaluate(`_aurixCompSel === null && document.getElementById('compositionOverlay').classList.contains('open')`));
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    const fb = await page.evaluate(`({ open: document.getElementById('compositionOverlay').classList.contains('open'), id: document.activeElement && document.activeElement.id })`);
    ok(`${tag} · Escape cierra y el foco vuelve al origen`, !fb.open && ('#' + fb.id) === sel, JSON.stringify(fb));
    if (errs.length) ok(`${tag} · sin errores de página`, false, errs.join(' | '));
    await ctx.close();
  }

  // ── Comportamiento (1440 y 390) ──
  for (const [W, H] of [[1440, 900], [390, 844]]) {
    const tag = `${eng} ${W}`;
    const { ctx, page, errs } = await open(W, H);
    await openModal(page, W);
    // Gráfico: clic en un sector fija su categoría.
    const segType = await page.evaluate(`(function(){ var s=document.querySelector('#compositionChart .mcd-seg[data-idx="1"]'); if(!s) return 'NO-SEG'; s.dispatchEvent(new MouseEvent('click', { bubbles: true })); return _aurixCompSel; })()`);
    ok(`${tag} · clic en el gráfico selecciona esa categoría`, segType && segType !== 'NO-SEG' && segType === (await page.evaluate(`_aurixModalEntries[1].type`)), segType);
    const cen = await page.evaluate(`({ c: document.querySelector('#compositionChart .aurix-composition-center').textContent, l: _aurixModalEntries[1].label, sel: _aurixCompSel })`);
    ok(`${tag} · el centro dice la categoría seleccionada`, cen.c.indexOf(cen.l) >= 0, JSON.stringify(cen));
    // Ratón: clic en la fila fija y repetir la quita.
    const rowSel = await page.evaluate(`(function(){ var b=document.querySelector('#compositionLegend .acl-row'); b.click(); var a=_aurixCompSel; document.querySelector('#compositionLegend .acl-row').click(); return [a, _aurixCompSel]; })()`);
    ok(`${tag} · clic en la fila fija y repetirlo la quita`, rowSel[0] === (await page.evaluate(`_aurixModalEntries[0].type`)) && rowSel[1] === null, JSON.stringify(rowSel));
    // Coherencia con las tarjetas: los % de la tabla son los de «Participación».
    const coh = await page.evaluate(`(function(){ var d=getInvestableDistribution().filter(function(x){ return !x.nonInvestable && x.pct > 0; });
      var leg={}; [].slice.call(document.querySelectorAll('#compositionLegend .acl-row')).forEach(function(b){ leg[b.dataset.type]=b.querySelector('.acl-pct').textContent; });
      var bad=d.filter(function(x){ return leg[x.type] !== _aurixPct1(x.pct) && !(x.pct < 0.1 && /^</.test(leg[x.type]||'')); }).map(function(x){ return x.type+':'+leg[x.type]+'≠'+_aurixPct1(x.pct); });
      var re=d.length && getInvestableDistribution({ includeNonInvestable: true }).some(function(x){ return x.nonInvestable && x.valueBase > 0; });
      return { bad: bad, n: d.length, legendHasRE: !!leg.real_estate, outside: document.querySelectorAll('#compositionLegend .acl-out:not(.acl-round)').length, re: re }; })()`);
    ok(`${tag} · los % de la ventana son los de las tarjetas`, coh.bad.length === 0 && coh.n > 0, JSON.stringify(coh));
    // Subpesos: misma base — la suma de los activos de una categoría da el % de la categoría.
    const sub = await page.evaluate(`(function(){ return _aurixModalEntries.map(function(e){ var s=_aurixCompositionAssets(e.type).reduce(function(t,a){ return t+a.pct; },0); return [e.type, +e.pct.toFixed(4), +s.toFixed(4)]; }); })()`);
    ok(`${tag} · los subpesos de cada categoría usan el mismo denominador (suman el % de la categoría)`, sub.every(x => Math.abs(x[1] - x[2]) < 0.01), JSON.stringify(sub));
    // Premium: impacto calculado con pesos completos.
    const pr = await page.evaluate(READ);
    const exp = await page.evaluate(`(function(){ var s=_aurixCompositionScenario(_aurixModalEntries); return s ? { pct: s.pct, txt: _aurixCompPct(s.pct), names: s.names } : null; })()`);
    ok(`${tag} · Premium: impacto, supuesto y «simulación»`, pr.scn && pr.cta === 0 && exp && pr.text.indexOf(exp.txt) >= 0 && /simulación|simulation/i.test(pr.text), JSON.stringify([pr.text, exp]));
    // Premium → Free con la ventana abierta: la lectura personalizada desaparece en el acto, también del árbol accesible.
    await page.evaluate(FREE); await page.waitForTimeout(200);
    const fr = await page.evaluate(READ);
    ok(`${tag} · Premium → Free con la ventana abierta: sin impacto, sin nombres del escenario y un solo «Ver Premium»`,
      !fr.scn && fr.cta === 1 && !/\\d/.test(fr.text) && !exp.names.some(n => fr.text.indexOf(n) >= 0) && fr.aria.indexOf(exp.txt) < 0, JSON.stringify(fr));
    ok(`${tag} · Free conserva sus porcentajes`, await page.evaluate(`document.querySelectorAll('#compositionLegend .acl-pct').length`) === coh.n);
    await page.screenshot({ path: `${SHOTS}/${eng}_${W}_free_tras_bajar.png` });
    // Atrás y volver a abrir: sigue Free.
    await page.keyboard.press('Escape'); await page.evaluate(`history.pushState({}, '', location.href)`); await page.goBack().catch(() => {}); await page.waitForTimeout(400);
    await openModal(page, W); const fr2 = await page.evaluate(READ);
    ok(`${tag} · tras ir atrás y reabrir, sigue sin lectura Premium`, !fr2.scn && !/\\d/.test(fr2.text), JSON.stringify(fr2));
    if (errs.length) ok(`${tag} · sin errores de página`, false, errs.join(' | '));
    await ctx.close();
  }

  // ── Universos: 0, 1, una de mercado + liquidez, todas las categorías, nombres largos, < 0,1 % ──
  {
    const { ctx, page, errs } = await open(1440, 900);
    // Cada activo se clona de uno REAL de su tipo en la persona (misma forma de valorarse) y se escala su cantidad
    // al valor pedido; un tipo que la persona no tiene se clona de una acción (cantidad × precio).
    await page.evaluate(`(function(){ window.__base = {}; assets.forEach(function(a){ if (!window.__base[a.type]) window.__base[a.type] = { a: JSON.parse(JSON.stringify(a)), v: assetValueUSD(a) }; }); })()`);
    const SET = (spec) => `(function(){ var B=window.__base;
      var mk=function(type,name,v){ var b=B[type] || B.stock; var a=JSON.parse(JSON.stringify(b.a)); a.type=type; a.id='u-'+type+'-'+name.length; a.name=name;
        var k=v/b.v; ['qty','amount','balance','value','grams','units'].forEach(function(f){ if (typeof a[f]==='number') a[f]=a[f]*k; }); if (typeof a.costBasis==='number') a.costBasis*=k; a.transactions=[]; return a; };
      assets = ${JSON.stringify(spec)}.map(function(s){ return mk(s[0], s[1], s[2]); });
      assets.forEach(function(a){ _aurixQuoteFreshAt[String(a.id)] = Date.now(); });
      try { closeCompositionModal(); } catch(_){} try { render(false); } catch(_){} return assets.length; })()`;
    const cases = [
      ['0 categorías', []],
      ['1 categoría', [['stock', 'Acme', 10000]]],
      ['1 de mercado + liquidez', [['stock', 'Acme', 7000], ['cash', 'Cuenta', 3000]]],
      ['todas (6 + inmueble fuera), nombres largos y < 0,1 %', [['stock', 'Compañía Internacional de Infraestructuras y Servicios Energéticos del Mediterráneo', 40000], ['crypto', 'Bitcoin', 25000], ['etf', 'Vanguard FTSE All-World UCITS ETF USD Accumulating', 20000], ['cash', 'Cuenta remunerada', 14950], ['metal', 'Oro físico', 1000], ['other', 'Reloj', 40], ['real_estate', 'Piso en Valencia', 200000]]],
    ];
    for (const [name, spec] of cases) {
      await page.evaluate(SET(spec)); await page.waitForTimeout(500);
      await page.evaluate(`openCompositionModal()`); await page.waitForTimeout(400);
      const r = await page.evaluate(`(function(){ var L=document.getElementById('compositionLegend');
        return { rows: L.querySelectorAll('.acl-row').length, out: [].slice.call(L.querySelectorAll('.acl-out')).map(function(e){ return e.textContent; }),
          pcts: [].slice.call(L.querySelectorAll('.acl-pct')).map(function(e){ return e.textContent; }), read: document.getElementById('compositionRead').textContent,
          center: (document.querySelector('.aurix-composition-center')||{}).textContent || '', hs: document.querySelector('#compositionOverlay .modal').scrollWidth > document.querySelector('#compositionOverlay .modal').clientWidth + 1 }; })()`);
      fs.appendFileSync(`${SHOTS}/medidas.txt`, `${eng} universo «${name}» ` + JSON.stringify(r) + '\n');
      if (name === '0 categorías') ok(`${eng} · ${name}: ventana vacía sin errores ni cifras inventadas`, r.rows === 0 && !/\\d/.test(r.read), JSON.stringify(r));
      if (name === '1 categoría') ok(`${eng} · ${name}: 100,0 % y SIN escenario (no hay dos categorías que mover)`, r.rows === 1 && /^100,0/.test(r.pcts[0]) && r.read === '', JSON.stringify(r));
      if (name === '1 de mercado + liquidez') ok(`${eng} · ${name}: escenario en singular («Si Acciones bajara…»)`, r.rows === 2 && /Si Acciones bajara un 10\s%/.test(r.read) && /7,0\s%/.test(r.read), JSON.stringify(r));
      if (name.startsWith('todas')) {
        ok(`${eng} · ${name}: seis filas, el inmueble aparte y nada desaparece`, r.rows === 6 && r.out.some(o => /Inmuebles/.test(o)) && r.pcts.some(p => /^<0,1/.test(p)), JSON.stringify(r));
        ok(`${eng} · ${name}: sin scroll horizontal con nombres largos`, !r.hs, JSON.stringify(r));
        await page.evaluate(`(function(){ var b=document.querySelector('#compositionLegend .acl-row'); b.click(); })()`); await page.waitForTimeout(200);
        const ln = await page.evaluate(`(function(){ var li=document.querySelector('#compositionLegend .acl-assets li'); var r=li.getBoundingClientRect(), m=document.querySelector('#compositionOverlay .modal').getBoundingClientRect(); return { inside: r.left>=m.left && r.right<=m.right+0.5, txt: li.textContent }; })()`);
        ok(`${eng} · nombre largo de activo dentro de la ventana`, ln.inside, JSON.stringify(ln));
        await page.screenshot({ path: `${SHOTS}/${eng}_1440_todas_las_categorias.png` });
      }
    }
    // Redondeo: 50,74 + 38,74 + 10,52 = 100 pero se ven 50,7 + 38,7 + 10,5 = 99,9 ⇒ nota; impacto con pesos completos.
    await page.evaluate(SET([['stock', 'A', 50740], ['crypto', 'B', 38740], ['cash', 'C', 10520]])); await page.waitForTimeout(400);
    await page.evaluate(`openCompositionModal()`); await page.waitForTimeout(300);
    const rd = await page.evaluate(`({ note: !!document.querySelector('#compositionLegend .acl-round'), read: document.getElementById('compositionRead').textContent, scn: +(document.querySelector('[data-comp-scn]')||{dataset:{}}).dataset.compScn })`);
    ok(`${eng} · redondeo: la suma visible no da 100,0 ⇒ se explica`, rd.note, JSON.stringify(rd));
    ok(`${eng} · 50,74 % + 38,74 % ⇒ impacto 8,948 % (pesos completos), publicado «8,9 %»`, Math.abs(rd.scn - 8.948) < 1e-6 && /8,9\s%/.test(rd.read), JSON.stringify(rd));
    await page.evaluate(SET([['stock', 'A', 50000], ['crypto', 'B', 40000], ['cash', 'C', 10000]])); await page.waitForTimeout(400);
    await page.evaluate(`openCompositionModal()`); await page.waitForTimeout(300);
    ok(`${eng} · suma visible exacta ⇒ sin nota de redondeo`, !(await page.evaluate(`!!document.querySelector('#compositionLegend .acl-round')`)));
    if (errs.length) ok(`${eng} · universos sin errores de página`, false, errs.join(' | '));
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(`\nRESULT: ${fails.length ? 'FAIL' : 'GO'} — ${pass} passed, ${fails.length} failed · capturas y medidas en ${SHOTS}`);
process.exit(fails.length ? 1 : 0);
