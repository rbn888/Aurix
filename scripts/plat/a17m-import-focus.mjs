// A17M · L2 · P13 — foco al abrir Importar y vuelta al origen al cancelar (Configuración y «Añadir»).
// Uso: node scripts/plat/a17m-import-focus.mjs <raíz> <etiqueta> <dir capturas> [motor]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium']; setRoot(ROOT);
const b = await pw[ENG].launch(); const out = {};
const who = p => p.evaluate(() => { const e = document.activeElement; return e ? (e.id || e.className || e.tagName) : null; });
for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
  const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768, session: seedUser(`imp.${LABEL}.${tag}.${ENG}@example.test`) }); const { p } = await boot(c);
  await p.evaluate(() => openSettingsPanel('data')); await p.waitForTimeout(600);
  await p.focus('#settingsImportBtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  const a1 = await who(p); await p.screenshot({ path: path.join(SHOTS, `${LABEL}-importar-abierto-${tag}-${ENG}.png`) });
  await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  const a2 = { focus: await who(p), ajustes: await p.evaluate(() => document.getElementById('settingsOverlay').classList.contains('open')) };
  await p.evaluate(() => openSettingsPanel('data')); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(SHOTS, `${LABEL}-ajustes-datos-zona-${tag}-${ENG}.png`) });
  await p.evaluate(() => closeSettingsPanel()); await p.waitForTimeout(400);
  // Desde «Añadir»: el enlace «¿Tienes muchos? Impórtalos…» y cancelar con la ✕.
  await p.evaluate(() => { openModal(); }); await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.querySelector('.add-v2-card[data-pick="stocks"]'); if (b) b.click(); }); await p.waitForTimeout(500);
  const hasLink = await p.evaluate(() => { const l = document.getElementById('addImportLink'); return !!(l && l.getClientRects().length); });
  if (hasLink) { await p.click('#addImportLink'); await p.waitForTimeout(700); }
  const a3 = await who(p);
  if (hasLink) { await p.click('#importOverlay [data-imp-close]'); await p.waitForTimeout(600); }
  const a4 = await who(p);
  out[tag] = { abrirDesdeAjustes: a1, escape: a2, enlaceAnadir: hasLink, abrirDesdeAnadir: a3, cerrarX: a4 };
  await c.close();
}
console.log(JSON.stringify(out)); await b.close();
