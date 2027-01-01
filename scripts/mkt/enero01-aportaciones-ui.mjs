// 01-01 · Rentabilidad con aportaciones: la página servida desde landing/, en Chromium y WebKit, a 320, 390, 768, 1440 y
// 1440 con zoom 200 % (720 px CSS). Comprueba ejemplo inicial, pegado español/inglés, coma ambigua con error asociado
// al campo, fecha bisiesta, doble toque, quitar sin perder el foco, vaciar y restaurar, teclado, comparación sin tocar
// los datos, impresión, CSV de ejemplo, sin desbordes ni salto al calcular, y que no se guarda ni envía ninguna cifra.
// Un solo trabajador. Uso: PW_NODE_MODULES=/private/tmp/aurix-pw/node_modules/ node scripts/mkt/enero01-aportaciones-ui.mjs <salida>
import { createRequire } from 'module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/private/tmp/aurix-pw/node_modules/');
const { chromium, webkit } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'); const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.csv': 'text/csv', '.woff2': 'font/woff2' };
const URL0 = 'https://aurixsystem.io/herramientas/calculadoras/rentabilidad-cartera-aportaciones/';
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
const salidas = [];
async function ctx(b, vp, mobile, escala = 1) {
  const c = await b.newContext({ viewport: vp, isMobile: mobile && b.browserType().name() === 'chromium', hasTouch: mobile, deviceScaleFactor: escala, locale: 'es-ES' });
  await c.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'aurixsystem.io') { salidas.push(u.href); return r.fulfill({ status: 204, body: '' }); }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, 'landing', p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  return c;
}
const titulo = p => p.locator('[data-veredicto] .v-titulo').innerText();
const estado = p => p.locator('#tb-error').innerText();
const nb = s => String(s).replace(/[  ]/g, ' ');
const rellena = async (loc, v) => { await loc.fill(v); };

