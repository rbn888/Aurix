// A14 (Intervención 15) · «¿Qué pasaría si esta empresa subiera o bajara?» en la página REAL generada
// (/herramientas/calculadoras/exposicion-indirecta/), servida desde landing/ con la app y Vercel interceptados.
// Chromium y WebKit · 320/390/768/1024/1440 · zoom 200 % (720 px con deviceScaleFactor 2) · teclado · es-ES y en-US ·
// errores, signos y valores largos · sin desborde · sin errores de JS · ningún importe en la red · título, canonical,
// enlaces y cálculo previo intactos · sin JavaScript. Datos FICTICIOS.
// Uso: node scripts/mkt/a15-simulador.mjs [carpeta de capturas]   (PW_CORE = ruta a playwright-core si no es la de abajo)
import { createRequire } from 'module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PW_CORE || '/private/tmp/aurix-pw/node_modules/playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const LANDING = path.join(ROOT, 'landing');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs/marketing/a15/simulador/capturas')); fs.mkdirSync(OUT, { recursive: true });
const RUTA = 'https://aurixsystem.io/herramientas/calculadoras/exposicion-indirecta/';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.json': 'application/json' };
const serve = async r => { const u = new URL(r.request().url()); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  if (p === '/_vercel/insights/script.js') return r.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  const f = path.join(LANDING, p); if (!f.startsWith(LANDING) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
  r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); };
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const norm = s => (s || '').replace(/\s+/g, ' ').trim();
const PRIMERO = { 0: 10000, 1: 120, 2: 3000, 3: 6, 4: 2000, 5: 4 };
// Importes ficticios y reconocibles para buscarlos en la red.
const MARCA = { 0: 98765.43, 1: 4321.09, 2: 30303.03, 3: 7.77, 4: 20202.02, 5: 3.33 };
const MARCAS_RE = /98765|4321|30303|20202|7\.77|7%2C77|3\.33|-?2\.5\b|-37\b|-101\b/;

