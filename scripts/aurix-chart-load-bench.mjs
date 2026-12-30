// AURIX — banco de carga del GRÁFICO PATRIMONIAL (Panel). Mide, con una cuenta SINTÉTICA (nunca datos de un
// cliente) y un Supabase simulado con latencia configurable:
//   · primera curva útil (ms desde la navegación hasta que hay una línea dibujada)
//   · actualización completa (hasta que la línea es la de la lectura fresca del servidor)
//   · parpadeo: nº de estados visibles distintos, si la línea desaparece tras verse, si aparece texto de carga,
//     si la línea se pinta gris/neutra con una cifra de color, y el «salto» de la cifra entre frames.
// Escenarios: frío (sin caché), recarga (con caché), red lenta, móvil (390 px + CPU ×4) y red lenta en móvil.
// Uso:  node scripts/aurix-chart-load-bench.mjs [runs=7]        ROOT=<carpeta> para medir otra versión
//       Para medir como en producción, ROOT = salida de `node scripts/aurix-build-site.mjs <carpeta>` (minificado).
// Salida: tabla p50/p75/p95 por escenario y un JSON con todas las muestras (BENCH_OUT=fichero).
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFile, writeFile } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PW || '/tmp/aurix-pw/node_modules/playwright/index.mjs');
const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNS = Number(process.argv[2] || 7);

// ── Cuenta sintética: 6 activos, 150 días de capturas (15 min los últimos 35 d, 1/día antes), paseo aleatorio
// determinista; última captura hace 5 min, como una cuenta viva. Sin flujos dentro del historial.
function synth() {
  let seed = 42; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const now = Date.now() - 5 * 60000, snaps = [];
  let v = 100000;
  for (let d = 150; d > 35; d--) { v *= 1 + (rnd() - 0.5) * 0.02; snaps.push({ ts: new Date(now - d * 864e5).toISOString(), total_value_usd: +v.toFixed(2), real_estate: 0, category_values: {}, source: 'scheduled', confidence: 'scheduled', market_state: null, price_staleness: null }); }
  for (let t = now - 35 * 864e5; t <= now; t += 15 * 60000) { v *= 1 + (rnd() - 0.5) * 0.002; snaps.push({ ts: new Date(t).toISOString(), total_value_usd: +v.toFixed(2), real_estate: 0, category_values: {}, source: 'scheduled', confidence: 'scheduled', market_state: null, price_staleness: null }); }
  const A = (id, type, ticker, qty, price) => ({ id, type, ticker, symbol: ticker, name: ticker, qty, price, assetCurrency: 'USD', costBasis: qty * price * 0.9 });
  const assets = [A('a1', 'crypto', 'BTC', 0.4, 90000), A('a2', 'stock', 'AAPL', 60, 230), A('a3', 'etf', 'SPY', 40, 600), A('a4', 'stock', 'MSFT', 20, 430), A('a5', 'crypto', 'ETH', 3, 3300), A('a6', 'cash', 'USD', 1, 10000)];
  const holdings = assets.map(a => ({ id: a.id, asset_id: a.id, quantity: a.qty, costBasis: a.costBasis, realizedPnL: 0, transactions: [{ type: 'buy', qty: a.qty, price: a.price * 0.9, ts: Date.parse(snaps[0].ts) - 864e5 }] }));
  return { uid: 'bench-user-0001', row: { user_id: 'bench-user-0001', assets: assets.map(({ qty, costBasis, ...c }) => c), holdings, category_history: [], portfolio_history: [], deleted_assets: [], updated_at: new Date().toISOString(), watchlist: [] }, snaps, flows: [] };
}
const DB = synth();

