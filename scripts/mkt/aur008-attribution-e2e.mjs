// AUR-008 · Atribución de extremo a extremo con datos FICTICIOS. No crea cuentas ni envía códigos:
// en la página de acceso se lee lo que se enviaría como metadatos de alta (window.aurixSignupMetadata).
// La portada y las herramientas se sirven desde landing/ y la app (login.html, services/) desde la raíz del
// repositorio, interceptando aurixsystem.io y app.aurixsystem.io. Uso: node scripts/mkt/aur008-attribution-e2e.mjs
import { createRequire } from 'module';
import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_NODE_MODULES || '/Users/ruben/.npm/_npx/705bc6b22212b352/node_modules/');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json' };
const serve = base => async route => {
  const u = new URL(route.request().url()); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(base, p);
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
  route.fulfill({ status: 200, contentType: types[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
};
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const b = await chromium.launch(); const res = [];
const ok = (n, c, x = '') => res.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' · ' + x : ''));
async function ctx(locale = 'es-ES') {
  const c = await b.newContext({ locale, userAgent: UA });
  await c.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await c.route('https://aurixsystem.io/**', serve(path.join(ROOT, 'landing')));
  await c.route('https://app.aurixsystem.io/**', serve(ROOT));
  await c.route('https://*.supabase.co/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  return c;
}
const SEEN = {}; // metadatos de alta tal y como los enviaría el navegador, por caso (para la cadena PG → Founder)
const meta = async (p, k) => { const m = await p.evaluate(() => (typeof window.aurixSignupMetadata === 'function') ? window.aurixSignupMetadata('es') : null); if (k) SEEN[k] = m; return m; };
const storageHasUtm = p => p.evaluate(() => { const all = []; try { for (let i = 0; i < localStorage.length; i++) all.push(localStorage.key(i) + '=' + localStorage.getItem(localStorage.key(i))); } catch (_) {} try { for (let i = 0; i < sessionStorage.length; i++) all.push(sessionStorage.key(i) + '=' + sessionStorage.getItem(sessionStorage.key(i))); } catch (_) {} return all.some(s => /utm_|prestamos|post01/.test(s)); });
const X = '?utm_source=x&utm_medium=social&utm_campaign=prestamos&utm_content=post01';
const TOOL = 'https://aurixsystem.io/es/calculadoras/prestamo-personal/';

// 1 · X → herramienta → portada → hero → acceso
{ const c = await ctx(); const p = await c.newPage();
  await p.goto(TOOL + X, { waitUntil: 'load' });
  await p.click('header a.brand'); await p.waitForURL(u => new URL(u).pathname === '/', { timeout: 15000 }); await p.waitForTimeout(600);
  ok('1a · la portada recibe la campaña de X', p.url().includes('utm_source=x') && p.url().includes('utm_campaign=prestamos'));
  await p.click('a[data-cta="hero"]'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(800);
  let m = await meta(p, 'x_herramienta_portada_hero');
  ok('1b · tras el hero: campaña de X y botón por separado (sin sustituir X por «landing»)', m && m.acquisition && m.acquisition.channel === 'landing' && m.acquisition.cta === 'hero' && m.acquisition.source === 'x' && m.acquisition.medium === 'social' && m.acquisition.campaign === 'prestamos' && m.acquisition.content === 'post01', JSON.stringify(m && m.acquisition));
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(600); m = await meta(p);
  ok('1c · se conserva tras recargar el acceso (y en el reenvío del código, que usa la misma función)', m && m.acquisition && m.acquisition.cta === 'hero' && m.acquisition.source === 'x');
  ok('1d · no se guarda la campaña en el dispositivo', !(await storageHasUtm(p)));
  await c.close(); }
// 2 · X → herramienta → «Probar AURIX»
{ const c = await ctx(); const p = await c.newPage();
  await p.goto(TOOL + X, { waitUntil: 'load' });
  await p.click('a.top-cta'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(800);
  const m = await meta(p, 'x_herramienta_directa');
  ok('2 · desde la herramienta: entra por herramientas y conserva la campaña de X', m && m.acquisition && m.acquisition.channel === 'herramientas' && m.acquisition.resource === 'prestamo-personal' && m.acquisition.source === 'x' && m.acquisition.campaign === 'prestamos', JSON.stringify(m && m.acquisition));
  await c.close(); }
// 3 · Instagram directo a la portada
{ const c = await ctx(); const p = await c.newPage();
  await p.goto('https://aurixsystem.io/?utm_source=instagram&utm_medium=social&utm_campaign=importacion', { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.click('a[data-cta="hero"]'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(600);
  const m = await meta(p, 'instagram_hero');
  ok('3 · Instagram → hero', m && m.acquisition && m.acquisition.source === 'instagram' && m.acquisition.cta === 'hero');
  await c.close(); }
// 4 · Entrada directa
{ const c = await ctx(); const p = await c.newPage();
  await p.goto('https://aurixsystem.io/', { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.click('a[data-cta="hero"]'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(600);
  const m = await meta(p, 'directa_hero');
  ok('4 · entrada directa → solo el botón, sin fuente inventada', m && m.acquisition && m.acquisition.channel === 'landing' && m.acquisition.cta === 'hero' && !m.acquisition.source);
  await c.close(); }
// 5 · /en/ con plan anual
{ const c = await ctx('en-US'); const p = await c.newPage();
  await p.goto('https://aurixsystem.io/en/?utm_source=x', { waitUntil: 'load' }); await p.waitForTimeout(600);
  const href = await p.getAttribute('a[data-cta="plans_annual"]', 'href');
  ok('5a · /en/: el plan anual lleva idioma, intención Premium, plan y atribución', /login\.html\?lang(hint)?=en/.test(href) && /intent=premium/.test(href) && /plan=annual/.test(href) && /utm_source=x/.test(href) && /cta=plans_annual/.test(href), href);
  await p.click('a[data-cta="hero"]'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(600);
  const m = await meta(p);
  ok('5b · /en/ → hero', m && m.acquisition && m.acquisition.cta === 'hero' && m.acquisition.source === 'x');
  await c.close(); }
// 6 · Valores hostiles
{ const c = await ctx(); const p = await c.newPage();
  await p.goto('https://aurixsystem.io/?utm_source=' + encodeURIComponent('https://evil.example/?a=1@mail.com') + '&utm_campaign=' + 'a'.repeat(200), { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.click('a[data-cta="hero"]'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(600);
  const m = await meta(p); const a = (m && m.acquisition) || {};
  ok('6 · una URL o un correo en la campaña se descarta entero; valores largos se recortan', !a.source && (a.campaign || '').length <= 40, JSON.stringify(a));
  await c.close(); }
// 7 · afiliado + campaña con permiso aceptado; 8 · afiliado rechazado (nada en el dispositivo, la campaña sigue)
for (const [n, accept] of [['7', true], ['8', false]]) {
  const c = await ctx(); const p = await c.newPage();
  await c.route('https://*.supabase.co/rest/v1/rpc/aurix_affiliate_click', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"valid":true,"outcome":"counted"}' }));
  await p.goto('https://aurixsystem.io/?ref=123456&utm_source=instagram&utm_campaign=afiliados', { waitUntil: 'load' }); await p.waitForTimeout(900);
  const btn = await p.$(accept ? '[data-ref-consent="1"]' : '[data-ref-consent="0"]');
  if (btn) { await btn.click(); await p.waitForTimeout(300); }
  const href = await p.getAttribute('a[data-cta="hero"]', 'href');
  const stored = await p.evaluate(() => { try { return Object.keys(localStorage).filter(k => /ref/.test(k)); } catch (_) { return []; } });
  ok(`${n}a · afiliado ${accept ? 'aceptado' : 'rechazado'}: aviso presente y botón pulsado`, !!btn);
  ok(`${n}b · el enlace al acceso lleva afiliado (aref) y campaña por separado`, /aref=123456-/.test(href) && /utm_source=instagram/.test(href) && /utm_campaign=afiliados/.test(href) && /cta=hero/.test(href), href);
  ok(`${n}c · ${accept ? 'con permiso: marca de consentimiento y aconsent=1' : 'rechazado: nada de afiliado en el dispositivo y sin aconsent'}`, accept ? (/aconsent=1/.test(href) && stored.length > 0) : (!/aconsent=1/.test(href) && stored.length === 0), JSON.stringify(stored));
  await p.click('a[data-cta="hero"]'); await p.waitForURL(/login\.html/, { timeout: 15000 }); await p.waitForTimeout(600);
  const m = await meta(p, accept ? 'afiliado_aceptado_instagram' : 'afiliado_rechazado_instagram');
  ok(`${n}d · el alta conserva campaña y botón; el afiliado viaja por su canal propio (aref), no dentro de acquisition`, m && m.acquisition && m.acquisition.source === 'instagram' && m.acquisition.campaign === 'afiliados' && m.acquisition.cta === 'hero' && !JSON.stringify(m.acquisition).includes('123456'), JSON.stringify(m));
  await c.close();
}
console.log(res.join('\n'));
const jsonArg = process.argv.indexOf('--json');
if (jsonArg > 0) fs.writeFileSync(process.argv[jsonArg + 1], JSON.stringify({ metadatos_de_alta: SEEN, resultados: res }, null, 1));
await b.close();
process.exit(res.some(r => r.startsWith('FAIL')) ? 1 : 0);
