#!/usr/bin/env node
// A17M · Lote 1 — sonda de rendimiento del ARRANQUE y de MERCADO, con fixtures (nada de producción).
// Sesión Premium SIMULADA en local (mismo patrón que aurix-cold-load-probe), Supabase con retraso fijo y
// las tres rutas de precios servidas por fixtures deterministas: /api/prices/snapshot, /history-yahoo y
// /history (cripto). Cada condición se repite N veces en un contexto nuevo y se dan p50, p75 y peor caso.
//
//   node scripts/aurix-a17m-perf-probe.mjs [--n=20] [--w=390] [--only=boot,mkt-cold,…] [--json=out.json]
//
// Condiciones:
//   boot-cold    arranque sin caché local        → t hasta el primer Panel útil (saldo visible, sin splash)
//   boot-warm    arranque con caché local         → ídem
//   panel-profile  (cierre §3) arranque en frío perfilado por separado: primera cifra útil del Panel, primera
//                serie válida PINTADA en la curva del Panel, tareas largas hasta entonces, e interacción (pulsar
//                Mercado: duración del evento y tiempo hasta pintarlo). --trace=<fichero> guarda una traza de
//                Chrome de la primera repetición. Sólo mide: no toca el arranque.
//   mkt-cold     Mercado por primera vez, sin series persistidas
//   mkt-persist  Mercado en una sesión nueva CON las series persistidas de la anterior
//   mkt-return   Mercado → Panel → Mercado en la misma sesión (serie ya en memoria)
//   mkt-slow     como mkt-cold, con el histórico a 900 ms (red limitada)
//   mkt-todo     pestaña «Todo» por primera vez (lista larga) · mkt-todo-slow, ídem con red limitada
// Medidas de Mercado (ms desde switchTab('market')): primera fila, primera serie real, todas las filas
// VISIBLES resueltas (serie real o estado final declarado; «Cargando histórico» NO cuenta), celdas con la línea gris de relleno a los
// 300 ms y al final, y peticiones de histórico.
const ROOT = process.env.ROOT || new URL('..', import.meta.url).pathname.replace(/\/$/, '');
process.env.ROOT = ROOT;
const { serve, chromium, webkit, PORTFOLIO } = await import(ROOT + '/scripts/_ffn-lib.mjs');
import { writeFileSync } from 'node:fs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const N = +arg('n', 20), W = +arg('w', 390), H = W < 800 ? 844 : 900;
const ONLY = arg('only', 'boot-cold,boot-warm,mkt-cold,mkt-persist,mkt-return,mkt-slow,mkt-todo,mkt-todo-slow').split(',');
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
// --histdays=N: historia del Panel de N días (puntos { ts, value } diarios), para que exista una curva válida.
const HIST_DAYS = +arg('histdays', 0);
// …y sus capturas de servidor (`portfolio_snapshots`): diarias, más una cada 30 min en las últimas 24 h (24H es
// el rango por defecto de la curva).
const SNAPS = HIST_DAYS ? [...Array.from({ length: HIST_DAYS }, (_, i) => Date.now() - (HIST_DAYS - i) * 86400e3), ...Array.from({ length: 48 }, (_, i) => Date.now() - (48 - i) * 1800e3)]
  .map((t, i) => ({ ts: new Date(t).toISOString(), total_value_usd: +(30000 + 30 * i + 250 * Math.sin(i / 4)).toFixed(2), real_estate: 0, category_values: {}, source: 'cron', confidence: 1, market_state: 'open', price_staleness: 0 })) : [];
const HISTORY = Array.from({ length: HIST_DAYS }, (_, i) => ({ ts: Date.now() - (HIST_DAYS - i) * 86400e3, value: +(30000 + 40 * i + 300 * Math.sin(i / 3)).toFixed(2) }));
const HIST_MS = +arg('hist', 150), SNAP_MS = +arg('snap', 120), DB_MS = +arg('db', 300);

