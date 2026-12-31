import assert from 'node:assert/strict';
import { test } from 'node:test';
import paginas from './regiones.mjs';
import { cuota, futuro } from '../../landing/herramientas/assets/calculo.mjs';

const buscar = id => paginas.find(p => p.ids.includes(id));
const calcular = (id, ...valores) => buscar(id).calcular(...valores).map(fila => fila[1]);
function cerca(obtenido, esperado) {
  assert.ok(Math.abs(obtenido - esperado) < 1e-8 * Math.max(1, Math.abs(esperado)), `${obtenido} frente a ${esperado}`);
}

test('Los 60 temas tienen una URL y los ejemplos reproducen el resultado sin depender del contexto del catálogo', () => {
  const ids = paginas.flatMap(p => p.ids).sort();
  const grupos = { H:[9,10,11,12,13,14,16], P:[7,8,9,12,13,14], A:[6,7,8,9,10], I:[10], T:[4,5,6,7,8,9,10,16,17,18], G:[24,25,26,27,28,29,30], F:[7,8,9,10,11,12,13,14,15,16,17,18,19], D:[10,11,12,13,14], E:[2,3,4,5,6,7] };
  assert.deepEqual(ids, Object.entries(grupos).flatMap(([prefijo,numeros]) => numeros.map(n => prefijo+n)).sort());
  assert.equal(new Set(paginas.map(p => p.slug)).size, paginas.length);
  for (const p of paginas.filter(p => p.calcular)) {
    const valores = p.campos.map(([,valor]) => valor);
    const calcularCliente = new Function('cuota','futuro',`return (${p.calcular.toString()})`)(cuota,futuro);
    const filas = calcularCliente(...valores);
    assert.deepEqual(filas, p.calcular(...valores));
    assert.ok(filas.length && filas.every(([etiqueta,valor]) => etiqueta && Number.isFinite(valor)), p.slug);
  }
});
test('Costo financiero en tres jurisdicciones con anualización distinta', () => {
  const cuotaMensual = 20000 * 0.01 / (1 - 1.01 ** -24);
  for (const id of ['P9','P13']) {
    cerca(calcular(id,20000,cuotaMensual,24)[0], (1.01 ** 12 - 1) * 100);
    cerca(calcular(id,1200,100,12)[0], 0);
  }
  cerca(calcular('P14',20000,cuotaMensual,24)[0],12);
  cerca(calcular('P14',20000,20000,1)[0],0);
});
test('Índices y divisas con fecha y sentido de conversión', () => {
  assert.deepEqual(calcular('E5',2,41542,41542), [83084,1]);
  assert.deepEqual(calcular('E7',1,422.0357,422.0357), [422.0357,1]);
  cerca(calcular('H16',100000,100,105)[0],105000);
  assert.deepEqual(calcular('D13',1000,4,4,0,0),[1000,1000,4]);
  assert.deepEqual(calcular('I10',1,100,200,100,200,0,0),[100,100,0,0]);
  cerca(calcular('E3',1)[0],12.68250301319698);
  cerca(calcular('E4',12.68250301319698)[0],1);
  assert.deepEqual(calcular('E2',20,365),[20,20]);
});
test('Capital, tasas, calendarios y amortización con interés cero', () => {
  const cetes = calcular('A6',1000,11.3,28,0.5,365);
  cerca(cetes[1],8.7888888889);
  cerca(cetes[2],0.38356164384);
  cerca(calcular('A7',10000,10,365,365,4)[0],10960);
  cerca(calcular('A10',1000,5,360,360)[0],1050);
  assert.deepEqual(calcular('H9',120000,0,0,12,100,500),[10100,120000,1700,500]);
  assert.deepEqual(calcular('H11',120,0,1,0,1,40000),[11,440000,120]);
  assert.deepEqual(calcular('H12',120000,1,0,0,0),[10000,10000,10000]);
  assert.deepEqual(calcular('H13',120000,100,0,1,120),[100,10000,12000]);
  assert.deepEqual(calcular('H14',120000,0,0,0,1,100,50),[10150,10000,120000]);
  cerca(calcular('P12',1000,1000,12,0,0)[0],1000);
  assert.deepEqual(calcular('T10',1000,100,1,0),[2200,2200,0]);
  assert.throws(() => calcular('A7',10000,10,365,361,4));
  assert.throws(() => calcular('H14',100,0,200,0,1,0,0));
});
test('Reglas fiscales y laborales por vigencia, periodo y base', () => {
  assert.deepEqual(calcular('T5',844.60,0),[16.22,16.22,6.4]);
  assert.deepEqual(calcular('T5',0,10),[0,0,0]);
  assert.deepEqual(calcular('T7',100000,50000),[200,50000,100200]);
  assert.deepEqual(calcular('T8',3600000,180,3600000,360),[1800000,3600000,432000]);
  assert.deepEqual(calcular('T9',2400,6,9,2400,2400,6,0),[2400,216,1400]);
  assert.deepEqual(calcular('T4',974038,0,0,0,0,72151),[974038,0,974038]);
  assert.deepEqual(calcular('T6',100,15,365,365),[1500,15]);
  cerca(calcular('F7',100000,365,365)[0],1580);
  assert.deepEqual(calcular('F13',100000),[10000,0]);
  assert.deepEqual(calcular('F16',50000000,1000000),[50000000,1000000]);
  assert.deepEqual(calcular('F17',2000,1000),[50,2000,800]);
  // 31-12 · UVT 2027 = 55.673 (Res. DIAN 000045 de 2026); la de 2026 se conserva como referencia de pagos de 2026.
  const umbral = 1090 * 55673, umbral2026 = 1090 * 52374;
  assert.equal(umbral, 60683570); assert.equal(umbral2026, 57087660);
  const t2026 = (umbral+10000-umbral2026)*0.15;
  assert.deepEqual(calcular('F12',umbral+10000,100),[1400,1500,umbral,t2026-100,t2026,umbral2026]);   // la retención previa se descuenta en los dos años
  assert.deepEqual(calcular('F12',umbral2026,0),[0,0,umbral,0,0,umbral2026]);
  assert.throws(() => calcular('T9',100,6,9,100,100,6,10));
  assert.throws(() => calcular('T7',100,101));
});
