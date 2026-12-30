// A17M · Lote 2 · capturas y medidas de los cinco formularios (liquidez, activo, transacción, aumento, reducción).
// Uso: PW_NODE_MODULES=… node scripts/plat/a17m-forms-shots.mjs <raíz> <etiqueta> <dir capturas> [motor]
import path from 'node:path'; import fs from 'node:fs';
import { pw, setRoot, seedUser, ctxFor, boot, altaManual } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium'];
setRoot(ROOT); fs.mkdirSync(SHOTS, { recursive: true });
const browser = await pw[ENG].launch();
const measure = sel => (p => p.evaluate(s => {
  const m = document.querySelector(s); if (!m) return null; const mr = m.getBoundingClientRect();
  const btns = [...m.querySelectorAll('button')].filter(b => b.getClientRects().length && !b.closest('.modal-header'));
  const sub = m.querySelector('.btn-submit:not([style*="display: none"])');
  const x = m.querySelector('.modal-close');
  const r = q => { const b = q.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
  return { modal: r(m), submit: sub ? { size: r(sub), bg: getComputedStyle(sub).backgroundColor, text: sub.innerText.trim() } : null,
    smallTargets: btns.filter(b => b.getBoundingClientRect().height < 44).map(b => (b.innerText.trim() || b.getAttribute('aria-label') || b.className).slice(0, 18) + ':' + Math.round(b.getBoundingClientRect().height)),
    close: x ? { size: r(x), label: x.getAttribute('aria-label') } : null, overflowX: m.scrollWidth > m.clientWidth + 1, bottomVisible: mr.bottom <= innerHeight + 1 };
}, sel));
const res = {};
for (const [w, h, tag] of [[390, 844, '390'], [320, 640, '320'], [1440, 900, '1440']]) {
  const usr = seedUser(`form.${LABEL}.${tag}.${ENG}@example.test`);
  const { c } = await ctxFor(browser, { w, h, dpr: 2, mobile: w < 768, session: usr });
  const { p } = await boot(c);
  await altaManual(p, ENG, 'Apple', 3, 'stocks');
  const id = await p.evaluate(() => (assets.find(a => a && a.qty > 0) || {}).id);
  const flows = [
    ['liquidez', () => p.evaluate(() => openLiquidityModal()), '#liquidityOverlay .modal', async () => { await p.fill('#liquidityQty', '1250,50'); }],
    ['activo', () => p.evaluate(() => openModal()), '#modalOverlay .modal', async () => { await p.evaluate(() => { const b = document.querySelector('.add-v2-card[data-pick="stocks"]'); if (b) b.click(); }); await p.waitForTimeout(400); await p.fill('#assetSearch', 'Microsoft').catch(() => {}); await p.waitForTimeout(1200); const s = await p.$('#assetSuggestions > *'); if (s) await s.click(); await p.waitForTimeout(700); await p.fill('#assetQty', '2').catch(() => {}); }],
    ['transaccion', () => p.evaluate(i => openTxModal(i), id), '#txOverlay .modal', async () => { await p.fill('#txQty', '1'); await p.fill('#txPrice', '190,00'); }],
    ['aumento', () => p.evaluate(i => openAddModal(i), id), '#addOverlay .modal', async () => { await p.fill('#addQty', '1'); }],
    ['reduccion', () => p.evaluate(i => openReduceModal(i), id), '#reduceOverlay .modal', async () => { await p.fill('#reduceQty', '1'); }],
  ];
  for (const [name, open, sel, fill] of flows) {
    await open(); await p.waitForTimeout(700); await fill().catch(() => {}); await p.waitForTimeout(500);
    res[`${name}-${tag}`] = await measure(sel)(p);
    await p.screenshot({ path: path.join(SHOTS, `${LABEL}-form-${name}-${tag}-${ENG}.png`) });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { try { closeModal(); closeLiquidityModal(); } catch (_) {} document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); document.body.classList.remove('modal-open'); });
    await p.waitForTimeout(250);
  }
  await c.close();
}
console.log(JSON.stringify(res, null, 0).replace(/\},"/g, '},\n"'));
await browser.close();
