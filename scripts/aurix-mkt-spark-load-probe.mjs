#!/usr/bin/env node
// MERCADO · MINIGRÁFICOS — medida de la carga, celda a celda (fixtures deterministas, nada de producción).
// Por escenario: primera curva útil, filas visibles resueltas, cuántas celdas enseñaron el estado de carga,
// cuántas parpadearon (curva → sin curva → curva) y si alguna pintó una línea que no sea una serie real.
//
//   node scripts/aurix-mkt-spark-load-probe.mjs [runs=5] [--json out.json]
import { setup, chromium, webkit } from './_a17m-lib.mjs';
const RUNS = +(process.argv[2] || 5) || 5;
const OUT = (() => { const i = process.argv.indexOf('--json'); return i > 0 ? process.argv[i + 1] : null; })();
const OBS = `(() => {
  const T0 = performance.now(), cells = new Map(), log = { first: null, firstCached: null, done: null, curves: 0 };
  const stOf = c => c.querySelector('canvas,.aurix-chart-host') ? 'chart' : (c.getAttribute('data-mkt-state') || (c.classList.contains('col-chart--none') ? 'none' : 'empty'));
  const vis = c => { const r = c.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
  function scan() {
    const now = Math.round(performance.now() - T0);
    let allVis = true, seen = 0;
    document.querySelectorAll('#marketList .market-row .col-chart').forEach((c, i) => {
      const k = (c.dataset.sparkKey || i) + '|' + (c.dataset.sparkTf || '');
      const s = stOf(c); let e = cells.get(k);
      if (!e) { e = { seq: [], vis: vis(c) }; cells.set(k, e); }
      if (e.seq[e.seq.length - 1] !== s) e.seq.push(s);
      if (s === 'chart' && log.first == null) log.first = now;
      if (vis(c)) { seen++; e.vis = true; if (s === 'loading' || s === 'empty') allVis = false; }
    });
    if (seen && allVis && log.done == null && log.first != null) log.done = now;
    window.__mktStaleSeen = Math.max(window.__mktStaleSeen || 0, document.querySelectorAll('#marketList .col-chart[data-mkt-caption="stale"]').length);
  }
  const mo = new MutationObserver(scan);
  const arm = () => { const l = document.getElementById('marketList'); if (l) mo.observe(l, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-mkt-state', 'class'] }); else setTimeout(arm, 10); };
  arm(); const iv = setInterval(scan, 50);
  window.__mktObs = () => { clearInterval(iv); scan(); const arr = [...cells.values()].filter(e => e.vis);
    const txt = [...document.querySelectorAll('#marketList .mkt-spark-state')].filter(x => x.offsetWidth > 2 && x.getBoundingClientRect().top < innerHeight).map(x => x.textContent.trim());
    return { first: log.first, done: log.done, visCells: arr.length,
      sawLoading: arr.filter(e => e.seq.includes('loading')).length,
      flicker: arr.filter(e => { const i = e.seq.indexOf('chart'); return i >= 0 && e.seq.slice(i + 1).some(s => s !== 'chart'); }).length,
      endCharts: arr.filter(e => e.seq[e.seq.length - 1] === 'chart').length,
      loadingTextLeft: txt.filter(x => /Cargando|Loading/.test(x)).length,
      asof: document.querySelectorAll('#marketList .mkt-spark-asof').length,
      stale: document.querySelectorAll('#marketList .col-chart[data-mkt-caption="stale"]').length,
      staleSeen: window.__mktStaleSeen || 0,
      greyLines: document.querySelectorAll('#marketList .col-chart--preview svg path, #marketList .col-chart--preview line').length };
  };
})()`;
const pct = (xs, q) => { const v = xs.filter(x => x != null).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.ceil(q * v.length) - 1)] : null; };
const sum = rs => ({ n: rs.length, first: [0.5, 0.75, 0.95].map(q => pct(rs.map(r => r.first), q)), done: [0.5, 0.75, 0.95].map(q => pct(rs.map(r => r.done), q)),
  sawLoading: Math.max(...rs.map(r => r.sawLoading)), visCells: Math.max(...rs.map(r => r.visCells)), flicker: Math.max(...rs.map(r => r.flicker)),
  greyLines: Math.max(...rs.map(r => r.greyLines)), loadingTextLeft: Math.max(...rs.map(r => r.loadingTextLeft)), asof: Math.max(...rs.map(r => r.asof)),
  staleSeen: Math.max(...rs.map(r => r.staleSeen)), staleEnd: Math.max(...rs.map(r => r.stale)) });

