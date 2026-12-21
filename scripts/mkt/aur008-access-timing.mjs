// AUR-008 · Tiempo desde el clic en «Crear cuenta gratis» hasta que el formulario de acceso se puede usar.
// 10 repeticiones por dispositivo, contexto nuevo en cada una (caché fría y sin sesión).
// Uso: node scripts/mkt/aur008-access-timing.mjs <url-landing> <etiqueta> [repeticiones]
//   «Formulario utilizable» = #email visible, habilitado y sin redirección pendiente (URL en login.html).
// Desglose por documento (Navigation Timing de cada página por la que pasa): red (DNS+conexión+TLS),
// servidor (hasta el primer byte), descarga, y cliente (desde la respuesta hasta DOMContentLoaded).
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const [, , LANDING, LABEL = 'medicion', N = '10'] = process.argv;
const DEVICES = {
  escritorio: { viewport: { width: 1440, height: 900 }, locale: 'es-ES' },
  movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, locale: 'es-ES',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' },
};
// LOCAL_LANDING=<carpeta>: sirve la portada desde esa carpeta (versión preparada) y deja la app real.
const LOCAL = process.env.LOCAL_LANDING || null;
// HAR_DIR=<carpeta>: guarda el registro de red (HAR) de cada repetición (AUR-013).
const HAR = process.env.HAR_DIR || null; if (HAR) fs.mkdirSync(HAR, { recursive: true });
// Mediana real: con un número par de valores, la media de los dos centrales (la v1 tomaba el superior).
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const b = await chromium.launch();
const out = { label: LABEL, landing: LANDING, fecha: new Date().toISOString(), red: 'sin limitar (conexión real del equipo)', runs: {} };
for (const [dev, opts] of Object.entries(DEVICES)) {
  out.runs[dev] = [];
  for (let i = 0; i < +N; i++) {
    const ctx = await b.newContext(HAR ? { ...opts, recordHar: { path: path.join(HAR, `${LABEL}-${dev}-${i + 1}.har`), content: 'omit' } } : opts);
    if (LOCAL) await ctx.route('https://aurixsystem.io/**', r => { let q = decodeURIComponent(new URL(r.request().url()).pathname); if (q.endsWith('/')) q += 'index.html'; const f = path.join(LOCAL, q); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
    const p = await ctx.newPage();
    const docs = [];
    p.on('framenavigated', f => { if (f === p.mainFrame()) docs.push(f.url().split('?')[0]); });
    await p.goto(LANDING, { waitUntil: 'load', timeout: 60000 });
    await p.waitForTimeout(500);
    const cta = p.getByRole('link', { name: /Crear cuenta gratis/i }).first();
    const t0 = Date.now();
    await cta.click();
    await p.waitForURL(/login\.html/, { timeout: 60000 });
    await p.locator('#email').waitFor({ state: 'visible', timeout: 60000 });
    await p.waitForFunction(() => { const e = document.getElementById('email'); return e && !e.disabled && e.offsetParent !== null; }, null, { timeout: 60000 });
    const total = Date.now() - t0;
    const nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0];
      return { red: Math.round(n.connectEnd - n.domainLookupStart), servidor: Math.round(n.responseStart - n.requestStart), descarga: Math.round(n.responseEnd - n.responseStart), cliente_dcl: Math.round(n.domContentLoadedEventEnd - n.responseEnd), redirecciones_http: n.redirectCount }; });
    out.runs[dev].push({ total_ms: total, saltos: docs.slice(1).map(u => u.replace(/^https?:\/\/[^/]+/, '')), login_doc: nav });
    await ctx.close();
  }
  const t = out.runs[dev].map(r => r.total_ms).sort((a, z) => a - z);
  out.runs[dev + '_resumen'] = { mediana_ms: median(t), minimo_ms: t[0], maximo_ms: t[t.length - 1], individuales_ms: out.runs[dev].map(r => r.total_ms) };
}
console.log(JSON.stringify(out, null, 1));
await b.close();
