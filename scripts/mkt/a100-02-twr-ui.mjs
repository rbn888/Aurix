// A100-02 · 04 · 1 · TWR frente a TIR: la página servida desde landing/ en Chromium a 320, 390, 768 y 1440. Ejemplo inicial,
// recálculo, error asociado al campo «valor justo antes», columna de 4 campos sin desbordes y ninguna salida de datos.
// Un solo navegador (regla de turno pesado). Uso: PW_NODE_MODULES=/private/tmp/aurix-pw/node_modules/ node scripts/mkt/a100-02-twr-ui.mjs <salida>
import { createRequire } from 'module'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/private/tmp/aurix-pw/node_modules/');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'); const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const URL0 = 'https://aurixsystem.io/herramientas/calculadoras/twr-frente-a-tir/';
const res = []; const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : '')); const salidas = [];
const nb = s => String(s).replace(/[  ]/g, ' ');
const b = await chromium.launch();
try {
  for (const [nombre, w, h, mobile] of [['320', 320, 720, true], ['390', 390, 844, true], ['768', 768, 1024, true], ['1440', 1440, 900, false]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, locale: 'es-ES' });
    await c.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.hostname !== 'aurixsystem.io') { salidas.push(u.href); return r.fulfill({ status: 204, body: '' }); }
      let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, 'landing', p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    const p = await c.newPage(), errores = []; p.on('pageerror', e => errores.push(e.message));
    const titulo = () => p.locator('[data-veredicto] .v-titulo').innerText().then(nb), detalle = () => p.locator('[data-veredicto] .v-detalle').innerText().then(nb);
    await p.goto(URL0); await p.waitForFunction(() => !document.querySelector('[data-sin-js]'));
    ok(nombre + ' · ejemplo inicial −11,64 % y TIR −24,68 %', (await titulo()) === '−11,64 %' && /−24,68 %/.test(await detalle()));
    ok(nombre + ' · sin desborde lateral', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.screenshot({ path: path.join(OUT, nombre + '.png'), fullPage: true });
    await p.locator('#tb-final').fill('2310'); await p.locator('[data-filas] [data-k="antes"]').first().fill('1100');
    ok(nombre + ' · recalcula 21,00 % y 20,94 %', (await titulo()) === '21,00 %' && /20,94 %/.test(await detalle()));
    await p.locator('[data-filas] [data-k="tipo"]').first().selectOption('Retirada'); await p.locator('[data-filas] [data-k="importe"]').first().fill('5000');
    const imp = p.locator('[data-filas] [data-k="importe"]').first();
    ok(nombre + ' · retirada mayor que el valor: error en el campo', (await imp.getAttribute('aria-invalid')) === 'true' && /mayor que lo que valía/.test(await p.locator('#tb-error').innerText()));
    await p.locator('[data-filas] [data-k="tipo"]').first().selectOption('Aportación'); await imp.fill('1000');
    ok(nombre + ' · error resuelto', (await imp.getAttribute('aria-invalid')) === null && (await titulo()) === '21,00 %');
    ok(nombre + ' · sin errores de JavaScript', errores.length === 0, errores.join(' | '));
    ok(nombre + ' · nada en el almacenamiento', await p.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0 && !location.search));
    await c.close();
  }
} finally { await b.close(); }
ok('ninguna petición fuera del dominio salvo la analítica', salidas.every(u => /_vercel|insights/.test(u)), salidas.join(' '));
const t = res.join('\n') + '\n' + res.filter(r => r.startsWith('PASS')).length + '/' + res.length + '\n'; fs.writeFileSync(path.join(OUT, 'ui.txt'), t); console.log(t);
