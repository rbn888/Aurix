// AUR-034/035 · Intervención 6 · cierre mensual, exposición indirecta y calendario de vencimientos.
import assert from 'node:assert/strict';
import test from 'node:test';
import cartera from './cartera.mjs';
import {calendario, sumarMeses, textoDias, formato} from '../../landing/herramientas/assets/vencimientos.mjs';

const ficha = slug => cartera.find(p => p.slug === slug);
const r = (slug, ...d) => ficha(slug).calcular(...d).map(f => f[1]);
const dia = f => Date.parse(f + 'T00:00:00Z') / 864e5;

test('cierre mensual: aportación sin variación de mercado, retirada y pérdidas', () => {
  assert.deepEqual(r('cierre-mensual-cartera', 10000, 500, 0, 10500), [0, 500, 500]);
  assert.deepEqual(r('cierre-mensual-cartera', 10000, 0, 800, 9300), [100, -700, -800]);
  assert.deepEqual(r('cierre-mensual-cartera', 10000, 500, 0, 9800), [-700, -200, 500]);
  assert.match(ficha('cierre-mensual-cartera').metodo, /traspasos entre tus propias cuentas/);
});

test('exposición indirecta: directa + fondos con pesos del usuario y fecha obligatoria', () => {
  const [pct, directa, indirecta, conjunta] = r('exposicion-indirecta', 20000, 500, 8000, 5, 6000, 3, dia('2026-11-30'));
  assert.equal(Math.round(pct * 100) / 100, 5.4); assert.equal(directa, 500); assert.equal(indirecta, 580); assert.equal(conjunta, 1080);
  assert.throws(() => r('exposicion-indirecta', 20000, 500, 8000, 5, 6000, 3, NaN), /fecha de los pesos/);
  assert.throws(() => r('exposicion-indirecta', 1000, 500, 800, 5, 0, 0, dia('2026-11-30')), /no pueden sumar más/);
  assert.equal(r('exposicion-indirecta', 20000, 0, 8000, 0, 6000, 0, dia('2026-11-30'))[0], 0);
  assert.doesNotMatch(ficha('exposicion-indirecta').resumen + ficha('exposicion-indirecta').metodo, /detecta(mos)? automáticamente|sincroniza/);
});

test('vencimientos: orden por fecha real, días que faltan y acumulado por divisa', () => {
  const {grupos} = calendario({hoy: '2026-12-18', filas: [
    {nombre: 'A', capital: '4000', divisa: 'PEN', vence: '2027-06-16'}, {nombre: 'B', capital: '2000', divisa: 'PEN', vence: '2027-01-17'},
    {nombre: 'C', capital: '3000', divisa: 'PEN', vence: '2027-03-18'}, {nombre: 'D', capital: '1500,50', divisa: 'USD', vence: '2027-02-26'}]});
  assert.deepEqual(grupos.map(g => g.divisa), ['PEN', 'USD']);
  assert.deepEqual(grupos[0].filas.map(f => [f.nombre, f.dias, f.acumulado]), [['B', 30, 200000], ['C', 90, 500000], ['A', 180, 900000]]);
  assert.equal(grupos[1].total, 150050); assert.equal(formato(150050, 'USD').replace(/\s/g, ' '), '1.500,50 USD');
});

test('vencimientos: fin de mes y años bisiestos', () => {
  assert.equal(sumarMeses('2028-01-31', 1), '2028-02-29');
  assert.equal(sumarMeses('2027-01-31', 1), '2027-02-28');
  assert.equal(sumarMeses('2026-03-31', 1), '2026-04-30');
  assert.equal(sumarMeses('2026-08-31', 6), '2027-02-28');
  assert.equal(sumarMeses('2026-12-15', 12), '2027-12-15');
  assert.equal(sumarMeses('2027-11-30', 3), '2028-02-29');
  assert.throws(() => sumarMeses('2026-02-30', 1), /fecha de apertura/);
  assert.throws(() => sumarMeses('2026-01-31', 0), /plazo/);
  // Días que cruzan un 29 de febrero
  assert.equal(calendario({hoy: '2028-02-28', filas: [{nombre: 'X', capital: '1', divisa: 'EUR', vence: '2028-03-01'}]}).grupos[0].filas[0].dias, 2);
});

test('vencimientos: vencidos, mismo día, divisas nunca sumadas, vacío y errores sin resultado', () => {
  const g = calendario({hoy: '2027-01-17', filas: [{nombre: 'X', capital: '1', divisa: 'EUR', vence: '2027-01-17'}, {nombre: 'Y', capital: '2', divisa: 'EUR', vence: '2027-01-10'}]}).grupos[0];
  assert.deepEqual(g.filas.map(f => [f.nombre, f.vencido, textoDias(f.dias)]), [['Y', true, 'Vencido hace 7 días'], ['X', false, 'Vence hoy']]);
  const dos = calendario({hoy: '2027-01-01', filas: [{nombre: 'E', capital: '100', divisa: 'EUR', vence: '2027-02-01'}, {nombre: 'U', capital: '100', divisa: 'USD', vence: '2027-02-01'}]}).grupos;
  assert.deepEqual(dos.map(x => [x.divisa, x.total]), [['EUR', 10000], ['USD', 10000]]);
  assert.equal(calendario({hoy: '2027-01-01', filas: [{nombre: '', capital: '', divisa: 'EUR', vence: ''}]}).grupos.length, 0);
  for (const f of [{capital: '1.000,50', divisa: 'EUR', vence: '2027-01-01'}, {capital: '-5', divisa: 'EUR', vence: '2027-01-01'}, {capital: '10', divisa: 'XXX', vence: '2027-01-01'}, {capital: '10', divisa: 'EUR', vence: '2027-02-30'}])
    assert.throws(() => calendario({hoy: '2027-01-01', filas: [f]}), /Revisa|Elige|Indica/);
  assert.throws(() => calendario({hoy: '', filas: []}), /fecha de referencia/);
});