// ── fixtures deterministas ────────────────────────────────────────────────────
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0); };
const NOW = Date.now();
function series(sym, n, stepMs) {
  const h = hash(sym), base = 20 + (h % 400), out = [];
  for (let i = 0; i < n; i++) out.push({ time: NOW - (n - 1 - i) * stepMs, close: +(base * (1 + 0.02 * Math.sin(i / 6 + (h % 7)) + ((h % 3) - 1) * 0.0004 * i)).toFixed(4) });
  return out;
}
const RANGE = { '24h': [48, 5 * 60e3], '7d': [84, 2 * 3600e3], '30d': [30, 86400e3], '1y': [52, 7 * 86400e3], all: [60, 30 * 86400e3] };
const J = (r, body, st) => r.fulfill({ status: st || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(body) });
const delay = ms => new Promise(r => setTimeout(r, ms));
const pct = (a, q) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]; };

const { s, url } = await serve();
const b = await ENGINE.launch();
const p0 = await (await b.newContext()).newPage();
await p0.goto(url, { waitUntil: 'domcontentloaded' });
await p0.waitForFunction("typeof convertToNewModel==='function' && typeof _AURIX_ENT_CANON!=='undefined'", null, { timeout: 60000 });
const { model, canon } = await p0.evaluate(P => ({ model: convertToNewModel(P), canon: [..._AURIX_ENT_CANON] }), PORTFOLIO);
await p0.context().close();
const UID = '11111111-2222-3333-4444-555555555555';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(NOW / 1000) + 3600;
const jwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: UID, exp, role: 'authenticated', aud: 'authenticated', email: 'qa@example.test' }) + '.sig';
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'qa@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' };
const sess = { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };

