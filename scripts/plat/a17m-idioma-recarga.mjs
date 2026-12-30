// A17M · L2 · cierre — idioma tras CAMBIAR y tras RECARGAR (Academia/Academy, menú y ajustes en el mismo orden,
// versión solo en Soporte, nombres de los ✕) y P09 de este lote: un único foco visible en buscador y Academia,
// también con contraste forzado. Cuatro pestañas móviles intactas. Uso: node … <raíz> <etiqueta> <dir> [motor]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium']; setRoot(ROOT);
const b = await pw[ENG].launch(); const out = {};
const leer = p => p.evaluate(() => ({
  lang: document.documentElement.lang,
  academia: [...document.querySelectorAll('.header-tab--academy, .menu-item--academy')].map(e => e.textContent.replace(/\s+/g, ' ').trim()),
  academiaHref: [...document.querySelectorAll('.header-tab--academy, .menu-item--academy')].map(e => e.getAttribute('href')),
  menu: [...document.querySelectorAll('#menuPanel [data-account-section]')].map(e => e.dataset.accountSection),
  carril: [...document.querySelectorAll('.settings-nav-item')].map(e => e.dataset.settingsPane),
  version: [...document.querySelectorAll('.settings-techinfo')].map(e => (e.closest('[data-pane]') || {}).dataset?.pane + ':' + e.querySelector('.settings-techinfo-label').textContent.trim()),
  cierres: [...new Set(['reduceClose', 'addClose', 'liquidityClose', 'txClose', 'upgradeClose', 'healthClose'].map(i => document.getElementById(i).getAttribute('aria-label')))],
  pestanasMovil: [...document.querySelectorAll('#bottomNav [data-tab]')].filter(e => e.getClientRects().length).map(e => e.dataset.tab).join(','),
}));
for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
  for (const L of ['es', 'en']) {
    const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768, session: seedUser(`idi.${LABEL}.${tag}.${L}.${ENG}@example.test`) });
    await c.addInitScript(l => { try { if (!sessionStorage.getItem('a17m_l')) { localStorage.setItem('portfolio_lang', l); sessionStorage.setItem('a17m_l', '1'); } } catch (_) {} }, L);
    const { p, errs } = await boot(c);
    const r = { inicio: await leer(p) };
    const otro = L === 'es' ? 'en' : 'es';
    await p.evaluate(x => switchLang(x), otro); await p.waitForTimeout(400);
    r.trasCambiar = await leer(p);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof aurixOpenImport === 'function' && !!currentUser && window.__AURIX_SPLASH_HIDDEN, null, { timeout: 90000 }); await p.waitForTimeout(1500);
    r.trasRecargar = await leer(p);
    if (tag === '1440') {
      await p.evaluate(() => { const m = document.getElementById('menuToggle'); m.click(); }); await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(SHOTS, `${LABEL}-menu-academia-${otro}-recargado-${tag}-${ENG}.png`) });
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      // Teclado: foco en la pestaña Academia de la cabecera (un único indicador).
      await p.focus('.header-tab--academy'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
      r.focoAcademia = await p.evaluate(() => { const a = document.activeElement; if (!a || !a.classList.contains('header-tab--academy')) return 'sin foco: ' + (a && (a.id || a.className)); const s = getComputedStyle(a); return s.outlineStyle + ' ' + s.outlineWidth; });
      // Contraste forzado: el buscador conserva un contorno (de sistema).
      await p.emulateMedia({ forcedColors: 'active' }).catch(() => {});
      await p.evaluate(() => { const x = document.getElementById('headerSearch'); x.click(); }); await p.waitForTimeout(400);
      await p.focus('#globalSearchInput'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(150);
      r.buscadorContrasteForzado = await p.evaluate(() => { const i = document.getElementById('globalSearchInput'), w = i.parentElement; return { forzado: matchMedia('(forced-colors: active)').matches, contenedor: getComputedStyle(w).outlineStyle + ' ' + getComputedStyle(w).outlineWidth, campo: getComputedStyle(i).outlineStyle }; });
      await p.screenshot({ path: path.join(SHOTS, `${LABEL}-buscador-contraste-forzado-${tag}-${ENG}.png`) });
    }
    r.errores = errs.length;
    out[`${tag}-${L}`] = r; await c.close();
  }
}
console.log(JSON.stringify(out, null, 1)); await b.close();
