// A17M · L2 · P13/P14 — Configuración: orden del menú y del carril, dónde se ve la versión, y captura.
// Uso: node scripts/plat/a17m-settings-shots.mjs <raíz> <etiqueta> <dir capturas>
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4])]; setRoot(ROOT);
const b = await pw.chromium.launch(); const out = {};
for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
  const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768, session: seedUser(`aj.${LABEL}.${tag}@example.test`) }); const { p } = await boot(c);
  out[tag] = await p.evaluate(() => ({ menu: [...document.querySelectorAll('#menuPanel [data-account-section]')].map(e => e.textContent.trim()), rail: [...document.querySelectorAll('.settings-nav-item')].map(e => e.textContent.trim()) }));
  for (const pane of ['data', 'help']) {
    await p.evaluate(s => openSettingsPanel(s), pane); await p.waitForTimeout(700);
    out[tag][pane] = await p.evaluate(() => [...document.querySelectorAll('.settings-techinfo')].filter(e => e.getClientRects().length).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    await p.screenshot({ path: path.join(SHOTS, `${LABEL}-ajustes-${pane}-${tag}-chromium.png`) });
    await p.evaluate(() => closeSettingsPanel()); await p.waitForTimeout(300);
  }
  await c.close();
}
console.log(JSON.stringify(out, null, 1)); await b.close();
