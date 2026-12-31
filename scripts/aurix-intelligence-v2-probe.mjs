#!/usr/bin/env node
/**
 * AURIX INTELLIGENCE V2 · PROFUNDIDAD SIN REPETICIÓN — sonda focal
 * ════════════════════════════════════════════════════════════════════════════
 * Navegador real sobre la app servida en local. Personas montadas por los
 * almacenes REALES (`portfolio_assets`, `portfolio_history`, `category_history`),
 * filas de servidor (`_aurixBackendSnapshots`) y la memoria por posición
 * (`_aurixAssetMemory`, las 4 filas que entrega `_aurixHydrateAssetMemory`).
 * Cada persona es COHERENTE: un precio por activo y por instante alimenta a la
 * vez los snapshots, las filas `asset_values`, el histórico local y el cambio 24 h.
 *
 *   qa14     · el estado de las capturas: 14 posiciones (13 inversiones), Salud 51 (V3; era 33),
 *              Microsoft 29 %, Bitcoin 22 %, Apple 18 % (top-3 69 %), acciones 51 %,
 *              liquidez 7 %; 44 días de historia.
 *   fresh    · cuenta nueva: un punto, sin servidor.
 *   calm     · cartera estable (movimientos < 0,3 %).
 *   volatile · movimientos grandes en 24 h.
 *   flows    · compra de Bitcoin hace 10 días (flujo dentro de la ventana).
 *   stale    · último dato de hace 5 días.
 *
 *   AURIX_V2_BASELINE=/tmp/x.json → escribe Salud/Radar/Factores (correr sobre HEAD)
 *   AURIX_V2_COMPARE=/tmp/x.json  → exige Salud/Radar/Factores idénticos a la base
 *   ENGINES=CR,WK · FULL=1 (360/390/768/1024/1440 en todas las personas)
 */
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const OUT = process.env.AURIX_V2_SHOTS || join(ROOT, 'docs', 'intelligence-acceptance', 'v2');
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
  else { fails.push(n + (info ? '  [' + String(info).slice(0, 400) + ']' : '')); console.log('  ✗ ' + n + (info ? '  [' + String(info).slice(0, 400) + ']' : '')); } };
mkdirSync(OUT, { recursive: true });