for (const tipo of [chromium, webkit]) {
  const b = await tipo.launch();
  for (const [nombre, vp, mobile, escala] of [['320', { width: 320, height: 720 }, true, 2], ['390', { width: 390, height: 844 }, true, 3], ['768', { width: 768, height: 1024 }, true, 2], ['1440', { width: 1440, height: 900 }, false, 1], ['1440-zoom200', { width: 720, height: 450 }, false, 2]]) {
    const c = await ctx(b, vp, mobile, escala), p = await c.newPage(), id = b.browserType().name() + ' ' + nombre;
    const errores = []; p.on('pageerror', e => errores.push(e.message));
    await p.goto(URL0);
    await p.waitForFunction(() => !document.querySelector('[data-sin-js]'));
    ok(id + ' · ejemplo inicial 10,46 %', nb(await titulo(p)) === '10,46 %');
    ok(id + ' · sin desborde lateral', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), String(await p.evaluate(() => document.documentElement.scrollWidth)));
    await p.screenshot({ path: path.join(OUT, b.browserType().name() + '-' + nombre + '.png'), fullPage: true });
    // Salto al calcular: la caja del resultado no se mueve al cambiar una cifra válida.
    const caja = async () => (await p.locator('[data-veredicto]').boundingBox()).y + (await p.evaluate(() => scrollY));
    const y0 = await caja();
    await rellena(p.locator('#tb-final'), '2300');
    ok(id + ' · sin salto al recalcular', Math.abs((await caja()) - y0) < 1, nb(await titulo(p)));
    // Sin salto al pasar por un error (revisión independiente 01-01): lo que hay debajo no se mueve.
    const debajo = async () => (await p.locator('.continua').boundingBox()).y + (await p.evaluate(() => scrollY));
    const b0 = await debajo(); await rellena(p.locator('#tb-final'), ''); const b1 = await debajo(); await rellena(p.locator('#tb-final'), '2300'); const b2 = await debajo();
    ok(id + ' · sin salto al pasar por un error', Math.abs(b1 - b0) < 2 && Math.abs(b2 - b0) < 2, [b0, b1, b2].map(Math.round).join(' → '));
    // Pegado español e inglés.
    await rellena(p.locator('#tb-final'), '2.200,00 €'); const es = nb(await titulo(p));
    await rellena(p.locator('#tb-final'), '2,200.00'); const en = nb(await titulo(p));
    ok(id + ' · pegado 2.200,00 € y 2,200.00', es === '10,46 %' && en === '10,46 %', es + ' / ' + en);
    await rellena(p.locator('#tb-final'), '2.200');
    const inv = await p.locator('#tb-final').getAttribute('aria-invalid'), desc = await p.locator('#tb-final').getAttribute('aria-describedby');
    ok(id + ' · coma ambigua: error asociado al campo', inv === 'true' && desc === 'tb-error' && /separa miles o decimales/.test(await estado(p)) && await p.locator('[data-veredicto]').isHidden());
    await rellena(p.locator('#tb-final'), '2200');
    ok(id + ' · error resuelto: campo limpio', (await p.locator('#tb-final').getAttribute('aria-invalid')) === null && nb(await titulo(p)) === '10,46 %');
    // Fecha de un movimiento fuera del periodo: el error apunta a esa fila.
    const fecha1 = p.locator('[data-filas] [data-k="fecha"]').first();
    await rellena(fecha1, '2026-03-01');
    ok(id + ' · fecha fuera del periodo marcada', (await fecha1.getAttribute('aria-invalid')) === 'true' && /entre la fecha/.test(await estado(p)));
    await rellena(fecha1, '2025-12-01');
    ok(id + ' · aportación en diciembre 18,54 %', nb(await titulo(p)) === '18,54 %');
    // Bisiesto (366 días).
    await rellena(p.locator('#tb-desde'), '2024-01-01'); await rellena(p.locator('#tb-hasta'), '2025-01-01'); await rellena(fecha1, '2024-01-01');
    await rellena(p.locator('#tb-inicial'), '500'); await rellena(p.locator('[data-filas] [data-k="importe"]').first(), '500'); await rellena(p.locator('#tb-final'), '1100');
    ok(id + ' · año bisiesto 9,97 %', nb(await titulo(p)) === '9,97 %', nb(await titulo(p)));
    // Doble toque en «Añadir»: dos filas, sin errores; quitar conserva el foco en la fila siguiente.
    const anadir = p.locator('[data-anadir]');
    if (mobile) { await anadir.tap(); await anadir.tap(); } else await anadir.dblclick();
    // Con ratón, el segundo clic cae en la fila recién añadida (el botón baja): 2 o 3 filas, nunca un error.
    const n = await p.locator('[data-filas] [data-fila-pos]').count();
    ok(id + ' · doble toque en Añadir', n >= 2 && n <= 3, n + ' filas');
    await p.locator('[data-filas] [data-quitar]').nth(n - 1).click();   // la última (vacía): el foco pasa a la anterior
    const foco = await p.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent);
    ok(id + ' · quitar no pierde el foco', foco === 'Quitar movimiento ' + (n - 1), foco);
    ok(id + ' · filas vacías no cuentan', nb(await titulo(p)) === '9,97 %');
    // Vaciar: foco al primer campo, mensaje concreto; restaurar ejemplo.
    await p.locator('[data-vaciar]').click();
    ok(id + ' · vaciar: foco en la primera fecha, invitación y ningún campo en error', (await p.evaluate(() => document.activeElement?.id)) === 'tb-desde' && /Escribe tus fechas/.test(await estado(p)) && (await p.locator('#tabla [aria-invalid]').count()) === 0);
    await p.locator('[data-ejemplo]').click();
    ok(id + ' · restaurar ejemplo', nb(await titulo(p)) === '10,46 %' && (await p.locator('#tb-final').inputValue()) === '2200');
    // Teclado: Tab llega a los botones con foco visible.
    await p.locator('[data-ejemplo]').focus(); await p.keyboard.press(b.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');   // Safari: Opción+Tab recorre los botones
    const vis = await p.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return e.matches('[data-imprimir]') && (s.outlineStyle !== 'none' || s.boxShadow !== 'none'); });
    ok(id + ' · teclado: foco visible en Imprimir', vis);
    await p.locator('#tb-desde').focus();
    ok(id + ' · foco visible en la fecha', await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'));
    // Comparación: abrirla no cambia los datos escritos.
    await rellena(p.locator('#tb-final'), '2500'); const antes = nb(await titulo(p));
    await p.locator('.tb-comparar > summary').click();
    const tabla = nb(await p.locator('.tb-comparar table').innerText());
    ok(id + ' · comparación 10,46 % y 18,54 % sin tocar tus datos', /10,46 %/.test(tabla) && /18,54 %/.test(tabla) && nb(await titulo(p)) === antes && (await p.locator('#tb-final').inputValue()) === '2500');
    if (nombre === '390' || nombre === '1440') await p.screenshot({ path: path.join(OUT, b.browserType().name() + '-' + nombre + '-comparar.png'), fullPage: true });
    // Nada guardado: ni almacenamiento ni cambios en la URL; la medición solo abre la ruta del recurso.
    await p.waitForTimeout(1700);
    const guardado = await p.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length, url: location.href, cookies: document.cookie }));
    const marcos = await p.evaluate(() => [...document.querySelectorAll('iframe')].map(f => f.getAttribute('src')));
    ok(id + ' · sin cifras en almacenamiento, URL ni medición', guardado.ls === 0 && guardado.ss === 0 && guardado.url === URL0 && !guardado.cookies && marcos.every(s => s === '/herramientas/r/rentabilidad-cartera-aportaciones/'), JSON.stringify({ ...guardado, marcos }));
    // Impresión: solo la herramienta y el resultado.
    await p.emulateMedia({ media: 'print' });
    const negro = await p.evaluate(() => [...document.querySelectorAll('#tabla .v-titulo, #tabla dt, #tabla dd, .source p')].every(e => getComputedStyle(e).color === 'rgb(0, 0, 0)'));
    ok(id + ' · impresión: texto en negro y fuente impresa', negro && await p.evaluate(() => getComputedStyle(document.querySelector('.source')).display !== 'none'));
    const imp = await p.evaluate(() => ({ cab: getComputedStyle(document.querySelector('header')).display, bot: getComputedStyle(document.querySelector('[data-anadir]')).display, res: getComputedStyle(document.querySelector('[data-veredicto]')).display, cta: getComputedStyle(document.querySelector('.cta-aurix')).display }));
    ok(id + ' · impresión: resultado sí; cabecera, botones y CTA no', imp.cab === 'none' && imp.bot === 'none' && imp.res !== 'none' && imp.cta === 'none', JSON.stringify(imp));
    await p.emulateMedia({ media: 'screen' });
    ok(id + ' · sin errores de JavaScript', errores.length === 0, errores.join(' | '));
    await c.close();
  }
  // Sin JavaScript: el HTML inicial trae el ejemplo, el método y el aviso.
  const c = await b.newContext({ javaScriptEnabled: false }); await c.route('**/*', r => { const u = new URL(r.request().url()); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, 'landing', p); return fs.existsSync(f) && !fs.statSync(f).isDirectory() ? r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); });
  const p = await c.newPage(); await p.goto(URL0); const txt = nb(await p.locator('main').innerText());
  ok(b.browserType().name() + ' sin JavaScript · ejemplo, comparación, método y aviso', /10,46 %/.test(txt) && /Cómo se calcula/.test(txt) && /Activa JavaScript/.test(txt));
  const href = await p.locator('.tb-csv a[download]').getAttribute('href');
  const csv = fs.readFileSync(path.join(ROOT, 'landing', href), 'utf8');
  ok(b.browserType().name() + ' · CSV de ejemplo enlazado, con fechas ISO', /2025-02-01;Aportación;1000,00/.test(csv), href);
  await c.close(); await b.close();
}
ok('ninguna petición fuera de aurixsystem.io (la analítica se corta en la prueba)', salidas.every(u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)), [...new Set(salidas)].join(' '));
fs.writeFileSync(path.join(OUT, 'resultado.txt'), res.join('\n') + '\n');
const fallos = res.filter(r => r.startsWith('FAIL'));
console.log(res.length - fallos.length + '/' + res.length + (fallos.length ? '\n' + fallos.join('\n') : ''));
process.exit(fallos.length ? 1 : 0);
