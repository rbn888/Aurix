// AUR-001 · Prueba local de la portada por idioma. Uso: node scripts/mkt/aur001-landing-test.mjs [carpeta-capturas]
import { createRequire } from 'module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../landing');
const OUT = process.argv[2] || null;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const BASE = 'http://127.0.0.1:' + srv.address().port;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const b = await chromium.launch(); const res = [];
const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
async function open(opts, human) {
  const ctx = await b.newContext(human ? { ...opts, userAgent: UA } : opts);
  if (human) await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  const p = await ctx.newPage(); const errs = [], bad = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(BASE) && !r.url().includes('/_vercel/')) bad.push(r.status() + ' ' + r.url().replace(BASE, '')); });
  return { ctx, p, errs, bad };
}
const path_ = p => new URL(p.url()).pathname;
{ const { ctx, p, errs, bad } = await open({ locale: 'en-US', viewport: { width: 1440, height: 900 } }, false);
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(800);
  ok('robot en / se queda en /', path_(p) === '/'); ok('/ es español', (await p.getAttribute('html', 'lang')) === 'es');
  ok('H1 español', /patrimonio/i.test(await p.locator('h1').first().innerText()));
  ok('/ sin 404 ni errores JS', !bad.length && !errs.length, bad.concat(errs).join(' | '));
  if (OUT) await p.screenshot({ path: OUT + '/aur001-es.png' }); await ctx.close(); }
{ const { ctx, p, errs, bad } = await open({ locale: 'es-ES', viewport: { width: 1440, height: 900 } }, false);
  await p.goto(BASE + '/en/', { waitUntil: 'load' }); await p.waitForTimeout(800);
  ok('/en/ se queda en /en/', path_(p) === '/en/'); ok('/en/ es inglés', (await p.getAttribute('html', 'lang')) === 'en');
  ok('H1 inglés', /wealth/i.test(await p.locator('h1').first().innerText()));
  ok('/en/ sin 404 ni errores JS', !bad.length && !errs.length, bad.concat(errs).join(' | '));
  if (OUT) await p.screenshot({ path: OUT + '/aur001-en.png' }); await ctx.close(); }
{ const { ctx, p } = await open({ locale: 'en-US' }, true);
  await p.goto(BASE + '/?utm_source=x', { waitUntil: 'load' }); await p.waitForTimeout(800);
  ok('persona con navegador en inglés: / → /en/ conservando parámetros', path_(p) === '/en/' && p.url().includes('utm_source=x')); await ctx.close(); }
{ const { ctx, p } = await open({ locale: 'es-ES' }, true);
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(500); ok('persona en español se queda en /', path_(p) === '/');
  await p.goto(BASE + '/?lang=en', { waitUntil: 'load' }); await p.waitForTimeout(500); ok('?lang=en → /en/ sin el parámetro', path_(p) === '/en/' && !p.url().includes('lang='));
  await p.goto(BASE + '/en/?lang=es', { waitUntil: 'load' }); await p.waitForTimeout(500); ok('?lang=es → /', path_(p) === '/');
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(500); ok('?lang= no se guarda como elección', path_(p) === '/');
  await p.click('.lang-btn[data-lang="en"] >> visible=true'); await p.waitForTimeout(800); ok('interruptor EN → /en/', path_(p) === '/en/');
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(800); ok('elección del interruptor recordada', path_(p) === '/en/');
  await p.click('.lang-btn[data-lang="es"] >> visible=true'); await p.waitForTimeout(800); ok('interruptor ES → /', path_(p) === '/'); await ctx.close(); }
{ const { ctx, p, bad } = await open({ locale: 'es-ES', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, true);
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(800);
  ok('móvil sin scroll horizontal ni 404', (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390 && !bad.length); await ctx.close(); }
console.log(res.join('\n')); await b.close(); srv.close();
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
