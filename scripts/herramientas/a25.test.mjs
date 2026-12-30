// A25 · ejemplos reproducibles en siete páginas y máximo de usura de enero de 2027.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {EJEMPLOS} from './ejemplos-a25.mjs';

const leer = r => fs.readFileSync(new URL('../../landing/' + r + '/index.html', import.meta.url), 'utf8');
const RUTAS = {'cae-credito-consumo': 'cl/calculadoras', 'tcea-prestamo-cuotas-fijas': 'pe/calculadoras', 'cat-credito-cuotas-fijas': 'mx/calculadoras',
  'convertir-tea-a-tem': 'pe/conversores', 'prima-de-servicios-y-cesantias': 'co/calculadoras', 'coche-segun-sueldo': 'es/calculadoras'};

test('cada página lleva su tabla de ejemplo, con tres casos, y su límite', () => {
  for (const [slug, e] of Object.entries(EJEMPLOS)) {
    const h = leer(RUTAS[slug] + '/' + slug), s = h.match(/<section class="compara">([\s\S]*?)<\/section>/)[1];
    assert.ok(s.includes(e.titulo), slug);
    assert.equal((s.match(/<tr>/g) || []).length, 4, slug);
    for (const [titulo] of e.articulo) assert.ok(h.includes(titulo.replace(/«/g, '«')), slug + ' · ' + titulo);
    assert.equal((h.match(/<h1/g) || []).length, 1, slug);
  }
});

test('TEA a TEM: la columna del error común es siempre mayor que la TEM', () => {
  for (const tea of [12, 20, 40]) assert.ok(tea / 12 > 100 * Math.expm1(Math.log1p(tea / 100) / 12));
});

test('coche: el texto coincide con la tabla (250 € frente a 100 €; 14.440 € frente a 8.176 €)', () => {
  const h = leer('es/calculadoras/coche-segun-sueldo'), filas = [...h.match(/<section class="compara">([\s\S]*?)<\/section>/)[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1)
    .map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => Number(x[1].replace(/[^\d,]/g, '').replace(',', '.'))));
  assert.equal(filas[0][1], 250); assert.equal(filas[1][1], 100);
  assert.equal(Math.floor(filas[0][2]), 14440); assert.equal(Math.floor(filas[1][2]), 8176);
  assert.ok(h.includes('de unos 14.440 € a unos 8.176 €'));
});

test('usura: enero 2027 = 1,5 × 18,93 y el margen nunca sale mayor que el real', () => {
  const h = leer('co/fiscalidad/tasa-usura-consumo-diciembre-2026');
  const f = eval(h.match(/activar\((ea => \[[\s\S]*?\]\])/)[1]);
  assert.equal(f(0)[0][1], 28.395);
  for (let ea = 0; ea <= 40; ea = Math.round((ea + 0.005) * 1000) / 1000) {
    const m = f(ea)[1][1];
    assert.ok(m <= 28.395 - ea + 1e-9, 'margen mayor que el real con ' + ea);
    assert.ok(28.395 - ea - m < 0.01 + 1e-9, 'margen demasiado bajo con ' + ea);
    if (ea > 28.395 + 1e-9) assert.ok(m < 0, 'no avisa de que supera el máximo con ' + ea);
  }
  assert.ok(h.includes('Resolución 2148 de 2026'));
});

test('los pilotos A13 no cambian', () => {
  for (const r of ['co/calculadoras/calcular-cuatro-por-mil', 'pe/calculadoras/interes-deposito-a-plazo', 'herramientas/calculadoras/solapamiento-fondos'])
    assert.ok(!leer(r).includes('A25'));
});
