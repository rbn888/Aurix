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
    entrantes: ['/herramientas/calculadoras/precio-medio-compra/', '/herramientas/calculadoras/rebalanceo-dos-activos/', '/herramientas/calculadoras/sumar-mismo-etf-dos-brokeres/', '/herramientas/'],
    inicial: ['37 %', '462,00', '12.948,50'],
    casos: [
      { d: '−10 %', v: { 2: -10 }, ver: ['37 %', '-462,00', '12.024,50'] },
      { d: '+20 %', v: { 2: 20 }, ver: ['924,00', '13.410,50'] },
      { d: 'inversión 0', v: { 1: 0 }, ver: ['0 %', '0,00', '12.486,50'] },
      { d: '−100 %', v: { 1: 100, 2: -100 }, ver: ['-100,00', '12.386,50'] },
      { d: 'coma decimal escrita con el teclado', v: { 0: '12486,5' }, ver: ['37 %', '12.948,50'], teclado: true },
    ],
    invalidos: [{ 1: 13000 }, { 0: 0 }, { 2: -101 }, { 1: -1 }, { 2: '' }] },
  { slug: 'coste-total-dos-prestamos', ruta: '/herramientas/comparar/coste-total-dos-prestamos/', h1: '¿Qué préstamo cuesta menos en total?',
    entrantes: ['/es/calculadoras/prestamo-personal/', '/es/calculadoras/tae-prestamo/', '/mx/calculadoras/cat-credito-cuotas-fijas/', '/pe/calculadoras/tcea-prestamo-cuotas-fijas/', '/cl/calculadoras/cae-credito-consumo/', '/herramientas/'],
    inicial: ['La oferta A', '860,00', '1.720,00', '2.580,00'],
    casos: [
      { d: 'pago final de A, una sola vez', v: { 2: 250, 8: 1500, 3: 300, 5: 36, 7: 0, 6: 0 }, ver: ['La oferta A', '500,00', '800,00', '10.500,00'] },
      { d: 'iguales', v: { 3: 320, 5: 36, 7: 200 }, ver: ['Salen prácticamente igual'] },
      { d: 'decimales con coma', v: { 2: '320,5' }, ver: ['1.738,00'], teclado: true },
    ],
    invalidos: [{ 1: 9000 }, { 4: 0 }, { 4: 1.5 }, { 2: '' }, { 0: 0 }] },
  { slug: 'cierre-mensual-cartera', ruta: '/herramientas/plantillas/cierre-mensual-cartera/', h1: '¿Cuánto aportaste y cuánto cambió tu cartera?',
    entrantes: ['/herramientas/plantillas/registro-dividendos/', '/herramientas/conversores/patrimonio-neto/', '/herramientas/'],
    // Org. 10 · el ejemplo es el del cierre anual: 8.200 + 400 − 100 frente a 8.620.
    inicial: ['120,00', '420,00', '300,00'],
    casos: [
      { d: 'aportación sin cambio de mercado', v: { 0: 10000, 1: 500, 2: 0, 3: 10500 }, ver: ['Cambio sin contar aportaciones ni retiradas', '0,00'] },
      { d: 'retirada', v: { 0: 10000, 1: 0, 2: 800, 3: 9300 }, ver: ['100,00', '-700,00', '-800,00'] },
      { d: 'pérdidas', v: { 0: 10000, 1: 500, 2: 0, 3: 9800 }, ver: ['-700,00', '-200,00'] },
    ],
    invalidos: [{ 0: '' }, { 1: -1 }, { 3: '' }] },
  { slug: 'exposicion-indirecta', ruta: '/herramientas/calculadoras/exposicion-indirecta/', h1: '¿Cuánto tienes en una empresa a través de tus fondos?',
    entrantes: ['/herramientas/guias/msci-world-sp500/', '/herramientas/calculadoras/peso-inversion-cartera/', '/herramientas/'],
    inicial: ['5,4 %', '500,00', '580,00', '1.080,00'],
    casos: [
      { d: 'sin posición directa', v: { 1: 0 }, ver: ['2,9 %', '580,00'] },
      { d: 'pesos con coma escritos con teclado', v: { 3: '5,5' }, ver: ['620,00'], teclado: true },
    ],
    invalidos: [{ 6: '' }, { 0: 1000 }, { 3: 101 }, { 4: -1 }] },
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
        for (const k of h.casos) try {
          await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
          for (const [i, v] of Object.entries(k.v)) {
            if (k.teclado) { const el = p.locator('#v' + i); await el.fill('', { timeout: 5000 }); await el.focus(); await p.keyboard.type(String(v)); }
            else await fill(p, i, v);
          }
          await p.waitForTimeout(250); const s = await sal();
          ok(`${tag} · caso ${k.d}`, k.ver.every(x => s.includes(x)), s.slice(0, 220));
        } catch (e) { ok(`${tag} · caso ${k.d}`, false, 'excepción: ' + String(e.message).split('\n')[0]); }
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
        ok(`${tag} · teclado: campos y enlace a Aurix alcanzables`, alcanzados.has('v0') && (alcanzados.has('resultado') || alcanzados.has('tarjeta')), [...alcanzados].join(','));
        // Org. 10 · Peso y Rebalanceo llevan la invitación tras el segundo cálculo (data-cta="oferta"), no en el resultado inicial.
        const cta = await p.getAttribute('[data-cta="resultado"], [data-cta="oferta"]', 'href');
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
// ── AUR-032 · Brókeres (herramienta interactiva): añadir, quitar, vaciar, fechas, teclado, impresión y red ──
const BK = '/herramientas/calculadoras/sumar-mismo-etf-dos-brokeres/';
for (const [bn, bt] of browsers) {
  const b = await bt.launch();
  for (const w of [...anchos, 'zoom200']) {
    const vp = w === 'zoom200' ? { width: 640, height: 450 } : { width: w, height: 800 };
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: w === 'zoom200' ? 2 : 1, locale: 'es-ES' });
    await c.route('https://aurixsystem.io/**', serve(LANDING)); await c.route('https://app.aurixsystem.io/**', serve(ROOT));
    const p = await c.newPage(); const errs = [], reqs = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => reqs.push(r.url()));
    const tag = `sumar-mismo-etf-dos-brokeres · ${bn} · ${w}`;
    await p.goto('https://aurixsystem.io' + BK, { waitUntil: 'load' }); await p.waitForTimeout(400);
    const res = async () => norm(await p.evaluate(() => { const s = document.querySelector('#brokeres .salida'); const filas = [...s.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(c => c.textContent).join(' ')); return filas.join(' | ') + ' || ' + s.textContent; }));
    ok(`${tag} · sin scroll horizontal`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    ok(`${tag} · ejemplo: 12,5 + 7,75 = 20,25 unidades`, /ETF-1 12,5 7,75 20,25/.test(await res()), (await res()).slice(0, 120));
    if (w === 390 || w === 1440) {
      // Añadir una posición a A (otro activo) y comprobar que se suma aparte, sin tocar ETF-1
      await p.click('fieldset[data-broker="A"] [data-anadir]');
      const filasA = p.locator('fieldset[data-broker="A"] [data-fila-pos]');
      ok(`${tag} · añadir posición crea una fila con el foco en el activo`, (await filasA.count()) === 2 && (await p.evaluate(() => document.activeElement?.matches('[data-activo]'))));
      await filasA.nth(1).locator('[data-activo]').fill('US0378331005'); await filasA.nth(1).locator('[data-unidades]').fill('3');
      await p.waitForTimeout(200); let s = await res();
      ok(`${tag} · un activo nuevo se lista aparte y el ISIN se reconoce`, /20,25/.test(s) && /US0378331005 3 — 3/.test(s) && /Solo en una cuenta/.test(s), s.slice(0, 260));
      // Quitar esa fila
      await filasA.nth(1).locator('[data-quitar]').click(); await p.waitForTimeout(200); s = await res();
      ok(`${tag} · quitar una posición la elimina del resultado`, (await filasA.count()) === 1 && !/US0378331005/.test(s));
      // Fechas distintas ⇒ no se suma, sin resultado obsoleto
      await p.fill('#bk-fecha-B', '2026-12-17'); await p.dispatchEvent('#bk-fecha-B', 'input'); await p.waitForTimeout(200); s = await res();
      ok(`${tag} · saldos en fechas distintas: no se suman y lo explica`, /No se suman saldos de fechas distintas/.test(s) && !/20,25/.test(s), s.slice(0, 200));
      await p.fill('#bk-fecha-B', '2026-12-18'); await p.dispatchEvent('#bk-fecha-B', 'input');
      // Repetido en el mismo bróker
      await p.click('fieldset[data-broker="B"] [data-anadir]'); const filasB = p.locator('fieldset[data-broker="B"] [data-fila-pos]');
      await filasB.nth(1).locator('[data-activo]').fill('etf-1'); await filasB.nth(1).locator('[data-unidades]').fill('1'); await p.waitForTimeout(200); s = await res();
      ok(`${tag} · el mismo activo dos veces en una cuenta se rechaza (no se borra solo)`, /aparece dos veces en el bróker B/.test(s) && !/20,25/.test(s));
      // Coma con teclado y separador de miles
      await filasB.nth(1).locator('[data-quitar]').click(); await p.waitForTimeout(150);
      await filasA.nth(0).locator('[data-unidades]').fill('1.234,5'); await p.waitForTimeout(200);
      ok(`${tag} · separador de miles rechazado con mensaje`, /sin separador de miles/.test(await res()));
      await filasA.nth(0).locator('[data-unidades]').fill('12,5'); await p.waitForTimeout(150);
      // Vaciar
      await p.click('[data-vaciar]'); await p.waitForTimeout(200); s = await res();
      ok(`${tag} · vaciar deja una fila en blanco por bróker y pide un saldo`, (await p.locator('[data-fila-pos]').count()) === 2 && /Introduce un saldo para empezar/.test(s));
      await p.emulateMedia({ media: 'print' });
      ok(`${tag} · impresión de la hoja vacía: legible y sin botones`, await p.evaluate(() => [...document.querySelectorAll('#brokeres button')].every(b => getComputedStyle(b).display === 'none') && getComputedStyle(document.querySelector('#brokeres .salida')).display !== 'none'));
      await p.emulateMedia({ media: 'screen' });
      // Teclado
      await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
      // A16 · 40 pulsaciones: la ayuda «Cómo revisar dos extractos» añade un control enfocable; se mide alcance, no número de pulsaciones.
      const vistos = new Set(); for (let i = 0; i < 40; i++) { await p.keyboard.press(bn === 'webkit' ? 'Alt+Tab' : 'Tab'); vistos.add(await p.evaluate(() => { const e = document.activeElement; return e?.id || (e?.matches('[data-anadir]') ? 'anadir' : e?.matches('[data-quitar]') ? 'quitar' : e?.matches('[data-vaciar]') ? 'vaciar' : e?.getAttribute('data-cta') || e?.tagName); })); }
      ok(`${tag} · teclado: corte, añadir, quitar, vaciar y enlace alcanzables`, ['bk-corte', 'anadir', 'quitar', 'vaciar', 'resultado'].every(x => vistos.has(x)), [...vistos].join(','));
      await p.emulateMedia({ media: 'print' });
      ok(`${tag} · impresión con datos: tabla visible`, await p.evaluate(() => !!document.querySelector('#brokeres table') && getComputedStyle(document.querySelector('#brokeres table')).display !== 'none'));
      await p.emulateMedia({ media: 'screen' });
      if (w === 390) await p.screenshot({ path: path.join(OUT, `sumar-mismo-etf-dos-brokeres-${bn}-${w}.png`), fullPage: true });
    }
    ok(`${tag} · red: ningún saldo ni identificador en las peticiones y nada fuera del sitio`, reqs.every(u => /^https:\/\/(aurixsystem\.io|app\.aurixsystem\.io)\//.test(u) && !/12[.,]5|7[.,]75|ETF-1|US0378331005/i.test(u)), reqs.filter(u => !/aurixsystem\.io\//.test(u)).slice(0, 2).join(' '));
    ok(`${tag} · sin errores de JS`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await c.close();
  }
  await b.close();
}
// ── AUR-035 · Vencimientos (interactiva) ──
const VC = '/herramientas/plantillas/calendario-vencimientos/';
for (const [bn, bt] of browsers) {
  const b = await bt.launch();
  for (const w of [...anchos, 'zoom200']) {
    const vp = w === 'zoom200' ? { width: 640, height: 450 } : { width: w, height: 800 };
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: w === 'zoom200' ? 2 : 1, locale: 'es-ES' });
    await c.route('https://aurixsystem.io/**', serve(LANDING)); await c.route('https://app.aurixsystem.io/**', serve(ROOT));
    const p = await c.newPage(); const errs = [], reqs = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => reqs.push(r.url()));
    // A16 · fechas en prosa desde A12.1 (`legible`: «17 ene 2027»); la sonda seguía esperando 17/01/2027.
    const tag = `calendario-vencimientos · ${bn} · ${w}`;
    await p.goto('https://aurixsystem.io' + VC, { waitUntil: 'load' }); await p.waitForTimeout(400);
    const res = async () => norm(await p.evaluate(() => { const s = document.querySelector('#vencimientos .salida'); return [...s.querySelectorAll('h3, tbody tr')].map(x => x.tagName === 'H3' ? '# ' + x.textContent : [...x.cells].map(c => c.textContent).join(' ')).join(' | ') + ' || ' + (s.querySelector('[role="status"]')?.textContent || ''); }));
    ok(`${tag} · sin scroll horizontal`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    let s = await res();
    ok(`${tag} · ejemplo: soles ordenados por fecha y acumulados aparte de los dólares`, /# En PEN · 9\.000,00 PEN en total \| 17 ene 2027 Faltan 30 días Depósito a 30 días 2\.000,00 PEN 2\.000,00 PEN \| 18 mar 2027 .* 5\.000,00 PEN \| 16 jun 2027 .* 9\.000,00 PEN \| # En USD/.test(s), s.slice(0, 260));
    if (w === 390 || w === 1440) {
      await p.click('#vencimientos [data-anadir]'); const filas = p.locator('#vencimientos [data-fila-pos]');
      ok(`${tag} · añadir depósito con foco en el nombre`, (await filas.count()) === 5 && await p.evaluate(() => document.activeElement?.matches('[data-nombre]')));
      const n = filas.nth(4); await n.locator('[data-nombre]').fill('Nuevo'); await n.locator('[data-capital]').fill('100,50'); await n.locator('[data-divisa]').selectOption('USD'); await n.locator('[data-vence]').fill('2026-12-20'); await n.locator('[data-vence]').dispatchEvent('input');
      await p.waitForTimeout(200); s = await res();
      ok(`${tag} · un depósito nuevo en USD se ordena antes y no se mezcla con soles`, /# En USD · 1\.600,50 USD en total \| 20 dic 2026 Faltan 2 días Nuevo 100,50 USD 100,50 USD \| 26 feb 2027/.test(s) && /9\.000,00 PEN en total/.test(s), s.slice(0, 260));
      await n.locator('[data-quitar]').click(); await p.waitForTimeout(150);
      ok(`${tag} · quitar depósito`, (await filas.count()) === 4 && !/Nuevo/.test(await res()));
      await filas.nth(0).locator('[data-capital]').fill('4.000,5'); await p.waitForTimeout(150); s = await res();
      ok(`${tag} · importe con separador de miles: mensaje y sin tabla obsoleta`, /sin separador de miles/.test(s) && !/9\.000,00/.test(s), s.slice(-160));
      await filas.nth(0).locator('[data-capital]').fill('4000');
      // Ayuda de fechas: fin de mes y bisiesto, y «usar esta fecha»
      await p.click('#vencimientos .vc-ayuda summary'); await p.fill('#vc-apertura', '2027-01-31'); await p.dispatchEvent('#vc-apertura', 'input'); await p.waitForTimeout(150);
      ok(`${tag} · ayuda: 31/01/2027 + 1 mes = 28/02/2027`, /Vence el 28\sfeb\s2027/.test(await p.textContent('[data-ayuda-res]')));
      await p.fill('#vc-apertura', '2028-01-31'); await p.dispatchEvent('#vc-apertura', 'input'); await p.waitForTimeout(150);
      ok(`${tag} · ayuda: 31/01/2028 + 1 mes = 29/02/2028 (bisiesto)`, /Vence el 29\sfeb\s2028/.test(await p.textContent('[data-ayuda-res]')));
      await p.click('[data-usar-fecha]'); await p.waitForTimeout(150);
      ok(`${tag} · «usar esta fecha» la lleva a un depósito nuevo`, (await filas.count()) === 5 && (await filas.nth(4).locator('[data-vence]').inputValue()) === '2028-02-29');
      // Vaciar: hoja vacía imprimible
      await p.click('#vencimientos [data-vaciar]'); await p.waitForTimeout(150); s = await res();
      ok(`${tag} · vaciar: una fila en blanco, mensaje y hoja vacía`, (await filas.count()) === 1 && /Añade un depósito/.test(s) && await p.evaluate(() => !!document.querySelector('#vencimientos .vc-vacia')));
      await p.emulateMedia({ media: 'print' });
      ok(`${tag} · impresión de la hoja vacía: tabla visible y sin botones`, await p.evaluate(() => getComputedStyle(document.querySelector('.vc-vacia')).display !== 'none' && [...document.querySelectorAll('#vencimientos button')].every(b => getComputedStyle(b).display === 'none')));
      await p.emulateMedia({ media: 'screen' });
      await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(300);
      const vistos = new Set(); for (let i = 0; i < 100; i++) { await p.keyboard.press(bn === 'webkit' ? 'Alt+Tab' : 'Tab'); vistos.add(await p.evaluate(() => { const e = document.activeElement; return e?.id || (e?.matches('[data-anadir]') ? 'anadir' : e?.matches('[data-quitar]') ? 'quitar' : e?.matches('[data-vaciar]') ? 'vaciar' : e?.matches('[data-divisa]') ? 'divisa' : e?.getAttribute('data-cta') || e?.tagName); })); }
      ok(`${tag} · teclado: referencia, divisa, quitar, añadir, vaciar y enlace`, ['vc-hoy', 'divisa', 'quitar', 'anadir', 'vaciar', 'resultado'].every(x => vistos.has(x)), [...vistos].join(','));
      await p.emulateMedia({ media: 'print' });
      ok(`${tag} · impresión con datos: tablas visibles`, await p.evaluate(() => [...document.querySelectorAll('#vencimientos [data-res] table')].every(t => getComputedStyle(t).display !== 'none')));
      await p.emulateMedia({ media: 'screen' });
      if (w === 390) await p.screenshot({ path: path.join(OUT, `calendario-vencimientos-${bn}-${w}.png`), fullPage: true });
    }
    ok(`${tag} · red: ningún importe ni fecha en las peticiones y nada fuera del sitio`, reqs.every(u => /^https:\/\/(aurixsystem\.io|app\.aurixsystem\.io)\//.test(u) && !/4000|2000|1500|2027-|PEN|USD/.test(u)));
    ok(`${tag} · sin errores de JS`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await c.close();
  }
  await b.close();
}
{ const html = fs.readFileSync(path.join(LANDING, VC, 'index.html'), 'utf8');
  ok('vencimientos · HTML sin JS con el calendario de ejemplo, canonical e indexable', /9\.000,00\u00a0PEN|9\.000,00 PEN/.test(html) && html.includes('<link rel="canonical" href="https://aurixsystem.io' + VC + '">') && !/noindex/.test(html));
  // A08-03 enlazó a propósito el depósito de Perú con el calendario (admite soles): ya no se exige su ausencia.
  ok('vencimientos · enlaces entrantes (CDT de Colombia, depósito de Perú y catálogo)',
    ['/co/calculadoras/rendimiento-cdt/', '/pe/calculadoras/interes-deposito-a-plazo/', '/herramientas/'].every(r => fs.readFileSync(path.join(LANDING, r, 'index.html'), 'utf8').includes(VC)));
}
{ const html = fs.readFileSync(path.join(LANDING, BK, 'index.html'), 'utf8'); const texto = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  ok('brókeres · HTML sin JS: pregunta, ejemplo 20,25, límite de fechas y enlaces a Peso e importación',
    /¿Tienes el mismo ETF en dos cuentas\?/.test(texto) && /20,25/.test(texto) && /fechas distintas, no se suman/.test(texto) && html.includes('href="/herramientas/calculadoras/peso-inversion-cartera/"') && html.includes('href="#importar"') && html.includes('id="importar"'));
  ok('brókeres · título, canonical e indexable (sin noindex)', /<title>Cómo sumar el mismo ETF en dos brókeres \| Aurix<\/title>/.test(html) && html.includes('<link rel="canonical" href="https://aurixsystem.io' + BK + '">') && !/noindex/.test(html));
  ok('brókeres · CTA «Abrir mi cartera en Aurix» por la salida /ir/ y sin prometer sincronización (A16)', /data-cta="resultado"[^>]*href="\/herramientas\/ir\/sumar-mismo-etf-dos-brokeres\/">Abrir mi cartera en Aurix/.test(html) && !/sincroniz/i.test(texto));
  for (const r of ['/es/fiscalidad/comparar-comisiones-brokers/', '/herramientas/fiscalidad/comisiones-brokers-apps-inversion-latinoamerica/'])
    ok(`brókeres · enlace contextual «Reunir las posiciones de dos brókeres» desde ${r}`, fs.readFileSync(path.join(LANDING, r, 'index.html'), 'utf8').match(new RegExp('<a (class="action" )?href="' + BK + '">Reunir las posiciones de dos brókeres →</a>')));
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