async function visit(env, o, { tf = null, waitMs = 6000 } = {}) {
  await o.ev(`currentMarketTab = 'all'`);
  await o.ev(OBS);
  await o.ev(`switchTab('market')`);
  if (tf) { await o.p.waitForTimeout(waitMs); await o.ev(`window.__mktObs()`); await o.ev(OBS); await o.ev(`_aurixMktTimeframe = ${JSON.stringify(tf)}; renderCurrentMarketView()`); }
  await o.p.waitForTimeout(waitMs);
  return o.ev(`window.__mktObs()`);
}
const SCEN = [
  { k: 'frío · móvil · red normal', w: 390, histMs: 150 },
  { k: 'frío · escritorio · red normal', w: 1440, histMs: 150 },
  { k: 'frío · móvil · red lenta (1,5–4 s)', w: 390, histMs: (s) => 1500 + (s.length * 377) % 2500 },
  { k: 'vuelta con caché · móvil · red lenta', w: 390, histMs: (s) => 1500 + (s.length * 377) % 2500, store: true },
  { k: 'vuelta con caché · escritorio · red normal', w: 1440, histMs: 150, store: true },
  { k: 'cambio a 7D · móvil · red lenta', w: 390, histMs: (s) => 1500 + (s.length * 377) % 2500, tf: '7D' },
  { k: 'vuelta con caché · cambio a 7D · red lenta', w: 390, histMs: (s) => 1500 + (s.length * 377) % 2500, tf: '7D', store: true },
  { k: 'vuelta con caché de hace 3 h · red lenta', w: 390, histMs: (s) => 1500 + (s.length * 377) % 2500, store: 'old' },
];
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const env = await setup({ engine });
// Almacén persistido de una visita anterior (lo que tendría el móvil al volver a abrir la app).
let store = null;
{ const o = await env.open({ w: 390, histMs: 150 }); await visit(env, o, { tf: '7D', waitMs: 4000 }); await o.p.waitForTimeout(1600);
  store = await o.ev(`localStorage.getItem('aurix.market.snapshots.v1')`); await o.ctx.close(); }
const H3 = 3 * 3600e3;
const oldStore = (() => { try { const j = JSON.parse(store); j.entries.forEach(e => { e.asOf -= H3; e.savedAt -= H3; e.series = e.series.map(p => [p[0] - H3, p[1]]); }); return JSON.stringify(j); } catch (_) { return store; } })();
console.log('almacén guardado:', (() => { try { const j = JSON.parse(store); const by = {}; j.entries.forEach(e => by[e.range] = (by[e.range] || 0) + 1); return JSON.stringify(by) + ' · ' + store.length + ' B'; } catch (_) { return 'vacío'; } })());
const report = {};
for (const sc of SCEN) {
  const rs = [];
  for (let i = 0; i < RUNS; i++) {
    const o = await env.open({ w: sc.w, histMs: sc.histMs, snapStore: sc.store === 'old' ? oldStore : (sc.store ? store : null) });
    rs.push(await visit(env, o, { tf: sc.tf, waitMs: sc.w && typeof sc.histMs === 'function' ? 7000 : 3500 }));
    await o.ctx.close();
  }
  report[sc.k] = sum(rs);
  const r = report[sc.k];
  console.log(`${sc.k.padEnd(44)} 1.ª curva p50/75/95 ${r.first.join('/')} ms · todo visible ${r.done.join('/')} ms · celdas ${r.visCells} · con «cargando» ${r.sawLoading} · parpadeos ${r.flicker} · líneas grises ${r.greyLines} · «cargando» al final ${r.loadingTextLeft} · rótulos ${r.asof} · «hace…» visto ${r.staleSeen}/al final ${r.staleEnd}`);
}
await env.close();
if (OUT) (await import('node:fs')).writeFileSync(OUT, JSON.stringify({ engine: process.env.ENGINE || 'chromium', runs: RUNS, report }, null, 1));
