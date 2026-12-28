// Org. 10 · Cierre anual mes a mes: ejemplo del encargo y encadenado de saldos.
import assert from 'node:assert/strict';
import test from 'node:test';
import {anual, euros} from '../../landing/herramientas/assets/cierre.mjs';
import cartera from './cartera.mjs';

const vacio = () => Array.from({length: 12}, () => ({entradas: '', retiradas: '', final: ''}));
test('8.200 + 400 − 100 frente a 8.620: el saldo sube 420, el flujo neto es 300 y la variación sin flujos 120', () => {
  const m = vacio(); m[0] = {entradas: '400', retiradas: '100', final: '8620'};
  const r = anual('8200', m);
  assert.equal(r.filas.length, 1);
  assert.deepEqual([r.filas[0].cambio, r.filas[0].neto, r.filas[0].sinFlujos].map(euros), ['420,00', '300,00', '120,00']);
});
test('la versión web de un mes usa el mismo ejemplo y da lo mismo', () => {
  const f = cartera.find(p => p.slug === 'cierre-mensual-cartera');
  assert.deepEqual(f.campos.map(c => c[1]), [8200, 400, 100, 8620]);
  assert.deepEqual(f.calcular(8200, 400, 100, 8620).map(r => r[1]), [120, 420, 300]);
});
test('encadena 12 meses y suma el año', () => {
  const m = vacio(); m[0] = {entradas: '400', retiradas: '100', final: '8620'}; m[1] = {entradas: '0', retiradas: '', final: '8500,5'}; m[2] = {entradas: '1000', retiradas: '200', final: '9300,5'};
  const r = anual('8200', m);
  assert.equal(r.filas[1].inicial, 862000);
  assert.equal(euros(r.filas[1].sinFlujos), '-119,50');
  assert.equal(r.filas[2].sinFlujos, 0);
  assert.equal(r.total.sinFlujos, r.total.cambio - r.total.neto);
  assert.equal(euros(r.total.cambio), '1.100,50');
});
test('rechazos: hueco, mes sin saldo final, formatos', () => {
  const m = vacio(); m[0].final = '8620'; m[2].final = '9000';
  assert.throws(() => anual('8200', m), /Falta el saldo final de febrero/);
  const n = vacio(); n[0].entradas = '400';
  assert.throws(() => anual('8200', n), /Escribe el saldo final de enero/);
  assert.throws(() => anual('', vacio()), /saldo de tus cuentas al empezar enero/);
  const p = vacio(); p[0] = {entradas: '1.000,50', retiradas: '', final: '9000'};
  assert.throws(() => anual('8200', p), /sin separador de miles/);
  const q = vacio(); q[0] = {entradas: '-5', retiradas: '', final: '9000'};
  assert.throws(() => anual('8200', q), /importe positivo/);
});
