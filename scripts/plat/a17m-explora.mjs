// Exploración (no es prueba): mide el estado actual de lo que toca el Lote 2.
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
const ROOT = path.resolve(process.argv[2] || '.'); setRoot(ROOT);
const E = process.argv[3] || 'chromium';
const W = +(process.argv[4] || 390);
const browser = await pw[E].launch();
const usr = seedUser(`explora.${W}@example.test`);
const { c } = await ctxFor(browser, { w: W, h: W < 768 ? 844 : 900, dpr: 2, mobile: W < 768, session: usr });
const { p, errs } = await boot(c);
const out = {};
// buscador global
await p.evaluate(() => { const b = document.getElementById('headerSearch'); if (b && b.getClientRects().length) b.click(); else if (typeof openGlobalSearch === 'function') openGlobalSearch(); });
await p.waitForTimeout(600);
await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(200);
out.gs = await p.evaluate(() => { const i = document.getElementById('globalSearchInput'), w = i && i.closest('.gs-input-wrap'); if (!i) return 'sin input'; const a = getComputedStyle(i), b = getComputedStyle(w);
  return { active: document.activeElement && document.activeElement.id, inOutline: a.outlineStyle + ' ' + a.outlineWidth + ' ' + a.outlineColor, inRadius: a.borderRadius, inBox: a.boxShadow, wrapRadius: b.borderRadius, wrapBorder: b.borderColor, wrapBox: b.boxShadow, wrapOutline: b.outlineStyle + ' ' + b.outlineWidth, fv: i.matches(':focus-visible') }; });
await p.screenshot({ path: `/tmp/claude-501/a17m-gs-${W}-${E}.png` }).catch(() => {});
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
// liquidez
await p.evaluate(() => openLiquidityModal()); await p.waitForTimeout(500);
out.liq = await p.evaluate(() => { const m = document.querySelector('#liquidityOverlay .modal'), btn = m.querySelector('.btn-submit'), cs = getComputedStyle(btn), r = btn.getBoundingClientRect(), mr = m.getBoundingClientRect();
  const curr = [...m.querySelectorAll('.liq-btn')].map(b => { const q = b.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; });
  const pills = [...m.querySelectorAll('.liq-source-pill')].map(b => Math.round(b.getBoundingClientRect().height));
  const x = m.querySelector('.modal-close'); const xr = x.getBoundingClientRect();
  return { modalW: Math.round(mr.width), btn: [Math.round(r.width), Math.round(r.height)], bg: cs.backgroundColor, pad: cs.padding, curr, pills, close: [Math.round(xr.width), Math.round(xr.height), x.getAttribute('aria-label')], focus: document.activeElement && document.activeElement.id }; });
await p.screenshot({ path: `/tmp/claude-501/a17m-liq-${W}-${E}.png` }).catch(() => {});
await p.evaluate(() => closeLiquidityModal()); await p.waitForTimeout(300);
// labels de idioma
out.aria = await p.evaluate(() => [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).filter(v => /^(Close|Watch|Unwatch|Search|Settings)/.test(v)).slice(0, 30));
out.academy = await p.evaluate(() => [...document.querySelectorAll('.header-tab--academy, .menu-item--academy')].map(e => e.innerText.replace(/\s+/g, ' ')));
out.menu = await p.evaluate(() => [...document.querySelectorAll('#menuPanel .menu-item')].map(e => e.innerText.trim()));
out.rail = await p.evaluate(() => [...document.querySelectorAll('.settings-nav-item')].map(e => e.innerText.trim()));
out.errs = errs.slice(0, 3);
console.log(JSON.stringify(out, null, 1));
await browser.close();
