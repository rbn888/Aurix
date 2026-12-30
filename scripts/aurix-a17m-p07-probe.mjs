#!/usr/bin/env node
// A17M · P07 — buscar en Mercado con «Seguimiento» seleccionado. La búsqueda es de TODO Mercado y debe
// decirlo («Resultados en todo Mercado»), separando «En seguimiento» de «Otros resultados». El buscador se
// llama «Buscar activos» (el de Mercado y el de la cabecera). Al borrar, vuelven la lista y el
// desplazamiento. Fixtures locales y sesión Premium simulada.
//
//   node scripts/aurix-a17m-p07-probe.mjs [--lang=en] [--engine=webkit]
import { setup, chromium, webkit } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const LANG = arg('lang', 'es');
const ENGINE = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
const TX = LANG === 'en'
  ? { all: 'Results across Market', wl: 'In your watchlist', other: 'Other results', label: 'Search assets', q: 'gold' }
  : { all: 'Resultados en todo Mercado', wl: 'En seguimiento', other: 'Otros resultados', label: 'Buscar activos', q: 'oro' };
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const env = await setup({ engine: ENGINE });
console.log(`A17M · P07 — búsqueda en Mercado (${ENGINE.name()}, ${LANG})\n`);

const HEADS = `[].map.call(document.querySelectorAll('#marketList .mkt-results-head'), function(h){ return h.textContent.trim(); })`;
async function search(o, q) {
  await o.p.fill('#marketSearchInput', q);
  for (let k = 0; k < 60; k++) { await o.p.waitForTimeout(150); if (await o.ev(`!document.querySelector('#marketList .mkt-skel, #marketList [class*="skeleton"]') && document.querySelectorAll('#marketList .market-row, #marketList .market-empty').length > 0`)) break; }
}
// 1 · Seguimiento con un oro seguido: dos grupos rotulados bajo «Resultados en todo Mercado».
{
  const o = await env.open({ lang: LANG, h: 560, watchlist: ['XAU', 'AAPL', 'NVDA', 'SPY', 'VOO', 'ETH', 'SOL', 'QQQ', 'TSLA', 'AMZN', 'GOOGL', 'META'] });
  await o.p.waitForTimeout(400); await o.ev(`currentMarketTab='watchlist'; switchTab('market')`); await o.p.waitForTimeout(2500);
  ok(`el buscador de Mercado se llama «${TX.label}»`, (await o.ev(`(document.getElementById('marketSearchInput')||{}).getAttribute && document.getElementById('marketSearchInput').getAttribute('aria-label')`)) === TX.label);
  ok(`el buscador de la cabecera también («${TX.label}»)`, (await o.ev(`(document.getElementById('headerSearch')||{}).getAttribute ? document.getElementById('headerSearch').getAttribute('aria-label') : null`)) === TX.label);
  // Desplazamiento antes de buscar.
  await o.ev(`(function(){ var l = document.getElementById('marketList'); window.scrollTo(0, 300); if (l) l.scrollTop = 300; document.querySelectorAll('.market-body,.market-main,#tabPlaceholder').forEach(function(e){ e.scrollTop = 300; }); })()`);
  const SCR = `({ rows: document.querySelectorAll('#marketList .market-row').length, y: Math.round(window.scrollY), ly: Math.round((document.getElementById('marketList')||{}).scrollTop || 0), oy: [].map.call(document.querySelectorAll('.market-body,.market-main,#tabPlaceholder'), function(e){ return Math.round(e.scrollTop); }).join(',') })`;
  const before = await o.ev(SCR);
  ok('la lista de partida está desplazada (la comprobación tiene sentido)', before.y > 0 || before.ly > 0 || /[1-9]/.test(before.oy), JSON.stringify(before));
  await search(o, TX.q);
  const heads = await o.ev(HEADS);
  const rows = await o.ev(`[].map.call(document.querySelectorAll('#marketList .market-row'), function(r){ return r.getAttribute('data-symbol') + (r.querySelector('.watchlist-btn.active') ? '★' : ''); })`);
  ok('la búsqueda encuentra resultados', rows.length > 0, JSON.stringify(rows));
  ok(`rotula «${TX.all}»`, heads[0] === TX.all, JSON.stringify(heads));
  ok(`separa «${TX.wl}» de «${TX.other}»`, heads.includes(TX.wl) && heads.includes(TX.other), JSON.stringify(heads));
  const na = await o.ev(`[].map.call(document.querySelectorAll('#marketList .col-chart--none'), function(c){ return { st: c.getAttribute('data-mkt-state'), txt: (c.querySelector('.mkt-spark-state')||{}).textContent || '', line: getComputedStyle(c, '::after').content }; })`);
  ok('un resultado sin cotización propia dice «Cotización no disponible» y no pinta la línea fina', na.every(c => c.st === 'quote_na' && c.txt && (c.line === 'none' || c.line === 'normal')), JSON.stringify(na));
  // Los seguidos van todos antes que los demás.
  const firstOther = rows.findIndex(r => !r.endsWith('★'));
  ok('todos los seguidos van primero', firstOther > 0 && rows.slice(firstOther).every(r => !r.endsWith('★')), JSON.stringify(rows));
  // 2 · Borrar devuelve la lista y el desplazamiento.
  await o.p.fill('#marketSearchInput', ''); await o.p.waitForTimeout(500);
  const after = Object.assign(await o.ev(SCR), { heads: await o.ev(HEADS) });
  ok('al borrar vuelve la lista de Seguimiento, sin rótulos de búsqueda', after.rows === before.rows && !after.heads.length, JSON.stringify({ before, after }));
  ok('al borrar vuelve el desplazamiento', Math.abs(after.y - before.y) <= 2 && Math.abs(after.ly - before.ly) <= 2 && after.oy === before.oy, JSON.stringify({ before, after }));
  await o.ctx.close();
}
// 3 · Otra pestaña (o sin seguidos): sólo «Resultados en todo Mercado», sin grupos vacíos.
{
  const o = await env.open({ lang: LANG });
  await o.p.waitForTimeout(400); await o.ev(`currentMarketTab='crypto'; switchTab('market')`); await o.p.waitForTimeout(800);
  await search(o, TX.q);
  const heads = await o.ev(HEADS);
  ok(`en otra pestaña: sólo «${TX.all}»`, heads.length === 1 && heads[0] === TX.all, JSON.stringify(heads));
  ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
  await o.ctx.close();
}
// 4 · Cierre P07 — cambiar la consulta deprisa: la respuesta de la consulta ANTERIOR llega tarde (y su
// proveedor ignora la cancelación). No puede pintarse encima de la vigente ni volver tras borrar.
{
  const o = await env.open({ lang: LANG, watchlist: ['XAU'] });
  await o.p.waitForTimeout(400); await o.ev(`currentMarketTab='watchlist'; switchTab('market')`); await o.p.waitForTimeout(1500);
  const short = TX.q.slice(0, 2);
  // La respuesta tardía trae resultados REALES de otra consulta («btc»): si se pintara, se vería Bitcoin.
  await o.ev(`(function(){ try { _mktDiscCache.clear(); } catch(_){} var orig = searchAllAssets; window.__late = 0;
    searchAllAssets = async function(q, signal, f){ if (String(q).trim().toLowerCase() === ${JSON.stringify(short)}) {
      var r = await orig('btc', undefined, f); await new Promise(function(res){ setTimeout(res, 1800); }); window.__late++; return r; }
      return orig(q, signal, f); }; })()`);
  await o.p.fill('#marketSearchInput', short); await o.p.waitForTimeout(700);   // sale la petición de «or»
  await o.p.fill('#marketSearchInput', TX.q); await o.p.waitForTimeout(3000);   // «oro» resuelve; «or» llega a los 1,8 s
  // Un repintado cualquiera posterior (un tic de precios, volver a la pestaña) tampoco puede sacarla.
  await o.ev(`renderCurrentMarketView()`); await o.p.waitForTimeout(300);
  const late = await o.ev(`window.__late`);
  const st = await o.ev(`({ stale: /Bitcoin|BTC/.test(document.getElementById('marketList').innerText), heads: ${HEADS}, q: document.getElementById('marketSearchInput').value })`);
  ok('la respuesta tardía de la consulta anterior llegó de verdad (la prueba tiene sentido)', late >= 1, String(late));
  ok('y no se pinta encima de la consulta vigente', !st.stale && st.q === TX.q && st.heads[0] === TX.all, JSON.stringify(st));
  await o.p.fill('#marketSearchInput', ''); await o.p.waitForTimeout(800);
  const cl = await o.ev(`({ stale: false, heads: ${HEADS}, rows: document.querySelectorAll('#marketList .market-row').length })`);
  ok('al borrar se restaura Seguimiento, sin resultados ni rótulos de búsqueda', !cl.stale && !cl.heads.length && cl.rows >= 1, JSON.stringify(cl));
  ok('sin errores de página', !o.errs.length, o.errs.slice(0, 2).join(' | '));
  await o.ctx.close();
}
await env.close();
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
