// A17M · L2 · cierre — formularios a 390: áreas táctiles REALES (caja + ::after), foco visible con Tab, sugerencias
// del alta desplegadas, estado de error y «teclado abierto» (390 × 450) en liquidez. Uso: node … <raíz> <etiqueta> <dir> [motor]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium']; setRoot(ROOT);
const b = await pw[ENG].launch(); const out = {};
const { c } = await ctxFor(b, { w: 390, h: 844, dpr: 3, mobile: true, session: seedUser(`m390.${LABEL}.${ENG}@example.test`) }); const { p } = await boot(c);
// Liquidez: áreas táctiles y foco.
await p.evaluate(() => openLiquidityModal()); await p.waitForTimeout(500);
out.areas = await p.evaluate(() => [...document.querySelectorAll('#liquidityOverlay .modal button')].filter(x => x.getClientRects().length).map(x => {
  const r = x.getBoundingClientRect(), a = getComputedStyle(x, '::after'); const ah = a.content !== 'none' && a.position === 'absolute' ? parseFloat(a.height) || 0 : 0;
  return { boton: (x.getAttribute('aria-label') || x.textContent).trim().slice(0, 18), caja: Math.round(r.width) + '×' + Math.round(r.height), toque: Math.round(Math.max(r.height, ah)) };
}));
const foco = [];
await p.focus('#liquidityClose');
for (let i = 0; i < 10; i++) {
  foco.push(await p.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { el: (e.id || e.textContent || e.className).trim().slice(0, 16), visible: s.outlineStyle !== 'none' || s.boxShadow !== 'none' }; }));
  await p.keyboard.press('Tab'); await p.waitForTimeout(60);
}
out.focoTab = foco;
// Error: confirmar sin importe.
await p.fill('#liquidityQty', ''); await p.click('#liquidityForm .btn-submit'); await p.waitForTimeout(400);
out.error = await p.evaluate(() => { const i = document.getElementById('liquidityQty'); return { invalido: i.getAttribute('aria-invalid'), foco: document.activeElement && document.activeElement.id, abierto: document.getElementById('liquidityOverlay').classList.contains('open'), texto: (document.querySelector('#liquidityOverlay .num-error, #liquidityOverlay [role=alert], #liquidityOverlay .input-error') || {}).textContent || null }; });
await p.screenshot({ path: path.join(SHOTS, `${LABEL}-390-liquidez-error-${ENG}.png`) });
// Teclado abierto: alto útil 450.
await p.setViewportSize({ width: 390, height: 450 }); await p.focus('#liquidityQty'); await p.waitForTimeout(300);
out.tecladoAbierto = await p.evaluate(() => { const s = document.querySelector('#liquidityForm .btn-submit'); s.scrollIntoView({ block: 'nearest' }); const r = s.getBoundingClientRect(), i = document.getElementById('liquidityQty').getBoundingClientRect();
  return { confirmarAlcanzable: r.top >= 0 && r.bottom <= innerHeight + 1, campoVisible: i.top >= 0 && i.bottom <= innerHeight + 1, alto: innerHeight }; });
await p.screenshot({ path: path.join(SHOTS, `${LABEL}-390x450-liquidez-teclado-${ENG}.png`) });
await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => closeLiquidityModal()); await p.waitForTimeout(300);
// Alta de activo: sugerencias desplegadas.
await p.evaluate(() => openModal()); await p.waitForTimeout(400);
await p.evaluate(() => { const x = document.querySelector('.add-v2-card[data-pick="stocks"]'); if (x) x.click(); }); await p.waitForTimeout(400);
await p.fill('#assetSearch', 'a'); await p.waitForTimeout(1400);
out.sugerencias = await p.evaluate(() => [...document.querySelectorAll('#assetSuggestions > *')].filter(x => x.getClientRects().length).map(x => ({ texto: x.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), alto: Math.round(x.getBoundingClientRect().height) })));
await p.screenshot({ path: path.join(SHOTS, `${LABEL}-390-alta-sugerencias-${ENG}.png`) });
console.log(JSON.stringify(out, null, 1)); await b.close();
