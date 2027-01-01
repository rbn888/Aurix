// 01-01 · Rastreo técnico repetible: la web de landing/ no tiene incidencias nuevas, y el rastreo detecta defectos
// deliberados en una copia (sitemap con puente, canonical cambiado, enlace roto, recurso perdido, página sin H1,
// puente sin noindex, página huérfana y hreflang sin vuelta).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {rastrear} from './rastreo.mjs';

const LANDING = new URL('../../landing/', import.meta.url).pathname;
// Estado conocido a 01-01-2027, fuera de este departamento o pendiente de decisión (ver docs/seo-enero01/):
// Academy tiene un H1 por curso (dueña: Academy); las 12 comparativas y la guía de patrimonio solo se enlazan entre sí.
const CONOCIDAS = new Set([
  'h1 /academy/',
  ...['kubera', 'delta', 'getquin', 'sharesight', 'snowball', 'empower'].flatMap(c => ['inalcanzable-desde-portada /compare/' + c + '/', 'inalcanzable-desde-portada /es/comparar/aurix-vs-' + c + '/']),
  'inalcanzable-desde-portada /guides/net-worth/',
]);
const nuevas = r => r.incidencias.filter(i => !CONOCIDAS.has(i.tipo + ' ' + i.url));

test('la web publicada no tiene incidencias técnicas nuevas', () => {
  const r = rastrear(LANDING);
  assert.ok(r.paginas > 400 && r.sitemap > 150, JSON.stringify({paginas: r.paginas, sitemap: r.sitemap}));
  assert.deepEqual(nuevas(r), []);
  assert.ok(r.profundidadMax <= 3);
});

test('el sitemap no lleva puentes, parámetros, descargas ni ficheros técnicos', () => {
  const sm = fs.readFileSync(LANDING + 'sitemap.xml', 'utf8');
  for (const [, loc] of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) assert.ok(!/[?#]|\/herramientas\/(ir|r|assets|descargas)\/|\.(css|m?js|csv|xlsx|json|png|jpg)$/.test(loc), loc);
});

test('el rastreo detecta defectos deliberados en una copia', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aurix-rastreo-'));
  try {
    fs.cpSync(LANDING, tmp, {recursive: true});
    const f = p => path.join(tmp, p);
    const cambia = (p, a, b) => { const s = fs.readFileSync(f(p), 'utf8'); assert.ok(s.includes(a), p + ': ' + a); fs.writeFileSync(f(p), s.replace(a, b)); };
    cambia('sitemap.xml', '</urlset>', '  <url><loc>https://aurixsystem.io/herramientas/ir/cuota-hipoteca/</loc></url>\n</urlset>');
    const calc = 'herramientas/calculadoras/rentabilidad-cartera-aportaciones/index.html';
    cambia(calc, 'rel="canonical" href="https://aurixsystem.io/herramientas/calculadoras/rentabilidad-cartera-aportaciones/"', 'rel="canonical" href="https://aurixsystem.io/herramientas/"');
    cambia(calc, 'href="/herramientas/calculadoras/rentabilidad-anualizada/"', 'href="/herramientas/calculadoras/rentabilidad-anualisada/"');
    cambia(calc, 'assets/flujos.css', 'assets/flujos-perdido.css');
    cambia('herramientas/calculadoras/rentabilidad-anualizada/index.html', '<h1', '<h2');
    cambia('herramientas/ir/cuota-hipoteca/index.html', '<meta name="robots" content="noindex,nofollow">', '');
    // Huérfana: nadie enlaza ya a la calculadora de la regla del 72.
    for (const html of fs.readdirSync(tmp, {recursive: true}).filter(x => x.endsWith('index.html'))) {
      const s = fs.readFileSync(f(html), 'utf8');
      if (s.includes('/herramientas/calculadoras/regla-del-72/"') && !html.startsWith('herramientas/calculadoras/regla-del-72')) fs.writeFileSync(f(html), s.replaceAll('href="/herramientas/calculadoras/regla-del-72/"', 'href="#"'));
    }
    const conHreflang = fs.readdirSync(tmp, {recursive: true}).find(x => x.endsWith('index.html') && /hreflang="en" href="[^"]*\/en\//.test(fs.readFileSync(f(x), 'utf8')) && !x.startsWith('en'));
    const en = fs.readFileSync(f('en/index.html'), 'utf8');
    fs.writeFileSync(f('en/index.html'), en.replace(/<link rel="alternate" hreflang="es"[^>]*>/, ''));
    const tipos = new Set(nuevas(rastrear(tmp)).map(i => i.tipo + ' ' + i.url));
    for (const esperado of ['sitemap-puente /herramientas/ir/cuota-hipoteca/', 'sitemap-canonical /herramientas/calculadoras/rentabilidad-cartera-aportaciones/',
      'enlace-roto /herramientas/calculadoras/rentabilidad-cartera-aportaciones/', 'recurso-404 /herramientas/calculadoras/rentabilidad-cartera-aportaciones/',
      'h1 /herramientas/calculadoras/rentabilidad-anualizada/', 'puente-indexable /herramientas/ir/cuota-hipoteca/', 'huerfana /herramientas/calculadoras/regla-del-72/'])
      assert.ok(tipos.has(esperado), 'no detectó: ' + esperado + '\n' + [...tipos].join('\n'));
    assert.ok(conHreflang, 'la copia no tiene ninguna página con hreflang');
    assert.ok([...tipos].some(t => t.startsWith('hreflang-no-reciproco')), 'no detectó el hreflang sin vuelta');
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
});
