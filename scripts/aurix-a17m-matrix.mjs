#!/usr/bin/env node
// A17M · Lote 0-1 — matriz móvil de lo que toca este lote, en Chromium y WebKit:
//   anchos 320 · 360 · 390 · 430 · 768 · 1024 · 1440 y horizontal corta 844×390;
//   zoom 200 % (viewport CSS a la mitad con densidad 2) a 768, 1024 y 1440;
// En cada punto: sin desplazamiento horizontal; el texto de estado cabe en su celda (≤ 2 líneas);
// la fila de un mismo activo tiene el MISMO alto y los mismos estilos de superficie (fondo, borde,
// sombra) en sus cuatro estados (cargando, no disponible, curva, sesión anterior); objetivos táctiles
// ≥ 44 px (estrella, cierre de la ficha, «Usar mi patrimonio»); y los rótulos de búsqueda caben.
// No sustituye a un iPhone ni a un Android reales: no se han probado.
//
//   node scripts/aurix-a17m-matrix.mjs [--engines=chromium,webkit]
import { setup, chromium, webkit, series, RANGE } from './_a17m-lib.mjs';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const ENGINES = arg('engines', 'chromium,webkit').split(',');
const POINTS = [[320, 640], [360, 740], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [844, 390],
  [768, 1024, 2], [1024, 768, 2], [1440, 900, 2]];
const y = new Date(); y.setDate(y.getDate() - 1); y.setHours(22, 0, 0, 0);
const [n24, st24] = RANGE['24h'];
const rows = [];
let bad = 0;

// Mide el área de pulsación real: la caja del botón ampliada por su ::after (si lo tiene).
// (la estrella amplía su diana con ::before de 44×44; los demás, con ::after en negativo)
const HIT = sel => `(function(){ var b = document.querySelector(${JSON.stringify(sel)}); if (!b) return null; var r = b.getBoundingClientRect(); var a = getComputedStyle(b, '::after');
  var ext = function(v){ var n = parseFloat(v); return isFinite(n) && n < 0 ? -n : 0; };
  var w = r.width, h = r.height; if (a && a.content && a.content !== 'none' && a.position === 'absolute') { w = Math.max(w, r.width + ext(a.left) + ext(a.right)); h = Math.max(h, r.height + ext(a.top) + ext(a.bottom)); }
  var bf = getComputedStyle(b, '::before'); if (bf && bf.content && bf.content !== 'none' && bf.position === 'absolute') { w = Math.max(w, parseFloat(bf.width) || 0); h = Math.max(h, parseFloat(bf.height) || 0); }
  return { w: Math.round(w), h: Math.round(h) }; })()`;
const NOHSCROLL = `document.documentElement.scrollWidth <= innerWidth + 1`;
const ROWSTYLE = sym => `(function(){ var r = document.querySelector('#marketList .market-row[data-symbol="${sym}"]'); if (!r) return null; var c = getComputedStyle(r); var k = r.querySelector('.col-chart');
  var lab = k && k.querySelector('.mkt-spark-state,.mkt-spark-asof'); var lh = lab ? parseFloat(getComputedStyle(lab).lineHeight) || 12 : 0;
  return { h: Math.round(r.getBoundingClientRect().height), bg: c.backgroundColor + '|' + c.backgroundImage, bd: c.borderTopColor + '|' + c.borderTopWidth, sh: c.boxShadow,
    lines: lab ? Math.round(lab.getBoundingClientRect().height / lh) : 0, fits: lab ? lab.scrollWidth <= k.clientWidth + 1 : true, state: k && (k.getAttribute('data-mkt-state') || k.getAttribute('data-mkt-caption') || (k.querySelector('canvas') ? 'curva' : '')) }; })()`;

