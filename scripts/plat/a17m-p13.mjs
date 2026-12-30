// A17M · L2 · cierre · P13 — importar desde «Añadir» y desde Ajustes: foco en el título (al abrir y tras leer el
// archivo), excluir una fila, cancelar y volver; y con poco alto (teclado abierto, 390 × 420) el pie fijo no tapa el
// campo enfocado ni los avisos. Fixture ficticio. Uso: node … <raíz> <etiqueta> <dir> [motor]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor, boot } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium']; setRoot(ROOT);
const FIX = path.join(path.dirname(new URL(import.meta.url).pathname), 'a16-fixtures');
const b = await pw[ENG].launch(); const out = {};
const who = p => p.evaluate(() => { const e = document.activeElement; return e ? (e.id || e.className || e.tagName) : null; });
async function cargar(p, f) {
  await p.setInputFiles('#impFile', path.join(FIX, f));
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(300); if (await p.evaluate(() => !!document.querySelector('[data-imp-go]'))) break; }
  await p.waitForTimeout(300);
}
for (const [w, h, tag] of [[390, 844, '390'], [1440, 900, '1440']]) {
  const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768, session: seedUser(`p13.${LABEL}.${tag}.${ENG}@example.test`) }); const { p } = await boot(c);
  const r = {};
  // Desde «Añadir»
  await p.evaluate(() => openModal()); await p.waitForTimeout(400);
  await p.evaluate(() => { const x = document.querySelector('.add-v2-card[data-pick="stocks"]'); if (x) x.click(); }); await p.waitForTimeout(400);
  await p.click('#addImportLink'); await p.waitForTimeout(600);
  r.anadir_alAbrir = await who(p);
  await cargar(p, 'tres-posiciones.csv');
  r.anadir_trasLeer = await who(p);
  r.filas = await p.evaluate(() => [...document.querySelectorAll('[data-imp-on]')].map(x => x.checked));
  const boton0 = await p.evaluate(() => document.querySelector('[data-imp-go]').textContent.trim());
  await p.click('.imp-row [data-imp-on] >> nth=0').catch(async () => { await p.evaluate(() => { const x = document.querySelector('[data-imp-on]'); x.click(); }); });
  await p.waitForTimeout(200);
  r.excluir = { antes: boton0, despues: await p.evaluate(() => document.querySelector('[data-imp-go]').textContent.trim()), marcadas: await p.evaluate(() => [...document.querySelectorAll('[data-imp-on]')].map(x => x.checked)) };
  await p.screenshot({ path: path.join(SHOTS, `${LABEL}-p13-revision-excluida-${tag}-${ENG}.png`) });
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  r.anadir_cancelar = { foco: await who(p), posiciones: await p.evaluate(() => assets.filter(a => a && a.qty > 0).length) };
  // Desde Ajustes
  await p.evaluate(() => openSettingsPanel('data')); await p.waitForTimeout(500);
  await p.focus('#settingsImportBtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  r.ajustes_alAbrir = await who(p);
  await cargar(p, 'tres-posiciones.csv');
  r.ajustes_trasLeer = await who(p);
  await p.click('#importOverlay [data-imp-close]'); await p.waitForTimeout(700);
  r.ajustes_cancelar = { foco: await who(p), ajustesAbiertos: await p.evaluate(() => document.getElementById('settingsOverlay').classList.contains('open')) };
  await p.evaluate(() => closeSettingsPanel()); await p.waitForTimeout(300);
  // Teclado abierto (sólo móvil): alto útil reducido; enfocar el último campo de cantidad.
  if (w < 768) {
    await p.setViewportSize({ width: 390, height: 420 });
    await p.evaluate(() => aurixOpenImport()); await p.waitForTimeout(500);
    await cargar(p, 'filas-dudosas.csv');
    const qs = await p.$$('[data-imp-qty]');
    if (qs.length) { await qs[qs.length - 1].focus(); await p.waitForTimeout(400); }
    r.tecladoAbierto = await p.evaluate(() => {
      const f = document.activeElement, foot = document.querySelector('.imp-actions');
      const a = f.getBoundingClientRect(), z = foot.getBoundingClientRect();
      const notas = [...document.querySelectorAll('#impBody .imp-note.is-warn, #impBody .imp-err')].filter(n => n.getClientRects().length);
      const sheet = document.querySelector('#importOverlay .rec-sheet'); sheet.scrollTop = sheet.scrollHeight;
      const ult = notas.length ? notas[notas.length - 1].getBoundingClientRect() : null; const z2 = foot.getBoundingClientRect();
      return { campo: [Math.round(a.top), Math.round(a.bottom)], pie: [Math.round(z.top), Math.round(z.bottom)], campoTapado: a.bottom > z.top + 1 && a.top < z.bottom,
        ultimoAvisoAlFinal: ult ? { aviso: [Math.round(ult.top), Math.round(ult.bottom)], pie: [Math.round(z2.top), Math.round(z2.bottom)], tapado: ult.bottom > z2.top + 1 } : 'sin avisos' };
    });
    await p.screenshot({ path: path.join(SHOTS, `${LABEL}-p13-teclado-abierto-390x420-${ENG}.png`) });
  }
  out[tag] = r; await c.close();
}
console.log(JSON.stringify(out, null, 1)); await b.close();
