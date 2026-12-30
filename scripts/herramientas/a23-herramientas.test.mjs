// A23 · herramientas nuevas y actualizadas: pensión 2027 (España), liquidación laboral (Colombia), boleta de honorarios
// (Chile). Cada caso esperado se calcula aparte a mano con la norma citada en la ficha.
import assert from 'node:assert/strict';
import test from 'node:test';
import espana from './espana.mjs';
import regiones from './regiones.mjs';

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

test('liquidación laboral en Colombia: prima, cesantías, intereses y vacaciones', () => {
  const p = de(regiones, 'T16'), r = p.calcular(2000000, 294254, 180, 360, 360);
  assert.equal(r2(v(r, 'Prima')), 1147127);                 // 2.294.254 × 180 ÷ 360
  assert.equal(r2(v(r, 'Cesantías')), 2294254);             // un mes por año
  assert.equal(r2(v(r, 'Intereses')), 275310.48);           // 12 % anual
  assert.equal(r2(v(r, 'Vacaciones')), 1000000);            // 15 días de salario por año, sin auxilio
  assert.equal(r2(v(r, 'Total')), 4716691.48);
  // fracción de año: 90 días
  const f = p.calcular(2000000, 294254, 90, 90, 90);
  assert.equal(r2(v(f, 'Prima')), 573563.5); assert.equal(r2(v(f, 'Cesantías')), 573563.5);
  assert.equal(r2(v(f, 'Intereses')), 17206.91); assert.equal(r2(v(f, 'Vacaciones')), 250000);
  // auxilio solo hasta dos mínimos de 2027 (3.855.492 COP)
  assert.doesNotThrow(() => p.calcular(3855492, 294254, 180, 360, 360));
  assert.throws(() => p.calcular(3855493, 294254, 180, 360, 360), /no corresponde auxilio/);
  assert.equal(r2(v(p.calcular(5000000, 0, 180, 360, 360), 'Prima')), 2500000);
  // sin días, nada
  assert.equal(v(p.calcular(2000000, 294254, 0, 0, 0), 'Total'), 0);
});

test('boleta de honorarios en Chile: retención por año de emisión, bruto ↔ líquido', () => {
  const p = de(regiones, 'T17');
  const desdeBruto = p.calcular(0, 500000, 2027);
  assert.equal(v(desdeBruto, 'Líquido'), 420000); assert.equal(v(desdeBruto, 'Retención'), 80000);
  assert.equal(v(p.calcular(0, 500000, 2026), 'Retención'), 76250);           // 15,25 %
  const desdeLiquido = p.calcular(1, 500000, 2027);
  assert.equal(v(desdeLiquido, 'Monto bruto'), 595238);                       // ejemplo del SII y de la ficha
  assert.equal(v(desdeLiquido, 'Líquido'), 500000);
  // ida y vuelta para muchos importes: el líquido pedido se alcanza exactamente o, si no existe, el siguiente
  for (const anio of [2026, 2027]) for (let liquido = 1000; liquido <= 3000000; liquido += 7919) {
    const r = p.calcular(1, liquido, anio), bruto = v(r, 'Monto bruto'), obtenido = v(r, 'Líquido');
    assert.ok(obtenido >= liquido && obtenido - liquido <= 1, anio + ' ' + liquido + ' → ' + obtenido);
    assert.equal(v(p.calcular(0, bruto, anio), 'Líquido'), obtenido);
  }
  assert.throws(() => p.calcular(0, 1000, 2028), /2026 o 2027/);
});
