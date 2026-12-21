import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
import fs from 'node:fs';
const [, , src, out, size = '512'] = process.argv; const n = +size;
const svg = fs.readFileSync(src, 'utf8').replace('<svg ', `<svg width="${n}" height="${n}" `);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: n, height: n } });
await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
await p.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: n, height: n } }); await b.close();
