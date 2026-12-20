// AUR-002 · ¿la app conserva los parámetros del enlace al mandar a una persona sin sesión al acceso?
import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const b = await chromium.launch(); const p = await (await b.newContext({ locale: 'es-ES' })).newPage();
for (const u of ['https://app.aurixsystem.io/?langhint=es&utm_source=landing&from=hero', 'https://app.aurixsystem.io/?langhint=es&intent=premium&plan=annual']) {
  await p.goto(u, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(2500); console.log(u.split('?')[1], '=>', p.url());
}
await b.close();