for (const en of ENGINES) {
  const env = await setup({ engine: en === 'webkit' ? webkit : chromium });
  for (const [w0, h0, z] of POINTS) {
    const w = z ? Math.round(w0 / z) : w0, h = z ? Math.round(h0 / z) : h0;
    const label = `${en} ${w0}×${h0}${z ? ' zoom 200 %' : ''}`;
    const res = { label, checks: {} };
    try {
      // Cuatro estados del MISMO activo (MSFT): cargando → no disponible / curva / sesión anterior.
      const st = {};
      for (const [k, hist, ms] of [['cargando', null, 6000], ['no disponible', () => ({ status: 503 }), 80], ['curva', null, 80], ['sesión anterior', (s, rg) => rg === '24h' ? { points: series(s, n24, st24, y.getTime()) } : null, 80]]) {
        const o = await env.open({ w, h, histMs: ms, hist: hist ? ((s, rg) => s === 'MSFT' ? hist(s, rg) : null) : null });
        await o.p.waitForTimeout(300); await o.ev(`switchTab('market')`);
        for (let i = 0; i < 40; i++) { await o.p.waitForTimeout(150); const v = await o.ev(ROWSTYLE('MSFT')); if (v && (k === 'cargando' ? v.state === 'loading' : k === 'no disponible' ? v.state === 'unavailable' : k === 'curva' ? v.state === 'curva' : v.state === 'previous')) { st[k] = v; break; } }
        if (!st[k]) st[k] = await o.ev(ROWSTYLE('MSFT'));
        if (k === 'curva') {
          res.checks.sinScrollH = await o.ev(NOHSCROLL);
          res.checks.estrella = await o.ev(HIT('#marketList .market-row .watchlist-btn'));
          await o.ev(`_aurixMktOpenSymbol('MSFT')`); await o.p.waitForTimeout(600);
          res.checks.cierreFicha = await o.ev(HIT('#mktPrvClose'));
          await o.ev(`document.getElementById('mktPrvClose').click()`); await o.p.waitForTimeout(300);
          await o.p.fill('#marketSearchInput', 'oro'); await o.p.waitForTimeout(1500);
          res.checks.rotulosBusqueda = await o.ev(`[].every.call(document.querySelectorAll('#marketList .mkt-results-head'), function(e){ return e.scrollWidth <= e.clientWidth + 1; }) && document.querySelectorAll('#marketList .mkt-results-head').length > 0`);
          res.checks.sinScrollHBusqueda = await o.ev(NOHSCROLL);
          await o.ev(`(function(){ try{ lastRefreshAt = Date.now(); localStorage.removeItem(_WSB_PARAMS_KEY); }catch(_){} switchTab('workspace'); _wsOpenSurface('scenario'); })()`); await o.p.waitForTimeout(700);
          res.checks.usarMiPatrimonio = await o.ev(HIT('[data-wsb-use-mine]'));
          res.checks.sinScrollHEscenarios = await o.ev(NOHSCROLL);
        }
        await o.ctx.close();
      }
      const vals = Object.values(st).filter(Boolean);
      res.checks.cuatroEstados = Object.fromEntries(Object.entries(st).map(([k, v]) => [k, v ? `${v.state}·${v.h}px·${v.lines}l` : 'no visto']));
      res.checks.mismoAlto = vals.length === 4 && new Set(vals.map(v => v.h)).size === 1;
      res.checks.mismaSuperficie = vals.length === 4 && new Set(vals.map(v => v.bg + v.bd + v.sh)).size === 1;
      res.checks.textoCabe = vals.every(v => v.fits && v.lines <= 2);
      const t44 = x => !!x && x.w >= 44 && x.h >= 44;
      res.ok = res.checks.sinScrollH && res.checks.sinScrollHBusqueda && res.checks.sinScrollHEscenarios && res.checks.mismoAlto && res.checks.mismaSuperficie && res.checks.textoCabe && res.checks.rotulosBusqueda
        && t44(res.checks.estrella) && t44(res.checks.cierreFicha) && t44(res.checks.usarMiPatrimonio);
    } catch (e) { res.ok = false; res.error = String(e.message || e).slice(0, 160); }
    if (!res.ok) bad++;
    rows.push(res);
    console.log((res.ok ? '✓ ' : '✗ ') + label + '  ' + JSON.stringify(res.checks) + (res.error ? '  ERROR ' + res.error : ''));
  }
  await env.close();
}
console.log(`\n${bad ? '✗' : '✓'} ${rows.length - bad}/${rows.length} puntos de la matriz en verde`);
process.exit(bad ? 1 : 0);