async function rellenar(p, v) { for (const [i, x] of Object.entries(v)) { const el = p.locator('#v' + i); await el.fill(String(x)); await el.dispatchEvent('input'); } await p.waitForTimeout(80); }
const imp = p => p.evaluate(() => { const c = document.querySelector('#impacto'), r = c.querySelector('[data-imp-res]');
  return { visible: !c.hidden && c.getBoundingClientRect().height > 0, res: r.hidden ? '' : r.textContent.replace(/\s+/g, ' '), error: c.querySelector('[data-imp-error]').textContent,
    aviso: c.querySelector('[data-imp-aviso]').textContent, pulsado: [...c.querySelectorAll('[data-r]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.r) }; });
const campo = async (p, t, enter = true) => { await p.fill('#imp-r', t); if (enter) await p.press('#imp-r', 'Enter'); await p.waitForTimeout(120); };
const desborda = p => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 ||
  [...document.querySelectorAll('#impacto *')].some(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }));

// Lo que la página tenía ANTES del bloque y no debe cambiar.
const ANTES = { titulo: 'Exposición a una empresa a través de tus fondos | Aurix', canonical: RUTA, h1: '¿Cuánto tienes en una empresa a través de tus fondos?' };

const motores = [['chromium', chromium], ['webkit', webkit]];
const anchos = [320, 390, 768, 1024, 1440, 'zoom200'];
for (const [bn, bt] of motores) {
  const b = await bt.launch();
  for (const w of anchos) {
    const vp = w === 'zoom200' ? { width: 720, height: 450 } : { width: w, height: 900 };
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: w === 'zoom200' ? 2 : 1, locale: 'es-ES' });
    await c.route('https://aurixsystem.io/**', serve);
    await c.route('https://app.aurixsystem.io/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>app</title>' }));
    const p = await c.newPage(); const errs = [], reqs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('request', r => reqs.push(r.url() + ' ' + (r.postData() || '')));
    const tag = `${bn} · ${w}`;
    await p.goto(RUTA, { waitUntil: 'load' }); await p.waitForTimeout(300);
    // 1 · La página previa sigue igual.
    const meta = await p.evaluate(() => ({ titulo: document.title, canonical: document.querySelector('link[rel=canonical]')?.href, h1: document.querySelector('h1').textContent,
      principal: document.querySelector('.salida').textContent.replace(/\s+/g, ' '), ir: [...document.querySelectorAll('a[href*="/herramientas/ir/"]')].map(a => a.dataset.cta || 'top'),
      peso: !!document.querySelector('.continua a[href="/herramientas/calculadoras/peso-inversion-cartera/"]') }));
    ok(`${tag} · título, canonical y H1 sin cambios`, meta.titulo === ANTES.titulo && meta.canonical === ANTES.canonical && meta.h1 === ANTES.h1, meta.titulo);
    ok(`${tag} · cálculo previo intacto (5,4 % · 500,00 · 580,00 · 1.080,00)`, ['5,4 %', '500,00', '580,00', '1.080,00'].every(x => meta.principal.includes(x)), meta.principal.slice(0, 120));
    ok(`${tag} · enlaces: los tres de antes + uno del simulador, todos a /ir/exposicion-indirecta/`, meta.ir.join(',') === 'top,resultado,simulador,tarjeta' && meta.peso, meta.ir.join(','));
    // 2 · Ejemplo público al abrir: −20 % preseleccionado, −216 y 19.784.
    let s = await imp(p);
    ok(`${tag} · abre con el ejemplo público (−216,00 · −1,08 % · 19.784,00)`, s.visible && ['−216,00', '−100,00', '−80,00', '−36,00', '−1,08 %', '19.784,00'].every(x => s.res.includes(x)) && s.pulsado.join() === '-20', s.res.slice(0, 160));
    ok(`${tag} · sin anuncio al cargar`, s.aviso === '');
    // 3 · Primer caso del encargo, reutilizando los campos de arriba.
    await rellenar(p, PRIMERO); s = await imp(p);
    ok(`${tag} · caso 1 −20 %: −24 · −36 · −16 · −76 · −0,76 % · 9.924`, ['−24,00', '−36,00', '−16,00', '−76,00', '−0,76 %', '9.924,00'].every(x => s.res.includes(x)), s.res.slice(0, 200));
    ok(`${tag} · el principal se recalcula igual (5,4 % → 3,8 %)`, (await p.textContent('.salida [data-veredicto]')).includes('3,8'));
    if (w === 390 || w === 1440) {
      await p.locator('#impacto').scrollIntoViewIfNeeded();
      await p.screenshot({ path: path.join(OUT, `caso1-${bn}-${w === 390 ? 'movil-390' : 'escritorio-1440'}.png`), fullPage: false });
      await p.locator('#calculadora').screenshot({ path: path.join(OUT, `caso1-${bn}-${w}-calculadora.png`) });
      await p.locator('#impacto').screenshot({ path: path.join(OUT, `caso1-${bn}-${w}-simulador.png`) });
    }
    await p.click('[data-r="10"]'); await p.waitForTimeout(120); s = await imp(p);
    ok(`${tag} · +10 %: +38,00 · +0,38 % · 10.038,00, botón marcado y anuncio`, ['+38,00', '+0,38 %', '10.038,00'].every(x => s.res.includes(x)) && s.pulsado.join() === '10' && /subiría 38,00/.test(s.aviso), s.aviso);
    await p.click('[data-r="-10"]'); await p.waitForTimeout(120); s = await imp(p);
    ok(`${tag} · −10 %: −38,00 · 9.962,00`, s.res.includes('−38,00') && s.res.includes('9.962,00') && s.pulsado.join() === '-10');
    // 4 · Campo con signo: coma, punto, signo tipográfico, 0 y −100.
    for (const [t, ver] of [['-100', ['−380,00', '−3,80 %', '9.620,00']], ['-2,5', ['−9,50', '9.990,50']], ['−2.5', ['−9,50']], ['0', ['no cambiaría', '10.000,00']], ['+12,25', ['+46,55', '10.046,55']]]) {
      await campo(p, t); s = await imp(p);
      ok(`${tag} · campo «${t}»`, ver.every(x => s.res.includes(x)) && s.error === '' && s.aviso.length > 10 && !/[−-]0,00/.test(s.res), s.res.slice(0, 120));
    }
    // 5 · Rechazos: el resultado obsoleto se retira.
    for (const t of ['', '-101', '-100,01', 'Infinity', 'abc', '1.000,5', '2,555', '1000,5']) {
      await campo(p, t); s = await imp(p);
      ok(`${tag} · campo «${t}» rechazado sin resultado obsoleto`, s.res === '' && s.error.length > 10 && s.pulsado.length === 0, s.error);
    }
    await campo(p, '-20');
    // 6 · Entradas de arriba inválidas o cambiadas: se retira o se recalcula.
    await rellenar(p, { 1: 99999 }); s = await imp(p);
    ok(`${tag} · posiciones por encima del total ⇒ simulación retirada`, s.res === '' && /Corrige los datos/.test(s.error), s.error);
    await rellenar(p, { 1: 120 }); s = await imp(p); ok(`${tag} · corregido ⇒ vuelve −76,00`, s.res.includes('−76,00'));
    await rellenar(p, { 3: 101 }); s = await imp(p); ok(`${tag} · peso 101 % ⇒ retirada`, s.res === '');
    await rellenar(p, { 3: 6, 0: '' }); s = await imp(p); ok(`${tag} · total vacío ⇒ retirada`, s.res === '');
    await rellenar(p, { 0: 0 }); s = await imp(p); ok(`${tag} · total 0 ⇒ retirada`, s.res === '');
    await rellenar(p, { 0: 10000, 2: 0, 3: 0, 4: 0, 5: 0, 1: 0 }); s = await imp(p);
    ok(`${tag} · exposición cero ⇒ «no cambiaría», sin −0,00`, s.res.includes('no cambiaría') && !/[−-]0,00/.test(s.res), s.res.slice(0, 100));
    await rellenar(p, { 1: 0, 2: 100, 3: 2.5, 0: 100 }); await campo(p, '-10'); s = await imp(p);
    ok(`${tag} · un solo fondo: −0,25 · 99,75`, s.res.includes('−0,25') && s.res.includes('99,75'), s.res.slice(0, 160));
    await p.selectOption('#moneda', 'USD'); await p.waitForTimeout(80); s = await imp(p);
    ok(`${tag} · moneda USD`, s.res.includes('USD') && !s.res.includes('EUR'));
    await p.selectOption('#moneda', 'CLP'); await p.waitForTimeout(80); s = await imp(p);
    ok(`${tag} · moneda CLP sin decimales`, /\b100 CLP/.test(s.res) && !/0,25 CLP/.test(s.res), s.res.slice(0, 160));
    await p.selectOption('#moneda', 'EUR');
    // 7 · Valores largos.
    await rellenar(p, { 0: 999999999999.99, 1: 333333333333.33, 2: 333333333333.33, 3: 99.99, 4: 333333333333.33, 5: 99.99 }); await campo(p, '1000'); s = await imp(p);
    ok(`${tag} · valores largos sin desborde`, s.res.length > 0 && !(await desborda(p)), s.res.slice(0, 120));
    ok(`${tag} · sin desborde horizontal`, !(await desborda(p)));
    // 8 · Importes reconocibles: nada en la red ni en la URL, también al pulsar el enlace.
    await rellenar(p, MARCA); await campo(p, '-37'); await p.waitForTimeout(1800);
    const enlace = await p.getAttribute('[data-cta="simulador"]', 'href');
    ok(`${tag} · enlace del simulador fijo y sin importes`, enlace === '/herramientas/ir/exposicion-indirecta/', enlace);
    ok(`${tag} · URL de la página sin importes`, !MARCAS_RE.test(p.url()), p.url());
    const almacen = await p.evaluate(() => { try { return localStorage.length + sessionStorage.length; } catch (e) { return 0; } });
    ok(`${tag} · nada guardado en el navegador`, almacen === 0, String(almacen));
    if (w === 1440) {
      await p.click('[data-cta="simulador"]'); await p.waitForURL(/app\.aurixsystem\.io\/login\.html/, { timeout: 8000 }).catch(() => {});
      ok(`${tag} · el enlace lleva al alta existente (login con from=exposicion-indirecta) sin importes`, /app\.aurixsystem\.io\/login\.html\?lang=es&utm_source=herramientas&utm_medium=referral&utm_content=exposicion-indirecta&from=exposicion-indirecta$/.test(p.url()) && !MARCAS_RE.test(p.url()), p.url());
    }
    const conImportes = reqs.filter(u => MARCAS_RE.test(u));
    const fuera = reqs.filter(u => !/^https:\/\/(aurixsystem\.io|app\.aurixsystem\.io)\//.test(u) && !u.startsWith('data:'));
    ok(`${tag} · red: ningún importe y nada fuera del sitio (${reqs.length} peticiones)`, conImportes.length === 0 && fuera.length === 0, [...conImportes, ...fuera].slice(0, 3).join(' '));
    ok(`${tag} · sin errores de JS`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await c.close();
  }
  // 9 · Teclado (390 y 1440): Tab hasta los botones y el campo, Enter.
  for (const w of [390, 1440]) {
    const c = await b.newContext({ viewport: { width: w, height: 900 }, locale: 'es-ES' }); await c.route('https://aurixsystem.io/**', serve);
    const p = await c.newPage(); await p.goto(RUTA, { waitUntil: 'load' }); await p.waitForTimeout(300);
    const tab = bn === 'webkit' ? 'Alt+Tab' : 'Tab';
    await p.focus('#moneda'); const vistos = [];
    for (let i = 0; i < 12; i++) { await p.keyboard.press(tab); const a = await p.evaluate(() => { const e = document.activeElement; return e.dataset.r || e.id || e.dataset.cta || e.tagName; }); vistos.push(a); if (a === '-10') break; }
    ok(`${bn} · ${w} · teclado: Tab llega a −10 % tras los −20 %`, vistos.includes('-20') && vistos.at(-1) === '-10', vistos.join(','));
    const foco = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    ok(`${bn} · ${w} · teclado: foco visible`, foco !== 'none', foco);
    await p.keyboard.press('Enter'); await p.waitForTimeout(150); let s = await imp(p);
    ok(`${bn} · ${w} · teclado: Enter en −10 % calcula y anuncia`, s.res.includes('−108,00') && /bajaría 108,00/.test(s.aviso), s.aviso);
    for (let i = 0; i < 6; i++) { await p.keyboard.press(tab); if (await p.evaluate(() => document.activeElement.id === 'imp-r')) break; }
    ok(`${bn} · ${w} · teclado: Tab llega al campo`, await p.evaluate(() => document.activeElement.id === 'imp-r'));
    await p.keyboard.press('ControlOrMeta+A'); await p.keyboard.type('-5,5'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); s = await imp(p);
    ok(`${bn} · ${w} · teclado: escribir −5,5 y Enter`, s.res.includes('−59,40') && /bajaría 59,40/.test(s.aviso), s.res.slice(0, 120));
    await c.close();
  }
  // 10 · en-US: el navegador en inglés no cambia el formato es-ES de la página.
  { const c = await b.newContext({ viewport: { width: 390, height: 900 }, locale: 'en-US' }); await c.route('https://aurixsystem.io/**', serve);
    const p = await c.newPage(); await p.goto(RUTA, { waitUntil: 'load' }); await p.waitForTimeout(300); await rellenar(p, PRIMERO); const s = await imp(p);
    ok(`${bn} · en-US · mismas cifras en formato es-ES (−76,00 · 9.924,00)`, s.res.includes('−76,00') && s.res.includes('9.924,00'), s.res.slice(0, 100)); await c.close(); }
  // 11 · Sin JavaScript: lo existente funciona, el bloque no aparece y queda la alternativa de peso.
  { const c = await b.newContext({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false }); await c.route('https://aurixsystem.io/**', serve);
    const p = await c.newPage(); await p.goto(RUTA, { waitUntil: 'load' });
    const x = await p.evaluate(() => ({ oculto: document.querySelector('#impacto').getBoundingClientRect().height === 0, principal: document.querySelector('.salida').textContent.includes('1.080,00'),
      peso: [...document.querySelectorAll('a[href="/herramientas/calculadoras/peso-inversion-cartera/"]')].filter(a => a.getBoundingClientRect().height > 0).length }));
    ok(`${bn} · sin JS: bloque oculto, resultado del ejemplo visible y alternativa a peso`, x.oculto && x.principal && x.peso >= 1, JSON.stringify(x)); await c.close(); }
  await b.close();
}
const fallos = res.filter(r => r.startsWith('FAIL'));
console.log(res.join('\n'));
console.log(`\n${res.length - fallos.length}/${res.length} PASS` + (fallos.length ? ` · ${fallos.length} failed` : ''));
process.exit(fallos.length ? 1 : 0);
