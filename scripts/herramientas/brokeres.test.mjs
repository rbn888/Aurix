// AUR-032 · Reunir el mismo activo de dos brókeres: unidades exactas, fecha común, identificador frente a símbolo.
import assert from 'node:assert/strict';
import test from 'node:test';
import {reunir, esIsin, leerUnidades, formatoUnidades, notaDe} from '../../landing/herramientas/assets/brokeres.mjs';

const C = '2026-12-18';
const dos = (a, b, fa = C, fb = C) => ({corte: C, brokers: [{nombre: 'A', fecha: fa, filas: a}, {nombre: 'B', fecha: fb, filas: b}]});

test('caso de aceptación: el mismo ETF en dos registros, 12,5 + 7,75 = 20,25 unidades', () => {
  const r = reunir(dos([['etf-1', '12,5']], [['ETF-1', '7.75']]));
  assert.equal(r.filas.length, 1);
  assert.equal(r.filas[0].total, '20,25');
  assert.deepEqual(r.filas[0].porBroker, {A: '12,5', B: '7,75'});
  assert.equal(r.filas[0].enVarias, true);
});

test('unidades exactas (sin coma flotante) y hasta 8 decimales', () => {
  assert.equal(reunir(dos([['X', '0.1']], [['X', '0,2']])).filas[0].total, '0,3');
  assert.equal(reunir(dos([['X', '0,00000001']], [['X', '0,00000002']])).filas[0].total, '0,00000003');
  assert.equal(formatoUnidades(leerUnidades('1234567,5')), '1.234.567,5');
  assert.equal(leerUnidades('1,123456789'), null);
});

test('no suma dinero ni elimina duplicados: activos distintos quedan separados', () => {
  const r = reunir(dos([['ETF-1', '1'], ['ETF-2', '3']], [['ETF-1', '2']]));
  assert.deepEqual(r.filas.map(f => [f.id, f.total, f.enVarias]), [['ETF-1', '3', true], ['ETF-2', '3', false]]);
});

test('ISIN válido frente a símbolo ambiguo', () => {
  assert.equal(esIsin('US0378331005'), true);   // dígito de control correcto
  assert.equal(esIsin('US0378331006'), false);  // dígito de control incorrecto
  assert.equal(esIsin('ETF-1'), false);
  const isin = reunir(dos([['US0378331005', '1']], [['us0378331005', '1']])).filas[0];
  assert.equal(isin.tipo, 'isin'); assert.match(notaDe(isin), /mismo ISIN/);
  const sim = reunir(dos([['VWCE', '1']], [['VWCE', '1']])).filas[0];
  assert.equal(sim.tipo, 'simbolo'); assert.match(notaDe(sim), /Comprueba que el ISIN coincide/);
});

test('saldos de fechas distintas: no se suman', () => {
  assert.throws(() => reunir(dos([['X', '1']], [['X', '1']], C, '2026-12-17')), /fechas distintas.*17\sdic\s2026.*18\sdic\s2026/);
  assert.throws(() => reunir({corte: '', brokers: []}), /fecha de corte/);
  assert.throws(() => reunir(dos([['X', '1']], [], '2026-02-30')), /fecha del saldo/);
});

test('un bróker vacío no exige fecha; vacío total ⇒ sin filas', () => {
  assert.equal(reunir(dos([['X', '1']], [['', '']], C, '')).filas.length, 1);
  assert.equal(reunir(dos([['', '']], [['', '']])).filas.length, 0);
});

test('fin de mes y año bisiesto en la fecha de corte', () => {
  for (const f of ['2028-02-29', '2026-01-31', '2026-12-31']) assert.equal(reunir({corte: f, brokers: [{nombre: 'A', fecha: f, filas: [['X', '1']]}]}).filas.length, 1);
  assert.throws(() => reunir({corte: '2027-02-29', brokers: []}), /fecha de corte/);
});

test('entradas inválidas: mensaje claro, sin resultado', () => {
  for (const [a, u] of [['X', '-2'], ['X', '0'], ['X', '1.234,5'], ['X', 'abc'], ['con espacio', '1'], ['', '1']]) assert.throws(() => reunir(dos([[a, u]], [])), /Revisa/);
  assert.throws(() => reunir(dos([['X', '1'], ['x', '2']], [])), /aparece dos veces en el bróker A/);
});