import { DAY, H, QA, persona } from './aurix-intelligence-personas.mjs';
async function inject(page, P, tab) {
  await page.evaluate(`(function(){
    var bl=document.getElementById('bootLoader'); if(bl) bl.remove(); var ar=document.getElementById('appRoot'); if(ar) ar.style.opacity='1';
    var fe=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ fe[k]=(k!=='workspace.catalog_preview'); });
    _aurixEnt={loaded:true,loading:false,error:null,plan:'premium',status:'active',source:'default',validUntil:null,features:fe,sources:Object.create(null),fetchedAt:Date.now()};
    try { _aurixActiveUserId='probe-v2'; _aurixStampCacheOwner(); } catch(_) {}
    // La persona YA trae sus precios: sin red, la app nunca recibiría el aviso «precios listos» y la Salud
    // esperaría su plazo (6 s) en el primer pintado. Se marca como la app lo haría al recibirlos.
    try { _aurixPricesReady = true; } catch(_) {}
    var srv=${JSON.stringify(P.server)}; if (srv.length) { _aurixBackendSnapshots = srv; _aurixSetBackendSnapshotsState('ready'); }
    var mem=${JSON.stringify(P.memRows)}; if (typeof _aurixAssetMemory !== 'undefined' && mem.length >= 2) _aurixAssetMemory = { userId: 'probe-v2', rows: mem, state: 'ready', at: Date.now() };
    if (${P.lineage}) { var rec=_aurixLineageRead(); rec.since=Date.now()-16*864e5; rec.adoptedAt=rec.since; _aurixLineageWrite(rec); _aurixLineageColumnSeen=true; }
    switchTab(${JSON.stringify(tab)}); return true; })()`);
}
async function mount(page, kind, lng) {
  const P = persona(kind);
  await page.addInitScript(`try{ localStorage.setItem('portfolio_lang', ${JSON.stringify(lng)});
    localStorage.setItem('portfolio_assets', ${JSON.stringify(JSON.stringify(P.assets))});
    localStorage.setItem('portfolio_history', ${JSON.stringify(JSON.stringify(P.hist))});
    localStorage.setItem('category_history', ${JSON.stringify(JSON.stringify(P.cats))}); }catch(_){}`);
  await page.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(`typeof switchTab === 'function' && typeof _renderIntelligenceCommandCenter === 'function'`, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await inject(page, P, 'intelligence');
  await page.waitForTimeout(1400);
  // La cifra de Salud ENTRA contando: se lee cuando ha llegado a su valor (`data-score`).
  await page.waitForFunction(`[].slice.call(document.querySelectorAll('.intcc-score-val[data-score]')).filter(function(x){ return x.getBoundingClientRect().width>0; })
    .every(function(x){ return x.textContent === x.getAttribute('data-score'); })`, null, { timeout: 8000, polling: 200 }).catch(() => {});
  return P;
}
const READ = `(function(){
  var vis = function(e){ if(!e) return false; var r=e.getBoundingClientRect(); var cs=getComputedStyle(e); return r.width>0 && r.height>0 && cs.display!=='none' && cs.visibility!=='hidden'; };
  var pick = function(s){ return [].slice.call(document.querySelectorAll(s)).filter(vis)[0] || null; };
  var txt = function(e){ return e ? e.textContent.replace(/\\s+/g,' ').trim() : ''; };
  var hash = function(s){ var h=0; for (var i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))>>>0; return h; };
  var root = document.querySelector('.aurix-intcc');
  var kids = root ? [].slice.call(root.children).filter(vis) : [];
  var cards = kids.map(function(e){ var r=e.getBoundingClientRect(); return { full: e.className, c: e.className.split(' ').filter(function(x){ return /^(intcc-|intv)/.test(x); }).slice(0,2).join('.'), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top+scrollY), b: Math.round(r.bottom+scrollY), sw: e.scrollWidth - e.clientWidth }; });
  var overlaps = [];
  for (var i=0;i<cards.length;i++) for (var j=i+1;j<cards.length;j++) { var a=cards[i], b=cards[j]; if (a.l < b.r-1 && b.l < a.r-1 && a.t < b.b-1 && b.t < a.b-1) overlaps.push(a.c+'×'+b.c); }
  var health = pick('.intcc-hero-score') || pick('.intcc-m-health');
  var radar = pick('.intv7-radar') || pick('.intcc-radar'); var drv = pick('.intcc-drivers');
  var hoy = pick('.intv5-matters'); var evo = pick('.intv21-evo'); var mv = pick('.intv21-movers'); var sc = pick('.intv21-scen');
  var ex = pick('.intcc-explore'); var log = pick('.intv21-log'); var tagsBox = pick('.intv21-tags');
  var reg = (typeof debugAurixIntelFacts === 'function') ? debugAurixIntelFacts() : null;
  var avail = {}; try { var A=_intv22Availability(); Object.keys(A).forEach(function(m){ avail[m] = A[m].wins; }); } catch(_){}
  var evoCard = pick('.intv4-memory'); var plot = pick('.intv21-evo-plot');
  var plotInfo = plot ? (function(){ var pr=plot.getBoundingClientRect(), cr=evoCard.getBoundingClientRect(); var dots=[].slice.call(plot.querySelectorAll('.intv21-evo-dot'));
    return { stems: plot.querySelectorAll('.intv21-evo-stem').length, dots: dots.length, contained: dots.every(function(d){ var r=d.getBoundingClientRect(); return r.left >= pr.left-6 && r.right <= pr.right+6 && r.top >= pr.top-6 && r.bottom <= pr.bottom+6; }) && pr.right <= cr.right + 1,
      bars: plot.getAttribute('data-chart') === 'bars', heads: plot.querySelectorAll('.intv6-head, .intv6-bar').length,
      line: !!plot.querySelector('.intv21-evo-line'), segs: ((plot.querySelector('.intv21-evo-line')||{getAttribute:function(){return '';}}).getAttribute('d').match(/L/g)||[]).length, h: Math.round(pr.height), cardH: Math.round(cr.height) }; })() : null;
  var xa = ex ? [].slice.call(ex.querySelectorAll('.intcc-x-answer')).map(function(a){ return a.textContent.replace(/\s+/g,' ').trim(); }) : [];
  var scBlocks = sc ? [].slice.call(sc.querySelectorAll('.intv22-scn-block')).filter(vis).length : 0;
  var scTabs = sc ? [].slice.call(sc.querySelectorAll('.intv22-scn-tabs .intv21-chip')).filter(vis).map(function(b){ return Math.round(b.getBoundingClientRect().height); }) : [];
  var att = null; try { att = _intv21Attribution(); } catch(_){}
  var scn = null; try { scn = _intv21Scenarios(_intv21Weights()).map(function(s){ return { id: s.id, impact: +s.impact.toFixed(3), names: s.names }; }); } catch(_){}
  return JSON.stringify({
    err: null, screen: txt(root), cards: cards, overlaps: overlaps,
    hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    healthVal: health ? txt(health.querySelector('.intcc-score-val')) : null, healthBadge: txt(pick('.intcc-health-badge')),
    radarHash: radar ? hash(radar.outerHTML.replace(/\\s+/g,' ')) : 0, driversHash: drv ? hash(drv.outerHTML.replace(/\\s+/g,' ')) : 0,
    drvText: txt(drv),
    tags: tagsBox ? [].slice.call(tagsBox.querySelectorAll('.intv21-tag')).map(function(t){ return { id: t.getAttribute('data-tag'), dim: t.getAttribute('data-dim'), label: txt(t.querySelector('.intv21-tag-go, .intv21-tag-info')), go: t.querySelector('.intv21-tag-go') ? t.querySelector('.intv21-tag-go').getAttribute('data-intv21-go') : null, fit: t.scrollWidth <= t.clientWidth + 1 && t.getBoundingClientRect().right <= tagsBox.getBoundingClientRect().right + 1 }; }) : [],
    hoy: hoy ? { items: Number(hoy.getAttribute('data-items')), rows: [].slice.call(hoy.querySelectorAll('.intv4-story')).map(function(s){ return { k: s.getAttribute('data-kind') || 'core', f: s.getAttribute('data-fact'), t: txt(s) }; }), text: txt(hoy) } : null,
    evo: evo ? { metric: evo.getAttribute('data-metric'), win: evo.getAttribute('data-win'), kind: evo.getAttribute('data-kind'), pts: Number(evo.getAttribute('data-points')),
      metrics: [].slice.call(evo.querySelectorAll('[data-intv21-evo-metric]')).map(function(b){ return b.getAttribute('data-intv21-evo-metric'); }),
      wins: [].slice.call(evo.querySelectorAll('[data-intv21-evo-win]')).map(function(b){ return b.getAttribute('data-intv21-evo-win'); }),
      evRows: document.querySelectorAll('.intv4-memory .intv15-stable-row').length, head: txt(pick('.intv4-memory .intv15-stable-head')),
      stats: txt(pick('.intv22-stats')), chips: [].slice.call(evo.querySelectorAll('.intv21-chip')).map(function(b){ return txt(b); }), plot: plotInfo } : null,
    xa: xa, scBlocks: scBlocks, scTabs: scTabs, scFull: sc ? (sc.getBoundingClientRect().width > document.querySelector('.aurix-intcc').getBoundingClientRect().width * 0.8) : null,
    drvTxt: txt(drv),
    avail: avail,
    movers: mv ? { range: mv.getAttribute('data-range'), rows: [].slice.call(mv.querySelectorAll('.intv21-mv-row')).map(function(r){ return txt(r); }) } : null,
    att: att ? { range: att.range, sum: +att.sum.toFixed(3), twr: +att.twr.toFixed(3), ups: att.ups.map(function(x){ return x.name + ' ' + x.c.toFixed(3); }), downs: att.downs.map(function(x){ return x.name + ' ' + x.c.toFixed(3); }) } : null,
    scen: sc ? { id: sc.getAttribute('data-scen'), impact: Number(sc.getAttribute('data-impact')), text: txt(sc) } : null, scn: scn,
    explore: ex ? [].slice.call(ex.querySelectorAll('.intcc-x-q')).map(function(b){ return { id: b.getAttribute('data-intcc-q'), label: txt(b) }; }) : [],
    firstRef: /primera referencia|first historical reference/i.test(txt(root)),
    log: log ? Number(log.getAttribute('data-items')) : 0,
    dups: reg ? reg.duplicates : null, nFacts: reg ? reg.facts.length : 0,
    factsBad: reg ? reg.facts.filter(function(f){ return !f.factId || !f.family || !f.owner; }).length : null,
  });
})()`;
// RE-DECIDIDO (V5): … Explora → Evolución → Hoy → Dependencias → Qué movió → Registro.
// RE-DECIDIDO (founder 22-12): el Radar es la pieza visual y baja al final, tras «Tus récords».
const ORDER = ['intcc-hero', 'intcc-drivers', 'intcc-explore', 'intcc-timeline', 'intcc-watch', 'intv21-scen', 'intv21-movers', 'intv21-log', 'intv23-rec', 'intcc-radar'];
// RE-DECIDIDO (V7 §2): en ≤1023 px, Factores antes que Radar (también en el DOM).
const ORDER_NARROW = ORDER;
const orderOf = (cards, w) => cards.map(c => (w < 1024 ? ORDER_NARROW : ORDER).findIndex(o => c.c.split('.').indexOf(o) !== -1 || c.c.indexOf(o) === 0)).filter(i => i >= 0);
const BASE = process.env.AURIX_V2_BASELINE, CMP = process.env.AURIX_V2_COMPARE;
const prior = CMP && existsSync(CMP) ? JSON.parse(readFileSync(CMP, 'utf8')) : null;
const baseline = {};
const ENGINES = (process.env.ENGINES || 'CR,WK').split(',');
const FULL = !!process.env.FULL;
const PERSONAS = (process.env.PERSONAS || 'real,qa14,fresh,calm,volatile,flows,stale').split(',');
for (const E of ENGINES) {
  const browser = await (E === 'WK' ? PWm.webkit : PWm.chromium).launch({ headless: true });
  for (const kind of PERSONAS) for (const lng of (process.env.LANGS || 'es,en').split(',')) {
    const widths = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : ((kind === 'qa14' || kind === 'real' || FULL) ? [360, 390, 768, 1024, 1440] : [390, 1440]);
    for (const w of widths) {
      const T = `[${E} ${kind} ${lng} ${w}]`;
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 844 : 1000 }, deviceScaleFactor: 1 });
      // Determinista: la persona trae sus precios; los de mercado reales (proxy de precios) llegaban a
      // mitad de prueba en Chromium y movían pesos y Salud (33 → 31). Sin red de precios, solo la persona.
      await ctx.route(/\/api\/(prices|market|fx)\b|coingecko|yahoo/i, r => r.abort());
      const page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => errs.push(e.message));
      const P = await mount(page, kind, lng);
      const r = JSON.parse(await page.evaluate(READ));
      const key = [kind, lng, w].join('|');
      if (E === 'CR') baseline[key] = { hv: r.healthVal, hb: r.healthBadge, radar: r.radarHash, drivers: r.driversHash, scn: JSON.stringify(r.scn) };
      if (BASE) { await ctx.close(); continue; }
      ok(`${T} sin errores de página`, errs.length === 0, errs.join(' | '));
      ok(`${T} sin scroll horizontal ni cards solapadas`, !r.hscroll && r.overlaps.length === 0 && r.cards.every(c => c.sw <= 1 || /intcc-m-hero|intcc-hero/.test(c.full)), JSON.stringify(r.overlaps) + JSON.stringify(r.cards.filter(c => c.sw > 1 && !/intcc-m-hero|intcc-hero/.test(c.full))));
      ok(`${T} cero hechos duplicados por fact_id/familia/periodo`, Array.isArray(r.dups) && r.dups.length === 0 && r.factsBad === 0, JSON.stringify(r.dups));
      ok(`${T} nunca «No hay nada que destacar» como contenido`, !/nada que destacar|nothing to highlight/i.test(r.screen));
      const ord = orderOf(r.cards, w);
      ok(`${T} orden: Intelligence+Salud → Factores/Explora → Evolución/Hoy → Dependencias → Movió → Registro → Récords → Radar`, ord.every((x, i) => i === 0 || x >= ord[i - 1]), JSON.stringify(r.cards.map(c => c.c)));
      if (prior && prior[key]) {
        const p = prior[key];
        // RE-DECIDIDO (V6): Factores cambia A PROPÓSITO (ranking de inversiones, liquidez aparte);
        // Salud, Radar y los cálculos de escenarios siguen idénticos.
        ok(`${T} Salud, Radar y escenarios idénticos a HEAD`, p.hv === r.healthVal && p.hb === r.healthBadge && p.radar === r.radarHash && (p.scn == null || p.scn === JSON.stringify(r.scn)),
          JSON.stringify({ p, now: { hv: r.healthVal, hb: r.healthBadge, radar: r.radarHash, drivers: r.driversHash } }));
      }
      // RE-DECIDIDO (V2.1): 1–4 hechos actuales, sin relleno estático.
      // RE-DECIDIDO (§7 «no fabricar actividad»): sin hechos actuales Hoy publica su estado
      // honesto (dato no reciente / sin cambios) en vez de «se reparte en N posiciones».
      ok(`${T} Hoy publica entre 1 y 4 hechos (o su estado honesto vacío) y nunca la liquidez estática`, r.hoy && r.hoy.items <= 4 && (r.hoy.items >= 1 || (kind === 'stale' && /recientes|recent enough/.test(r.hoy.text)))
        && !/La liquidez es el|Cash is \d/.test(r.hoy.text) && !/No tienes liquidez registrada|You have no cash recorded/.test(r.hoy.text), JSON.stringify(r.hoy));
      ok(`${T} Tu evolución: nunca «primera referencia» si alguna métrica tiene dos observaciones`, !(Object.keys(r.avail).length && r.firstRef), JSON.stringify(r.avail));
      // RE-DECIDIDO (V6): las métricas estructurales son BARRAS (una por observación, sin línea);
      // valor y rentabilidad, línea.
      ok(`${T} gráfico: barras por observación (estructurales) o línea (valor), contenido`, !r.evo || !r.evo.plot || (r.evo.plot.contained
        && (r.evo.plot.bars ? (!r.evo.plot.line && r.evo.plot.heads === r.evo.pts) : (r.evo.plot.stems === 0 && r.evo.plot.line))), JSON.stringify(r.evo && r.evo.plot));
      ok(`${T} «Diversificación» retirada de la métrica de pesos; etiqueta de precio`, !(r.evo && r.evo.chips.some(c => /Diversificación|Diversification/.test(c)))
        && !r.tags.some(t => /Principal movimiento|Main move/.test(t.label)), JSON.stringify({ c: r.evo && r.evo.chips, t: r.tags }));
      { const nums = new Set((r.drvTxt.match(/\d+(?:[.,]\d+)?%/g) || []));
        (r.scn || []).forEach(x => nums.add(String(Math.abs(x.impact).toFixed(1)).replace('.', lng === 'en' ? '.' : ',') + '%'));
        // RE-DECIDIDO (§4): las familias «clases frente a posiciones» y «reparto entre clases»
        // responden CON los pesos de Factores por definición; el resto sigue sin repetirlos.
        const hit = r.xa.filter((a, i) => !/^x3_class_/.test((r.explore[i] || {}).id || '') && (a.match(/\d+(?:[.,]\d+)?%/g) || []).some(n => nums.has(n)));
        ok(`${T} Explora no repite cifras de Factores ni de Dependencias`, hit.length === 0 && !r.explore.some(q => /ctx_top3_drop|ctx_top2/.test(q.id)), JSON.stringify({ hit, nums: Array.from(nums) })); }
      // RE-DECIDIDO (§3): las etiquetas son HECHOS (pueden llevar su cifra) y nunca el veredicto «Concentración elevada».
      ok(`${T} etiquetas del hero: ≤3, dimensiones distintas, hechos sin veredicto, contenidas`, r.tags.length <= 3 && new Set(r.tags.map(t => t.dim)).size === r.tags.length
        && r.tags.every(t => t.fit && !/Concentración elevada|High concentration/.test(t.label)), JSON.stringify(r.tags));
      const ux = await page.evaluate(`(function(){ var vis=function(e){ return e && e.getBoundingClientRect().width>0; };
        var mh=document.querySelector('.intcc-m-health'); var hl=mh && vis(mh) ? [].slice.call(mh.querySelectorAll('.intcc-m-health-tag')).map(function(e){ return e.textContent.trim().toLowerCase(); }) : [];
        var tl=[].slice.call(document.querySelectorAll('.intv21-tag')).filter(vis).map(function(e){ return e.querySelector('.intv21-tag-go, .intv21-tag-info').textContent.trim().toLowerCase(); });
        var links=[].slice.call(document.querySelectorAll('[data-intel-see-changes]')).filter(vis).map(function(a){ return !!document.getElementById(String(a.getAttribute('href')).replace('#','')); });
        return { dup: tl.filter(function(x){ return hl.indexOf(x) !== -1; }), links: links }; })()`);
      ok(`${T} ninguna etiqueta del hero repite una etiqueta visible de Salud; todo enlace del hero tiene destino`, ux.dup.length === 0 && ux.links.every(Boolean), JSON.stringify(ux));
      ok(`${T} Tu evolución: titular + ≤2 evidencias`, !r.evo || r.evo.evRows <= 2, JSON.stringify(r.evo));
      if (kind === 'qa14') {
        // RE-DECIDIDO (Salud V3, 23-12): reparto de las 13 INVERSIONES (sin liquidez) en escala absoluta,
        // effN 4,67 ⇒ 100·ln(4,67)/ln 20 = 51 (V2, relativo a N y con la liquidez: 33).
        ok(`${T} QA · Salud 51`, r.healthVal === '51', r.healthVal);
        // RE-DECIDIDO (§9): el hero publica hechos; «Concentración elevada» queda sólo como etiqueta de Salud (móvil).
        ok(`${T} QA · 2–3 etiquetas de hechos; el hero no repite el titular de las tres mayores`, r.tags.length >= 2 && !r.tags.some(t => t.id === 'tag_conc' || t.id === 'tag_top3'), JSON.stringify(r.tags));
        // RE-DECIDIDO (SPEC previo al cierre §7): el movimiento de cotización sólo de una
        // posición con peso que importa (las tres mayores de Factores). En QA la que más
        // se mueve de ellas es Bitcoin, que ya es la contribución ⇒ no hay fila de precio.
        // RE-DECIDIDO (SPEC casi final §7): compiten TODAS las posiciones, ordenadas por peso ×
        // variación y con el umbral de materialidad de la contribución (0,05 pp). Solana
        // (0,8 % × 6,1 % = 0,049 pp) no llega; Ethereum (13,5 % × 3,1 %) sí. Máximo tres hechos.
        ok(`${T} QA · Hoy: rentabilidad, contribución en pp y cotizaciones materiales, distinguidas`, r.hoy.rows.length <= 3 && r.hoy.rows.some(x => x.k === 'return')
          // RE-DECIDIDO (14-12): la magnitud en pp vive en el KPI de «Qué movió»; la frase dice quién sumó o restó más.
          && r.hoy.rows.some(x => x.k === 'driver' && /(lo que más (restó|sumó)|took the most|added the most)/.test(x.t))
          && r.hoy.rows.filter(x => x.k === 'mover').every(x => /cotización|price/i.test(x.t)
            && (/Solana|Bitcoin|Ethereum|Cardano|Chainlink/.test(x.t) ? /24[ \u00a0]h/.test(x.t) : /última sesión disponible|last available session/.test(x.t)))
          && !/Solana/.test(r.hoy.text), JSON.stringify(r.hoy.rows));
        ok(`${T} QA · Escenarios: Microsoft −10 % ≈ −2,9 %, Top 3 ≈ −6,9 %, Acciones ≈ −5,1 %`, r.scn && Math.abs(r.scn.find(s => s.id === 'top1').impact + 2.9) < 0.01
          && Math.abs(r.scn.find(s => s.id === 'top3').impact + 6.9) < 0.01 && Math.abs(r.scn.find(s => s.id === 'class').impact + 5.1) < 0.01
          // RE-DECIDIDO (14-12): copy de v913 («Compara tus tres dependencias»).
          && /[−+]2[.,]9\s?%/.test(r.scen.text) /* v942: arranca en +10 % */ && /(Compara tus tres dependencias|Compare your three dependencies)/i.test(r.scen.text), JSON.stringify({ scn: r.scn, t: r.scen && r.scen.text }));
        // RE-DECIDIDO (V2.1): «Desde inicio» sólo cuando empieza de verdad antes que 30D;
        // con la rentabilidad recortada al régimen comparable coincide con 30D y no se duplica.
        ok(`${T} QA · Tu evolución ofrece 7D y 30D en rentabilidad, «Desde inicio» donde existe y las cinco métricas`, r.avail.return && /^7d,30d/.test(r.avail.return.join()) && (r.avail.top || []).indexOf('all') !== -1
          && ['value', 'top', 'liquidity', 'effective'].every(m => (r.avail[m] || []).length) && r.evo && r.evo.pts >= 2, JSON.stringify({ a: r.avail, e: r.evo }));
        ok(`${T} QA · Qué movió: contribuciones certificadas que concilian con la rentabilidad flow-neutral (mismo signo, ≤ máx(0,1 pp, 10 %))`, r.movers && r.att && Math.abs(r.att.sum - r.att.twr) <= Math.max(0.1, 0.1 * Math.abs(r.att.twr))
          && (Math.sign(r.att.sum) === Math.sign(r.att.twr))
          && r.movers.rows.length >= 2, JSON.stringify({ m: r.movers, a: r.att }));
        ok(`${T} QA · Explora: sólo preguntas contextuales contestables (sin mezclar el catálogo)`, r.explore.length >= 1 && r.explore.length <= 4 && r.explore.every(q => /^x(22|3)_/.test(q.id)), JSON.stringify(r.explore));
      }
      if (kind === 'qa14' && w === 1440) {
        // Revisión financiera · casos adversariales.
        const adv = JSON.parse(await page.evaluate(`(function(){
          var out = {};
          // 1 · ORO FÍSICO: 1 g de 18 k comprado hace 10 días a 2.400 $/oz. Su flujo real son
          //     ≈ 58 $ (no 2.400): nunca puede salir como una contribución de −1 pp.
          var keep = assets.slice(), mem = JSON.parse(JSON.stringify(_aurixAssetMemory));
          var now = Date.now();
          assets.push({ id: 'xau1', ticker: 'XAU', name: 'Oro físico', type: 'metal', karat: 18, goldUnit: 'g', qty: 1, price: 2400, assetCurrency: 'USD',
            transactions: [{ type: 'buy', qty: 1, price: 2400, ts: now - 10 * 864e5 }] });
          _aurixAssetMemory.rows[_aurixAssetMemory.rows.length - 1].values.xau1 = +(1 * 0.75 * 2400 / 31.1035).toFixed(2);
          var a = _intv21Attribution();
          var g = a ? a.ups.concat(a.downs).filter(function(x){ return x.id === 'xau1'; })[0] : null;
          out.gold = { published: !!a, c: g ? +g.c.toFixed(4) : null };
          assets.length = 0; keep.forEach(function(x){ assets.push(x); }); _aurixAssetMemory = mem;
          // 2 · LIQUIDEZ: sin linaje que cubra la ventana no hay liquidez histórica.
          out.liqAll = !!_intv21EvoSeries('liquidity', 'all');
          out.liqCov = _aurixClassificationValidity('liquidity', _aurixAssetMemory.rows[0].ts, now).validity;
          return JSON.stringify(out); })()`));
        ok(`${T} revisión · oro físico: el flujo se valora en gramos y quilates (nunca −1 pp por 1 g)`, !adv.gold.published || adv.gold.c == null || Math.abs(adv.gold.c) < 0.1, JSON.stringify(adv.gold));
        ok(`${T} revisión · liquidez histórica sólo con linaje que cubra la ventana`, adv.liqAll === false && adv.liqCov !== 'no_reclassification_recorded'
          && !r.explore.some(q => q.id === 'ctx_liq_start'), JSON.stringify(adv));
      }
      if (kind === 'real') {
        // RE-DECIDIDO (§9): el titular resume sin cifras; las cifras viven en los KPIs (assert de abajo).
        // RE-DECIDIDO (V6): «mayor inversión».
        const H1 = lng === 'en' ? /^Over 30 days, your largest investment changed from Bitcoin to Microsoft\.$/ : /^En 30 días, tu mayor inversión pasó de Bitcoin a Microsoft\.$/;
        ok(`${T} REAL · sin «primera referencia» y titular de la métrica activa (peso máximo, cambio de dominante)`, !r.firstRef && r.evo && r.evo.metric === 'top' && H1.test(r.evo.head), JSON.stringify(r.evo && r.evo.head));
        ok(`${T} REAL · ventanas reales: liquidez sólo 7D (linaje), reparto efectivo 30D, sin «Desde inicio» duplicado`, (r.avail.liquidity || []).join() === '7d'
          && (r.avail.effective || []).indexOf('30d') !== -1 && (r.avail.top || []).indexOf('all') === -1, JSON.stringify(r.avail));
        ok(`${T} REAL · Inicio · Actual · Cambio en pp`, /51[.,]6\s?%/.test(r.evo.stats) && /28[.,]7\s?%/.test(r.evo.stats) && /−22[.,]9 (?:pp|puntos|pts)/.test(r.evo.stats), r.evo.stats);
        // RE-DECIDIDO (V6): mayor inversión = una barra (lollipop) por observación, nunca unidas.
        ok(`${T} REAL · una barra por observación, sin línea que las una`, r.evo.plot && r.evo.plot.bars && !r.evo.plot.line && r.evo.plot.heads === r.evo.pts, JSON.stringify(r.evo.plot));
        // RE-DECIDIDO (V5): Dependencias a ancho completo, debajo de Evolución | Hoy.
        ok(`${T} REAL · Qué movió no certificable ⇒ ausente; Dependencias a ancho completo en escritorio`, !r.movers && (w < 1024 || r.scFull === true), JSON.stringify({ m: r.movers, full: r.scFull }));
        // RE-DECIDIDO (V5): un único control y los tres resultados siempre visibles (también en móvil).
        ok(`${T} REAL · escenarios: los tres resultados visibles bajo un único control`, r.scBlocks === 3, JSON.stringify({ b: r.scBlocks, t: r.scTabs }));
        ok(`${T} REAL · Explora: 3–4 preguntas de familias distintas`, r.explore.length >= 3 && r.explore.length <= 4, JSON.stringify(r.explore));
        if (w === 390 || w === 1440) {
          const evoSwitch = async (m) => { await page.locator(`.intv21-evo [data-intv21-evo-metric="${m}"]:visible`).first().click(); await page.waitForTimeout(220);
            return JSON.parse(await page.evaluate(`JSON.stringify({ head: (document.querySelector('.intv22-head')||{}).textContent, stats: (document.querySelector('.intv22-stats')||{}).textContent.replace(/\\s+/g,' '), h: Math.round(document.querySelector('.intv21-evo-plot').getBoundingClientRect().height), win: document.querySelector('.intv21-evo').getAttribute('data-win') })`)); };
          const plotH0 = r.evo.plot.h;
          const lq = await evoSwitch('liquidity');
          ok(`${T} REAL · liquidez: titular «En 7 días … ganó peso» y KPIs 6,8% → 7,2% (+0,4 pp)`, (lng === 'en' ? /^Over 7 days, cash took up more of your portfolio\.$/ : /^En 7 días, tu liquidez ganó peso en la cartera\.$/).test(lq.head)
            && /6[.,]8\s?%/.test(lq.stats) && /7[.,]2\s?%/.test(lq.stats) && /\+0[.,]4 (?:pp|puntos|pts)/.test(lq.stats) && lq.h === plotH0, JSON.stringify(lq));
          const ef = await evoSwitch('effective');
          // RE-DECIDIDO (30-12, v961): el Reparto de «Tu evolución» se mide sobre LO INVERTIDO (sin la liquidez del
          // 4,4 → 7,2 %), como la Salud y el Panel: 2,5 → 5,2 contando la cuenta pasa a 2,3 → 4,6.
          ok(`${T} REAL · reparto: titular «más equilibrado» y KPIs 2,3 → 4,6 (sobre lo invertido)`, (lng === 'en' ? /^Over 30 days, your money became more evenly spread\.$/ : /^En 30 días, tu dinero quedó repartido de forma más equilibrada\.$/).test(ef.head)
            && /2[.,]3/.test(ef.stats) && /4[.,]6/.test(ef.stats) && ef.h === plotH0, JSON.stringify(ef));
          await evoSwitch('top');
          const plot = page.locator('.intv21-evo-plot:visible').first(); await plot.scrollIntoViewIfNeeded(); await page.waitForTimeout(120);
          const bb = await plot.boundingBox(); await page.mouse.move(bb.x + 3, bb.y + bb.height / 2); await page.waitForTimeout(120);
          const tip = await page.evaluate(`(document.querySelector('.intv21-evo-tip.is-on')||{}).textContent || ''`);
          // RE-DECIDIDO (V6): «fecha · activo · peso».
          ok(`${T} REAL · tooltip: fecha · activo dominante · peso`, /· Bitcoin · 51[.,]6\s?%/.test(tip), tip);
          // ESTABILIDAD DE EXPLORA: scroll, acordeón, carga asíncrona, navegación y recarga.
          const ids = async () => page.evaluate(`[].slice.call(document.querySelectorAll('.intcc-explore .intcc-x-q')).map(function(b){ return b.getAttribute('data-intcc-q'); }).join(',')
            + ' | ' + [].slice.call(document.querySelectorAll('.intv21-tag')).filter(function(t){ return t.getBoundingClientRect().width > 0; }).map(function(t){ return t.getAttribute('data-tag'); }).join(',')`);
          const q0 = await ids();
          await page.mouse.wheel(0, 3000); await page.waitForTimeout(150);
          const q1 = await ids();
          await page.locator('.intcc-explore .intcc-x-q:visible').first().click(); await page.waitForTimeout(150);
          const q2 = await ids();
          await page.evaluate(`(function(){ var m=_aurixAssetMemory; _aurixAssetMemory = { userId: m.userId, rows: m.rows.map(function(r){ return Object.assign({}, r); }), state: 'ready', at: Date.now() };
            var ph=document.getElementById('tabPlaceholder')||document.querySelector('.tab-placeholder--intel'); ph.innerHTML = renderIntelligenceTab(); _initIntelligenceCommandCenter(); })()`); await page.waitForTimeout(150);
          const q3 = await ids();
          await page.evaluate(`switchTab('home')`); await page.waitForTimeout(400); await page.evaluate(`switchTab('intelligence')`); await page.waitForTimeout(900);
          const q4 = await ids();
          await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(`typeof switchTab === 'function'`, null, { timeout: 60000 }); await page.waitForTimeout(900);
          await inject(page, P, 'intelligence'); await page.waitForTimeout(1200);
          const q5 = await ids();
          ok(`${T} REAL · Explora y etiquetas idénticas tras scroll, acordeón, carga asíncrona, navegación y recarga`, q0 && [q1, q2, q3, q4, q5].every(x => x === q0), JSON.stringify([q0, q1, q2, q3, q4, q5]));
        }
      }
      if (kind === 'fresh') {
        ok(`${T} cuenta nueva: sin Qué movió y sin rentabilidad inventada`, !r.movers && !(r.hoy.rows || []).some(x => x.k === 'return' || x.k === 'driver'), JSON.stringify(r.hoy));
      }
      if (kind === 'stale') {
        ok(`${T} datos obsoletos: Hoy no publica precios ni contribución de 24 h`, !(r.hoy.rows || []).some(x => x.k === 'driver' || x.k === 'mover' || x.k === 'return'), JSON.stringify(r.hoy.rows));
      }
      if (kind === 'flows') {
        ok(`${T} flujos: la compra no cuenta como contribución (o la card no aparece)`, !r.att || Math.abs(r.att.sum - r.att.twr) <= Math.max(0.1, 0.1 * Math.abs(r.att.twr)), JSON.stringify(r.att));
      }
      if (kind === 'volatile') {
        ok(`${T} volátil: Hoy nombra el activo que más pesó y el mayor movimiento de precio`, r.hoy.rows.some(x => x.k === 'driver') && r.hoy.rows.some(x => x.k === 'mover'), JSON.stringify(r.hoy.rows));
      }
      // Interacción, persistencia, recarga y vuelta: una vez por motor e idioma en QA (390 y 1440).
      if (kind === 'qa14' && (w === 390 || w === 1440)) {
        await page.screenshot({ path: join(OUT, `${E}-${kind}-${lng}-${w}.png`), fullPage: true });
        const before = await page.evaluate(`document.querySelector('.intv21-evo') && document.querySelector('.intv21-evo').getAttribute('data-metric')`);
        await page.locator('.intv21-evo [data-intv21-evo-metric="liquidity"]:visible').first().click();
        await page.waitForTimeout(250);
        const after = await page.evaluate(`(function(){ var e=document.querySelector('.intv21-evo'); return e ? [e.getAttribute('data-metric'), e.getAttribute('data-kind'), document.activeElement && document.activeElement.getAttribute('data-intv21-evo-metric'), document.querySelectorAll('.aurix-intcc').length] : null; })()`);
        ok(`${T} evolución: cambiar de métrica actualiza sólo el módulo y conserva el foco`, before && after && after[0] === 'liquidity' && after[1] === 'observations' && after[2] === 'liquidity' && after[3] === 1, JSON.stringify([before, after]));
        const plot = page.locator('.intv21-evo-plot:visible').first();
        await plot.scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
        const bb = await plot.boundingBox();
        await page.mouse.move(bb.x + bb.width * 0.98, bb.y + bb.height / 2); await page.waitForTimeout(120);
        const tip = await page.evaluate(`(function(){ var t=[].slice.call(document.querySelectorAll('.intv21-evo-tip.is-on')); return t.length ? t[0].textContent : ''; })()`);
        ok(`${T} tooltip: fecha real y valor del punto`, /\d/.test(tip) && /%/.test(tip), tip);
        await plot.focus(); await page.keyboard.press('Home');
        const kb = await page.evaluate(`(function(){ var p=document.querySelector('.intv21-evo-plot'); return p ? p.getAttribute('data-tip') : null; })()`);
        ok(`${T} teclado: Inicio lleva al primer punto`, kb === '0', kb);
        // RE-DECIDIDO (V5): sin pestañas; los tres resultados visibles en todos los anchos.
        { const nb = await page.evaluate(`[].slice.call(document.querySelectorAll('.intv22-scn-block')).filter(function(b){ return b.getBoundingClientRect().width > 0; }).length`);
          ok(`${T} escenario: los tres resultados visibles`, nb === 3, String(nb)); }
        // «Entendido» en Qué ha cambiado: el hecho pasa a ser HISTORIA y vive sólo en el Registro.
        const ackFact = await page.evaluate(`(function(){ var b=[].slice.call(document.querySelectorAll('.intv4-changed [data-intel-ack]')).filter(function(e){ return e.getBoundingClientRect().width>0; })[0];
          return b ? b.closest('[data-fact]').getAttribute('data-fact') : null; })()`);
        if (ackFact) {
          await page.locator('.intv4-changed [data-intel-ack]:visible').first().click(); await page.waitForTimeout(400);
          const lg = await page.evaluate(`(function(){ var f=${JSON.stringify(ackFact)};
            var inLog=[].slice.call(document.querySelectorAll('.intv21-log [data-fact]')).filter(function(e){ return e.getAttribute('data-fact')===f; });
            var inChg=[].slice.call(document.querySelectorAll('.intv4-changed [data-fact]')).filter(function(e){ return e.getAttribute('data-fact')===f; });
            var inEvo=String((document.querySelector('.intv4-memory')||{getAttribute:function(){return '';}}).getAttribute('data-evo-keys')||'').split(',').indexOf(f) !== -1;
            var link=document.querySelector('[data-intel-see-changes]');
            return { log: inLog.length, evo: inEvo, state: inLog[0] && inLog[0].getAttribute('data-state'), chg: inChg.length, href: link && link.getAttribute('href'), dups: (debugAurixIntelFacts()||{}).duplicates }; })()`);
          // Un hecho revisado es historia: lo publica el Registro, o Tu evolución si lo reclama como titular. Nunca los dos.
          const lk = await page.evaluate(`[].slice.call(document.querySelectorAll('[data-intel-see-changes]')).filter(function(a){ return a.getBoundingClientRect().width>0; }).every(function(a){ return !!document.getElementById(String(a.getAttribute('href')).replace('#','')); })`);
          ok(`${T} tras revisar, el enlace de historial del hero sólo existe si su destino existe`, lk === true, String(lk));
          ok(`${T} revisar un cambio lo saca de Qué ha cambiado y queda con UN dueño (Registro o Evolución)`, (lg.log + (lg.evo ? 1 : 0)) === 1 && (!lg.log || lg.state === 'reviewed') && lg.chg === 0
            && (!lg.href || lg.href === '#aurix-intel-log' || lg.href === '#aurix-intel-changes') && Array.isArray(lg.dups) && lg.dups.length === 0, JSON.stringify(lg));
        }
        // RE-DECIDIDO (§4): las etiquetas ya no se cierran; deben ser las MISMAS tras recargar.
        const tags0 = await page.evaluate(`[].slice.call(document.querySelectorAll('.intv21-tag')).map(function(t){ return t.getAttribute('data-tag'); }).join(',')`);
        // recarga + vuelta a Intelligence
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForFunction(`typeof switchTab === 'function'`, null, { timeout: 60000 }); await page.waitForTimeout(900);
        await inject(page, P, 'home');
        await page.waitForTimeout(500);
        await page.evaluate(`switchTab('intelligence')`); await page.waitForTimeout(1200);
        const per = await page.evaluate(`(function(){ var e=document.querySelector('.intv21-evo'), s=document.querySelector('.intv21-scen');
          return { m: e && e.getAttribute('data-metric'), s: s && s.getAttribute('data-scen'), tags: [].slice.call(document.querySelectorAll('.intv21-tag')).map(function(t){ return t.getAttribute('data-tag'); }), n: document.querySelectorAll('.aurix-intcc').length,
            dups: (debugAurixIntelFacts()||{}).duplicates }; })()`);
        ok(`${T} recarga y vuelta: métrica y escenario persisten, etiquetas idénticas; cero duplicados`, per.n === 1 && per.tags.join(',') === tags0 && Array.isArray(per.dups) && per.dups.length === 0
          && per.m === 'liquidity', JSON.stringify(per));
      }
      // ═══ F2 · la cifra de Salud: acaba en su valor y nunca sale de [0, valor], aunque se anime dos veces ═══
      { const hs = JSON.parse(await page.evaluate(`(async function(){
          var v=[].slice.call(document.querySelectorAll('.intcc-score-val[data-score]')).filter(function(x){ return x.getBoundingClientRect().width>0; })[0];
          if (!v) return JSON.stringify({ none: true });
          var fin=+v.getAttribute('data-score'); for (var k=0; k<15 && v.textContent!==String(fin); k++) await new Promise(function(r){ setTimeout(r, 200); });
          var settled=v.textContent, seen=[], root=v.closest('.aurix-intcc')||document.body;
          var mo=new MutationObserver(function(){ seen.push(v.textContent); }); mo.observe(v, { childList:true, characterData:true, subtree:true });
          _intccAnimateScoreRings(root); await new Promise(function(r){ setTimeout(r, 300); }); _intccAnimateScoreRings(root);
          await new Promise(function(r){ setTimeout(r, 1700); }); mo.disconnect();
          return JSON.stringify({ fin: fin, settled: settled, end: v.textContent, out: seen.filter(function(x){ var n=+x; return !(n>=0 && n<=fin); }).slice(0,5) }); })()`));
        if (!hs.none) ok(`${T} F2 Salud: la cifra acaba en su valor y nunca sale de [0, valor]`, String(hs.fin) === hs.settled && String(hs.fin) === hs.end && hs.out.length === 0, JSON.stringify(hs)); }
      // ═══ F1 (14-12) · precisión y orden, medidos en el DOM (no regex sobre el código) ═══
      { const f1 = await page.evaluate(`(function(){
          var vis=function(e){ return e && e.getBoundingClientRect().width>0; }, num=function(x){ return parseFloat(String(x).replace(/\./g,'').replace(',','.')); };
          var root=document.querySelector('.aurix-intcc'), txt=root ? root.innerText : '';
          var dr=document.querySelector('.intcc-drivers'), rows=dr ? [].slice.call(dr.querySelectorAll('.intcc-drv-pct')).map(function(e){ return e.textContent.trim(); }) : [];
          var dep=dr ? (dr.innerText.match(/(?:reúnen el|account for) ([\d.,]+)%/)||[])[1] : null;
          var ws=[].slice.call(document.querySelectorAll('.intv22-scn-block[data-w]')).filter(vis).map(function(b){ return Number(b.getAttribute('data-w'))*100; });
          var bars=[].slice.call(document.querySelectorAll('[data-hero-now],[data-hero-sim]')).map(function(e){ return e.textContent; });
          var row=null; if (innerWidth>=1024) { var cs=['.intcc-radar','.intcc-drivers','.intcc-explore'].map(function(q){ return document.querySelector('.aurix-intcc > '+q); }).filter(vis);
            var hero=document.querySelector('.aurix-intcc > .intcc-hero'); if (cs.length && vis(hero)) { var g=hero.getBoundingClientRect(); row={ left: Math.min.apply(null,cs.map(function(c){ return c.getBoundingClientRect().left; }))-g.left, right: g.right-Math.max.apply(null,cs.map(function(c){ return c.getBoundingClientRect().right; })), n: cs.length }; } }
          return JSON.stringify({ txt: txt, rows: rows, dep: dep, ws: ws, bars: bars, row: row }); })()`);
        const d = JSON.parse(f1);
        ok(`${T} F1 plural: nunca «otras 1 inversiones»`, !/otras 1 inversiones|other 1 investments/.test(d.txt));
        ok(`${T} F1 sin ticker en las equivalencias`, !/\(SPY\)/.test(d.txt));
        if (d.dep && d.rows.length >= 2 && d.rows.every(x => /^\d/.test(x))) { const n = x => parseFloat(x.replace(',', '.')); const sum = d.rows.reduce((t, x) => t + n(x), 0);
          ok(`${T} F1 Factores: las filas suman lo que dice la frase`, Math.abs(sum - n(d.dep)) < 0.051, JSON.stringify({ rows: d.rows, dep: d.dep })); }
        ok(`${T} F1 ¿Y si…?: importes completos en las barras (sin «mil»/K)`, d.bars.every(b => !/\bmil\b|K\b/.test(b)), JSON.stringify(d.bars));
        ok(`${T} F1 ¿Y si…?: ninguna fila a menos de 2 pp de otra`, d.ws.every((w, i) => d.ws.slice(0, i).every(o => Math.abs(o - w) >= 2)), JSON.stringify(d.ws));
        if (d.row) ok(`${T} F1 escritorio: la fila Radar/Factores/Explora llena el ancho`, d.row.left < 2 && d.row.right < 2, JSON.stringify(d.row));
        const vchip = await page.$('[data-intv21-evo-metric="value"]');
        if (vchip && await vchip.isVisible()) { await vchip.click(); await page.waitForTimeout(400);
          const v = await page.evaluate(`(function(){ var e=document.querySelector('.intv21-evo'); return e ? JSON.stringify({ m: e.getAttribute('data-metric'), head: (e.querySelector('.intv22-head')||{}).textContent||'', delta: ((e.querySelectorAll('.intv22-stats dd')[2])||{}).textContent||'' }) : 'null'; })()`);
          const vv = JSON.parse(v);
          ok(`${T} F1 Variación del valor: el cambio no lleva porcentaje`, !vv || vv.m !== 'value' || !/%/.test(vv.delta), v);
          ok(`${T} F1 Variación del valor: sin rentabilidad separable no dice «subió/bajó»`, !vv || !/aún no hay datos|not enough data/i.test(vv.head) || !/subió|bajó|\brose\b|\bfell\b/.test(vv.head), v); }
        if (w < 768) { await page.evaluate(`document.documentElement.style.scrollBehavior='auto'; window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`); await page.waitForTimeout(250);
          const ft = JSON.parse(await page.evaluate(`(function(){ var d=[].slice.call(document.querySelectorAll('.aurix-intcc .intcc-disclaimer')).filter(function(e){ return e.getBoundingClientRect().width>0; }).pop(), n=document.querySelector('.bottom-nav');
            return JSON.stringify({ b: d ? d.getBoundingClientRect().bottom : null, nav: n && n.getBoundingClientRect().height ? n.getBoundingClientRect().top : innerHeight, sy: scrollY, sh: document.documentElement.scrollHeight, bh: document.body.scrollHeight, ih: innerHeight, ov: getComputedStyle(document.documentElement).overflowY + '/' + getComputedStyle(document.body).overflowY, lock: document.body.className.slice(0,120) }); })()`));
          ok(`${T} F1 móvil: la barra fija no tapa el pie legal`, ft.b == null || ft.b <= ft.nav + 0.5, JSON.stringify(ft)); }
      }
      // F1 · casos que una persona no garantiza: entradas preparadas, funciones reales.
      if (kind === 'lucia') { const u = JSON.parse(await page.evaluate(`(function(){
          var out={};
          var W0=window._intv21Weights, tot=10000, mk=function(n,p){ return { a:{ type:'crypto', name:n }, name:n, type:'crypto', usd:tot*p/100, w:p/100 }; };
          window._intv21Weights=function(){ return { total: tot, rows:[mk('A',66.6),mk('B',28.3),mk('C',4.5),mk('D',0.6)], classes:[{ bucket:'crypto', w:1 }] }; };
          try { var d=_intv6InvestedDrivers(); out.drv={ labels:d.items.map(function(i){ return i.pctLabel; }), total:d.pctLabel || (d.pct+'%') }; } catch(e){ out.drv={ err:String(e) }; }
          window._intv21Weights=W0;
          var P0=_intv10Px, t=investableValueUSD(); _intv10Px={ at:Date.now(), loading:false, failed:false, px:{ gold:2650, btc:60000, spy:t/14.9 } };
          var h=_intv10UnitsHtml(_intccEsc)||''; _intv10Px=P0;
          var m=h.match(/is-spy[\\s\\S]*?intv10-big">([^<]+)<[\\s\\S]*?intv10-unit">([^<]+)</); out.spy=m ? { big:m[1], unit:m[2], tot:t, px:t/14.9 } : { html:h.slice(0,200) };
          var ex=document.querySelector('.aurix-intcc > .intcc-explore');
          if (ex && innerWidth>=1024) { var par=ex.parentNode, nx=ex.nextSibling; ex.remove();
            var hero=document.querySelector('.aurix-intcc > .intcc-hero').getBoundingClientRect(), ra=document.querySelector('.aurix-intcc > .intcc-radar'), dv=document.querySelector('.aurix-intcc > .intcc-drivers');
            out.noex={ left: ra.getBoundingClientRect().left-hero.left, right: hero.right-dv.getBoundingClientRect().right };
            par.insertBefore(ex, nx); }
          return JSON.stringify(out); })()`));
        const n = x => parseFloat(String(x).replace(',', '.'));
        ok(`${T} F1 Factores (66,6/28,3/4,5): filas y total suman igual`, u.drv && u.drv.labels && Math.abs(u.drv.labels.reduce((a, x) => a + n(x), 0) - n(u.drv.total)) < 0.051, JSON.stringify(u.drv));
        ok(`${T} F1 equivalencia S&P 500: cuadra con el total y sin ticker`, u.spy && u.spy.big && Math.abs(n(u.spy.big) * u.spy.px - u.spy.tot) / u.spy.tot < 0.005 && !/SPY/.test(u.spy.unit), JSON.stringify(u.spy));
        if (w >= 1024) ok(`${T} F1 escritorio sin Explora: Radar y Factores llenan la fila`, u.noex && u.noex.left < 2 && u.noex.right < 2, JSON.stringify(u.noex));
      }
      // ═══ PRESUPUESTO (A2·B2·C) · el plan sólo comenta: nunca cambia una cifra ni desplaza un hecho ═══
      if (kind === 'lucia' || kind === 'calm') {
        const BUD = `(function(f){ var mk=(function(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); })();
          var nx=(function(){ var d=new Date(); d=new Date(d.getFullYear(), d.getMonth()+1, 1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); })();
          var b=function(o){ var k=o.k||1; return { status:'ready', accountId:'u', docId:'d', name:'P', currency:o.ccy===undefined?'EUR':o.ccy, monthKey:mk, updatedAt:1,
            incomeType:o.est?'variable':'fixed', income:{ amount:3000*k, estimated:!!o.est, avg:null, floor:null }, incomes:[], lines:[],
            oneoffs:(o.oneoffs||[]).map(function(x){ return { date: x.next?nx:mk, amount:x.a*k, label:x.l===undefined?'Seguro de la casa':x.l }; }),
            totals:{ income:3000*k, expense:(o.exp||2000)*k, saving:300*k, investment:(o.inv||0)*k, outflows:0, free:(o.free!==undefined?o.free:700)*k },
            plannedSaving:{ lines:(300+(o.inv||0))*k, leftover:(o.free!==undefined?o.free:700)*k }, actuals:null, isPlan:true }; };
          return f(b, mk, nx); })`;
        const u = JSON.parse(await page.evaluate(BUD + `(function(b){
          var T=function(x){ return _intvBudFacts(x).map(function(f){ return f.text; }); };
          return JSON.stringify({
            none: [null, {status:'loading'}, {status:'unavailable'}].map(function(x){ return _intvBudFacts(x).length; }),
            fixed: T(b({})), scaled: T(b({k:100})), small: T(b({k:1/3})),
            est: T(b({est:true})), inv: T(b({inv:450, free:250})),
            over: T(b({free:-100})), flt: T(b({free:-5.5e-17})),
            oneNext: T(b({oneoffs:[{a:450,next:true}]})), oneThis: T(b({oneoffs:[{a:120,l:null}]})), oneZero: T(b({oneoffs:[{a:0}]})),
            noCcy: T(b({ccy:null, oneoffs:[{a:450}]})), big: T(b({free:5000})), order: T(b({oneoffs:[{a:300,next:true,l:'Viaje'},{a:120,l:'IBI'}]})) }); })`));
        ok(`${T} PRESUPUESTO: null / cargando / sin lectura → ningún hecho`, u.none.every(n => n === 0), JSON.stringify(u.none));
        ok(`${T} PRESUPUESTO: tasa = fórmula de la herramienta ((700+300)/3000 = 33 %)`, u.fixed.length === 1 && /33\s?%/.test(u.fixed[0]), JSON.stringify(u.fixed));
        ok(`${T} PRESUPUESTO: los mismos porcentajes con ×100 y ×⅓`, JSON.stringify(u.scaled) === JSON.stringify(u.fixed) && JSON.stringify(u.small) === JSON.stringify(u.fixed), JSON.stringify([u.scaled, u.small]));
        ok(`${T} PRESUPUESTO: ingresos estimados → «aprox.»/«about»`, u.est.length && u.est.every(x => /aprox\.|about/.test(x)), JSON.stringify(u.est));
        ok(`${T} PRESUPUESTO: parte invertida sólo si hay inversión`, u.inv.some(x => /15\s?%/.test(x)) && !u.fixed.some(x => /invertir|investing/.test(x)), JSON.stringify(u.inv));
        ok(`${T} PRESUPUESTO: exceso → hecho sin tasa`, u.over.length === 1 && /más de lo que|more than/.test(u.over[0]), JSON.stringify(u.over));
        ok(`${T} PRESUPUESTO: −5,5e-17 no es exceso`, !u.flt.some(x => /más de lo que|more than/.test(x)), JSON.stringify(u.flt));
        ok(`${T} PRESUPUESTO: puntual del mes que viene, con su importe y nombre`, u.oneNext.some(x => /(mes que viene|Next month).*Seguro de la casa.*450/.test(x)), JSON.stringify(u.oneNext));
        ok(`${T} PRESUPUESTO: puntual sin nombre → texto genérico, sin inventar`, u.oneThis.some(x => /(gasto puntual|one-off expense planned) \(/.test(x)), JSON.stringify(u.oneThis));
        ok(`${T} PRESUPUESTO: el puntual de este mes va antes que el del siguiente`, /IBI/.test(u.order[0] || '') && /Viaje/.test(u.order[1] || ''), JSON.stringify(u.order));
        ok(`${T} PRESUPUESTO: puntual de 0 no se publica`, !u.oneZero.some(x => /puntual|one-off/.test(x)), JSON.stringify(u.oneZero));
        ok(`${T} PRESUPUESTO: sin moneda, el puntual va sin importe`, u.noCcy.some(x => /(puntual|one-off)[^(]*\.$/.test(x)), JSON.stringify(u.noCcy));
        ok(`${T} PRESUPUESTO: ningún ratio fuera de [0,100] %`, !u.big.some(x => /tasa|rate/i.test(x)), JSON.stringify(u.big));
        ok(`${T} PRESUPUESTO: sin lenguaje de consejo`, ![].concat(u.fixed, u.est, u.inv, u.over, u.oneNext).some(x => /deberías|te conviene|compra|vende|should|recommend/i.test(x)));
        // CONEXIÓN. (1) Invariancia exacta: con y sin presupuesto, en el MISMO estado, los hechos de la
        // cartera son idénticos (repintar no sirve de control: Core y Salud evolucionan entre pintados).
        const inv = JSON.parse(await page.evaluate(BUD + `(function(b){ var S=window.aurixMainBudget, W=_intv21Weights(), strip=function(a){ return JSON.stringify(a.filter(function(x){ return x.kind !== 'plan'; }).map(function(x){ var y=Object.assign({}, x); if (x.kind === 'mover') delete y.freshness; return y; })); };
          window.aurixMainBudget=function(){ return null; }; var x0=_intv21TodayItems(null, [], W);
          window.aurixMainBudget=function(){ return b({ oneoffs:[{a:450,next:true}] }); }; var x1=_intv21TodayItems(null, [], W);
          window.aurixMainBudget=S; return JSON.stringify({ same: strip(x0)===strip(x1), p0: x0.filter(function(x){ return x.kind==='plan'; }).length, p1: x1.filter(function(x){ return x.kind==='plan'; }).length }); })`));
        ok(`${T} PRESUPUESTO: los hechos de la cartera son idénticos con y sin presupuesto`, inv.same && inv.p0 === 0 && inv.p1 === 1, JSON.stringify(inv));
        // (2) En pantalla, dentro de UN pintado: el plan sólo ocupa un hueco libre (máx. 3 hechos, ≤1 del plan).
        const repaint = async () => { await page.evaluate(`switchTab('home')`); await page.waitForTimeout(300); await page.evaluate(`switchTab('intelligence')`); await page.waitForTimeout(900); };
        await page.evaluate(`window.__budSave = window.aurixMainBudget`);
        await page.evaluate(BUD + `(function(b){ window.aurixMainBudget = function(){ return b({ oneoffs:[{a:450,next:true}] }); }; })`); await repaint();
        const h = JSON.parse(await page.evaluate(`JSON.stringify([].slice.call(document.querySelectorAll('.aurix-intcc .intv4-story')).filter(function(e){ return e.getBoundingClientRect().width>0 && e.closest('.intv5-matters'); }).map(function(e){ return e.getAttribute('data-family')||''; }))`));
        await page.evaluate(`window.aurixMainBudget = function(){ return null; }`); await repaint();
        const h0 = JSON.parse(await page.evaluate(`JSON.stringify([].slice.call(document.querySelectorAll('.aurix-intcc [data-family="plan"]')).length)`));
        await page.evaluate(`window.aurixMainBudget = window.__budSave`); await repaint();
        const np = h.filter(f => f !== 'plan').length, pl = h.filter(f => f === 'plan').length;
        ok(`${T} PRESUPUESTO: el plan sólo ocupa un hueco libre (máx. 3 hechos, ≤1 del plan)`, h.length > 0 && pl <= 1 && np + pl <= 3 && (np < 3 ? pl === 1 : pl === 0), JSON.stringify(h));
        ok(`${T} PRESUPUESTO: sin presupuesto, nada del plan en pantalla`, h0 === 0, String(h0));
      }
      // ═══ F3 · FRASE DEL DÍA · RÉCORDS · STABLECOINS · «%» ═══
      if (kind === 'calm' && w === 390) {
        const u = JSON.parse(await page.evaluate(`(function(){
          var orig=_aurixInvestablePerformance, now=_intv21Now(), out={};
          // Índice sintético: N días completos con cierres dados, 4 puntos al día y hoy a medias.
          var mk=function(rs, opt){ opt=opt||{}; var ts=[], vs=[], v=100, d0=new Date(now); d0.setHours(0,0,0,0);
            var day=function(i){ var x=new Date(d0); x.setDate(x.getDate()-rs.length+i); return x.getTime(); };
            ts.push(day(0)-60e3); vs.push(v);   // cierre del día anterior: referencia
            rs.forEach(function(r,i){ var a=v, b=v*(1+r/100);
              for (var k=1;k<=4;k++){ ts.push(day(i)+k*6*36e5-60e3); vs.push(opt.step===i?(k>=2?b:a):a+(b-a)*k/4); }
              v=b; });
            ts.push(now-60e3); vs.push(v*1.2); return { valid:true, index:{ timestamps:ts, values:vs } }; };
          var run=function(rs,opt,fn){ _intv23DaysMemo=null; _aurixInvestablePerformance=function(){ return mk(rs,opt); }; try { return fn(); } finally { _aurixInvestablePerformance=orig; _intv23DaysMemo=null; } };
          var R=function(){ var r=_intv23Records(); return r?r.items.map(function(i){return i.id+'='+i.value;}):null; };
          var flat14=[0.3,-0.2,0.4,-0.5,0.2,0.6,-0.3,0.1,0.5,-0.4,0.3,-0.2,0.4,-0.1];
          out.days=run(flat14,null,function(){ var d=_intv23Days(); return d?d.days.length:null; });
          out.rec=run(flat14,null,R);
          out.recShort=run([0.3,0.2,0.1,0.4,0.2,0.1],null,R);
          out.step=run([0.3,0.2,0.1,9,0.2,0.1,0.4,0.2],{step:3},R);
          out.tie=run([0.3,1.2,0.1,1.2,-0.2,0.1,0.4,-0.2],null,R);
          out.run=run([0.3,0.2,0,0,0.4,-0.1,0.2,0.3],null,R);
          var it=function(v){ return v; };
          out.calm=run(flat14,null,function(){ var x=_intv23Daily(it(0.05)); return x&&x.kind; });
          out.norm=run(flat14,null,function(){ var x=_intv23Daily(it(-0.31)); return x&&[x.kind,x.title,x.sub]; });
          out.busy=run(flat14,null,function(){ var x=_intv23Daily(it(2.09)); return x&&x.kind; });
          out.d13=run(flat14.slice(1),null,function(){ return _intv23Daily(it(1)); });
          out.floor=run(flat14.map(function(){return 0.01;}),null,function(){ return _intv23Daily(it(1)); });
          out.noItem=run(flat14,null,function(){ return _intv23Daily(NaN); });
          out.stepDaily=run(flat14.slice(0,8).concat([9],flat14.slice(8)),{step:8},function(){ return _intv23Daily(it(1)); });
          // Stablecoins: lista cerrada por coinId, banda de paridad y nunca por ticker.
          var W=function(rows){ var tot=rows.reduce(function(t,r){return t+r.usd;},0); return { total:tot, rows:rows.map(function(r){ return { type:r.type, usd:r.usd, w:r.usd/tot, name:r.t, a:{ coinId:r.c, qty:r.q, ticker:r.t } }; }) }; };
          out.sc=_intv23Stablecoins(W([{type:'crypto',usd:4400,c:'usd-coin',q:4400,t:'USDC'},{type:'crypto',usd:95600,c:'bitcoin',q:1,t:'BTC'}]));
          out.scDepeg=_intv23Stablecoins(W([{type:'crypto',usd:4400,c:'usd-coin',q:5000,t:'USDC'},{type:'crypto',usd:95600,c:'bitcoin',q:1,t:'BTC'}]));
          out.scTicker=_intv23Stablecoins(W([{type:'crypto',usd:4400,c:'',q:4400,t:'USDC'},{type:'crypto',usd:95600,c:'bitcoin',q:1,t:'BTC'}]));
          return JSON.stringify(out); })()`));
        ok(`${T} F3 días completos: hoy (a medias) no entra`, u.days === 14, JSON.stringify(u.days));
        // RE-DECIDIDO (v951): «Tu peor día» es el espejo del mejor; la mayor caída de esta serie dura UN
        // día (es el peor día) y por eso no se repite.
        ok(`${T} F3 récords: mejor y peor día de la serie flow-neutral; una racha de 2 no es récord`, JSON.stringify(u.rec) === JSON.stringify(lng === 'en' ? ['best_day=+0.60%', 'worst_day=−0.50%'] : ['best_day=+0,60\u202f%', 'worst_day=−0,50\u202f%']), JSON.stringify(u.rec));
        ok(`${T} F3 récords: con menos de 7 días no hay franja`, u.recShort === null, JSON.stringify(u.recShort));
        ok(`${T} F3 récords: un escalón en UN intervalo (capital no registrado) no es mejor día`, !(u.step || []).some(x => /^best_day/.test(x)), JSON.stringify(u.step));
        ok(`${T} F3 récords: empate al redondeo → no se afirma un mejor día`, !(u.tie || []).some(x => /^best_day/.test(x)), JSON.stringify(u.tie));
        ok(`${T} F3 racha: un día sin cotización ni suma ni rompe`, (u.run || []).indexOf(lng === 'en' ? 'best_run=3 days up' : 'best_run=3 días al alza') !== -1, JSON.stringify(u.run));
        ok(`${T} F3 tu normal: tranquilo / normal / movido frente a la mediana propia`, u.calm === 'calm' && u.norm && u.norm[0] === 'normal' && u.busy === 'busy', JSON.stringify([u.calm, u.norm, u.busy]));
        ok(`${T} F3 frase: corta, sin repetir la cifra de 24 h, con su día típico y sin consejo`, u.norm && u.norm[1].length <= 60 && !/%/.test(u.norm[1]) && /24 h/.test(u.norm[1]) && /±0[,.]30/.test(u.norm[2]) && /14 (días|days)/.test(u.norm[2]) && !/deberías|conviene|should|recommend/i.test(u.norm.join(' ')), JSON.stringify(u.norm));
        ok(`${T} F3 frase: sin 14 días, sin base, sin cifra o con un día no comprobable → no hay frase`, u.d13 === null && u.floor === null && u.noItem === null && u.stepDaily === null, JSON.stringify([u.d13, u.floor, u.noItem, u.stepDaily]));
        ok(`${T} F3 stablecoins: línea propia «dentro de Cripto»`, u.sc && /USDC/.test(u.sc.label) && /4[,.]4/.test(u.sc.label) && /Cripto|Crypto/.test(u.sc.label), JSON.stringify(u.sc));
        ok(`${T} F3 stablecoins: con depeg o sin coinId no se publica`, u.scDepeg === null && u.scTicker === null, JSON.stringify([u.scDepeg, u.scTicker]));
      }
      {
        // En la app, cada tick de precios pasa por `_aurixIntelScheduleRefresh`; aquí los precios están
        // cortados, así que se simula UN tick para que la regla de repintado por récords actúe.
        await page.evaluate(`_aurixIntelScheduleRefresh()`); await page.waitForTimeout(900);
        const d = JSON.parse(await page.evaluate(`(function(){
          var vis=function(e){ if(!e) return false; var r=e.getBoundingClientRect(); return r.width>0 && r.height>0 && getComputedStyle(e).display!=='none'; };
          var heroSel = innerWidth <= 640 ? '.intcc-m-hero' : '.aurix-intcc > .intcc-hero';
          var hero=[].slice.call(document.querySelectorAll(heroSel)).filter(vis)[0]||null;
          var title=hero && hero.querySelector('.intcc-m-hero-title, .intcc-hero-title');
          var orb=hero && hero.querySelector('.intcc-m-orb .intcc-orb');
          var rec=document.querySelector('.aurix-intcc > .intv23-rec'), R=null; try { R=_intv23Records(); } catch(_){}
          var hoy=document.querySelector('.intv5-matters'); var scr=document.querySelector('.aurix-intcc');
          return JSON.stringify({ st: hero && hero.getAttribute('data-intel-state'), daily: hero && hero.getAttribute('data-daily'), title: title && title.textContent.trim(),
            tR: title && title.getBoundingClientRect().right, oL: orb && orb.getBoundingClientRect().left,
            rec: rec ? [].slice.call(rec.querySelectorAll('.intv23-rec-item')).map(function(li){ return li.getAttribute('data-rec-id')+'='+li.querySelector('.intv23-rec-val').textContent.trim(); }) : null,
            recModel: R ? R.items.map(function(i){ return i.id+'='+i.value; }) : null,
            hoyRet: !!(hoy && /(últimas 24 h|last 24 h)/i.test(hoy.textContent)),
            stable: !!document.querySelector('.intv23-drv-stable'),
            sigNow: (function(){ try { _intv23DaysMemo=null; return _intv23Sig(); } catch(e){ return 'ERR'; } })(), sigDom: (document.querySelector('.aurix-intcc')||{getAttribute:function(){return null;}}).getAttribute('data-f3-sig'),
            dbg: (function(){ try { var D=_intv23Days(); var it=(_intv21TodayItems(_aurixIntelligenceCore({}), [], _intv21Weights())||[]).filter(function(x){return x.factId==='ret_24h';})[0]||null;
              var p=_aurixInvestablePerformance('30d'); var ab=D?D.days.map(function(x){return Math.abs(x.r);}).sort(function(a,b){return a-b;}):[]; var hoyT=(document.querySelector('.intv5-matters')||{}).textContent||''; return { typ: ab[ab.length>>1], hoy: hoyT.replace(/\s+/g,' ').slice(0,200), d1: _intv23Daily(it?it.value:0.1711), days: D?D.days.length:null, unv: D?D.days.filter(function(x){return x.unverified;}).length:null, ret: it?it.value:null, valid: p.valid, why: p.fallbackReason, n: p.index?p.index.timestamps.length:0 }; } catch(e){ return String(e); } })(),
            text: scr ? scr.innerText : '' }); })()`));
        if (process.env.F3_INFO) console.log(`${T} F3 info`, JSON.stringify({ st: d.st, daily: d.daily, title: d.title, rec: d.rec, stable: d.stable }));
        ok(`${T} F3 la firma pintada coincide con la actual (sin repintados perpetuos)`, d.sigNow === d.sigDom, JSON.stringify([d.sigDom, d.sigNow]));
        ok(`${T} F3 récords: la franja publica exactamente lo que calcula su owner`, JSON.stringify(d.rec) === JSON.stringify(d.recModel), JSON.stringify([d.rec, d.recModel]));
        if (d.daily) ok(`${T} F3 frase del día: sólo con la rentabilidad 24 h publicada en «Hoy» (la cifra vive allí)`, d.hoyRet && !/%/.test(d.title || ''), JSON.stringify({ title: d.title, hoyRet: d.hoyRet }));
        if (d.daily && w <= 640) ok(`${T} F3 frase del día: deja aire a la esfera (≥ 18 px)`, d.oL - d.tR >= 18, JSON.stringify([d.tR, d.oL]));
        ok(`${T} F3 «%»: ${lng === 'en' ? 'sin espacio en inglés' : 'espacio fino en español'}`, lng === 'en' ? !/\d[  ]%/.test(d.text) : !/\d%/.test(d.text), (d.text.match(lng === 'en' ? /.{0,24}\d[  ]%.{0,8}/ : /.{0,24}\d%.{0,8}/) || [''])[0]);
      }
      // F3 · la regla de repintado por récords no puede entrar en bucle: en reposo, cero repintados.
      { const rp = await page.evaluate(`new Promise(function(res){ var ph=document.getElementById('tabPlaceholder'); var n=0; var mo=new MutationObserver(function(ms){ ms.forEach(function(m){ if ([].some.call(m.addedNodes, function(x){ return x.nodeType===1 && x.classList && x.classList.contains('aurix-intelligence-screen'); })) n++; }); }); mo.observe(ph,{childList:true}); setTimeout(function(){ mo.disconnect(); res(n); }, 4000); })`);
        ok(`${T} F3 en reposo no se repinta Intelligence (sin bucle por récords)`, rp === 0, String(rp)); }
      // F3 · un descubrimiento que ya tituló dos días anteriores cede la cabecera a la frase del día
      // (si la hay) y Descubrimientos lo vuelve a publicar: cambia de sitio, no desaparece.
      if (kind === 'real' && (w === 390 || w === 1440)) {
        const R = JSON.parse(await page.evaluate(`(function(){
          var st=_intv21Read(), id=Object.keys(st.discSeen||{})[0]; if(!id) return JSON.stringify({ none:true });
          var d=new Date(_intv21Now()); var k=function(n){ var x=new Date(d); x.setDate(x.getDate()-n); return _intv23DayKey(x.getTime()); };
          var o={}; o[id]=[k(2),k(1)]; _intv21Write({ discSeen:o });
          var ph=document.getElementById('tabPlaceholder'); ph.innerHTML=renderIntelligenceTab(); if (typeof _initIntelligenceCommandCenter==='function') _initIntelligenceCommandCenter();
          var hero=document.querySelector(innerWidth<=640?'.intcc-m-hero':'.aurix-intcc > .intcc-hero');
          return JSON.stringify({ id:id, st:hero&&hero.getAttribute('data-intel-state'), daily:hero&&hero.getAttribute('data-daily'),
            disc: !!document.querySelector('.intv9-disc, .intv4-discovery'), drv: !!document.querySelector('.intcc-drivers [data-factor="dependency"], .intcc-drivers .intcc-drv-row'), title:(hero.querySelector('.intcc-m-hero-title, .intcc-hero-title')||{}).textContent }); })()`));
        if (!R.none) ok(`${T} F3 descubrimiento visto 2 días: cede la cabecera y sigue publicado (Descubrimientos, o Factores si es su misma raíz)`, (R.daily ? (R.st === 'daily' && (R.disc || R.drv)) : R.st === 'discovery'), JSON.stringify(R));
        else console.log(`${T} F3 info: sin descubrimiento en el titular`);
      }
      if (process.env.SHOTS_ALL) await page.screenshot({ path: join(OUT, `${E}-${kind}-${lng}-${w}.png`), fullPage: true });
      await ctx.close();
    }
  }
  await browser.close();
}
if (BASE) { await writeFile(BASE, JSON.stringify(baseline, null, 1)); console.log('baseline → ' + BASE); process.exit(0); }
server.close();
console.log(`\n${pass}/${pass + fails.length}`);
if (fails.length) { console.log('\nRESULT: NO-GO'); process.exit(1); }
console.log('RESULT: GO');
process.exit(0);
