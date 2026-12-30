#!/usr/bin/env node
// A17M · Lote 1 — Mercado: serie útil desde caché con la red detrás, lo visible primero y estados honestos
// SIN la línea gris de relleno. Fixtures deterministas (scripts/_a17m-lib.mjs), sesión Premium simulada.
//
//   node scripts/aurix-a17m-mkt-probe.mjs [--lang=en] [--engine=webkit] [--w=390]
import { setup, chromium, webkit, series, RANGE } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const LANG = arg('lang', 'es'), W = +arg('w', 390);
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
const TX = LANG === 'en'
  ? { loading: 'Loading history', na: 'History unavailable', noIntra: 'No intraday series', daily: 'Daily value', prev: 'Previous close · ' }
  : { loading: 'Cargando histórico', na: 'Histórico no disponible', noIntra: 'Sin serie intradía', daily: 'Valor diario', prev: 'Cierre anterior · ' };
let pass = 0, fail = 0;
// Espera (hasta `ms`) a que la celda cumpla `pred`; devuelve la última lectura. Con la máquina cargada una
// ventana fija daba falsos rojos.
async function waitCell(o, sym, pred, ms = 10000) { let c = null; const t0 = Date.now(); while (Date.now() - t0 < ms) { c = await o.ev(CELL(sym)); if (c && pred(c)) return c; await o.p.waitForTimeout(150); } return c; }
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const env = await setup({ engine: ENGINE });
console.log(`A17M · Lote 1 — Mercado (${ENGINE.name()}, ${LANG}, ${W}px)\n`);

// Abre Mercado en una pestaña y muestrea el estado de las celdas VISIBLES cada 50 ms.
const WATCH = (tab, ms) => `new Promise(res => { try{ if (${JSON.stringify(tab)}) currentMarketTab = ${JSON.stringify(tab)}; }catch(_){}
  var T0 = performance.now(), o = { greyMax: 0, dashMax: 0, allVisible: null, loadingSeen: [], heights: {} };
  function inView(e){ var r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.height > 0; }
  function done(c){ return !!(c.querySelector('.aurix-chart-host,canvas') || c.classList.contains('col-chart--none') || (c.getAttribute('data-mkt-state') && c.getAttribute('data-mkt-state') !== 'loading')); }
  function tick(){ var t = Math.round(performance.now() - T0);
    o.greyMax = Math.max(o.greyMax, document.querySelectorAll('#marketList .mkt-spark-preview').length);
    o.dashMax = Math.max(o.dashMax, document.querySelectorAll('#marketList .col-chart [stroke-dasharray]').length);
    var rows = [].slice.call(document.querySelectorAll('#marketList .market-row')).filter(inView);
    var cells = rows.map(function(r){ return r.querySelector('.col-chart'); }).filter(Boolean);
    cells.forEach(function(c){ var st = c.getAttribute('data-mkt-state'); var k = c.getAttribute('data-spark-key');
      if (st === 'loading' && o.loadingSeen.length < 40) o.loadingSeen.push(k + '=' + ((c.querySelector('.mkt-spark-state') || {}).textContent || '').trim());
      var row = c.closest('.market-row'); (o.heights[k] = o.heights[k] || []).push(Math.round(row.getBoundingClientRect().height)); });
    if (cells.length && o.allVisible == null && cells.every(done)) o.allVisible = t;
    if (t >= ${ms}) { o.rows = rows.length; return res(o); }
    requestAnimationFrame(tick); }
  switchTab('market'); requestAnimationFrame(tick); })`;
const CELL = sym => `(function(){ var r = [].slice.call(document.querySelectorAll('#marketList .market-row')).find(function(x){ return x.getAttribute('data-symbol') === ${JSON.stringify(sym)}; }); if (!r) return null; var c = r.querySelector('.col-chart');
  var lab = c.querySelector('.mkt-spark-state,.mkt-spark-asof');
  return { text: lab ? lab.textContent.replace(/[ \\t\\n]+/g, ' ').trim() : '', state: c.getAttribute('data-mkt-state'), chart: !!c.querySelector('.aurix-chart-host,canvas'), cls: c.className, label: c.getAttribute('aria-label') || '' }; })()`;

