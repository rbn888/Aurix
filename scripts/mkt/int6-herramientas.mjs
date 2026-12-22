// AUR-031 · Intervención 6 · herramientas nuevas, servidas desde landing/ (la app y Supabase interceptados), en Chromium y
// WebKit, a 320/360/390/768/1440 px y con zoom del 200 %: resultado y supuesto, cálculo con datos propios, errores sin
// resultado obsoleto, teclado, impresión, enlaces entrantes y ausencia de importes en la red. Datos FICTICIOS.
// Uso: node scripts/mkt/int6-herramientas.mjs <salida>
import { createRequire } from 'module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium, webkit } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'); const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const LANDING = path.join(ROOT, 'landing');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.xml': 'application/xml', '.webmanifest': 'application/json' };
const serve = base => async r => { const u = new URL(r.request().url()); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(base, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
  r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); };
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const norm = s => (s || '').replace(/\s+/g, ' ').trim();
const fill = async (p, i, v) => { const el = p.locator('#v' + i); await el.fill(String(v)); await el.dispatchEvent('input'); };

// Cada herramienta: casos con entradas (por índice de campo) y textos que deben aparecer; y entradas inválidas.
export const HERRAMIENTAS = [
  { slug: 'peso-inversion-cartera', ruta: '/herramientas/calculadoras/peso-inversion-cartera/', h1: '¿Qué porcentaje de tu cartera representa una inversión?',
    entrantes: ['/herramientas/calculadoras/precio-medio-compra/', '/herramientas/calculadoras/rebalanceo-dos-activos/', '/herramientas/'],
    inicial: ['37 %', '462,00', '12.948,50'],
    casos: [
      { d: '−10 %', v: { 2: -10 }, ver: ['37 %', '-462,00', '12.024,50'] },
      { d: '+20 %', v: { 2: 20 }, ver: ['924,00', '13.410,50'] },
      { d: 'inversión 0', v: { 1: 0 }, ver: ['0 %', '0,00', '12.486,50'] },
      { d: '−100 %', v: { 1: 100, 2: -100 }, ver: ['-100,00', '12.386,50'] },
      { d: 'coma decimal escrita con el teclado', v: { 0: '12486,5' }, ver: ['37 %', '12.948,50'], teclado: true },
    ],
    invalidos: [{ 1: 13000 }, { 0: 0 }, { 2: -101 }, { 1: -1 }, { 2: '' }] },
];

