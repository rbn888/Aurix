// A22 · Simulador de interés compuesto: los 13 casos de referencia del paquete, el ejemplo publicado y los límites.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {proyectar, filasDe, csvDe, anualDe, MODOS, saldoTras, mensualDe, otraConvencion, otraTexto} from '../../landing/herramientas/assets/simulador.mjs';
import {futuro} from '../../landing/herramientas/assets/calculo.mjs';

const casos = JSON.parse(fs.readFileSync(new URL('./simulador-casos.json', import.meta.url)));
const r2 = v => (Math.round(v * 100) / 100).toFixed(2);

test('los 13 casos de referencia (motor del paquete, datos/casos.json)', () => {
  for (const c of casos) {
    const x = c.inputs;
    const r = proyectar({modo: x.modo, capital: x.capital, aporte: x.mes, tasa: x.tasa, tipo: x.tipo, meses: x.plazo, meta: x.meta});
    const v = x.modo === 'tiempo' ? r.meses : r.valor;
    assert.equal(r2(v), c.resultado, c.titulo);
  }
});

test('el ejemplo publicado no cambia: 5.000 + 150 al mes, 4 % efectivo, 10 años = 29.405,61', () => {
  const r = proyectar({modo: 'saldo', capital: 5000, aporte: 150, tasa: 4, meses: 120});
  assert.deepEqual(filasDe(r).map(f => f[1].replace(/\s/g, ' ')), ['29.405,61 EUR', '23.000,00 EUR', '6.405,61 EUR']);
  // y coincide con la fórmula del resto de calculadoras en 120 combinaciones
  for (const t of [-20, 0, 0.5, 4, 12, 30]) for (const n of [1, 12, 119, 360, 1200]) for (const [p, c] of [[0, 1], [1000, 0], [5000, 150], [1e6, 3000]]) if (futuro(p, c, t / 100, n) < 1e14)
    assert.ok(Math.abs(proyectar({capital: p, aporte: c, tasa: t, meses: n}).saldo - futuro(p, c, t / 100, n)) <= 1e-9 * Math.max(1, futuro(p, c, t / 100, n)));
});

test('tasa nominal frente a efectiva: 12.000 durante un año, 13.521,90 frente a 13.440,00', () => {
  const nominal = proyectar({capital: 12000, aporte: 0, tasa: 12, tipo: 'nominal', meses: 12}), efectiva = proyectar({capital: 12000, aporte: 0, tasa: 12, meses: 12});
  assert.equal(r2(nominal.saldo), '13521.90'); assert.equal(r2(efectiva.saldo), '13440.00');
  assert.equal(r2(nominal.efectiva), '12.68');
});

test('cada pregunta devuelve lo que la de capital final confirma', () => {
  const cuota = proyectar({modo: 'cuota', capital: 2000, tasa: 5, meses: 60, meta: 30000});
  assert.ok(saldoTras(60, mensualDe(5, 'efectiva'), 2000, cuota.aporte) >= 30000 && saldoTras(60, mensualDe(5, 'efectiva'), 2000, cuota.aporte - 0.01) < 30000);
  const inicio = proyectar({modo: 'inicio', aporte: 200, tasa: 3, meses: 60, meta: 20000});
  assert.ok(proyectar({capital: inicio.capital, aporte: 200, tasa: 3, meses: 60}).saldo >= 20000 - 1e-6);
  const retiro = proyectar({modo: 'retiro', capital: 30000, tasa: 4, meses: 120, meta: 30000});
  assert.ok(retiro.saldo >= 30000 - 1e-6 && retiro.aporte < 0);   // se retira sin bajar del saldo pedido
  const tasa = proyectar({modo: 'tasa', capital: 5000, aporte: 150, meses: 120, meta: 29405.61});
  assert.equal(r2(tasa.tasa), '4.00');
});

test('mensajes en lugar de cifras imposibles', () => {
  assert.throws(() => proyectar({modo: 'tiempo', capital: 100, aporte: 0, tasa: 0, meta: 1000}), /no crece/);
  assert.throws(() => proyectar({modo: 'tasa', capital: 0, aporte: 0, meses: 12, meta: 100}), /Hace falta/);
  assert.throws(() => proyectar({modo: 'tasa', capital: 100, meses: 12, meta: 1e6}), /más de un 100 %/);
  assert.throws(() => proyectar({modo: 'retiro', capital: 1000, tasa: 0, meses: 12, meta: 2000}), /mayor que lo que alcanza/);
  assert.throws(() => proyectar({modo: 'cuota', capital: 0, tasa: 0, meses: 12, meta: 0}), /meta/);
  assert.throws(() => proyectar({meses: 0}), /plazo/);
  assert.equal(proyectar({modo: 'cuota', capital: 10000, tasa: 5, meses: 12, meta: 5000}).aporte, 0);
  assert.equal(proyectar({modo: 'tiempo', capital: 3000, aporte: 100, tasa: 2, meta: 2400}).meses, 0);
});