const FAKE = `(function(){
  var DB = window.__BENCH_DB; var UID = DB.uid;
  function B(table){ var st={table:table,op:'select',f:[],ord:null,lim:null,single:0,count:null};
    var b={ select:function(c,o){ if(o&&o.count) st.count=1; return b; }, eq:function(k,v){st.f.push(['eq',k,v]);return b;}, neq:function(){return b;},
      gte:function(k,v){st.f.push(['gte',k,v]);return b;}, gt:function(k,v){st.f.push(['gt',k,v]);return b;}, lt:function(k,v){st.f.push(['lt',k,v]);return b;}, lte:function(k,v){st.f.push(['lte',k,v]);return b;},
      is:function(){return b;}, in:function(){return b;}, filter:function(){return b;}, or:function(){return b;}, not:function(){return b;},
      order:function(k,o){st.ord=[k,!(o&&o.ascending===false)];return b;}, limit:function(n){st.lim=n;return b;}, range:function(a,z){st.lim=z-a+1;return b;},
      single:function(){st.single=1;return b;}, maybeSingle:function(){st.single=2;return b;},
      upsert:function(){st.op='write';return b;}, insert:function(){st.op='write';return b;}, update:function(){st.op='write';return b;}, delete:function(){st.op='delete';return b;},
      then:function(res,rej){ var lat=(DB.lat&&DB.lat[st.table])||0; return new Promise(function(ok){ setTimeout(function(){ ok(run()); }, lat); }).then(res,rej); } };
    function cmp(a,v){ var x=Date.parse(a), y=Date.parse(v); return (isFinite(x)&&isFinite(y))?[x,y]:[a,v]; }
    function run(){
      if(st.op==='write') return {data:[{user_id:UID}],error:null};
      if(st.op==='delete') return {data:[],error:null};
      var rows = st.table==='user_portfolios' ? [DB.row] : st.table==='portfolio_snapshots' ? DB.snaps : st.table==='capital_flows' ? DB.flows : [];
      rows = rows.filter(function(r){ return st.f.every(function(f){ if(f[1]==='user_id') return true; var p=cmp(r[f[1]],f[2]);
        return f[0]==='eq'?String(r[f[1]])===String(f[2]):f[0]==='gte'?p[0]>=p[1]:f[0]==='gt'?p[0]>p[1]:f[0]==='lt'?p[0]<p[1]:p[0]<=p[1]; }); });
      var total=rows.length;
      if(st.ord){ var k=st.ord[0],asc=st.ord[1]; rows=rows.slice().sort(function(a,z){ var p=cmp(a[k],z[k]); return (p[0]<p[1]?-1:p[0]>p[1]?1:0)*(asc?1:-1); }); }
      if(st.lim!=null) rows=rows.slice(0,st.lim);
      rows=JSON.parse(JSON.stringify(rows));
      if(st.single){ if(!rows.length) return st.single===1?{data:null,error:{code:'PGRST116',message:'0 rows'}}:{data:null,error:null}; return {data:rows[0],error:null}; }
      return {data:rows,error:null,count:st.count?total:null};
    }
    return b; }
  var sess={access_token:'t',user:{id:UID,email:'bench@local'}};
  window.supabase={createClient:function(){ return { from:B, rpc:function(){return Promise.resolve({data:null,error:{message:'off'}});},
    auth:{ getSession:function(){return Promise.resolve({data:{session:sess},error:null});}, getUser:function(){return Promise.resolve({data:{user:sess.user},error:null});},
      onAuthStateChange:function(cb){ setTimeout(function(){ try{cb('SIGNED_IN',sess);}catch(_){} },0); return {data:{subscription:{unsubscribe:function(){}}}}; },
      signOut:function(){return Promise.resolve({error:null});}, updateUser:function(){return Promise.resolve({data:{},error:null});} } }; }};
})();`;

