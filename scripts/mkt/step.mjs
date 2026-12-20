// AUR-003 · Ejecuta un paso en el navegador limpio abierto con --remote-debugging-port=9333.
// Uso: node step.mjs "<cuerpo async con `page`, `shot(nombre)` y `text()`>"
import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const OUT = new URL('../../qa-aur003/', import.meta.url).pathname;
const b = await chromium.connectOverCDP('http://127.0.0.1:9333');
const ctx = b.contexts()[0];
let page = ctx.pages().filter(p => !p.url().startsWith('devtools'))[0] || await ctx.newPage();
const shot = async (n, full = false) => { await page.screenshot({ path: OUT + n + '.png', fullPage: full }); return OUT + n + '.png'; };
const text = async (n = 2500) => (await page.evaluate(() => document.body.innerText)).slice(0, n);
const fn = new Function('page', 'shot', 'text', 'ctx', 'return (async () => {' + process.argv[2] + '})()');
try { const r = await fn(page, shot, text, ctx); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); }
catch (e) { console.log('ERROR', e.message); }
console.log('URL:', ctx.pages().map(p => p.url()).join(' | '));
await b.close().catch(() => {});
