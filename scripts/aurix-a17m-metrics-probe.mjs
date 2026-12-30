#!/usr/bin/env node
// A17M · §3 — la métrica de Mercado está APAGADA por defecto y, encendida sólo en local, agrega sin datos
// personales: ni nombres de activos, ni importes, ni identificadores; y no sale ninguna petición nueva.
//
//   node scripts/aurix-a17m-metrics-probe.mjs
import { setup } from './_a17m-lib.mjs';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const env = await setup({});
console.log('A17M · métrica de Mercado (local, apagada)\n');
// 1 · Apagada: no recoge nada.
{
  const o = await env.open({});
  await o.p.waitForTimeout(400); await o.ev(`switchTab('market')`); await o.p.waitForTimeout(2000);
  const r = await o.ev(`({ rep: aurixMktMetricsReport(), cur: _aurixMktMetrics.cur, n: _aurixMktMetrics.done.length, flag: _AURIX_MKT_METRICS_ENABLED })`);
  ok('apagada por defecto: no recoge ni una sesión', r.flag === false && r.rep.enabled === false && r.cur === null && r.n === 0, JSON.stringify(r));
  await o.ctx.close();
}
// 2 · Encendida en local: tres visitas (frío en Seguimiento, Todo, retorno) y el informe agregado.
{
  const o = await env.open({});
  const reqs = []; o.p.on('request', q => reqs.push(q.url()));
  await o.ev(`window.__aurixMktMetricsLocal = true`);
  await o.p.waitForTimeout(400);
  await o.ev(`currentMarketTab = 'watchlist'; switchTab('market')`); await o.p.waitForTimeout(2500);
  await o.ev(`switchTab('dashboard')`); await o.p.waitForTimeout(300);
  await o.ev(`currentMarketTab = 'all'; switchTab('market')`); await o.p.waitForTimeout(2500);
  await o.ev(`switchTab('dashboard')`); await o.p.waitForTimeout(300);
  await o.ev(`currentMarketTab = 'watchlist'; switchTab('market')`); await o.p.waitForTimeout(1500);
  await o.ev(`switchTab('dashboard')`);
  const rep = await o.ev(`aurixMktMetricsReport()`);
  ok('encendida en local: tres sesiones', rep.enabled && rep.overall.sessions === 3, JSON.stringify(rep.overall));
  ok('primera curva válida con p50/p75/p95', rep.overall.firstValidCurve.n >= 1 && rep.overall.firstValidCurve.p50 != null && rep.overall.firstValidCurve.p95 != null, JSON.stringify(rep.overall.firstValidCurve));
  ok('cobertura a 1 y 2 s sobre todas las sesiones', rep.overall.coverage1s != null && rep.overall.coverage2s != null && rep.overall.coverage2s >= rep.overall.coverage1s, JSON.stringify({ c1: rep.overall.coverage1s, c2: rep.overall.coverage2s }));
  ok('refresco confirmado y filas visibles completas, aparte', rep.overall.refreshConfirmed.n >= 1 && rep.overall.visibleComplete.n >= 1, JSON.stringify({ r: rep.overall.refreshConfirmed, c: rep.overall.visibleComplete }));
  const keys = Object.keys(rep.bySegment);
  ok('tramos separados por pestaña, frío/retorno, caché/red y dispositivo', keys.some(k => k.startsWith('watchlist|cold')) && keys.some(k => k.startsWith('all|')) && keys.some(k => /\|return\|/.test(k)), keys.join(' · '));
  const txt = JSON.stringify(rep);
  const assets = await o.ev(`assets.map(function(a){ return [a.ticker, a.name, String(a.id)]; }).flat().filter(Boolean)`);
  const leak = assets.filter(x => String(x).length >= 3 && txt.includes(String(x)));
  ok('el informe no lleva nombres, tickers ni ids de activos', !leak.length, leak.join(','));
  ok('ni correos ni importes con moneda', !/@|€|US\$|\$\d/.test(txt), txt.slice(0, 120));
  ok('no añade peticiones: ninguna llamada de métricas', !reqs.some(u => /metric|telemetry|analytics|collect/i.test(u)), reqs.filter(u => /metric|telemetry|analytics|collect/i.test(u)).slice(0, 2).join(' '));
  console.log('\n  informe local:', JSON.stringify(rep.overall));
  await o.ctx.close();
}
await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
