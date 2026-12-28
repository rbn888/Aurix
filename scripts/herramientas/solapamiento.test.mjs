// Org. 10 · Solapamiento entre fondos por peso: casos del encargo de Marketing.
import assert from 'node:assert/strict';
import test from 'node:test';
import {comparar, leerFondo, pct, resumen} from '../../landing/herramientas/assets/solapamiento.mjs';

const F = '2026-11-28';
const cmp = (a, b, fa = F, fb = F) => comparar({a, b, fechaA: fa, fechaB: fb});
const A = 'ALFA 40\nBETA 35\nGAMMA 25', B = 'ALFA 15\nBETA 30\nDELTA 55';

test('ejemplo: ALFA aporta 15 y BETA 30, coinciden 45 de cada 100', () => {
  const r = cmp(A, B);
  assert.equal(pct(r.total), '45,00 %');
  assert.deepEqual(r.comunes.map(c => [c.id, c.min / 10000]), [['BETA', 30], ['ALFA', 15]]);
  assert.match(resumen(r), /De cada 100 € de cada fondo, 45,00 € están en las mismas posiciones \(2 en común de 3 y 3\)/);
});
test('listas idénticas = 100 %, sin coincidencias = 0 %, y el orden no importa', () => {
  assert.equal(cmp(A, A).total, 100 * 10000);
  assert.equal(cmp(A, 'X 50\nY 50').total, 0);
  assert.match(resumen(cmp(A, 'X 50\nY 50')), /no comparten ningún identificador/);
  assert.equal(cmp('GAMMA 25\nBETA 35\nALFA 40', 'DELTA 55\nALFA 15\nBETA 30').total, cmp(A, B).total);
  assert.equal(cmp(A, B).total, cmp(B, A).total, 'simétrico');
});
test('formatos al pegar: coma decimal, %, tabulador, punto y coma, minúsculas y cabecera', () => {
  const r = cmp('Identificador\tPeso\nalfa\t40,5 %\nbeta;34,5\nGAMMA 25', 'ALFA 15,25%\nBETA 84,75');
  assert.equal(r.total, (15.25 + 34.5) * 10000);
  assert.equal(r.cabecera, true);
  assert.equal(leerFondo('X 33,3333\nY 33,3333\nZ 33,3334', 'A').suma, 100 * 10000, '4 decimales exactos');
});
test('pesos redondeados: se aceptan con su suma real y sin normalizar', () => {
  const r = cmp('X 33,33\nY 33,33\nZ 33,33', 'X 50\nY 50');
  assert.equal(r.redondeo, true);
  assert.equal(r.sumaA, 99.99 * 10000);
  assert.equal(r.total, 66.66 * 10000, 'los mínimos no se reescalan');
});
test('rechazos con fondo y línea', () => {
  assert.throws(() => cmp('X 50\nY 30', B), /fondo A suman 80,00 %\. Parece una composición parcial/);
  assert.throws(() => cmp('X 60\nY 50', B), /más del 100 %|más del 100 %/);
  assert.throws(() => cmp('X 60\nOtros 40', B), /Fondo A, línea 2: «Otros» agrupa varias posiciones/);
  assert.throws(() => cmp('X 60\nX 40', B), /Fondo A, línea 2: X está repetido/);
  assert.throws(() => cmp('X 120\nY -20', B), /supera el 100 %|línea 1/);
  assert.throws(() => cmp('X 110\nY -10', B), /Fondo A, línea 1/);
  assert.throws(() => cmp(A, 'ALFA 15\nBETA -5\nDELTA 90'), /Fondo B, línea 2: el peso de BETA es negativo/);
  assert.throws(() => cmp('Apple Inc 50\nY 50', B), /no es un identificador válido/);
  assert.throws(() => cmp('X 50,12345\nY 49,87655', B), /máximo 4 decimales/);
  assert.throws(() => cmp('X 50\nY 0', B), /mayor que 0/);
  assert.throws(() => cmp('IE00B4L5Y984 100', 'IE00B4L5Y983 100'), /dígito de control no cuadra/);
  assert.throws(() => cmp('', B), /Pega la composición del fondo A/);
  assert.throws(() => cmp('X 50\nesto no vale\nY 50', B), /Fondo A, línea 2/);
});
test('fecha común obligatoria y mismo tipo de identificador', () => {
  assert.throws(() => cmp(A, B, '2026-11-28', '2026-10-31'), /fechas distintas \(28\snov\s2026 y 31\soct\s2026\)/);
  assert.throws(() => cmp(A, B, '', F), /Indica la fecha/);
  assert.throws(() => cmp('IE00B4L5Y983 100', 'SWDA 100'), /Un fondo usa ISIN y el otro símbolos/);
  assert.equal(cmp('IE00B4L5Y983 60\nIE00B5BMR087 40', 'IE00B4L5Y983 100').total, 60 * 10000);
});