async function open({ warm = false, snapStore = null, histMs = HIST_MS }) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 800 });
  const p = await ctx.newPage();
  if (process.env.DEBUG) p.on('request', rq => { if (/127.0.0.1/.test(rq.url())) console.error('req', rq.url().slice(-40)); });
  if (process.env.DEBUG) { p.on('pageerror', e => console.error('pageerror', e.message)); p.on('console', m => m.type()==='error' && console.error('console', m.text().slice(0,200))); }
  const cnt = { hist: 0, snap: 0 };
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const u = r.request().url(), m = r.request().method();
    if (m === 'OPTIONS') return J(r, {});
    if (/supabase\.co\//.test(u)) {
      if (/\/auth\/v1\/user/.test(u)) return J(r, user);
      if (/\/auth\/v1\/token/.test(u)) return J(r, sess);
      if (/rpc\/aurix_entitlements/.test(u)) { await delay(DB_MS); const f = {}; canon.forEach(k => f[k] = k !== 'workspace.catalog_preview'); return J(r, [{ plan: 'premium', subscription_status: 'active', source: 'subscription', valid_until: null, features: f, feature_sources: {} }]); }
      if (/rest\/v1\/user_portfolios/.test(u)) { await delay(DB_MS); return J(r, { user_id: UID, assets: model.assets, holdings: model.holdings, updated_at: new Date().toISOString(), portfolio_history: HISTORY, category_history: [], watchlist: [] }); }
      if (HIST_DAYS && /rest\/v1\/portfolio_snapshots/.test(u) && /total_value_usd/.test(u)) { await delay(DB_MS); return r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': 'content-range', 'content-range': '0-' + (SNAPS.length - 1) + '/' + SNAPS.length }, body: JSON.stringify(SNAPS) }); }
      if (/rest\/v1\//.test(u)) return J(r, []);
      return J(r, {});
    }
    const q = new URL(u).searchParams;
    if (/\/api\/prices\/snapshot/.test(u)) {
      cnt.snap++; await delay(SNAP_MS);
      const syms = String(q.get('symbols') || '').split(',').filter(Boolean);
      return J(r, { generatedAt: Date.now(), partial: false, snapshot: syms.map(sym => { const h = hash(sym); return { symbol: sym, assetType: 'stock', price: /=X$/.test(sym) ? 0.92 : 20 + (h % 400), currency: 'USD', change24h: ((h % 900) - 450) / 100, timestamp: Date.now(), source: 'fixture', stale: false, confidence: 1, requested: sym, providerId: 1 }; }) });
    }
    if (/\/api\/prices\/history-yahoo/.test(u)) {
      cnt.hist++; await delay(histMs);
      const sym = q.get('symbol'), rg = q.get('range') || '24h', [n, st] = RANGE[rg] || RANGE['24h'];
      const pts = series(sym, n, st);
      return J(r, { ok: true, symbol: sym, source: 'yahoo', currency: 'USD', granularity: rg === '24h' ? '5m' : '1d', previousClose: pts[0].close, points: pts.map(x => ({ time: x.time, open: x.close, high: x.close, low: x.close, close: x.close, volume: 1 })) });
    }
    if (/\/api\/prices\/history/.test(u)) {
      cnt.hist++; await delay(histMs);
      const id = q.get('id'), days = +q.get('days') || 1, [n, st] = days <= 1 ? RANGE['24h'] : RANGE['7d'];
      return J(r, { prices: series(id, n, st).map(x => [x.time, x.close]) });
    }
    return J(r, {}, 503);
  });
  await p.addInitScript(`try{ if(!sessionStorage.getItem('__a17m')){ sessionStorage.setItem('__a17m','1');
    localStorage.setItem('portfolio_lang','es'); localStorage.setItem('aurix_onboarding_completed','1');
    localStorage.setItem('sb-ozcasyufbknnuemllwso-auth-token', ${JSON.stringify(JSON.stringify(sess))});
    ${warm ? `localStorage.setItem('aurix_assets', ${JSON.stringify(JSON.stringify(PORTFOLIO))}); localStorage.setItem('aurix_cache_owner', ${JSON.stringify(UID)});` : ''}
    ${snapStore ? `localStorage.setItem('aurix.market.snapshots.v1', ${JSON.stringify(snapStore)});` : ''} } }catch(_){}
    (function(){ var T0=performance.now(); window.__boot={ lt: [] };
      try { new PerformanceObserver(function(l){ l.getEntries().forEach(function(e){ if (!window.__boot.series) window.__boot.lt.push(Math.round(e.duration)); }); }).observe({ type: 'longtask', buffered: true }); } catch (_) {}
      function painted(c){ try { if(!c||!vis(c)||!c.width||!c.height) return false; var x=c.getContext('2d'); if(!x) return false; var d=x.getImageData(0, Math.floor(c.height*0.25), c.width, Math.floor(c.height*0.5)).data; for(var i=3;i<d.length;i+=16) if(d[i]>0) return true; } catch(_){} return false; }
      function vis(e){ if(!e) return false; var r=e.getBoundingClientRect(); if(!(r.width>0&&r.height>0)) return false; for(var x=e;x;x=x.parentElement){var c=getComputedStyle(x); if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0) return false;} return true; }
      function tick(){ try{ var bl=document.getElementById('bootLoader'); var splash=!!(bl&&getComputedStyle(bl).display!=='none'&&+getComputedStyle(bl).opacity>0.5);
        var tv=document.getElementById('totalValue');
        if(!window.__boot.panel && !splash && tv && vis(tv) && !tv.classList.contains('skeleton') && /\\d/.test(tv.textContent)) window.__boot.panel=Math.round(performance.now()-T0);
        if(!window.__boot.series && !splash) { var hs=['portfolioChart','portfolioChartMobile'].map(function(id){ var c=document.getElementById(id); return c && c.parentElement && c.parentElement.parentElement; }).filter(Boolean);
          // La curva del Panel es SVG (los canvas originales quedan sin usar): vale un trazado largo, visible y con
          // al menos 10 tramos (la rayita animada de «Histórico en construcción» no cuenta).
          var svgOk = function(h){ return [].some.call(h.querySelectorAll('svg path,svg polyline'), function(pth){ try { var d = pth.getAttribute('d') || pth.getAttribute('points') || ''; return vis(pth) && pth.getTotalLength() > 150 && (d.match(/[LCQ]|\\d\\s*,\\s*\\d/gi) || []).length >= 10; } catch(_) { return false; } }); };
          if (hs.some(function(h){ return [].some.call(h.querySelectorAll('canvas'), painted) || svgOk(h); })) window.__boot.series=Math.round(performance.now()-T0); }
      }catch(e){} if((!window.__boot.panel || !window.__boot.series) && performance.now()-T0<15000) setTimeout(tick,16); }
      setTimeout(tick,16); })();`);
  await p.goto(url, { waitUntil: process.env.WU || 'domcontentloaded' });
  for (let k = 0; k < 100; k++) { await p.waitForTimeout(200); if (await p.evaluate('!!(window.__boot && window.__boot.panel)').catch(() => false)) break; }
  if (process.env.DEBUG) console.error(await p.evaluate("JSON.stringify({href:location.href, sw:typeof switchTab, tv:(document.getElementById('totalValue')||{}).textContent, tvc:(document.getElementById('totalValue')||{}).className, bl:!!document.getElementById('bootLoader'), boot:window.__boot})"));
  return { ctx, p, cnt, panel: await p.evaluate('window.__boot && window.__boot.panel || null') };
}

