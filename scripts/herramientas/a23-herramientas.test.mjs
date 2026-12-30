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
  const p = de(regiones, 'T16'), r = p.calcular(2000000, 0, 294254, 180, 360, 360);
  assert.equal(r2(v(r, 'Prima')), 1147127);                 // 2.294.254 × 180 ÷ 360
  assert.equal(r2(v(r, 'Cesantías')), 2294254);             // un mes por año
  assert.equal(r2(v(r, 'Intereses')), 275310.48);           // 12 % anual
  assert.equal(r2(v(r, 'Vacaciones')), 1000000);            // 15 días de salario por año, sin auxilio
  assert.equal(r2(v(r, 'Total')), 4716691.48);
  // fracción de año: 90 días
  const f = p.calcular(2000000, 0, 294254, 90, 90, 90);
  assert.equal(r2(v(f, 'Prima')), 573563.5); assert.equal(r2(v(f, 'Cesantías')), 573563.5);
  // 17.206,905: se redondea a la mitad hacia arriba al céntimo (solo al mostrar).
  assert.equal(r2(v(f, 'Intereses')), 17206.91);
  assert.equal(r2(v(f, 'Vacaciones')), 250000);
  // auxilio solo hasta dos mínimos de 2027 (3.855.492 COP)
  assert.doesNotThrow(() => p.calcular(3855492, 0, 294254, 180, 360, 360));
  assert.throws(() => p.calcular(3855493, 0, 294254, 180, 360, 360), /no corresponde auxilio/);
  assert.equal(r2(v(p.calcular(5000000, 0, 0, 180, 360, 360), 'Prima')), 2500000);
  // sin días, nada
  assert.equal(v(p.calcular(2000000, 0, 294254, 0, 0, 0), 'Total'), 0);
  // salario integral (art. 132 CST, 13 × 1.927.746 = 25.060.698): solo vacaciones
  const integral = p.calcular(25060698, 1, 0, 180, 360, 360);
  assert.equal(v(integral, 'Prima'), 0); assert.equal(v(integral, 'Cesantías'), 0); assert.equal(v(integral, 'Intereses'), 0);
  assert.equal(r2(v(integral, 'Vacaciones')), 12530349); assert.equal(r2(v(integral, 'Total')), 12530349);
  assert.throws(() => p.calcular(25060697, 1, 0, 180, 360, 360), /13 salarios mínimos/);
  assert.equal(r2(v(p.calcular(25060698, 0, 0, 180, 360, 360), 'Prima')), 12530349);   // ordinario con salario alto: sí hay prima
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

test('finiquito en México (LFT arts. 76, 79, 80 y 87)', () => {
  const p = de(regiones, 'T18');
  const r = p.calcular(500, 10, 2, 180, 0, 180, 15, 25);
  assert.equal(v(r, 'Salario pendiente'), 5000);
  assert.equal(r2(v(r, 'Aguinaldo')), 3698.63);                 // 500 × 15 × 180 ÷ 365
  assert.equal(v(r, 'Días de vacaciones'), 16);                  // tercer año de servicio
  assert.equal(r2(v(r, 'Vacaciones')), 3945.21);                 // 500 × 16 × 180 ÷ 365
  assert.equal(r2(v(r, 'Prima vacacional')), 986.3);             // 25 %
  assert.equal(r2(v(r, 'Finiquito')), 13630.14);
  // escala del art. 76: 12, 14, 16, 18, 20 y desde el sexto año +2 por cada cinco
  const dias = anios => v(p.calcular(500, 0, anios, 0, 0, 0, 15, 25), 'Días de vacaciones');
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19].map(dias), [12, 14, 16, 18, 20, 22, 22, 24, 24, 26, 26]);
  // año completo: 12 días de vacaciones, 25 % de prima y 15 días de aguinaldo
  const anio = p.calcular(500, 0, 0, 365, 0, 365, 15, 25);
  assert.equal(r2(v(anio, 'Vacaciones')), 6000); assert.equal(r2(v(anio, 'Prima vacacional')), 1500); assert.equal(r2(v(anio, 'Aguinaldo')), 7500);
  // vacaciones vencidas se suman enteras
  assert.equal(r2(v(p.calcular(500, 0, 3, 0, 6, 0, 15, 25), 'Vacaciones')), 3000);
});

// A24 · plantilla de seguimiento de inversiones: el CSV se importa en Aurix con la misma cabecera que el ejemplo oficial.
import { readFileSync } from 'node:fs';
import { hojasSeguimiento, POSICIONES_EJEMPLO } from './descargas.mjs';
test('plantilla de seguimiento: cabecera del importador, fórmulas y ejemplo', () => {
  const dir = new URL('../../landing/herramientas/descargas/', import.meta.url);
  const cab = f => readFileSync(new URL(f, dir), 'utf8').replace(/^﻿/, '').split(/\r?\n/)[0];
  assert.equal(cab('seguimiento-inversiones-excel.csv'), cab('ejemplo-importacion-aurix.csv'));   // ISIN;Nombre;Cantidad;Precio de compra;Moneda;Fecha
  const [pos, apo, evo] = hojasSeguimiento();
  assert.deepEqual(pos.filas[0].slice(0, 6).map(c => c.t), cab('ejemplo-importacion-aurix.csv').split(';'));
  assert.equal(pos.filas[1][7].f, 'IF(OR(C2="",D2=""),"",C2*D2)');            // coste
  assert.equal(pos.filas[1][9].f, 'IF(OR(H2="",I2=""),"",I2-H2)');            // ganancia
  assert.match(evo.filas[2][3].f, /B3-B2-C3/);                                  // cambio sin contar aportaciones
  assert.match(apo.filas.find(f => f[0]?.t === 'Aportado')[2].f, /SUMIF\(B2:B101,"Aportación",C2:C101\)/);
  // fechas reales (no texto) y comparación por año y mes: una fecha tecleada cuenta en su mes
  assert.equal(apo.filas[1][0].d, '2026-03-02'); assert.equal(pos.filas[1][5].d, '2026-03-02');
  assert.equal(evo.filas[2][0].d, '2027-01-01');
  assert.match(evo.filas[2][2].f, /YEAR\(Aportaciones!\$A\$2:\$A\$101\)=YEAR\(A3\)\)\*\(MONTH\(Aportaciones!\$A\$2:\$A\$101\)=MONTH\(A3\)\)/);
  assert.doesNotMatch(evo.filas[2][2].f, /LEFT|TEXT/);
  assert.deepEqual(apo.validaciones.find(x => x.lista).lista, ['Aportación', 'Retirada']);
  // ejemplo (comprobado también recalculando el .xlsx en Numbers): coste 1.230, valor 1.302,50, ganancia 72,50 (5,89 %)
  const [, , cant, compra, , , actual] = POSICIONES_EJEMPLO[0];
  assert.equal(r2(cant * compra), 1230); assert.equal(r2(cant * actual), 1302.5); assert.equal(r2((cant * actual - cant * compra) / (cant * compra) * 100), 5.89);
});
