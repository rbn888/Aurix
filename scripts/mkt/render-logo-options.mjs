import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
import fs from 'node:fs';
const D = '/Users/ruben/claude-test/portfolio/docs/marketing/logo/';
const items = [['v1-lambda-limpia.svg', '1 · Limpia'], ['v2-cristal.svg', '2 · Cristal'], ['v3-cristal-luz.svg', '3 · Cristal con luz']];
const tile = (f, s, r) => `<div style="width:${s}px;height:${s}px;border-radius:${r}px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.35)">${fs.readFileSync(D + f, 'utf8').replace('<svg ', `<svg width="${s}" height="${s}" `)}</div>`;
const col = ([f, n]) => `<div style="display:flex;flex-direction:column;align-items:center;gap:18px">${tile(f, 200, 44)}<div style="display:flex;gap:14px;align-items:center">${tile(f, 60, 14)}${tile(f, 32, 8)}</div><p style="margin:0">${n}</p></div>`;
const html = `<html><body style="margin:0;font:600 18px -apple-system,sans-serif;color:#e6ebf5">
<div style="background:#1c1f26;display:flex;gap:70px;padding:40px 50px">${items.map(col).join('')}</div>
<div style="background:#eef1f6;color:#1c1f26;display:flex;gap:70px;padding:30px 50px">${items.map(col).join('')}</div></body></html>`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 940, height: 820 }, deviceScaleFactor: 2 });
await p.setContent(html); await p.screenshot({ path: D + 'opciones-logo.png', fullPage: true }); await b.close();