// Observador inyectado: registra cada estado VISIBLE distinto del gráfico (línea sí/no, su forma, su color, la cifra
// y cualquier texto de carga) con su instante. Se mira el host visible de cada superficie.
const OBSERVER = `(function(){
  var T0 = performance.now(); window.__BENCH = { states: [] };
  var LOAD_RE = /cargando|recopilando|actualizando|tardando|calculando|preparaci/i;
  function hostEl(){ var m = window.innerWidth < 768; return m ? (document.getElementById('mobileChartLiteHost') || document.getElementById('wealthCurveMobile')) : document.getElementById('perfSnapshot'); }
  function badgeEl(){ return window.innerWidth < 768 ? document.getElementById('chartChangeMobile') : document.getElementById('chartChange'); }
  function snap(){
    var h = hostEl(), bd = badgeEl(); if (!h) return null;
    var line = h.querySelector('.wsc-line, path.mcl-line, polyline, path[class*=line]');
    var d = line ? (line.getAttribute('d') || line.getAttribute('points') || '') : '';
    // La pantalla de arranque (#bootLoader) tapa todo mientras está: una línea debajo de ella NO se ve.
    var bl = document.getElementById('bootLoader'), covered = false;
    try { if (bl && bl.isConnected) { var cs = getComputedStyle(bl); covered = cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && !bl.hidden; } } catch(_){}
    var has = !!line && d.length > 60 && h.offsetParent !== null && !covered;
    var stroke = ''; try { if (line) stroke = getComputedStyle(line).stroke || ''; } catch(_){}
    // Sólo texto que SE VE: un elemento con opacidad ~0 (p. ej. el aviso que aparece a los 12 s) no cuenta.
    var vis = function(el){ for (var e = el; e && e !== document.body; e = e.parentElement) { var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false; } return true; };
    var txt = ''; h.querySelectorAll('*').forEach(function(e){ if (!e.children.length && e.textContent && vis(e)) txt += ' ' + e.textContent; }); txt = txt.replace(/\\s+/g,' ').trim();
    var badge = bd && bd.offsetParent ? (bd.innerText || '').replace(/\\s+/g,' ').trim() : '';
    return { line: has, shape: has ? d.length + ':' + d.slice(-24) : '', stroke: stroke, badge: badge, loading: LOAD_RE.test(txt + ' ' + badge) ? (txt + ' ' + badge).slice(0, 60) : '' };
  }
  var last = '';
  function tick(){ var s = snap(); if (s) { var k = JSON.stringify(s); if (k !== last) { last = k; s.t = Math.round(performance.now() - T0); window.__BENCH.states.push(s); } } }
  setInterval(tick, 50);
  try { new MutationObserver(tick).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); } catch (_) {}
})();`;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = createServer(async (req, res) => { try { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  if (p.includes('vendor/supabase-js')) { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end(FAKE); }
  const f = normalize(join(ROOT, p)); let b = await readFile(f);
  if (f.endsWith('index.html')) b = Buffer.from(String(b).replace(/(<script src="vendor\/supabase-js[^"]*")\s+integrity="[^"]*"/, '$1'));
  const type = MIME[extname(f)] || 'application/octet-stream';
  // Como GitHub Pages: texto comprimido con gzip si el navegador lo acepta.
  if (/text|javascript|json|svg/.test(type) && /gzip/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', 'cache-control': 'no-store' }); return res.end(gzipSync(b)); }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); res.end(b);
} catch { res.writeHead(404); res.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${srv.address().port}/index.html`;

const SLOW = { user_portfolios: 1800, portfolio_snapshots: 1500, capital_flows: 1200 };
const SCEN = [
  { key: 'frio',          w: 1280, cache: false, lat: {} },
  { key: 'recarga',       w: 1280, cache: true,  lat: {} },
  { key: 'red_lenta',     w: 1280, cache: true,  lat: SLOW, net: true },
  { key: 'movil',         w: 390,  cache: true,  lat: {}, cpu: 4 },
  { key: 'movil_lento',   w: 390,  cache: true,  lat: SLOW, cpu: 4, net: true },
  { key: 'frio_lento',    w: 1280, cache: false, lat: SLOW, net: true },
  // Volver a la app al cabo de 3 h: lo guardado en el dispositivo (último frame y copia del servidor) tiene 3 h.
  { key: 'vuelta_3h',     w: 1280, cache: true,  lat: SLOW, age: 3 * 36e5 },
  { key: 'vuelta_3h_mov', w: 390,  cache: true,  lat: SLOW, age: 3 * 36e5, cpu: 4 },
];
const browser = await chromium.launch();
const all = {};
async function runOnce(sc) {
  const ctx = await browser.newContext({ bypassCSP: true, viewport: { width: sc.w, height: sc.w < 768 ? 844 : 900 }, isMobile: sc.w < 768, hasTouch: sc.w < 768, deviceScaleFactor: sc.w < 768 ? 2 : 1, timezoneId: 'Europe/Madrid', locale: 'es-ES' });
  const p = await ctx.newPage();
  await p.route(/vercel\.app\/api\//, r => r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{}' }));
  await p.addInitScript(`window.__BENCH_DB = ${JSON.stringify(Object.assign({}, DB, { lat: sc.lat }))}; try{localStorage.setItem('portfolio_lang','es');localStorage.setItem('portfolio_base_currency','USD');}catch(_){}`);
  await p.addInitScript(OBSERVER);
  if (sc.cache) {   // primera visita para dejar caché (sin latencia) y medir después la recarga
    await p.addInitScript(`if (window.__BENCH_DB && sessionStorage.getItem('__warm')) window.__BENCH_DB.lat = ${JSON.stringify(sc.lat)}; else if (window.__BENCH_DB) window.__BENCH_DB.lat = {}; sessionStorage.setItem('__warm','1');`);
    await p.goto(URL0, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("window.__BENCH && __BENCH.states.some(s => s.line)", null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(4000);
    if (sc.age) await p.evaluate(age => {   // envejece lo guardado como si la última visita fuera hace `age` ms
      try { const k = 'aurixLastGoodChartByRange', o = JSON.parse(localStorage.getItem(k) || '{}');
        for (const r in o) { const rec = o[r]; if (!rec) continue; rec.ts -= age; if (Array.isArray(rec.tsArr)) rec.tsArr = rec.tsArr.map(t => t - age);
          if (rec.result) for (const f of ['firstTs', 'lastTs', 'currentTs', 'baselineTs', 'returnSinceTs']) if (Number.isFinite(rec.result[f])) rec.result[f] -= age; }
        localStorage.setItem(k, JSON.stringify(o)); } catch (_) {}
      try { const k = 'aurix_srv_truth_v1', o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && Array.isArray(o.r)) { o.r = o.r.map(x => [x[0] - age, x[1], x[2]]); localStorage.setItem(k, JSON.stringify(o)); } } catch (_) {}
    }, sc.age);
  }
  const cdp = await ctx.newCDPSession(p);
  if (sc.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: sc.cpu });
  if (sc.net) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await p.goto(URL0, { waitUntil: 'commit' });
  const WAIT = sc.net ? 30000 : (sc.lat.portfolio_snapshots ? 14000 : 10000);
  // SHOTS=carpeta: captura del gráfico a 1,5 s (lo primero que se ve) y al final (dato fresco).
  const shotHero = async (tag) => { if (!process.env.SHOTS) return; const sel = sc.w < 768 ? '.mobile-slide-chart' : '.hero-right'; const el = await p.$(sel); if (el) await el.screenshot({ path: `${process.env.SHOTS}/${sc.key}_${tag}.png` }).catch(() => {}); };
  if (process.env.SHOTS) { const T1 = Number(process.env.SHOT1 || 1500); await p.waitForTimeout(T1); await shotHero('1-primero'); await p.waitForTimeout(WAIT - T1); await shotHero('2-final'); }
  else await p.waitForTimeout(WAIT);
  const st = await p.evaluate(() => window.__BENCH ? window.__BENCH.states : []);
  await ctx.close();
  if (process.env.DUMP) console.log(sc.key, JSON.stringify(st.map(s => [s.t, s.line ? 'línea' : '—', s.badge, s.stroke.slice(0, 18)])));   // DUMP=1: secuencia de estados visibles
  const firstLine = st.find(s => s.line);
  const final = st.length ? st[st.length - 1] : null;
  const finalAt = final && final.line ? (st.find(s => s.line && s.shape === final.shape && s.badge === final.badge) || final).t : null;
  let lostAfterSeen = false, seen = false; for (const s of st) { if (s.line) seen = true; else if (seen) lostAfterSeen = true; }
  const loadingShown = st.filter(s => s.loading).map(s => s.loading);
  const lineStates = new Set(st.filter(s => s.line).map(s => s.shape + '|' + s.badge)).size;
  const grayWithColoredBadge = st.some(s => s.line && /128, 128|156, 163|148, 163|100, 116/.test(s.stroke) && /[+−-]\d/.test(s.badge));
  return { first: firstLine ? firstLine.t : null, full: finalAt, lostAfterSeen, loadingTexts: [...new Set(loadingShown)], visibleStates: lineStates, gray: grayWithColoredBadge, finalBadge: final ? final.badge : null };
}
const pct = (a, q) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]; };
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;   // ONLY=frio,recarga para medir sólo esos
for (const sc of SCEN) {
  if (ONLY && !ONLY.includes(sc.key)) continue;
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await runOnce(sc));
  all[sc.key] = runs;
  const F = runs.map(r => r.first), U = runs.map(r => r.full);
  console.log(`${sc.key.padEnd(12)} primera curva p50 ${pct(F, .5)} p75 ${pct(F, .75)} p95 ${pct(F, .95)} ms · completa p50 ${pct(U, .5)} p75 ${pct(U, .75)} p95 ${pct(U, .95)} ms · desaparece ${runs.filter(r => r.lostAfterSeen).length}/${RUNS} · estados con línea máx ${Math.max(...runs.map(r => r.visibleStates))} · gris ${runs.filter(r => r.gray).length}/${RUNS} · textos de carga: ${[...new Set(runs.flatMap(r => r.loadingTexts))].join(' | ').slice(0, 120) || '—'} · cifra final: ${runs[0].finalBadge}`);
}
if (process.env.BENCH_OUT) await writeFile(process.env.BENCH_OUT, JSON.stringify(all, null, 1));
await browser.close(); srv.close();
