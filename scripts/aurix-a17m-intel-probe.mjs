#!/usr/bin/env node
/**
 * AURIX 17M · CIERRE — sonda de P02, P03, P04 y P06 en navegador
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

// ───────────────────────── 17M · cierre: P02, P03, P04, P06 ─────────────────────────
// Persona sintética, sesión simulada, red de precios cortada; las equivalencias usan precios públicos fijados.
const SHOTS = process.env.SHOTDIR || join(ROOT, 'docs', 'a17m-intel');
mkdirSync(SHOTS, { recursive: true });
const ENGINES = (process.env.ENGINES || 'chromium,webkit').split(',');
const log = (s) => fs.appendFileSync(`${SHOTS}/resultado.txt`, s + '\n');
const PX = `_intv10Px = { at: Date.now(), loading: false, failed: false, px: { gold: 2600, btc: 95000, spy: 600 } };`;
const REPAINT = `(function(){ switchTab('dashboard'); switchTab('intelligence'); return true; })()`;
const UNITS = `(function(){ var c=document.querySelector('.intv10-units'); if(!c) return null;
  var aria=[].slice.call(c.querySelectorAll('[aria-label],[title]')).map(function(e){ return (e.getAttribute('aria-label')||'')+(e.getAttribute('title')||''); }).join(' ');
  return { big: [].slice.call(c.querySelectorAll('.intv10-big')).map(function(e){ return e.textContent; }), sub: [].slice.call(c.querySelectorAll('.intv10-sub')).map(function(e){ return e.textContent; }),
    lead: (c.querySelector('.intv10-lead')||{}).textContent, aria: aria }; })()`;
const FREE = `(function(){ var fe=Object.create(null); _AURIX_ENT_CANON.forEach(function(k){ fe[k]=false; });
  _aurixEnt=Object.assign({}, _aurixEnt, { plan:'free', status:'none', features: fe }); _aurixEntApplyToUi(fe); return true; })()`;

for (const eng of ENGINES) {
  const browser = await PWm[eng].launch({ headless: true });
  for (const lng of ['es', 'en']) {
    const tag = `${eng} ${lng}`;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.route(/coingecko|finnhub|yahoo|stooq|frankfurter|exchangerate|binance|alphavantage|twelvedata|prices|snapshot/i, r => r.abort());
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    const P = persona('real');
    await boot(page, P, lng);
    await page.evaluate(SESSION(P, 'uA', { delay: 0 }));
    await page.evaluate(`(function(){ assets.forEach(function(a){ _aurixQuoteFreshAt[String(a.id)] = Date.now(); }); _aurixCapitalFlowsIncomplete = false; _aurixHydrateAssetMemory(); ${PX} switchTab('intelligence'); })()`);
    await page.waitForTimeout(3000);
    await page.evaluate(PX + REPAINT); await page.waitForTimeout(800);

    // ── P02 · equivalencias con «Ocultar importes» ──
    const u0 = await page.evaluate(UNITS);
    ok(`${tag} · P02 · sin ocultar, la card de equivalencias publica cifras (oro, BTC, participaciones)`, !!u0 && u0.big.length === 3 && u0.big.every(b => /\d/.test(b)), JSON.stringify(u0));
    await page.evaluate(`aurixTogglePrivate()`); await page.waitForTimeout(500);
    const u1 = await page.evaluate(UNITS);
    const noDigits = (u) => !!u && u.big.every(b => !/\d/.test(b)) && !/\d/.test(u.lead || '') && !/\d/.test(u.aria || '') && !/\d/.test((u.sub[0] || ''));
    ok(`${tag} · P02 · al ocultar SIN recargar: onzas, gramos, bitcoin y participaciones enmascarados (texto y lector)`, noDigits(u1), JSON.stringify(u1));
    ok(`${tag} · P02 · el precio PÚBLICO del bitcoin y del S&P sigue visible (no es un dato personal)`, !!u1 && /\d/.test(u1.sub[1] || '') && /\d/.test(u1.sub[2] || ''), JSON.stringify(u1 && u1.sub));
    await page.evaluate(`document.querySelector('.intv10-units').scrollIntoView({ block: 'center' })`); await page.waitForTimeout(200);
    await page.locator('.intv10-units').screenshot({ path: `${SHOTS}/${eng}_${lng}_p02_oculto.png` }).catch(() => {});
    await page.evaluate(`aurixTogglePrivate()`); await page.waitForTimeout(300); await page.evaluate(`aurixTogglePrivate()`); await page.waitForTimeout(400);
    ok(`${tag} · P02 · revelar y volver a ocultar sin recargar: vuelve a enmascarar al momento`, noDigits(await page.evaluate(UNITS)));
    await page.evaluate(PX + REPAINT); await page.waitForTimeout(600);
    ok(`${tag} · P02 · tras repintar (cambio de pestaña) sigue enmascarado`, noDigits(await page.evaluate(UNITS)));
    await page.evaluate(`aurixTogglePrivate()`); await page.waitForTimeout(300);

    // ── P02 · Premium → Free con una respuesta personalizada abierta; atrás ──
    const opened = await page.evaluate(`(function(){ var b=document.querySelector('.intcc-explore .intcc-x-q'); if(!b) return null; b.click(); return b.id; })()`);
    await page.waitForTimeout(600);
    const ansP = await page.evaluate(`(function(){ var c=document.querySelector('.intcc-explore'); var o=c && c.querySelector('.intcc-x-a, .intcc-x-open, [data-x-open], .intcc-x-ans'); return { txt: c ? c.textContent.replace(/\\s+/g,' ').slice(0,400) : null, open: !!o, expanded: !!document.querySelector('.intcc-x-q[aria-expanded="true"]') }; })()`);
    ok(`${tag} · P02 · Premium: se abre una respuesta personalizada de Explora`, !!opened && ansP.expanded, JSON.stringify(ansP));
    await page.evaluate(FREE); await page.waitForTimeout(900);
    const ansF = await page.evaluate(`(function(){ var root=document.querySelector('.aurix-intcc') || document.getElementById('intelligenceSection') || document.body;
      var aria=[].slice.call(root.querySelectorAll('[aria-label]')).map(function(e){ return e.getAttribute('aria-label'); }).join(' | ');
      return { expanded: !!document.querySelector('.intcc-x-q[aria-expanded="true"]'), explore: !!document.querySelector('.intcc-explore .intcc-x-q'), premium: hasAurixPremiumAccess(), aria: aria.slice(0,600), hasAnswer: ${JSON.stringify(ansP.txt || '')}.length > 0 && root.textContent.indexOf(${JSON.stringify((ansP.txt || '').slice(-120))}) >= 0 }; })()`);
    ok(`${tag} · P02 · Premium → Free con la respuesta abierta: desaparece (texto y árbol accesible)`, !ansF.premium && !ansF.expanded && !ansF.hasAnswer, JSON.stringify(ansF));
    await page.evaluate(`history.pushState({}, '', location.href)`); await page.goBack().catch(() => {}); await page.waitForTimeout(500);
    await page.evaluate(REPAINT); await page.waitForTimeout(600);
    const ansB = await page.evaluate(`({ expanded: !!document.querySelector('.intcc-x-q[aria-expanded="true"]') })`);
    ok(`${tag} · P02 · tras ir atrás, la respuesta personalizada no vuelve`, !ansB.expanded, JSON.stringify(ansB));
    await page.screenshot({ path: `${SHOTS}/${eng}_${lng}_p02_free_tras_bajar.png` });
    log(`${tag} P02 ${JSON.stringify({ u0, u1, ansP, ansF })}`);
    if (errs.length) ok(`${tag} · sin errores de página`, false, errs.join(' | '));
    await ctx.close();
  }

  // ── P03 · ventana incompleta (4 → 29, cuatro observaciones), completa y un solo dato ──
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.route(/coingecko|finnhub|yahoo|stooq|frankfurter|exchangerate|binance|alphavantage|twelvedata|prices|snapshot/i, r => r.abort());
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    const P = persona('real');
    await boot(page, P, 'es');
    await page.evaluate(SESSION(P, 'uA', { delay: 0 }));
    await page.evaluate(`(function(){ assets.forEach(function(a){ _aurixQuoteFreshAt[String(a.id)] = Date.now(); }); _aurixCapitalFlowsIncomplete = false; _aurixHydrateAssetMemory(); switchTab('intelligence'); })()`);
    await page.waitForTimeout(3000);
    const SERIES = (kind) => `(function(){ var orig=window.__origPerf || (window.__origPerf=_aurixInvestablePerformance); var now=_intv21Now(); var D=864e5; var ts, vs;
      ${kind === 'partial' ? "var s=new Date(now-25*D); s.setHours(9,0,0,0); ts=[s.getTime(), s.getTime()+8*D, s.getTime()+17*D, now-60e3]; vs=[100,101.2,99.4,102.1];" : ''}
      ${kind === 'full' ? "ts=[]; vs=[]; for (var i=0;i<=30;i++){ ts.push(now-30*D+i*D-60e3); vs.push(100+Math.sin(i/3)*2+i*0.05); }" : ''}
      // Un solo dato: también la serie de valor (snapshots) se queda en una observación, como en una cuenta nueva.
      window.__ees = window.__ees || _aurixEligibleInvestableSeries;
      ${kind === 'one' ? "ts=[now-60e3]; vs=[100]; _aurixEligibleInvestableSeries=function(){ var e=window.__ees.apply(this, arguments); return Object.assign({}, e, { series: ((e && e.series) || []).slice(-1) }); };" : "_aurixEligibleInvestableSeries = window.__ees;"}
      _aurixInvestablePerformance=function(r){ if (r!=='30d') return orig.apply(this, arguments);
        var ok2 = ts.length >= 2; var cov = ok2 && (now - ts[0]) >= 29*D;
        return ok2 ? { valid:true, coversNominal: cov, startAt: ts[0], endAt: ts[ts.length-1], returnPct: (vs[vs.length-1]/vs[0]-1)*100, index:{ basis:'flow_neutral_index', timestamps: ts, values: vs } }
                   : { valid:false, fallbackReason:'insufficient_history' }; };
      // La Evolución lee la MEMORIA POR POSICIÓN: se reescriben sus filas con las mismas fechas (valores de una fila real).
      var tpl = window.__tplRows || (window.__tplRows = _aurixAssetMemory.rows.slice());
      _aurixAssetMemory.rows = ts.map(function(x, i){ var r = tpl[Math.min(i, tpl.length - 1)]; return Object.assign({}, r, { ts: x }); });
      _intv23DaysMemo=null; _intv22EvoMemo=null; _intv22ExploreMemo=null; _intv22AvailMemo=null; switchTab('dashboard'); switchTab('intelligence'); return ts.length; })()`;
    const EVO = `(function(){ var e=document.querySelector('.intv21-evo'); if(!e) return null; var b=e.querySelector('[data-win="30d"], .intv21-win[data-win="30d"]');
      return { metric: e.getAttribute('data-metric'), win: e.getAttribute('data-win'), head: (e.querySelector('.intv22-head')||{}).textContent, cov: (e.querySelector('.intv17-cov')||{}).textContent, txt: e.textContent.replace(/\\s+/g,' ').slice(0,500) }; })()`;
    const pick30 = `(function(){ var b=[].slice.call(document.querySelectorAll('.intv21-evo [data-win]')).filter(function(x){ return x.getAttribute('data-win')==='30d' && x.tagName==='BUTTON'; })[0]; if (b) b.click(); return !!b; })()`;
    for (const kind of ['one', 'partial', 'full']) {
      await page.evaluate(SERIES(kind)); await page.waitForTimeout(700);
      await page.evaluate(pick30); await page.waitForTimeout(500);
      const e = await page.evaluate(EVO);
      log(`chromium P03 ${kind} ${JSON.stringify(e)}`);
      // La serie empezaba «el día 4 del mes en curso»: el 2 de enero caía en el futuro. Ahora empieza hace 25 días
      // (menos de 29 ⇒ ventana parcial) y se comprueba la forma de la etiqueta, no una fecha fija.
      if (kind === 'partial') ok(`${eng} · P03 · serie de 25 días con 4 observaciones: «Desde el D mmm» y «Del D mmm al D mmm · 4 observaciones», nunca «En 30 días»`,
        !!e && /Desde el \d{1,2} \S{3}/.test(e.txt) && /Del \d{1,2} \S{3}( \d{4})? al \d{1,2} \S{3}( \d{4})? · 4 observaciones/.test(e.cov || '') && !/En 30 días/.test(e.txt), JSON.stringify(e));
      if (kind === 'full') ok(`${eng} · P03 · ventana completa: «En 30 días» y cobertura de 31 observaciones`, !!e && /En 30 días/.test(e.txt) && /· 31 observaciones/.test(e.cov || '') && !/Desde el/.test(e.txt), JSON.stringify(e));
      if (kind === 'one') ok(`${eng} · P03 · un solo dato: sin ventana afirmada ni rentabilidad del periodo`, !e || (!/En 30 días/.test(e.txt) && !/Desde el/.test(e.txt)), JSON.stringify(e));
      await page.locator('.intv21-evo').first().screenshot({ path: `${SHOTS}/${eng}_p03_${kind}.png` }).catch(() => {});
    }
    // Mismas fechas y base: el informe del Panel (`aurixBuildReport('month')`) y la Evolución de Intelligence leen la
    // MISMA serie (`_aurixInvestablePerformance('30d')`, sin inmuebles): mismo inicio, mismo fin.
    await page.evaluate(SERIES('partial')); await page.waitForTimeout(500);
    const same = await page.evaluate(`(function(){ var p=_aurixInvestablePerformance('30d'); var r=aurixBuildReport('month'); return { perf: [p.startAt, p.endAt], report: [r.startAt, r.endAt] }; })()`);
    ok(`${eng} · P03 · Panel (informe del mes) e Intelligence: mismas fechas de inicio y fin, misma base`, same.perf[0] === same.report[0] && same.perf[1] === same.report[1], JSON.stringify(same));
    await page.evaluate(`(function(){ _aurixInvestablePerformance = window.__origPerf; _aurixAssetMemory.rows = window.__tplRows; _aurixEligibleInvestableSeries = window.__ees; switchTab('dashboard'); switchTab('intelligence'); return true; })()`);

    // ── P04 · reparto concentrado con cero avisos, y el caso inverso ──
    const P04 = `(function(){ switchTab('dashboard'); try { renderAurixSignal(); } catch(_){} var m=document.getElementById('aurixSignalMsg'); var w=document.getElementById('aurixSignalWhy');
      switchTab('intelligence'); var h=document.querySelector('.intcc-hero'); var hc=h ? h.querySelector('.intcc-hero-title, .intcc-now-title, h2') : null;
      var sub=h ? h.querySelector('.intcc-hero-sub, .intcc-now-sub, .intv12-see-changes') : null;
      return { chip: m && m.textContent, why: w && w.textContent, title: m && m.title, pending: h && h.getAttribute('data-review-pending'), state: h && h.getAttribute('data-state'),
        hero: hc ? hc.textContent.trim() : null, sub: sub ? sub.textContent.trim() : null, heroAll: h ? h.innerText.replace(/\\s+/g,' ').slice(0,400) : null }; })()`;
    await page.evaluate(`(function(){ window.__fr=_intv4FindingRows; _intv4FindingRows=function(){ return []; }; return true; })()`);
    const a = await page.evaluate(P04);
    await page.evaluate(`(function(){ _intv4FindingRows=window.__fr; return true; })()`);
    // Caso inverso: reparto poco concentrado CON dos avisos pendientes. La persona sintética no genera hallazgos,
    // así que se inyectan dos filas de aviso (sólo en la sonda) y una Salud de banda alta: se mide que cada mensaje
    // se mueve con SU dimensión y no con la otra.
    await page.evaluate(`(function(){ window.__hs=_intccHealthScore; _intccHealthScore=function(){ var r=window.__hs.apply(this, arguments); return Object.assign({}, r, { band:'weight_spread', label: t('intel_h_v_balanced'), positions: 14, effectiveN: 9.1 }); };
      _intv4FindingRows=function(){ return [{ fd:{ semanticKey:'probe:a', findingId:'probe-a' }, f:null, txt:'Aviso de prueba A', reviewed:false }, { fd:{ semanticKey:'probe:b', findingId:'probe-b' }, f:null, txt:'Aviso de prueba B', reviewed:false }]; }; return true; })()`);
    const b = await page.evaluate(P04);
    await page.screenshot({ path: `${SHOTS}/${eng}_p04_inverso.png` });
    await page.evaluate(`(function(){ _intccHealthScore=window.__hs; _intv4FindingRows=window.__fr; return true; })()`);
    log(`${eng} P04 ${JSON.stringify({ a, b })}`);
    ok(`${eng} · P04 · reparto concentrado y CERO avisos: el chip dice sólo la concentración y nada afirma «todo revisado»`,
      a.chip === 'Concentración alta' && a.pending === '0' && !/revisad|pendiente/i.test(a.heroAll || '') && !/cambio|aviso|revis/i.test(a.chip + (a.why || '')), JSON.stringify(a));
    // Marketing 31-12 · con «Concentración alta» el porqué es la MISMA frase que la Salud de Intelligence (nunca
    // «pesan como unas N iguales», que se leía como reparto amplio al lado de «alta»).
    const whyTxt = String(a.why || '').replace(/^ · /, '');
    ok(`${eng} · P04 · el chip con «Concentración alta» explica su dato con la frase de Salud, en título y lector`, /^Tus inversiones dependen mucho de/.test(whyTxt) && /de lo invertido/.test(whyTxt) && !/iguales/.test(whyTxt)
      && (a.heroAll || '').indexOf(whyTxt.slice(0, 60)) >= 0 && (a.title || '').indexOf(a.chip) === 0, JSON.stringify(a));
    ok(`${eng} · P04 · caso inverso (banda alta con una inversión ≥ 25 %, CON avisos): el chip cambia solo y los avisos siguen en su sitio`,
      b.chip === 'Concentración alta' && Number(b.pending) > 0 && !/concentr/i.test(b.sub || ''), JSON.stringify(b));

    // ── P06 · peso, contribución y variación separados; liquidez sin cambio fechado ──
    await page.evaluate(REPAINT); await page.waitForTimeout(700);
    const p6 = await page.evaluate(`(function(){ var t=document.body.textContent.replace(/\\s+/g,' ');
      var mv=document.querySelector('.intv21-movers'); var att=_intv21Attribution();
      return { weight: (t.match(/Peso actual: [^.]+\\./)||[])[0] || null, period: mv ? (mv.querySelector('.intv21-mv-period')||{}).textContent : null,
        range: mv && mv.getAttribute('data-range'), attRows: att ? att.rows.map(function(r){ var a=assets.find(function(x){ return String(x.id)===r.id; }); return [r.name, a && a.type, +r.c.toFixed(3)]; }) : null }; })()`);
    log(`${eng} P06 ${JSON.stringify(p6)}`);
    ok(`${eng} · P06 · «Peso actual: X % de tu cartera» (peso) y «… · contribución al resultado» (contribución) con su periodo`,
      !!p6.weight && /de tu cartera/.test(p6.weight) && (!p6.period || /contribución al resultado/.test(p6.period)), JSON.stringify(p6));
    ok(`${eng} · P06 · la liquidez nunca entra en la atribución de rentabilidad`, !p6.attRows || p6.attRows.every(r => r[1] !== 'cash'), JSON.stringify(p6.attRows));
    const p6b = await page.evaluate(`(function(){ var c=assets.find(function(a){ return a.type==='cash'; }); if(!c) return 'NO-CASH'; var before=JSON.stringify((_intv21Attribution()||{rows:[]}).rows.map(function(r){ return r.id+':'+r.c.toFixed(4); }));
      ['qty','amount','balance'].forEach(function(f){ if (typeof c[f]==='number') c[f]=c[f]*1.5; }); var after=_intv21Attribution();
      return { before: before, after: after ? JSON.stringify(after.rows.map(function(r){ return r.id+':'+r.c.toFixed(4); })) : null, cashIn: !!(after && after.rows.some(function(r){ return r.id===String(c.id); })) }; })()`);
    log(`${eng} P06 liquidez ${JSON.stringify(p6b)}`);
    ok(`${eng} · P06 · subir la liquidez SIN movimiento fechado no se atribuye a la rentabilidad (ni fila de liquidez ni filas alteradas)`,
      p6b !== 'NO-CASH' && !p6b.cashIn && (p6b.after === null || p6b.after === p6b.before), JSON.stringify(p6b));
    if (errs.length) ok(`${eng} · P03–P06 sin errores de página`, false, errs.join(' | '));
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(`\nRESULT: ${fails.length ? 'FAIL' : 'GO'} — ${pass} passed, ${fails.length} failed · evidencia en ${SHOTS}`);
process.exit(fails.length ? 1 : 0);
