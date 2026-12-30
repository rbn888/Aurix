// A17M · L2 · matriz móvil del lote: anchos 320-1440, horizontal corta y zoom 200 %, Chromium y WebKit.
// Por cada vista: sin desborde horizontal; buscador con UN indicador de foco; formulario de liquidez con confirmación
// ≥ 44 px, visible o alcanzable con scroll y sin desborde; ✕ con nombre; acceso con un campo y sin desborde.
// Uso: node scripts/plat/a17m-matriz.mjs <raíz> [motor…]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
setRoot(path.resolve(process.argv[2]));
const ENGINES = process.argv.slice(3).length ? process.argv.slice(3) : ['chromium', 'webkit'];
const VIEWS = [[320, 640, 2, '320'], [360, 780, 3, '360'], [390, 844, 3, '390'], [430, 932, 3, '430'], [768, 1024, 2, '768'], [1024, 768, 2, '1024'], [1440, 900, 1, '1440'], [844, 390, 3, 'horizontal-844x390'], [720, 450, 2, 'zoom200-1440']];
const rows = []; let fails = 0;
for (const E of ENGINES) {
  const b = await pw[E].launch();
  for (const [w, h, dpr, tag] of VIEWS) {
    const mobile = w < 768 || tag.startsWith('horizontal');
    const { c } = await ctxFor(b, { w, h, dpr, mobile, session: seedUser(`mx.${E}.${tag}@example.test`) });
    const r = { E, tag };
    try {
      const { p, errs } = await boot(c);
      r.sinDesborde = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
      await p.evaluate(() => { const b = document.getElementById('headerSearch'); if (b && b.getClientRects().length) b.click(); else openGlobalSearch(); }); await p.waitForTimeout(500);
      await p.focus('#globalSearchInput').catch(() => {}); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(150);
      r.focoBuscador = await p.evaluate(() => { const i = document.getElementById('globalSearchInput'); if (document.activeElement !== i) return 'sin foco'; const a = getComputedStyle(i).outlineStyle, w = getComputedStyle(i.parentElement).outlineStyle; return (a === 'none' && w === 'solid') ? 'uno' : `campo:${a} contenedor:${w}`; });
      await p.keyboard.press('Escape'); await p.waitForTimeout(250);
      await p.evaluate(() => openLiquidityModal()); await p.waitForTimeout(500);
      r.liquidez = await p.evaluate(() => { const m = document.querySelector('#liquidityOverlay .modal'), s = m.querySelector('.btn-submit'); s.scrollIntoView({ block: 'nearest' }); const q = s.getBoundingClientRect();
        return { alto: Math.round(q.height), ancho: Math.round(m.getBoundingClientRect().width), alcanzable: q.bottom <= innerHeight + 1 && q.top >= 0, desborde: m.scrollWidth > m.clientWidth + 1, cierre: document.getElementById('liquidityClose').getAttribute('aria-label') }; });
      await p.evaluate(() => closeLiquidityModal());
      r.errores = errs.length;
      const { c: lc } = await ctxFor(b, { w, h, dpr, mobile }); const lp = await lc.newPage();   // sin sesión: con ella, el acceso redirige a la app
      await lp.goto('https://app.aurixsystem.io/login.html?lang=en&cta=hero', { waitUntil: 'load' }); await lp.waitForTimeout(500);
      r.acceso = await lp.evaluate(() => ({ campos: document.querySelectorAll('#authSection input').length, desborde: document.documentElement.scrollWidth > innerWidth + 1, titulo: document.querySelector('.beta-access-label').textContent.trim() }));
      await lc.close();
      const ok = r.sinDesborde && r.focoBuscador === 'uno' && r.liquidez.alto >= 44 && r.liquidez.alcanzable && !r.liquidez.desborde && r.liquidez.cierre && r.acceso.campos === 1 && !r.acceso.desborde && !r.errores;
      r.ok = !!ok; if (!ok) fails++;
    } catch (e) { r.ok = false; r.error = e.message.slice(0, 160); fails++; }
    rows.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + JSON.stringify(r));
    await c.close();
  }
  await b.close();
}
console.log(`\n${rows.length - fails} passed, ${fails} failed`);