test('CLP sin decimales: la aportación necesaria se redondea a pesos enteros', () => {
  const r = proyectar({modo: 'cuota', capital: 0, tasa: 0, meses: 7, meta: 1000, moneda: 'CLP'});
  assert.equal(r.aporte, 143);
});

test('CSV coherente con la tabla: una fila por mes y la última igual al resultado', () => {
  const r = proyectar({capital: 5000, aporte: 150, tasa: 4, meses: 120});
  const lineas = csvDe(r).trim().split('\r\n'), datos = lineas.filter(l => /^\d/.test(l));
  assert.equal(datos.length, 121);
  assert.equal(datos.at(-1), '120;23000,00;29405,61;6405,61');
  assert.match(lineas.join('\n'), /Moneda: EUR/); assert.match(lineas.join('\n'), /4 % efectivo anual/);
  assert.equal(anualDe(r).length, 10);
  assert.equal(anualDe(proyectar({capital: 1, aporte: 1, meses: 30})).length, 3);   // 1, 2 años y 2 años y 6 meses
  assert.equal(Object.keys(MODOS).length, 6);
});

// A23 · «¿Por qué dos simuladores me dan cifras distintas?» (Fábrica, dos-tasas): 13.440,00 frente a 13.521,90.
test('la otra convención: 12.000 al 12 % un año, efectiva 13.440,00 y nominal 13.521,90 (diferencia 81,90)', () => {
  const efectiva = proyectar({capital: 12000, aporte: 0, tasa: 12, meses: 12});
  const o = otraConvencion(efectiva);
  assert.equal(o.tipo, 'nominal'); assert.equal(r2(o.saldo), '13521.90'); assert.equal(r2(o.dif), '81.90');
  assert.match(otraTexto(efectiva).replace(/\s/g, ' '), /fuera nominal \(capitalizado cada mes\), saldrían 13\.521,90 EUR: 81,90 EUR más/);
  const nominal = proyectar({capital: 12000, aporte: 0, tasa: 12, tipo: 'nominal', meses: 12});
  assert.match(otraTexto(nominal).replace(/\s/g, ' '), /fuera efectivo anual, saldrían 13\.440,00 EUR: 81,90 EUR menos/);
  assert.equal(otraTexto(proyectar({capital: 1000, aporte: 10, tasa: 0, meses: 12})), '');            // 0 %: dan lo mismo
  assert.equal(otraTexto(proyectar({modo: 'cuota', capital: 0, tasa: 5, meses: 12, meta: 1000})), ''); // solo el capital final
  // el ejemplo publicado (5.000 + 150 al mes, 4 %, 10 años): la línea existe y la diferencia es positiva
  assert.ok(otraConvencion(proyectar({capital: 5000, aporte: 150, tasa: 4, meses: 120})).dif > 0);
});

// A24 · aportación al principio de mes (anticipada): por defecto sigue al final y no cambia ninguna cifra publicada.
test('aportación al principio o al final del mes', () => {
  const fin = proyectar({capital: 5000, aporte: 150, tasa: 4, meses: 120});
  assert.equal(r2(fin.saldo), '29405.61');                       // ejemplo publicado, intacto
  assert.equal(fin.momento, 'final');
  const ini = proyectar({capital: 5000, aporte: 150, tasa: 4, meses: 120, momento: 'inicio'});
  const i = mensualDe(4, 'efectiva');
  let s = 5000; for (let m = 0; m < 120; m++) s = (s + 150) * (1 + i);   // mes a mes: aporta y luego rinde
  assert.ok(Math.abs(ini.saldo - s) < 1e-6);
  assert.ok(ini.saldo > fin.saldo);
  assert.equal(r2(ini.saldo - fin.saldo), r2(150 * (Math.pow(1 + i, 120) - 1) / i * i));   // cada aportación rinde un mes más
  // la pregunta inversa confirma: la cuota anticipada es menor y alcanza la meta
  const cuota = proyectar({modo: 'cuota', capital: 0, tasa: 5, meses: 60, meta: 10000, momento: 'inicio'});
  assert.ok(saldoTras(60, mensualDe(5, 'efectiva'), 0, cuota.aporte, true) >= 10000 - 1e-6);
  assert.ok(cuota.aporte < proyectar({modo: 'cuota', capital: 0, tasa: 5, meses: 60, meta: 10000}).aporte);
  // con tasa 0 da lo mismo
  assert.equal(proyectar({capital: 0, aporte: 100, tasa: 0, meses: 12, momento: 'inicio'}).saldo, 1200);
  assert.throws(() => proyectar({momento: 'mitad'}), /cuándo aportas/);
});
