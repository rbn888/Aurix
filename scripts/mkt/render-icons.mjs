import { createRequire } from 'module';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
import fs from 'node:fs';
const [, , out] = process.argv;
const a = fs.readFileSync('/Users/ruben/claude-test/portfolio/icon.svg', 'utf8');
const b = fs.readFileSync('/Users/ruben/claude-test/portfolio/landing/icon.svg', 'utf8');
const c = fs.readFileSync('/Users/ruben/claude-test/portfolio/docs/marketing/logo/icono-web-corregido.svg', 'utf8');
const html = `<html><body style="margin:0;background:#1c1f26;font:600 18px -apple-system,sans-serif;color:#e6ebf5;display:flex;gap:60px;padding:40px">
<div style="text-align:center"><div style="width:220px;height:220px;border-radius:48px;overflow:hidden">${a.replace('<svg ', '<svg width="220" height="220" ')}</div><p>1 · App (hoy)</p></div>
<div style="text-align:center"><div style="width:220px;height:220px;border-radius:48px;overflow:hidden">${b.replace('<svg ', '<svg width="220" height="220" ')}</div><p>2 · Web (hoy, roto)</p></div>
<div style="text-align:center"><div style="width:220px;height:220px;border-radius:48px;overflow:hidden">${c.replace('<svg ', '<svg width="220" height="220" ')}</div><p>3 · Web corregido</p></div></body></html>`;
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 900, height: 340 } });
await p.setContent(html); await p.screenshot({ path: out }); await br.close();
