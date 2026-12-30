// A17M · L2 · P15 — acceso: textos por intención (ES/EN), aviso de formato, correo al cambiar de idioma y
// que nada revela si la cuenta existe. OTP simulado; nada sale de la máquina.
// Uso: node scripts/plat/a17m-login.mjs <raíz> <etiqueta> <dir capturas> [motor]
import path from 'node:path';
import { pw, setRoot, seedUser, ctxFor } from './a17m-lib.mjs';
const [ROOT, LABEL, SHOTS, ENG] = [path.resolve(process.argv[2]), process.argv[3], path.resolve(process.argv[4]), process.argv[5] || 'chromium']; setRoot(ROOT);
const b = await pw[ENG].launch(); const out = {};
const txt = p => p.evaluate(() => ({ t: document.querySelector('.beta-access-label').textContent.trim(), h: document.querySelector('.beta-hint').textContent.trim(), btn: document.getElementById('auth-submit').innerText.trim(), inputs: document.querySelectorAll('#authSection input').length, avisoCodigo: (() => { const e = document.getElementById('lgCodeHint'); return e && !e.hidden && e.getClientRects().length ? e.textContent.trim() : null; })(), describedby: document.getElementById('email').getAttribute('aria-describedby') }));
for (const [w, h, tag] of [[390, 844, '390'], [1440, 900, '1440']]) {
  for (const [q, name] of [['?lang=es', 'recurrente-es'], ['?lang=en', 'recurrente-en'], ['?lang=es&cta=hero', 'alta-es'], ['?lang=en&cta=hero', 'alta-en'], ['?lang=es&cta=login', 'login-es']]) {
    const { c } = await ctxFor(b, { w, h, dpr: 2, mobile: w < 768 }); const p = await c.newPage();
    await p.goto('https://app.aurixsystem.io/login.html' + q, { waitUntil: 'load' }); await p.waitForTimeout(700);
    out[`${name}-${tag}`] = await txt(p);
    if (tag === '390' || name.startsWith('alta-es') || name === 'recurrente-es') await p.screenshot({ path: path.join(SHOTS, `${LABEL}-acceso-${name}-${tag}-${ENG}.png`) });
    if (name === 'recurrente-es' && tag === '390') {
      await p.fill('#email', 'ana@ejemplo'); await p.keyboard.press('Tab'); await p.waitForTimeout(300);
      const fmt = await p.evaluate(() => ({ err: document.getElementById('auth-error').innerText.trim(), invalid: document.getElementById('email').getAttribute('aria-invalid'), focus: document.activeElement && (document.activeElement.id || document.activeElement.textContent.trim().slice(0, 20)) }));
      await p.screenshot({ path: path.join(SHOTS, `${LABEL}-acceso-formato-${tag}-${ENG}.png`) });
      await p.click('[data-lg-lang="en"]'); await p.waitForTimeout(300);
      const sw = await p.evaluate(() => ({ email: document.getElementById('email').value, err: document.getElementById('auth-error').innerText.trim(), t: document.querySelector('.beta-access-label').textContent.trim() }));
      await p.fill('#email', 'ana@ejemplo.com'); await p.waitForTimeout(200);
      const fixd = await p.evaluate(() => ({ err: document.getElementById('auth-error').innerText.trim(), invalid: document.getElementById('email').getAttribute('aria-invalid') }));
      out.formato = { alSalir: fmt, alCambiarIdioma: sw, alCorregir: fixd };
    }
    await c.close();
  }
}
// Cuenta existente frente a nueva: mismo texto tras pedir el código.
const seen = [];
for (const email of ['existe@example.test', 'nueva@example.test']) {
  if (email.startsWith('existe')) seedUser(email);
  const { c } = await ctxFor(b, { w: 390, h: 844, mobile: true }); const p = await c.newPage();
  await p.goto('https://app.aurixsystem.io/login.html?lang=es', { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.fill('#email', email); await p.click('#auth-submit'); await p.waitForSelector('#otpSection', { state: 'visible', timeout: 15000 }).catch(() => {});
  seen.push(await p.evaluate(() => [...document.querySelectorAll('#otpSection, #authSection, #auth-error')].filter(e => e.getClientRects().length).map(e => e.innerText.replace(/\S+@example\.test/g, '<correo>').replace(/\s+/g, ' ').trim()).join(' | ')));
  await c.close();
}
out.mismaRespuesta = seen[0] === seen[1]; out.respuesta = seen[0];
console.log(JSON.stringify(out, null, 1)); await b.close();
