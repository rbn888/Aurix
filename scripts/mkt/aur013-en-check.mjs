// AUR-013 · /en/ como lo serviría Vercel (índice de carpeta con y sin barra, igual que /academy/ y /herramientas/,
// que hoy responden 200 en producción), por el dominio raíz y por www. Sirve landing/ de esta rama interceptando los
// dos hosts. Uso: node scripts/mkt/aur013-en-check.mjs
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const L = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../landing');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const status = [];
const serve = r => { const u = new URL(r.request().url()); let p = decodeURIComponent(u.pathname);
  let f = path.join(L, p); if (p.endsWith('/')) f = path.join(f, 'index.html'); else if (!path.extname(p) && fs.existsSync(path.join(f, 'index.html'))) f = path.join(f, 'index.html');
  const okf = fs.existsSync(f) && fs.statSync(f).isFile(); if (r.request().resourceType() === 'document') status.push(u.host + u.pathname + ' ' + (okf ? 200 : 404));
  return okf ? r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: 'nf' }); };
const b = await chromium.launch();
for (const host of ['https://aurixsystem.io', 'https://www.aurixsystem.io']) {
  // Persona, no robot: la portada nunca redirige a robots (navigator.webdriver o «HeadlessChrome»), y eso es correcto.
  const c = await b.newContext({ locale: 'es-ES', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  await c.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await c.route('https://aurixsystem.io/**', serve); await c.route('https://www.aurixsystem.io/**', serve);
  const p = await c.newPage(); const h = host.replace('https://', '');
  for (const q of ['/en/', '/en']) {
    const r = await p.goto(host + q, { waitUntil: 'load' }); await p.waitForTimeout(500);
    ok(`${h}${q} · 200 al pedirlo directamente, en inglés`, r.status() === 200 && (await p.getAttribute('html', 'lang')) === 'en', r.status() + ' ' + p.url());
  }
  await p.goto(host + '/en/', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(500);
  ok(`${h} · recargar /en/ sigue en /en/ e inglés`, new URL(p.url()).pathname === '/en/' && (await p.getAttribute('html', 'lang')) === 'en');
  const can = await p.getAttribute('link[rel=canonical]', 'href'), hl = await p.$$eval('link[rel=alternate][hreflang]', ls => ls.map(l => l.hreflang + '=' + l.href).sort().join(' '));
  ok(`${h} · canonical y hreflang apuntan al dominio raíz (también entrando por www)`, can === 'https://aurixsystem.io/en/' && hl === 'en=https://aurixsystem.io/en/ es=https://aurixsystem.io/ x-default=https://aurixsystem.io/', can + ' | ' + hl);
  await p.click('.header-right .lang-btn[data-lang="es"]'); await p.waitForURL(u => new URL(u).pathname === '/', { timeout: 10000 }); await p.waitForTimeout(400);
  await p.goto(host + '/', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(600);
  ok(`${h} · elegido ES con el interruptor: recargar / sigue en español`, new URL(p.url()).pathname === '/' && (await p.getAttribute('html', 'lang')) === 'es');
  await p.click('.header-right .lang-btn[data-lang="en"]'); await p.waitForURL(u => new URL(u).pathname === '/en/', { timeout: 10000 });
  await p.goto(host + '/', { waitUntil: 'load' }); await p.waitForTimeout(900);
  ok(`${h} · elegido EN: volver a / lleva a /en/ en el mismo host`, new URL(p.url()).pathname === '/en/' && new URL(p.url()).host === h, p.url());
  const links = await p.$$eval('a[href^="/"]', as => as.map(a => a.getAttribute('href').split(/[?#]/)[0]));
  const broken = [...new Set(links)].filter(q => { let f = path.join(L, q); if (q.endsWith('/')) f = path.join(f, 'index.html'); else if (!path.extname(q)) f = path.join(f, 'index.html'); return !fs.existsSync(f); });
  ok(`${h} · enlaces internos de /en/ existen (incluido /academy/)`, broken.length === 0 && links.includes('/academy/'), broken.join(','));
  await c.close();
}
await b.close();
console.log(res.join('\n')); console.log('\ndocumentos servidos: ' + status.join(' · '));
console.log(`\n${res.filter(r => r.startsWith('PASS')).length}/${res.length} ${res.some(r => r.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