// Mide Mercado desde switchTab('market'). «Resuelta» = la celda ya no está en su relleno provisional
// (línea gris) ni en esqueleto: tiene serie real o un estado final declarado.
const MKT_MEASURE = (tab) => `new Promise(res => { ${tab ? `try{ currentMarketTab=${JSON.stringify(tab)}; }catch(_){}` : ''}
  var T0=performance.now(), o={firstRow:null,firstSeries:null,allVisible:null,grey300:null};
  function inView(e){ var r=e.getBoundingClientRect(); return r.bottom>0 && r.top<innerHeight && r.height>0; }
  function cellDone(c){ return !!(c.querySelector('.aurix-chart-host,canvas') || c.classList.contains('col-chart--none') || (c.hasAttribute('data-mkt-state') && c.getAttribute('data-mkt-state') !== 'loading')); }
  function tick(){ var t=Math.round(performance.now()-T0);
    var rows=[].slice.call(document.querySelectorAll('#marketList .market-row')).filter(inView);
    if(rows.length && o.firstRow==null) o.firstRow=t;
    var cells=rows.map(function(r){return r.querySelector('.col-chart')}).filter(Boolean);
    if(o.firstSeries==null && cells.some(function(c){return c.querySelector('.aurix-chart-host,canvas')})) o.firstSeries=t;
    if(t>=300 && o.grey300==null) o.grey300=document.querySelectorAll('#marketList .mkt-spark-preview').length;
    if(cells.length && o.allVisible==null && cells.every(cellDone)) o.allVisible=t;
    if((o.allVisible!=null && t>=300) || t>8000){ o.greyEnd=document.querySelectorAll('#marketList .mkt-spark-preview').length; o.rowsVisible=rows.length; return res(o); }
    requestAnimationFrame(tick); }
  switchTab('market'); requestAnimationFrame(tick); })`;

