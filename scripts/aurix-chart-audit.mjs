// AURIX — AUDITORÍA DEL GRÁFICO PATRIMONIAL (mandato A100-01 §10). Cuentas SINTÉTICAS (nunca datos de clientes)
// servidas por un Supabase simulado; recorre escritorio (1280), tablet (820) y móvil (390) y las cinco
// temporalidades, y vuelca por cada una: lo que publica el motor (estado, rentabilidad, cobertura, «desde»), lo que
// se VE (cifra, etiquetas de ejes, enlace discontinuo de un hueco) y si dos cargas dan el mismo frame (estabilidad).
// Uso: node scripts/aurix-chart-audit.mjs [salida.json]      ROOT=<web construida> (por defecto, el repo)
//      SHOTS=<carpeta> guarda una captura por cuenta × tamaño × temporalidad.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PW || '/tmp/aurix-pw/node_modules/playwright/index.mjs');
const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');

// Serie sintética: `days` de historia (15 min los últimos 35 d, 1/día antes), última captura hace 5 min, paseo
// aleatorio determinista; `gapH` horas sin capturas que acaban hace 20 h (caída del captador); divisa de los activos.
function synth({ days, gapH = 0, ccy = 'USD', seed = 7, empty = false }) {
  if (empty) return { uid: 'audit-vacia', row: { user_id: 'audit-vacia', assets: [], holdings: [], category_history: [], portfolio_history: [], deleted_assets: [], updated_at: new Date().toISOString(), watchlist: [] }, snaps: [], flows: [], lat: {} };
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const now = Date.now() - 5 * 60000, snaps = []; let v = 100000;
  const push = t => snaps.push({ ts: new Date(t).toISOString(), total_value_usd: +v.toFixed(2), real_estate: 0, category_values: {}, source: 'scheduled', confidence: 'scheduled', market_state: null, price_staleness: null });
  for (let d = days; d > 35; d--) { v *= 1 + (rnd() - 0.5) * 0.02; push(now - d * 864e5); }
  const gEnd = now - 20 * 36e5, gStart = gEnd - gapH * 36e5;
  for (let t = now - Math.min(days, 35) * 864e5; t <= now; t += 15 * 60000) { v *= 1 + (rnd() - 0.5) * 0.002; if (gapH && t > gStart && t < gEnd) continue; push(t); }
  const A = (id, type, ticker, qty, price) => ({ id, type, ticker, symbol: ticker, name: ticker, qty, price, assetCurrency: ccy, costBasis: qty * price * 0.9 });
  const assets = [A('a1', 'stock', 'AAPL', 60, 230), A('a2', 'etf', 'SPY', 40, 600), A('a3', 'crypto', 'BTC', 0.4, 90000)];
  const holdings = assets.map(a => ({ id: a.id, asset_id: a.id, quantity: a.qty, costBasis: a.costBasis, realizedPnL: 0, transactions: [{ type: 'buy', qty: a.qty, price: a.price * 0.9, ts: Date.parse(snaps[0].ts) - 864e5 }] }));
  return { uid: 'audit-' + days + '-' + gapH + '-' + ccy, row: { user_id: 'audit-' + days, assets: assets.map(({ qty, costBasis, ...c }) => c), holdings, category_history: [], portfolio_history: [], deleted_assets: [], updated_at: new Date().toISOString(), watchlist: [] }, snaps, flows: [], lat: {} };
}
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
const PERSONAS = process.env.EMPTY ? [{ key: 'vacia', data: { days: 0, empty: true }, lang: 'es', base: 'USD' }] : [
  { key: 'madura_150d', data: { days: 150 }, lang: 'es', base: 'USD' },
  { key: 'joven_10d', data: { days: 10 }, lang: 'es', base: 'USD' },
  { key: 'nueva_6h', data: { days: 0.25 }, lang: 'es', base: 'USD' },
  { key: 'hueco_14h', data: { days: 60, gapH: 14 }, lang: 'es', base: 'USD' },
  { key: 'madura_eur_en', data: { days: 150, ccy: 'EUR' }, lang: 'en', base: 'EUR' },
];
const SIZES = [1280, 820, 390];
const RANGES = ['24h', '7d', '30d', '1y', 'all'];
const browser = await chromium.launch();
const out = [];
for (const P of PERSONAS) for (const w of SIZES) {
  const DB = synth(P.data);
  const ctx = await browser.newContext({ bypassCSP: true, viewport: { width: w, height: w < 768 ? 844 : 1000 }, isMobile: w < 768, hasTouch: w < 768, deviceScaleFactor: w < 768 ? 2 : 1, timezoneId: 'Europe/Madrid', locale: P.lang === 'en' ? 'en-GB' : 'es-ES' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/vercel\.app\/api\//, r => r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{}' }));
  await p.addInitScript(`window.__BENCH_DB = ${JSON.stringify(DB)}; try{localStorage.setItem('portfolio_lang',${JSON.stringify(P.lang)});localStorage.setItem('portfolio_base_currency',${JSON.stringify(P.base)});}catch(_){}`);
  const hashes = [];
  for (let load = 0; load < 2; load++) {   // dos cargas: la segunda con caché ⇒ estabilidad (mismo frame)
    await p.goto(URL0, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("typeof buildProductionPortfolioChart==='function'", null, { timeout: 60000 });
    await p.waitForTimeout(8000);
    for (const r of RANGES) {
      await p.evaluate(rr => { const s = window.innerWidth < 768 ? '.mobile-slide-chart .range-btn[data-range="' + rr + '"]' : '.hero-right .range-btn[data-range="' + rr + '"]'; const b = document.querySelector(s) || document.querySelector('.range-btn[data-range="' + rr + '"]'); if (b) b.click(); }, r);
      await p.waitForTimeout(1200);
      const o = await p.evaluate(rr => {
        const m = window.innerWidth < 768;
        const host = m ? (document.getElementById('mobileChartLiteHost') || document.getElementById('wealthCurveMobile')) : document.getElementById('perfSnapshot');
        const badge = document.getElementById(m ? 'chartChangeMobile' : 'chartChange');
        let e = {}; try { const c = buildProductionPortfolioChart(rr); e = { state: c.state, ret: c.returnState, pct: c.returnPct, color: c.color, cov: c.coverageRatio, since: c.returnSinceTs || null, partial: !!c.partial24hPublished, reason: c.reason, n: c.pointCount, first: c.firstTs, last: c.lastTs, hash: c.chartHash, drs: c.displayedRangeState }; } catch (x) { e = { err: String(x.message) }; }
        const txt = el => el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
        const yl = host ? [...host.querySelectorAll('.wsc-ylab, .mob-ylab')].map(txt) : [];
        const xl = host ? [...host.querySelectorAll('.wsc-xlab, .mob-xlab')].map(txt) : [];
        const line = host ? host.querySelector('.wsc-line, .aurix-lite-line') : null;
        const gap = host ? host.querySelectorAll('.wsc-gap-link, .aurix-lite-gap-link').length : 0;
        let stroke = ''; try { stroke = line ? getComputedStyle(line).stroke : ''; } catch (_) {}
        return { engine: e, badge: txt(badge), ylabels: yl, xlabels: xl, line: !!line, gapLinks: gap, stroke };
      }, r);
      if (load === 0) { out.push(Object.assign({ persona: P.key, w, range: r }, o)); if (process.env.SHOTS) { const sel = w < 768 ? '.mobile-slide-chart' : '.hero-right'; const el = await p.$(sel); if (el) await el.screenshot({ path: `${process.env.SHOTS}/${P.key}_${w}_${r}.png` }).catch(() => {}); } }
      hashes.push([load, r, o.engine.hash, o.badge]);
    }
  }
  for (const r of RANGES) { const a = hashes.find(h => h[0] === 0 && h[1] === r), b = hashes.find(h => h[0] === 1 && h[1] === r); const row = out.find(x => x.persona === P.key && x.w === w && x.range === r); if (row) row.stable = !!(a && b && a[2] === b[2] && a[3] === b[3]); }
  if (errs.length) out.push({ persona: P.key, w, errors: errs.slice(0, 5) });
  await ctx.close();
}
await browser.close(); srv.close();
const f = process.argv[2]; if (f) await writeFile(f, JSON.stringify(out, null, 1));
for (const x of out) { if (x.errors) { console.log('ERRORES', x.persona, x.w, x.errors.join(' | ')); continue; }
  console.log([x.persona, x.w, x.range, x.engine.state + '/' + x.engine.ret, x.engine.pct, 'cov ' + x.engine.cov, x.engine.since ? 'desde' : '', x.engine.partial ? 'parcial' : '', '«' + x.badge + '»', 'y[' + x.ylabels.join(',') + ']', 'x[' + x.xlabels.join(',') + ']', x.gapLinks ? 'hueco-discontinuo' : '', x.stable ? 'estable' : 'INESTABLE'].join(' · ')); }
