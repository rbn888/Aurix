// AUR-026 · Las dos páginas piloto, servidas desde landing/ (y la app desde la raíz), en móvil y escritorio:
// título/H1/descripción, cálculo con datos propios, supuestos antes del resultado, enlace secundario y su destino, y la
// atribución desde X, Google (referrer sin campaña) y entrada directa — sin fabricar fuente. Datos FICTICIOS; Supabase
// interceptado. Uso: node scripts/mkt/aur026-pilotos.mjs <salida>
import { createRequire } from 'module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'); const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json' };
const serve = base => async r => { const u = new URL(r.request().url()); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(base, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
  r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); };
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const b = await chromium.launch();
async function ctx(vp, mobile) { const c = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 2, locale: 'es-ES', userAgent: UA });
  await c.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  // PILOTOS_PRODUCCION=1: la web se lee de producción (la app y Supabase siguen interceptados: no se crea ninguna cuenta).
  if (!process.env.PILOTOS_PRODUCCION) await c.route('https://aurixsystem.io/**', serve(path.join(ROOT, 'landing'))); await c.route('https://app.aurixsystem.io/**', serve(ROOT));
  await c.route('https://*.supabase.co/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' })); return c; }
const P = [
  { slug: 'interes-deposito-a-plazo', url: 'https://aurixsystem.io/pe/calculadoras/interes-deposito-a-plazo/', title: 'Depósito a plazo fijo en Perú | Calcula intereses y monto final', h1: 'Calculadora de depósito a plazo fijo en Perú',
    filas: ['Total al vencimiento', 'Capital', 'Intereses'], entrada: [['input', '10000'], ['input', '6']], cts: /CTS/,
    cta: [/Organizar mis vencimientos/, '/herramientas/plantillas/calendario-vencimientos/'] },
  { slug: 'calcular-cuatro-por-mil', url: 'https://aurixsystem.io/co/calculadoras/calcular-cuatro-por-mil/', title: 'Calculadora del 4x1000 en Colombia | Aurix', h1: 'Calculadora del 4x1000 en Colombia',
    filas: ['GMF del movimiento', 'Base gravada', 'Débito total'], entrada: [['input', '2500000']], supuestos: /Supuestos del cálculo/,
    // A13 · el enlace tras el resultado lleva a la plantilla de gastos; la tarjeta de alta (/ir/) se conserva.
    cta: [/Incluye este gasto en tu presupuesto mensual/, '/herramientas/plantillas/control-gastos-mensuales/'] },
];
for (const pg of P) for (const [dev, vp, mobile] of [['movil', { width: 390, height: 844 }, true], ['escritorio', { width: 1440, height: 900 }, false]]) {
  const c = await ctx(vp, mobile); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(pg.url, { waitUntil: 'load' }); await p.waitForTimeout(600);
  ok(`${pg.slug} · ${dev} · título y H1`, (await p.title()) === pg.title && (await p.textContent('h1')).trim() === pg.h1, await p.title());
  const lead = (await p.textContent('.lead')) || '';
  ok(`${pg.slug} · ${dev} · la descripción abre con la pregunta y no promete rentabilidad ni asesoramiento`, /^¿/.test(lead.trim()) && !/rentabilidad garantizada|te recomendamos|asesor/i.test(lead) && (!pg.cts || pg.cts.test(lead)), lead.slice(0, 90));
  // Datos propios: el resultado se recalcula (calculadora accesible sin cuenta)
  const before = await p.textContent('.salida');
  const inputs = await p.$$('#calculadora input[type="number"], #calculadora input[inputmode]');
  for (let i = 0; i < pg.entrada.length && i < inputs.length; i++) { await inputs[i].fill(pg.entrada[i][1]); await inputs[i].dispatchEvent('input'); }
  await p.waitForTimeout(500); const after = await p.textContent('.salida');
  ok(`${pg.slug} · ${dev} · calcula con datos propios y el resultado sigue visible`, before !== after && pg.filas.every(f => after.includes(f)), after.replace(/\s+/g, ' ').slice(0, 140));
  if (pg.supuestos) { const order = await p.evaluate(() => { const s = document.querySelector('.supuestos'), d = document.querySelector('.salida dl'); return !!(s && d && (s.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    ok(`${pg.slug} · ${dev} · los supuestos aparecen ANTES del resultado`, order); }
  const cta = await p.$('a[data-cta="resultado"]'); const href = await cta.getAttribute('href'); const txt = (await cta.textContent()).trim();
  ok(`${pg.slug} · ${dev} · enlace secundario tras el resultado, con destino comprobado`, pg.cta[0].test(txt) && href === pg.cta[1], txt + ' → ' + href);
  ok(`${pg.slug} · ${dev} · sin scroll horizontal ni errores de JS`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) && errs.length === 0, errs.join(';'));
  await p.screenshot({ path: path.join(OUT, `${pg.slug}-${dev}.png`), fullPage: dev === 'movil' });
  await c.close();
}
// Atribución: desde X (con campaña), desde Google (solo referrer) y entrada directa
const meta = p => p.evaluate(() => window.aurixSignupMetadata ? window.aurixSignupMetadata('es') : null);
for (const [n, q, ref] of [['x', '?utm_source=x&utm_medium=social&utm_campaign=piloto', null], ['google', '', 'https://www.google.com/'], ['directa', '', null]]) {
  const c = await ctx({ width: 390, height: 844 }, true); const p = await c.newPage();
  await p.goto(P[1].url + q, { waitUntil: 'load', referer: ref || undefined }); await p.waitForTimeout(500);
  await p.click('a[data-cta="tarjeta"]'); await p.waitForURL(/login\.html/, { timeout: 20000 }); await p.waitForTimeout(700);
  const m = await meta(p); const a = (m && m.acquisition) || {};
  ok(`atribución desde ${n} · canal herramientas y recurso calcular-cuatro-por-mil`, a.channel === 'herramientas' && a.resource === 'calcular-cuatro-por-mil', JSON.stringify(a));
  ok(`atribución desde ${n} · ${n === 'x' ? 'conserva la campaña de X' : 'sin fuente inventada'}`, n === 'x' ? (a.source === 'x' && a.campaign === 'piloto') : !a.source, JSON.stringify(a));
  ok(`atribución desde ${n} · ningún importe ni texto libre en los metadatos`, !/2500000|4\.000|10000/.test(JSON.stringify(m)));
  await c.close();
}
await b.close(); console.log(res.join('\n')); console.log(`\n${res.filter(r => r.startsWith('PASS')).length}/${res.length}`); process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
