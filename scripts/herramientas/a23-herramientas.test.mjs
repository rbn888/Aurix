// A23 · herramientas nuevas y actualizadas: pensión 2027 (España), liquidación laboral (Colombia), boleta de honorarios
// (Chile). Cada caso esperado se calcula aparte a mano con la norma citada en la ficha.
import assert from 'node:assert/strict';
import test from 'node:test';
import espana from './espana.mjs';

const de = (lista, id) => lista.find(p => p.ids.includes(id));
const v = (filas, etiqueta) => filas.find(f => f[0].startsWith(etiqueta))[1];
const r2 = x => Math.round(x * 100) / 100;

test('pensión: escala de 2027 (LGSS, DT 9.ª) y de 2026, con su límite', () => {
  const p = de(espana, 'T3');
  const pct = (m, a) => v(p.calcular(2000, m, a), 'Porcentaje');
  assert.equal(pct(180, 2027), 50); assert.equal(pct(180, 2026), 50);
  assert.equal(pct(420, 2027), 95.6);               // 50 + 240 × 0,19
  assert.equal(pct(420, 2026), 96.58);              // 50 + 49 × 0,21 + 191 × 0,19 (ejemplo publicado hasta hoy)
  assert.equal(pct(428, 2027), 97.12);              // 50 + 248 × 0,19
  assert.equal(pct(438, 2027), 98.92);              // + 10 × 0,18
  assert.equal(pct(444, 2027), 100);                // 100 % con 37 años
  assert.equal(pct(438, 2026), 100);                // en 2026, 36 años y medio
  assert.equal(pct(750, 2027), 100);
  assert.equal(v(p.calcular(5000, 444, 2027), 'Pensión bruta estimada'), 3481);      // RDL 46/2026, art. 1
  assert.equal(v(p.calcular(5000, 444, 2026), 'Pensión bruta estimada'), 3359.6);
  assert.equal(r2(v(p.calcular(2200, 420, 2027), 'Pensión bruta estimada')), 2103.2);
  assert.equal(r2(v(p.calcular(5000, 444, 2027), 'Pensión bruta anual')), 48734);   // 14 pagas = límite anual
  assert.throws(() => p.calcular(2000, 420, 2025), /2026 o 2027/);
});
