// A25 · ejemplos reproducibles en siete páginas y máximo de usura de enero de 2027.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {EJEMPLOS} from './ejemplos-a25.mjs';

const leer = r => fs.readFileSync(new URL('../../landing/' + r + '/index.html', import.meta.url), 'utf8');
const RUTAS = {'cae-credito-consumo': 'cl/calculadoras', 'tcea-prestamo-cuotas-fijas': 'pe/calculadoras', 'cat-credito-cuotas-fijas': 'mx/calculadoras',
  'convertir-tea-a-tem': 'pe/conversores', 'prima-de-servicios-y-cesantias': 'co/calculadoras', 'coche-segun-sueldo': 'es/calculadoras',
  'uit-y-remuneracion-minima-2026': 'pe/fiscalidad', 'credito-vivienda-uvr-o-pesos': 'co/calculadoras'};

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

test('usura: enero 2027 = 1,5 × 18,93 redondeado como el máximo publicado de diciembre, y márgenes coherentes', () => {
  const h = leer('co/fiscalidad/tasa-usura-consumo-diciembre-2026');
  const f = eval(h.match(/activar\((ea => \[[\s\S]*?\]\])/)[1]);
  assert.equal(Math.round(1.5 * 18.93 * 100) / 100, 28.40); assert.equal(Math.round(1.5 * 19.51 * 100) / 100, 29.27);   // misma regla los dos meses
  assert.equal(f(0)[0][1], 28.40); assert.equal(f(0)[2][1], 29.27);
  assert.equal(f(28.40)[1][1], 0); assert.equal(f(28.41)[1][1], -0.01); assert.equal(f(29.27)[3][1], 0); assert.equal(f(25)[1][1], 3.4);
  for (let c = 0; c <= 4000; c++) { const ea = c / 100; assert.equal(f(ea)[1][1] < 0, ea > 28.40); assert.equal(f(ea)[3][1] < 0, ea > 29.27); }
  assert.ok(h.includes('Resolución 2148 de 2026') && h.includes('publicó un máximo de 28,40\u00a0% EA'));   // 31-12 · confirmado en el comunicado oficial
});

test('los pilotos A13 no cambian', () => {
  for (const r of ['co/calculadoras/calcular-cuatro-por-mil', 'pe/calculadoras/interes-deposito-a-plazo', 'herramientas/calculadoras/solapamiento-fondos'])
    assert.ok(!leer(r).includes('A25'));
});
