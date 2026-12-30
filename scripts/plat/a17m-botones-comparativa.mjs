// A17M · L2 · cierre §4 — comparativa LOCAL de botones secundarios (no cambia el producto): A actual, B compactos,
// C compactos + acabado translúcido discreto (sin backdrop-filter). Mismo estado, misma escala; captura del diálogo y
// medidas. La acción principal no se toca. Uso: node … <raíz> <dir> [motor]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot, altaManual } from './a17m-lib.mjs';
const [ROOT, SHOTS, ENG] = [path.resolve(process.argv[2]), path.resolve(process.argv[3]), process.argv[4] || 'chromium']; setRoot(ROOT);
const VAR = {
  A: '',
  B: `.modal--sm .type-toggle:has(.liq-btn) { justify-content: flex-start; } .modal--sm .liq-btn { flex: 0 0 auto; min-width: 104px; }
      .modal--sm #txTypeToggle .type-btn { flex: 0 0 auto; min-width: 104px; }`,
  C: `.modal--sm .type-toggle:has(.liq-btn) { justify-content: flex-start; } .modal--sm .liq-btn { flex: 0 0 auto; min-width: 104px; }
      .modal--sm #txTypeToggle .type-btn { flex: 0 0 auto; min-width: 104px; }
      .modal--sm :is(.liq-btn, .liq-source-pill, .type-btn):not(.active) { background: rgba(255,255,255,.045); border-color: rgba(255,255,255,.12); border-top-color: rgba(255,255,255,.22); box-shadow: 0 1px 2px rgba(0,0,0,.28); }`,
};
const b = await pw[ENG].launch(); const out = {};
for (const [w, h, tag] of [[390, 844, '390'], [1440, 900, '1440']]) {
  const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768, session: seedUser(`bot.${tag}.${ENG}@example.test`) }); const { p } = await boot(c);
  await altaManual(p, ENG, 'Apple', 3, 'stocks'); const id = await p.evaluate(() => (assets.find(a => a && a.qty > 0) || {}).id);
  for (const [k, css] of Object.entries(VAR)) {
    await p.evaluate(s => { let st = document.getElementById('a17mVar'); if (!st) { st = document.createElement('style'); st.id = 'a17mVar'; document.head.appendChild(st); } st.textContent = s; }, css);
    for (const [n, abrir, sel] of [['liquidez', () => p.evaluate(() => openLiquidityModal()), '#liquidityOverlay .modal'], ['transaccion', () => p.evaluate(i => openTxModal(i), id), '#txOverlay .modal']]) {
      await abrir(); await p.waitForTimeout(500);
      out[`${tag}-${n}-${k}`] = await p.evaluate(s => { const m = document.querySelector(s); const r = q => { const x = q.getBoundingClientRect(); return Math.round(x.width) + '×' + Math.round(x.height); };
        return { secundarios: [...m.querySelectorAll('.liq-btn, .liq-source-pill, #txTypeToggle .type-btn')].map(x => x.textContent.trim() + ' ' + r(x)), principal: r([...m.querySelectorAll('.btn-submit')].find(x => x.getClientRects().length)) }; }, sel);
      const el = await p.$(sel); await el.screenshot({ path: path.join(SHOTS, `comparativa-botones-${k}-${n}-${tag}-${ENG}.png`) });
      await p.keyboard.press('Escape'); await p.waitForTimeout(250);
      await p.evaluate(() => { try { closeLiquidityModal(); } catch (_) {} document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); document.body.classList.remove('modal-open'); });
    }
  }
  await c.close();
}
console.log(JSON.stringify(out, null, 1)); await b.close();