const results = {};
const push = (k, v) => { (results[k] = results[k] || []).push(v); };
let persisted = null;
for (const cond of ONLY) {
  for (let i = 0; i < N; i++) {
    if (cond === 'panel-profile') {
      const TRACE = arg('trace', '');
      if (TRACE && i === 0 && ENGINE === chromium) await b.startTracing(undefined, { path: TRACE, screenshots: true, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8.execute', 'blink.user_timing', 'loading'] });
      const o = await open({});
      for (let k = 0; k < 60; k++) { if (await o.p.evaluate('!!(window.__boot && window.__boot.series)').catch(() => false)) break; await o.p.waitForTimeout(200); }
      const bt = await o.p.evaluate('window.__boot');
      if (process.env.DEBUG) console.error(await o.p.evaluate(`JSON.stringify({ snaps: (typeof _aurixBackendSnapshots!=='undefined') ? _aurixBackendSnapshots.length : null })`));
      await o.p.waitForTimeout(600);
      await o.p.evaluate(`window.__ev = []; try { new PerformanceObserver(function(l){ l.getEntries().forEach(function(e){ if (/click|pointer/.test(e.name)) window.__ev.push(Math.round(e.duration)); }); }).observe({ type: 'event', durationThreshold: 16, buffered: false }); } catch (_) {}
        window.__mk = null; window.__t0 = 0; document.addEventListener('pointerdown', function(){ window.__t0 = performance.now(); (function f(){ if (document.querySelector('.market-screen #marketList')) { window.__mk = Math.round(performance.now() - window.__t0); return; } requestAnimationFrame(f); })(); }, { capture: true, once: true });`);
      const sel = W < 800 ? '.item[data-tab="market"]' : '.header-tab[data-tab="market"]';
      await o.p.click(sel).catch(() => {}); await o.p.waitForTimeout(1200);
      const it = await o.p.evaluate('({ mk: window.__mk, ev: window.__ev && window.__ev.length ? Math.max.apply(null, window.__ev) : null })');
      if (TRACE && i === 0 && ENGINE === chromium) await b.stopTracing();
      push(cond, { panel: bt.panel || null, series: bt.series || null, longtasks: bt.lt.length, longtaskMs: bt.lt.reduce((a, x) => a + x, 0), longest: bt.lt.length ? Math.max(...bt.lt) : 0, tapToMarket: it.mk, eventMs: it.ev });
      await o.ctx.close(); continue;
    }
    if (cond === 'boot-cold' || cond === 'boot-warm') {
      const o = await open({ warm: cond === 'boot-warm' }); push(cond, { panel: o.panel }); await o.ctx.close(); continue;
    }
    if (cond === 'mkt-persist' && !persisted) {
      const o = await open({}); await o.p.evaluate(MKT_MEASURE()); await o.p.waitForTimeout(1600);
      await o.p.evaluate(`try{ _aurixMktSnapshotStoreWrite(); }catch(_){}`);
      persisted = await o.p.evaluate(`localStorage.getItem('aurix.market.snapshots.v1')`); await o.ctx.close();
    }
    const o = await open({ snapStore: cond === 'mkt-persist' ? persisted : null, histMs: cond === 'mkt-slow' || cond === 'mkt-todo-slow' ? 900 : HIST_MS });
    await o.p.waitForTimeout(400);
    if (cond === 'mkt-return') { await o.p.evaluate(MKT_MEASURE()); await o.p.waitForTimeout(800); await o.p.evaluate(`switchTab('home')`); await o.p.waitForTimeout(400); }
    const h0 = o.cnt.hist; const m = await o.p.evaluate(MKT_MEASURE(/^mkt-todo/.test(cond) ? 'all' : null)); await o.p.waitForTimeout(300);
    m.histReq = o.cnt.hist - h0; if (process.env.SHOT) { await o.p.screenshot({ path: process.env.SHOT + '-' + cond + '.png' }); m.tab = await o.p.evaluate('typeof currentMarketTab!=="undefined"?currentMarketTab:null'); m.rowsAll = await o.p.evaluate("document.querySelectorAll('#marketList .market-row').length"); console.error(cond, JSON.stringify(m)); } push(cond, m); await o.ctx.close();
  }
}
const summary = {};
for (const [k, arr] of Object.entries(results)) {
  summary[k] = {};
  for (const f of Object.keys(arr[0])) { const v = arr.map(x => x[f]); summary[k][f] = { p50: pct(v, .5), p75: pct(v, .75), worst: v.filter(Number.isFinite).length ? Math.max(...v.filter(Number.isFinite)) : null, nulls: v.filter(x => x == null).length }; }
}
console.log(JSON.stringify({ engine: ENGINE.name(), w: W, n: N, histMs: HIST_MS, dbMs: DB_MS, summary }, null, 1));
const out = arg('json', ''); if (out) writeFileSync(out, JSON.stringify({ engine: ENGINE.name(), w: W, n: N, results, summary }, null, 1));
await b.close(); s.close();
