// A17M · L2 · §1 de la revisión de cierre — medidas REALES del diálogo abierto (getBoundingClientRect), su ancho
// interior, la regla que gana y la versión de styles.css servida. Activo y liquidez (más transacción, aumento y
// reducción), a 1440 y 390, mismo estado y misma escala. Uso: node scripts/plat/a17m-medidas.mjs <raíz> <etiqueta> <dir> [motor]
import path from 'node:path'; import fs from 'node:fs';
import { pw, setRoot, seedUser, ctxFor, boot, altaManual } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium'];
setRoot(ROOT); fs.mkdirSync(SHOTS, { recursive: true });
const b = await pw[ENG].launch(); const out = { motor: ENG, raiz: ROOT };
const medir = sel => p => p.evaluate(s => {
  const m = document.querySelector(s); const r = m.getBoundingClientRect(), cs = getComputedStyle(m);
  const body = m.querySelector('.modal-body, form') || m; const br = body.getBoundingClientRect(), bs = getComputedStyle(body);
  const interior = Math.round(br.width - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight));
  const sub = [...m.querySelectorAll('.btn-submit')].find(x => x.getClientRects().length);
  // Regla que gana: la última hoja/regla aplicable que declara max-width para este elemento.
  let gana = null;
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (_) { continue; }
    const walk = (list, media) => { for (const ru of list) {
      if (ru.cssRules && ru.media) { if (matchMedia(ru.media.mediaText).matches) walk(ru.cssRules, ru.media.mediaText); continue; }
      if (ru.style && ru.style.maxWidth && ru.selectorText) { try { if (m.matches(ru.selectorText)) gana = { selector: ru.selectorText, maxWidth: ru.style.maxWidth, media: media || null, hoja: (sh.href || 'inline').split('/').pop() }; } catch (_) {} } } };
    walk(rules, null); }
  return { css: { x: Math.round(r.left), ancho: Math.round(r.width), alto: Math.round(r.height) }, fisico: { x0: Math.round(r.left * devicePixelRatio), x1: Math.round(r.right * devicePixelRatio) }, interior, maxWidth: cs.maxWidth, minHeight: cs.minHeight, reglaQueGana: gana,
    confirmar: sub ? { ancho: Math.round(sub.getBoundingClientRect().width), alto: Math.round(sub.getBoundingClientRect().height) } : null };
}, sel);
for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
  const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768, session: seedUser(`med.${LABEL}.${tag}.${ENG}@example.test`) }); const { p } = await boot(c);
  const css = await p.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute('href')).filter(h => /styles\.css/.test(h)));
  out.hojaServida = css; out.cacheControl = 'no-store (la sonda sirve cada fichero sin caché)';
  await altaManual(p, ENG, 'Apple', 3, 'stocks');
  const id = await p.evaluate(() => (assets.find(a => a && a.qty > 0) || {}).id);
  const casos = [
    ['activo', async () => { await p.evaluate(() => openModal()); await p.waitForTimeout(500); await p.evaluate(() => { const x = document.querySelector('.add-v2-card[data-pick="stocks"]'); if (x) x.click(); }); await p.waitForTimeout(400); await p.fill('#assetSearch', 'Microsoft').catch(() => {}); await p.waitForTimeout(1200); const s = await p.$('#assetSuggestions > *'); if (s) await s.click(); await p.waitForTimeout(700); await p.fill('#assetQty', '2').catch(() => {}); }, '#modalOverlay .modal'],
    ['liquidez', async () => { await p.evaluate(() => openLiquidityModal()); await p.waitForTimeout(500); await p.fill('#liquidityQty', '1250,50'); }, '#liquidityOverlay .modal'],
    ['transaccion', async () => { await p.evaluate(i => openTxModal(i), id); await p.waitForTimeout(500); }, '#txOverlay .modal'],
    ['aumento', async () => { await p.evaluate(i => openAddModal(i), id); await p.waitForTimeout(500); }, '#addOverlay .modal'],
    ['reduccion', async () => { await p.evaluate(i => openReduceModal(i), id); await p.waitForTimeout(500); }, '#reduceOverlay .modal'],
  ];
  for (const [n, abrir, sel] of casos) {
    await abrir(); await p.waitForTimeout(400);
    out[`${n}-${tag}`] = await medir(sel)(p);
    await p.screenshot({ path: path.join(SHOTS, `${LABEL}-medida-${n}-${tag}-${ENG}.png`) });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { try { closeModal(); closeLiquidityModal(); } catch (_) {} document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); document.body.classList.remove('modal-open'); });
  }
  await c.close();
}
console.log(JSON.stringify(out, null, 1)); await b.close();