const browsers = [['chromium', chromium], ['webkit', webkit]];
const anchos = [320, 360, 390, 768, 1440];
const capturas = [];
for (const [bn, bt] of browsers) {
  const b = await bt.launch();
  for (const h of HERRAMIENTAS) {
    for (const w of [...anchos, 'zoom200']) {
      const vp = w === 'zoom200' ? { width: 640, height: 450 } : { width: w, height: 800 };
      const c = await b.newContext({ viewport: vp, deviceScaleFactor: w === 'zoom200' ? 2 : 1, locale: 'es-ES' });
      await c.route('https://aurixsystem.io/**', serve(LANDING)); await c.route('https://app.aurixsystem.io/**', serve(ROOT));
      await c.route('https://*.supabase.co/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
      const p = await c.newPage(); const errs = [], reqs = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => reqs.push(r.url()));
      const tag = `${h.slug} · ${bn} · ${w}`;
      await p.goto('https://aurixsystem.io' + h.ruta, { waitUntil: 'load' }); await p.waitForTimeout(400);
      const sal = async () => norm(await p.textContent('.salida'));
      const desborda = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      ok(`${tag} · sin scroll horizontal`, !desborda);
      const s00 = await sal(); ok(`${tag} · resultado inicial del ejemplo`, s00.includes(h.inicial[0]), s00.slice(0, 120));
      if (w === 390 || w === 1440) {
        const s0 = await sal(); ok(`${tag} · ejemplo completo (${h.inicial.join(' · ')})`, h.inicial.every(x => s0.includes(x)), s0.slice(0, 200));
        ok(`${tag} · H1`, norm(await p.textContent('h1')) === h.h1);
        const orden = await p.evaluate(() => { const s = document.querySelector('.supuestos'), d = document.querySelector('.salida [data-veredicto]') || document.querySelector('.salida dl'); return !!(s && d && (s.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING)); });
        ok(`${tag} · supuestos antes del resultado`, orden);
        for (const k of h.casos) {
          await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
          for (const [i, v] of Object.entries(k.v)) {
            if (k.teclado) { const el = p.locator('#v' + i); await el.click(); await el.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A'); await el.press('Backspace'); await p.keyboard.type(String(v)); }
            else await fill(p, i, v);
          }
          await p.waitForTimeout(250); const s = await sal();
          ok(`${tag} · caso ${k.d}`, k.ver.every(x => s.includes(x)), s.slice(0, 220));
        }
        for (const inv of h.invalidos) {
          await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
          for (const [i, v] of Object.entries(inv)) await fill(p, i, v);
          await p.waitForTimeout(250);
          const estado = await p.evaluate(() => ({ dl: document.querySelector('.salida dl')?.hidden, v: document.querySelector('[data-veredicto]')?.hidden, msg: document.querySelector('.salida [role="status"]')?.textContent || '' }));
          ok(`${tag} · inválido ${JSON.stringify(inv)} ⇒ sin resultado obsoleto y con mensaje`, estado.dl === true && estado.v === true && estado.msg.length > 5, estado.msg);
        }
        // Teclado: el primer campo y el enlace a Aurix son alcanzables con Tab y tienen foco visible.
        await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
        let alcanzados = new Set();
        for (let i = 0; i < 40; i++) { await p.keyboard.press(bn === 'webkit' ? 'Alt+Tab' : 'Tab'); const a = await p.evaluate(() => { const e = document.activeElement; return e ? (e.id || e.getAttribute('data-cta') || e.tagName) : ''; }); alcanzados.add(a); }
        ok(`${tag} · teclado: campos y enlace a Aurix alcanzables`, alcanzados.has('v0') && alcanzados.has('resultado'), [...alcanzados].join(','));
        const cta = await p.getAttribute('[data-cta="resultado"]', 'href');
        ok(`${tag} · el enlace a Aurix va a la salida existente y no lleva importes`, cta === '/herramientas/ir/' + h.slug + '/' || cta === 'https://aurixsystem.io/herramientas/ir/' + h.slug + '/', cta);
        await p.emulateMedia({ media: 'print' }); const imp = await p.evaluate(() => { const v = document.querySelector('[data-veredicto]'); return !!v && getComputedStyle(v).display !== 'none' && v.getBoundingClientRect().height > 0; });
        ok(`${tag} · impresión: el resultado se imprime`, imp); await p.emulateMedia({ media: 'screen' });
        if (w === 390) { const f = path.join(OUT, `${h.slug}-${bn}-${w}.png`); await p.screenshot({ path: f, fullPage: true }); capturas.push(f); }
      }
      const fuera = reqs.filter(u => !/^https:\/\/(aurixsystem\.io|app\.aurixsystem\.io)\//.test(u) && !u.startsWith('data:'));
      const conImportes = reqs.filter(u => /4620|12486|13000|462(?!\d)/.test(u));
      ok(`${tag} · red: ningún importe en las peticiones y nada fuera del sitio`, conImportes.length === 0 && fuera.length === 0, [...conImportes, ...fuera].slice(0, 3).join(' '));
      ok(`${tag} · sin errores de JS`, errs.length === 0, errs.slice(0, 2).join(' | '));
      await c.close();
    }
  }
  await b.close();
}
// Enlaces entrantes y sitemap (HTML estático, sin JavaScript)
const sitemap = fs.readFileSync(path.join(LANDING, 'sitemap.xml'), 'utf8');
for (const h of HERRAMIENTAS) {
  const entrantes = h.entrantes.filter(r => fs.readFileSync(path.join(LANDING, r, 'index.html'), 'utf8').includes(h.ruta));
  ok(`${h.slug} · al menos dos enlaces entrantes relevantes (HTML sin JS)`, entrantes.length >= 2, entrantes.join(', '));
  ok(`${h.slug} · en el sitemap con su canonical`, sitemap.includes('<loc>https://aurixsystem.io' + h.ruta + '</loc>'));
  const html = fs.readFileSync(path.join(LANDING, h.ruta, 'index.html'), 'utf8');
  ok(`${h.slug} · canonical, descripción, idioma y fecha de edición`, html.includes('<link rel="canonical" href="https://aurixsystem.io' + h.ruta + '">') && /<meta name="description" content="[^"]{70,160}">/.test(html) && /<html lang="es"/.test(html) && /Edición del \d+ de [a-z]+ de 2026/.test(html));
}
fs.writeFileSync(path.join(OUT, 'resultados.txt'), res.join('\n'));
console.log(res.filter(x => x.startsWith('FAIL')).join('\n')); console.log(`\n${res.filter(x => x.startsWith('PASS')).length}/${res.length} ${res.some(x => x.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
process.exit(res.some(x => x.startsWith('FAIL')) ? 1 : 0);
