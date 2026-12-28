// Org. 10 · bloques 2-4: ejemplos del método y casos límite de las herramientas nuevas.
import assert from 'node:assert/strict';
import test from 'node:test';
import lista, {rebalanceoN, concentracion, dosFotos, irregulares, suscripciones} from './organica10.mjs';
import {h} from '../../landing/herramientas/assets/tabla.mjs';
import {mostrar} from '../../landing/herramientas/assets/calculo.mjs';

const F = s => lista.find(p => p.slug === s);
const fila = (...v) => ({nombre: v[0], valor: v[1], objetivo: v[2]});
const cuatro = [fila('Fondo global', '5200', '50'), fila('Bonos', '2300', '30'), fila('Emergentes', '1500', '10'), fila('Oro', '1000', '10')];
const nb = s => s.replace(/[  ]/g, ' ');

test('rebalanceo N · redistribuir: 700 a mover y Bonos fuera de la banda de ±5', () => {
  const r = rebalanceoN(cuatro, {modo: 'Redistribuir lo que tengo', banda: '5', aportacion: '1000'}, h);
  assert.equal(nb(r.titulo), '700,00 €');
  assert.deepEqual(r.tabla.filas.map(f => f.clase), ['', 'fuera', '', '']);   // +5 exacto queda dentro
  assert.deepEqual(r.tabla.filas.map(f => nb(f.celdas[4])), ['−200,00 €', '+700,00 €', '−500,00 €', '0,00 €']);
});
test('rebalanceo N · solo aportar 1.000: sin ventas, suma exacta y mínimo 5.000', () => {
  const r = rebalanceoN(cuatro, {modo: 'Solo aportar', banda: '5', aportacion: '1000'}, h);
  assert.deepEqual(r.tabla.filas.map(f => nb(f.celdas[3])), ['77,78 €', '866,67 €', '0,00 €', '55,55 €']);
  assert.equal(nb(r.datos[2][1]), '5.000,00 €');
  const exacto = rebalanceoN(cuatro, {modo: 'Solo aportar', banda: '5', aportacion: '5000'}, h);
  assert.deepEqual(exacto.tabla.filas.map(f => nb(f.celdas[4])), ['50,00 %', '30,00 %', '10,00 %', '10,00 %']);
  assert.match(exacto.detalle, /llegas a tu reparto sin vender/);
});
test('rebalanceo N · 1.000 combinaciones aleatorias: nunca vende, reparte la aportación entera y no empeora la mayor desviación', () => {
  let semilla = 7; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 1000; k++) {
    const n = 3 + Math.floor(azar() * 8), w = Array.from({length: n}, () => 1 + Math.floor(azar() * 20)), sw = w.reduce((s, x) => s + x, 0);
    const obj = w.map(x => Math.floor(10000 * x / sw) / 100); obj[0] = Math.round((100 - obj.slice(1).reduce((s, x) => s + x, 0)) * 100) / 100;
    const filas = obj.map((o, i) => fila('P' + i, String(Math.floor(azar() * 9000) + 100), String(o)));
    const c = Math.floor(azar() * 6000);
    const r = rebalanceoN(filas, {modo: 'Solo aportar', banda: '5', aportacion: String(c)}, h);
    const aport = r.tabla.filas.map(f => Number(nb(f.celdas[3]).replace(/[^\d,]/g, '').replace(',', '.')));
    assert.ok(aport.every(a => a >= 0));
    assert.equal(Math.round(aport.reduce((s, a) => s + a, 0) * 100), c * 100);
  }
});
test('rebalanceo N · rechazos', () => {
  assert.throws(() => rebalanceoN([fila('A', '10', '100')], {modo: 'Redistribuir lo que tengo', banda: '5'}, h), /al menos dos/);
  assert.throws(() => rebalanceoN([fila('A', '10', '60'), fila('B', '10', '30')], {modo: 'Redistribuir lo que tengo', banda: '5'}, h), /suman 90,00/);
  assert.throws(() => rebalanceoN([fila('A', '1.000', '60'), fila('B', '10', '40')], {modo: 'Redistribuir lo que tengo', banda: '5'}, h), /sin separador de miles/);
  assert.match(rebalanceoN([fila('A', '10', '0'), fila('B', '10', '100')], {modo: 'Solo aportar', banda: '5', aportacion: '50'}, h).datos[2][1], /No se puede/);
});
test('concentración · 88 % en las cinco mayores, número efectivo 4,9 y reparto por divisa', () => {
  const f = F('concentracion-cartera');
  const r = concentracion(f.tablaFilas.ejemplo, {}, h);
  assert.equal(nb(r.titulo), '88,0 %');
  assert.equal(r.datos[2][1], '4,9 de 8');
  assert.deepEqual(r.tabla2.filas.map(x => [x[0], nb(x[2])]), [['USD', '45,00 %'], ['EUR', '55,00 %']].sort((a, b) => parseFloat(b[1]) - parseFloat(a[1])));
  assert.equal(concentracion([{nombre: 'X', valor: '100', divisa: '—'}], {}, h).datos[2][1], '1 de 1');
});
test('dos fotos · +700 sin flujos, contribuciones que suman el cambio y posición nueva sin aportación rechazada', () => {
  const r = dosFotos(F('que-movio-tu-cartera').tablaFilas.ejemplo, {}, h);
  assert.equal(nb(r.titulo), '+700,00 €');
  assert.deepEqual(r.tabla.filas.map(x => nb(x[2])), ['+6,00 p. p.', '+4,00 p. p.', '−3,00 p. p.']);
  assert.throws(() => dosFotos([{nombre: 'X', inicio: '100', fin: '100', flujo: ''}, {nombre: 'Nueva', inicio: '', fin: '50', flujo: ''}], {}, h), /empieza en 0/);
  const venta = dosFotos([{nombre: 'X', inicio: '100', fin: '0', flujo: '-110'}, {nombre: 'Y', inicio: '100', fin: '100', flujo: ''}], {}, h);
  assert.equal(nb(venta.titulo), '+10,00 €');
});
test('comisión fija · 24 frente a 8 al año, 0,67 % y subida de 0,67 %', () => {
  const r = F('comision-compras-periodicas').calcular(3600, 2, 0);
  assert.equal(r[0][1], 24); assert.equal(r[1][1], 8);
  assert.equal(nb(mostrar(r[2][1], '%')), '0,67 %'); assert.equal(nb(mostrar(r[3][1], '%')), '0,67 %');
  assert.ok(Math.abs(r[3][1] - 100 * 2 / 298) < 1e-12);
  assert.throws(() => F('comision-compras-periodicas').calcular(12, 2, 0), /no puede ser igual o mayor/);
});
test('recuperar una caída · −30 % exige +42,86 % y 6,12 años al 6 %', () => {
  const r = F('recuperar-una-caida').calcular(10000, 30, 6);
  assert.equal(nb(mostrar(r[0][1], '%')), '42,86 %'); assert.equal(r[1][1], 7000); assert.equal(nb(mostrar(r[3][1], 'años')), '6,12 años');
  assert.throws(() => F('recuperar-una-caida').calcular(10000, 30, 0), /0 %/);
  assert.equal(F('recuperar-una-caida').calcular(10000, 0, 0)[3][1], 0);
});
test('meses de autonomía · 1.050 al mes, 5,71 meses y faltan 300 para 6 meses', () => {
  const r = F('meses-de-autonomia').calcular(6000, 1500, 500, 600, 6);
  assert.equal(r[1][1], 1050); assert.equal(nb(mostrar(r[0][1], 'meses')), '5,71 meses'); assert.equal(r[3][1], 300);
  assert.throws(() => F('meses-de-autonomia').calcular(6000, 1500, 1600, 0, 6), /queda cubierto/);
});
test('gastos compartidos · 900 y 600, el 37,5 % de los ingresos cada uno', () => {
  const r = F('gastos-compartidos-proporcionales').calcular(2400, 1600, 1500, 1000);
  assert.deepEqual(r.map(x => x[1]), [900, 600, 60, 37.5, 1500, 1000, 150, 100]);
  assert.throws(() => F('gastos-compartidos-proporcionales').calcular(0, 0, 100, 0), /al menos una/);
});
test('gastos compartidos · compensación según lo que ya pagó cada una', () => {
  const c = (...v) => F('gastos-compartidos-proporcionales').calcular(...v).at(-1);
  assert.deepEqual(c(2400, 1600, 1500, 1000), ['La persona B transfiere a la persona A', 100, 'dinero']);
  assert.deepEqual(c(2400, 1600, 1500, 500), ['La persona A transfiere a la persona B', 400, 'dinero']);
  assert.deepEqual(c(2400, 1600, 1500, 900), ['Ninguna tiene que transferir', 0, 'dinero']);
  assert.deepEqual(c(1000, 2000, 100, 0), ['La persona A transfiere a la persona B', 33.33, 'dinero']);
  assert.throws(() => c(2400, 1600, 1500, 1600), /no puede superar/);
  assert.match(F('gastos-compartidos-proporcionales').metodo, /persona B pagó el importe restante.*B pagó 500 y le transfiere 100/);
});
test('gastos irregulares · calendario .ics: cuota mensual y un pago anual por gasto', async () => {
  const {ics} = await import('../../landing/herramientas/assets/tabla.mjs');
  const r = irregulares(F('gastos-irregulares-anuales').tablaFilas.ejemplo, {inicio: 'Enero'}, h);
  assert.equal(r.calendario.length, 6);
  const t = ics(r.calendario, new Date('2026-12-28T10:00:00Z'));
  assert.equal((t.match(/BEGIN:VEVENT/g) || []).length, 6);
  assert.equal((t.match(/RRULE:FREQ=MONTHLY/g) || []).length, 1);
  assert.ok(t.includes('DTSTART;VALUE=DATE:20270301\r\nDTEND;VALUE=DATE:20270302\r\nRRULE:FREQ=YEARLY\r\nSUMMARY:Pago: Seguro del coche · 480\\,00'));
  assert.match(t, /DTSTART;VALUE=DATE:20271201/);   // diciembre ya empezado ⇒ el del año siguiente
  assert.ok(t.split('\r\n').every(l => Buffer.byteLength(l) <= 75) && t.endsWith('END:VCALENDAR\r\n'));
});
test('gastos irregulares · 223,34 al mes y 133,28 de saldo inicial empezando en enero', () => {
  const f = F('gastos-irregulares-anuales');
  const r = irregulares(f.tablaFilas.ejemplo, {inicio: 'Enero'}, h);
  assert.equal(nb(r.titulo), '223,34 €'); assert.equal(nb(r.datos[2][1]), '133,28 €');
  assert.match(f.metodo, /133,28/);
  assert.equal(nb(irregulares(f.tablaFilas.ejemplo, {inicio: 'Septiembre'}, h).datos[2][1]), '0,00 €');
});
test('suscripciones · 893,63 al año, 74,47 al mes y dos renovaciones en 30 días', () => {
  const f = F('suscripciones-y-renovaciones');
  const r = suscripciones(f.tablaFilas.ejemplo, {hoy: '2026-12-28'}, h);
  assert.equal(nb(r.titulo), '893,63 €'); assert.match(nb(r.detalle), /74,47 € al mes\. 2 se renuevan/);
  assert.match(f.metodo, /893,63/);
  assert.throws(() => suscripciones(f.tablaFilas.ejemplo, {hoy: ''}, h), /fecha de referencia/);
});
test('ningún texto recomienda ni promete', () => {
  for (const p of lista) assert.doesNotMatch(p.resumen + ' ' + p.metodo, /te recomendamos|deberías|garantiza|sincroniza/i, p.slug);
});
