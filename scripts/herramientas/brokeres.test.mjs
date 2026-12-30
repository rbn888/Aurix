// AUR-032 · Reunir el mismo activo de dos brókeres: unidades exactas, fecha común, identificador frente a símbolo.
import assert from 'node:assert/strict';
import test from 'node:test';
import {reunir, esIsin, leerUnidades, formatoUnidades, notaDe, ambigua, fueraDeLimite} from '../../landing/herramientas/assets/brokeres.mjs';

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
  assert.equal(formatoUnidades(leerUnidades('1234567,5')), '1\u202f234\u202f567,5');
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

// A22 · el resultado con punto de miles («12.000») se releía como 12: se perdían 11.988 unidades sin aviso.
test('el resultado se puede volver a escribir sin cambiar de magnitud', () => {
  const total = reunir(dos([['ETF-1', '12000']], [['ETF-1', '345']])).filas[0].total;
  assert.equal(total, '12\u202f345');
  assert.equal(leerUnidades(total), 1234500000000n);
  const otra = reunir(dos([['ETF-1', total]], [['ETF-1', '345']])).filas[0].total;
  assert.equal(otra, '12\u202f690');
  for (const n of [1n, 999n, 1000n, 12000n, 999999999999n]) for (const f of [0n, 1n, 50000000n]) { const v = n * 100000000n + f; assert.equal(leerUnidades(formatoUnidades(v)), v); }
});

test('miles con espacio: solo grupos exactos de tres, nunca mezclados con punto o coma', () => {
  assert.equal(leerUnidades('12 000'), 1200000000000n);
  assert.equal(leerUnidades('1\u00a0234,5'), 123450000000n);
  for (const t of ['12 00', '1 2345', '1.234.567', '1 234.567,5', '1.234,5', '1 234 567 890 123']) assert.equal(leerUnidades(t), null, t);
  assert.equal(leerUnidades('0.001'), 100000n);   // nunca se convierte en 1
});

test('un texto ambiguo («12.000») no se suma sin que la persona elija', () => {
  assert.deepEqual(ambigua('12.000'), {decimal: '12', miles: '12\u202f000'});
  assert.deepEqual(ambigua('1,500'), {decimal: '1,5', miles: '1\u202f500'});
  for (const t of ['0.001', '12,5', '12000', '12,3456', '1.234,5']) assert.equal(ambigua(t), null, t);
  assert.throws(() => reunir(dos([['ETF-1', '12.000']], [['ETF-1', '345']])), e => e.ambigua && e.ambigua.broker === 'A' && e.ambigua.pos === 0 && /12 o 12\u202f000 unidades/.test(e.message));
  assert.equal(reunir(dos([['ETF-1', '12.000', 'miles']], [['ETF-1', '345']])).filas[0].total, '12\u202f345');
  assert.equal(reunir(dos([['ETF-1', '12.000', 'decimal']], [['ETF-1', '345']])).filas[0].total, '357');
});

test('un total de más de 12 cifras enteras se señala', () => {
  const total = reunir(dos([['X', '999999999999']], [['X', '1']])).filas[0].total;
  assert.equal(total, '1\u202f000\u202f000\u202f000\u202f000');
  assert.equal(fueraDeLimite(total), true);
  assert.equal(fueraDeLimite('20,25'), false);
});