// 1 · «Todo» con la red limitada: lo visible se resuelve primero y nunca hay línea gris.
{
  const o = await env.open({ w: W, lang: LANG, histMs: 600 });
  await o.p.waitForTimeout(400);
  const r = await o.ev(WATCH('all', 5000));
  ok('«Todo», red limitada: las filas visibles se resuelven en < 4 s (lo visible primero)', r.allVisible != null && r.allVisible < 4000, 'allVisible=' + r.allVisible + ' filas=' + r.rows);
  ok('nunca aparece la línea gris discontinua de relleno', r.greyMax === 0 && r.dashMax === 0, 'grey=' + r.greyMax + ' dash=' + r.dashMax);
  ok(`mientras llega, la celda dice «${TX.loading}»`, r.loadingSeen.length > 0 && r.loadingSeen.every(x => x.endsWith('=' + TX.loading)), r.loadingSeen.slice(0, 3).join(' | '));
  const jumps = Object.entries(r.heights).filter(([, hs]) => new Set(hs).size > 1);
  ok('reservar dimensiones: la fila no cambia de alto al pasar de «cargando» a la curva', !jumps.length, jumps.slice(0, 2).map(([k, hs]) => k + ':' + [...new Set(hs)].join('/')).join(' | '));
  ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
  await o.ctx.close();
}
// 2 · Seguimiento (dos filas propias, el universo detrás): la segunda fila no espera a las demás.
{
  const o = await env.open({ w: W, lang: LANG, histMs: 150 });
  await o.p.waitForTimeout(400);
  const r = await o.ev(WATCH(null, 2500));
  ok('Seguimiento: sus filas se resuelven en < 1,5 s aunque detrás haya ~100 series', r.allVisible != null && r.allVisible < 1500, 'allVisible=' + r.allVisible);
  await o.ctx.close();
}
// 3 · Error del proveedor sin lectura válida: «Histórico no disponible», nunca un precio inventado.
{
  const o = await env.open({ w: W, lang: LANG, histMs: 100, hist: (sym, rg) => sym === 'AAPL' ? { status: 503 } : null });
  await o.p.waitForTimeout(400); await o.ev(WATCH('all', 300));
  const c = await waitCell(o, 'AAPL', c => c.state === 'unavailable');
  ok(`error sin lectura previa: «${TX.na}»`, !!c && c.state === 'unavailable' && c.text === TX.na && !c.chart, JSON.stringify(c));
  await o.ctx.close();
}
// 4 · Fondo de valor liquidativo diario.
{
  const DAY = 86400e3;
  const o = await env.open({ w: W, lang: LANG, histMs: 100, watchlist: ['VG-WLD'], hist: (sym, rg) => /^0P/.test(sym) ? { granularity: '1d', points: series(sym, 3, DAY) } : null });
  await o.p.waitForTimeout(400); await o.ev(WATCH(null, 300));
  const c = await waitCell(o, 'VGWLD', c => c.chart && !!c.text);
  ok(`fondo con historia diaria: curva real rotulada «${TX.daily}»`, !!c && c.chart && c.text === TX.daily, JSON.stringify(c));
  await o.ctx.close();
}
{
  const o = await env.open({ w: W, lang: LANG, histMs: 100, watchlist: ['VG-WLD'], hist: (sym, rg) => /^0P/.test(sym) ? { granularity: '1d', points: [] } : null });
  await o.p.waitForTimeout(400); await o.ev(WATCH(null, 300));
  const c = await waitCell(o, 'VGWLD', c => c.state && c.state !== 'loading');
  ok(`fondo sin serie: «${TX.noIntra}»`, !!c && !c.chart && c.text === TX.noIntra, JSON.stringify(c));
  await o.ctx.close();
}
// 5 · Última serie de otra sesión de mercado: se conserva la curva y se rotula «Cierre anterior · fecha y hora».
{
  const y = new Date(); y.setDate(y.getDate() - 1); y.setHours(22, 0, 0, 0);
  const [n, st] = RANGE['24h'];
  const o = await env.open({ w: W, lang: LANG, histMs: 100, hist: (sym, rg) => sym === 'MSFT' && rg === '24h' ? { points: series(sym, n, st, y.getTime()) } : null });
  await o.p.waitForTimeout(400); await o.ev(WATCH(null, 300));
  const c = await waitCell(o, 'MSFT', c => c.chart);
  ok(`serie de la sesión anterior: curva + «${TX.prev}fecha y hora»`, !!c && c.chart && c.text.startsWith(TX.prev) && /\d/.test(c.text.slice(TX.prev.length)), JSON.stringify(c));
  const b = await waitCell(o, 'BTC', c => c.chart);
  ok('serie de hoy: curva sin rótulo', !!b && b.chart && b.text === '', JSON.stringify(b));
  await o.ctx.close();
}
// 6 · Cierre §1 — RETORNO con serie previa: una visita anterior dejó la caché; la siguiente abre con la red
// CAÍDA. La curva sale en el primer pintado, sin pasar por «cargando» ni por «no disponible», y se conserva.
{
  const o1 = await env.open({ w: W, lang: LANG, histMs: 80 });
  await o1.p.waitForTimeout(400); await o1.ev(`switchTab('market')`);
  await waitCell(o1, 'MSFT', c => c.chart);
  let store = null; for (let i = 0; i < 40 && !store; i++) { await o1.p.waitForTimeout(250); store = await o1.ev(`localStorage.getItem('aurix.market.snapshots.v1')`); }
  await o1.ctx.close();
  ok('primera visita sin caché: deja series guardadas', !!store && JSON.parse(store).entries.length > 0, String(store).slice(0, 60));
  const o = await env.open({ w: W, lang: LANG, histMs: 80, snapStore: store, hist: () => ({ status: 503 }) });
  await o.p.waitForTimeout(400);
  const seen = await o.ev(`new Promise(res => { var st = []; function tick(t){ var c = document.querySelector('#marketList .market-row[data-symbol="MSFT"] .col-chart'); if (c) st.push(c.querySelector('canvas,.aurix-chart-host') ? 'curva' : (c.getAttribute('data-mkt-state') || 'vacío')); if (st.length > 90) return res(st); requestAnimationFrame(tick); } switchTab('market'); requestAnimationFrame(tick); })`);
  const first = seen.find(x => x !== 'vacío');
  ok('retorno con serie previa y red caída: la curva sale en el primer pintado', first === 'curva', seen.slice(0, 8).join(','));
  ok('y nunca pasa por «cargando» ni «no disponible»', !seen.some(x => x === 'loading' || x === 'unavailable'), [...new Set(seen)].join(','));
  await o.p.waitForTimeout(2500);
  const c = await o.ev(CELL('MSFT'));
  ok('tras fallar el refresco, la serie válida se conserva (sin curva ficticia ni estado de error encima)', !!c && c.chart && c.state !== 'unavailable', JSON.stringify(c));
  await o.ctx.close();
}
// 7 · Cierre §1 — refresco en la MISMA visita con una serie válida visible y la red fallando: se conserva.
{
  let fail503 = false;
  const o = await env.open({ w: W, lang: LANG, histMs: 80, hist: () => fail503 ? { status: 503 } : null });
  await o.p.waitForTimeout(400); await o.ev(`switchTab('market')`);
  const c0 = await waitCell(o, 'MSFT', c => c.chart);
  ok('serie válida visible antes del refresco', !!c0 && c0.chart, JSON.stringify(c0));
  fail503 = true;
  await o.ev(`(function(){ _marketHistoryCache.forEach(function(e){ if (e) e.ts = 1; }); renderCurrentMarketView(); })()`);
  await o.p.waitForTimeout(2500);
  const c1 = await o.ev(CELL('MSFT'));
  ok('refresco fallido: la curva sigue y no se sustituye por «no disponible»', !!c1 && c1.chart && c1.state !== 'unavailable', JSON.stringify(c1));
  await o.ctx.close();
}
await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
