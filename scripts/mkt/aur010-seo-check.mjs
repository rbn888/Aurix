// AUR-010 · Comprobación SEO de / y /en/ en HTML inicial (sin JavaScript) y tras hidratar.
// Uso: node scripts/mkt/aur010-seo-check.mjs  (sirve landing/ en local; no toca la red salvo fuentes)
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const L = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../landing');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(L, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const BASE = 'http://127.0.0.1:' + srv.address().port;
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const raw = f => fs.readFileSync(path.join(L, f), 'utf8');
const pick = (h, re) => (h.match(re) || [])[1] || '';
for (const [f, lang, url, other] of [['index.html', 'es', 'https://aurixsystem.io/', 'https://aurixsystem.io/en/'], ['en/index.html', 'en', 'https://aurixsystem.io/en/', 'https://aurixsystem.io/']]) {
  const h = raw(f);
  ok(`${lang} · <html lang> en el HTML inicial`, pick(h, /<html lang="([^"]+)"/) === lang);
  ok(`${lang} · título y descripción en su idioma`, (lang === 'es' ? /patrimonio/i : /wealth/i).test(pick(h, /<title>([^<]+)/)) && pick(h, /name="description" content="([^"]+)"/).length > 60);
  ok(`${lang} · H1 con texto en el HTML inicial`, (lang === 'es' ? /patrimonio/i : /wealth/i).test(pick(h, /<h1[^>]*>([\s\S]*?)<\/h1>/).replace(/<[^>]+>/g, ' ')));
  ok(`${lang} · canonical propio`, pick(h, /rel="canonical" href="([^"]+)"/) === url);
  ok(`${lang} · hreflang recíproco + x-default`, h.includes(`hreflang="es" href="https://aurixsystem.io/"`) && h.includes(`hreflang="en" href="https://aurixsystem.io/en/"`) && h.includes(`hreflang="x-default" href="https://aurixsystem.io/"`));
  ok(`${lang} · Open Graph apunta a su URL e imagen de su idioma`, h.includes(`og:url" content="${url}"`) && h.includes(`og-aurix-v3-${lang}.png`));
  ok(`${lang} · sin restos de la beta ni «entrada manual»`, !/beta privada|private beta|lista de espera|waitlist|solo por invitación|invitation only|manual entry/i.test(h));
}
const sm = raw('sitemap.xml');
ok('sitemap incluye / y /en/', sm.includes('<loc>https://aurixsystem.io/</loc>') && sm.includes('<loc>https://aurixsystem.io/en/</loc>'));
const rb = raw('robots.txt');
ok('robots permite / y /en/ y declara el sitemap', !/Disallow:\s*\/\s*$/m.test(rb) && !/Disallow:\s*\/en/.test(rb) && /Sitemap: https:\/\/aurixsystem\.io\/sitemap\.xml/.test(rb));
const js = raw('app.js');
ok('JS de la portada sin textos de la beta', !/Beta privada|Solo por invitación|lista de espera de Aurix|Recomendaciones accionables/.test(js));
const cmp = fs.readdirSync(path.join(L, 'compare')).filter(d => fs.existsSync(path.join(L, 'compare', d, 'index.html')));
ok('comparativas sin «Manual entry» desactualizado', cmp.every(d => !/col-aurix">Manual entry\.? No bank/.test(raw('compare/' + d + '/index.html'))), cmp.join(','));
ok('datos estructurados de comparativas sin «manual» como única vía', cmp.every(d => !/"Manual entry only/i.test(raw('compare/' + d + '/index.html'))));
const home = raw('index.html');
ok('la portada enlaza al catálogo de herramientas', /href="\/herramientas\/"/.test(home));
// Tras hidratar (robot sin preferencia y persona): el contenido no cambia de idioma ni de URL
const b = await chromium.launch();
for (const [p, lang] of [['/', 'es'], ['/en/', 'en']]) {
  const c = await b.newContext({ locale: lang === 'es' ? 'en-US' : 'es-ES' }); const pg = await c.newPage();
  await pg.goto(BASE + p, { waitUntil: 'load' }); await pg.waitForTimeout(800);
  ok(`${p} · tras hidratar sigue en su idioma y URL (robot)`, (await pg.getAttribute('html', 'lang')) === lang && new URL(pg.url()).pathname === p);
  const links = await pg.$$eval('a[href^="/"]', as => as.map(a => a.getAttribute('href')));
  const broken = links.filter(h => { const q = h.split(/[?#]/)[0]; const f = path => path; return q && !fs.existsSync(require('path').join(L, q.endsWith('/') ? q + 'index.html' : q)); });
  ok(`${p} · enlaces internos existen`, broken.length === 0, broken.slice(0, 5).join(','));
  await c.close();
}
await b.close(); srv.close();
console.log(res.join('\n'));
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
