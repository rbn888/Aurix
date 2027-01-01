// 01-01 · Rentabilidad con aportaciones: la función real frente al oráculo independiente de Dirección
// (docs/seo-enero01/QA/referencia.py → casos.json, 16 casos, tolerancia 0,00001 p. p.), un segundo método para los dos
// ejemplos (Newton, sin bisección) y casos de la interfaz: pegado, fechas, errores asociados y extremos.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tasaFechada, leerImporte} from '../../landing/herramientas/assets/flujos.mjs';
import {h} from '../../landing/herramientas/assets/tabla.mjs';
import fichas, {rentabilidadAportaciones as calc, csvEjemplo} from './aportaciones.mjs';

const QA = new URL('../../docs/seo-enero01/QA/', import.meta.url).pathname;
const casos = JSON.parse(fs.readFileSync(QA + 'casos.json', 'utf8'));
const EST = {fecha: 'fecha', sin_base: 'sin_base', ambiguo: 'ambiguo', corto: 'corto', fuera: 'fuera'};
const nb = s => String(s).replace(/[  ]/g, ' ');

test('el oráculo de Dirección sigue dando casos.json', () => {
  const sal = JSON.parse(execFileSync('python3', ['-I', QA + 'referencia.py'], {encoding: 'utf8'}));
  assert.deepEqual(sal.map(c => c.porcentaje_o_estado), casos.map(c => c.porcentaje_o_estado));
});

test('16 casos: mismo porcentaje (±0,00001 p. p.) o estado equivalente', () => {
  assert.equal(casos.length, 16);
  for (const c of casos) {
    const r = tasaFechada(c.flujos), e = c.porcentaje_o_estado;
    if (typeof e === 'number') {
      assert.equal(r.estado, 'ok', c.caso);
      assert.ok(Math.abs(r.r * 100 - e) <= 1e-5, c.caso + ': ' + r.r * 100 + ' frente a ' + e);
    } else assert.equal(r.estado, EST[e], c.caso);
  }
});

// Segundo método: Newton-Raphson sobre la misma ecuación, con derivada analítica y arranque en 0.
function newton(flujos) {
  const d = flujos.map(([f, v]) => [Date.parse(f + 'T00:00:00Z') / 864e5, v]), d0 = Math.min(...d.map(x => x[0]));
  let r = 0;
  for (let i = 0; i < 100; i++) {
    let f = 0, df = 0;
    for (const [di, v] of d) { const t = (di - d0) / 365; f += v * (1 + r) ** -t; df += -t * v * (1 + r) ** (-t - 1); }
    const paso = f / df; r -= paso;
    if (Math.abs(paso) < 1e-15) break;
  }
  return r;
}
test('los dos ejemplos por otro método: 10,46 % y 18,54 %', () => {
  const temprano = [['2025-01-01', -1000], ['2025-02-01', -1000], ['2026-01-01', 2200]];
  const tardio = [['2025-01-01', -1000], ['2025-12-01', -1000], ['2026-01-01', 2200]];
  assert.ok(Math.abs(newton(temprano) - tasaFechada(temprano).r) < 1e-12);
  assert.ok(Math.abs(newton(tardio) - tasaFechada(tardio).r) < 1e-12);
  assert.equal(h.pct(newton(temprano) * 100), h.pct(10.46491462));
  assert.equal(nb(h.pct(newton(tardio) * 100)), '18,54 %');
});

const F = fichas[0], ej = Object.fromEntries(F.tablaFilas.extras.map(e => [e.k, e.valor]));
const con = (cambios, filas = F.tablaFilas.ejemplo) => calc(filas, {...ej, ...cambios}, h);
const error = (fn, patron, donde) => { try { fn(); } catch (e) { assert.match(e.message, patron); if (donde) assert.deepEqual({extra: e.extra, fila: e.fila, k: e.k}, {extra: undefined, fila: undefined, k: undefined, ...donde}); return; } assert.fail('sin error'); };

test('la página: ejemplo, cambio en euros y comparación sin tocar los datos', () => {
  const r = con({});
  assert.equal(nb(r.titulo), '10,46 %');
  assert.equal(nb(r.datos[0][1]), '+200,00 €');
  const tarde = con({}, [{fecha: '2025-12-01', tipo: 'Aportación', importe: '1000'}]);
  assert.equal(nb(tarde.titulo), '18,54 %');
  assert.equal(nb(tarde.datos[0][1]), '+200,00 €');
  assert.equal(F.tablaFilas.comparar.casos.length, 2);
  for (const k of F.tablaFilas.comparar.casos) assert.notEqual(k.filas, F.tablaFilas.ejemplo);
});

test('pegado en español e inglés; la coma ambigua no pasa en silencio', () => {
  for (const [t, v] of [['2200', 2200], ['2.200,00', 2200], ['2,200.00', 2200], ['2200,5', 2200.5], ['2200.50', 2200.5], ['2 200,00 €', 2200], ['1.000.000', 1e6], ['1,000,000', 1e6], ['€2,200.00', 2200], ['+2200', 2200]])
    assert.equal(leerImporte(t, 'x'), v, t);
  for (const t of ['2.200', '2,200', '1.000', '1,5,5', '12e3', 'mil', '-100', '−100', '1,234'])
    assert.throws(() => leerImporte(t, 'x'), Error, t);
  assert.equal(leerImporte('  ', 'x'), null);
  error(() => con({final: '2.200'}), /separa miles o decimales/, {extra: 'final'});
});

test('fechas: bisiesto, imposible, orden y dentro del periodo', () => {
  const b = con({desde: '2024-01-01', hasta: '2025-01-01', inicial: '1000', final: '1100'}, []);
  assert.equal(nb(b.titulo), nb(h.pct(9.97135859)));
  error(() => con({desde: '2025-02-29'}), /no existe/, {extra: 'desde'});
  error(() => con({hasta: '2024-12-31'}), /posterior/, {extra: 'hasta'});
  error(() => con({}, [{fecha: '2026-02-01', tipo: 'Aportación', importe: '10'}]), /entre la fecha/, {fila: 0, k: 'fecha'});
  error(() => con({}, [{fecha: '2025-03-01', tipo: 'Aportación', importe: ''}]), /importe del movimiento 1/, {fila: 0, k: 'importe'});
  error(() => con({desde: ''}), /fecha en que empiezas/, {extra: 'desde'});
  error(() => con({desde: '1899-12-31'}), /1900 y 2100/, {extra: 'desde'});
});

test('estados: nunca un 0 % por error', () => {
  const corto = con({hasta: '2025-12-31'});
  assert.match(corto.pre, /sin rentabilidad anual/); assert.match(corto.notas[0], /menos de 365 días/); assert.ok(!/%/.test(corto.titulo));
  const amb = con({}, [{fecha: '2025-03-01', tipo: 'Retirada', importe: '500'}, {fecha: '2025-06-01', tipo: 'Aportación', importe: '800'}]);
  assert.match(amb.notas[0], /no puede garantizar una única/); assert.ok(!/%/.test(amb.titulo));
  const fuera = con({inicial: '1', final: '2000'}, []);
  assert.match(fuera.notas[0], /superaría el \+100\.000 %/);
  const total = con({final: '0'});
  assert.equal(total.pre, 'Pérdida total'); assert.equal(nb(total.datos[0][1]), '−2.000,00 €');
  error(() => con({inicial: '0'}, []), /no hay dinero sobre el que medir/, {extra: 'inicial'});
  const cero = con({final: '2000'});
  assert.equal(nb(cero.titulo), '0,00 %');   // un 0 % real (cambio 0 €), no un error
  assert.equal(nb(cero.datos[0][1]), '0,00 €');
});

test('saldo inicial cero: el periodo empieza en la primera aportación', () => {
  const r = con({inicial: '0', final: '1100'}, [{fecha: '2025-01-01', tipo: 'Aportación', importe: '1000'}]);
  assert.equal(nb(r.titulo), '10,00 %');
  const corto = con({inicial: '0', final: '1100'}, [{fecha: '2025-02-01', tipo: 'Aportación', importe: '1000'}]);
  assert.match(corto.notas[0], /menos de 365 días/);
});

test('extremos y filas vacías', () => {
  const r = con({inicial: '900000000000', final: '990000000000'}, []);
  assert.equal(nb(r.titulo), '10,00 %');
  assert.throws(() => leerImporte('1000000000001', 'x'), /máximo/);
  assert.equal(nb(con({}, [...F.tablaFilas.ejemplo, {fecha: '', tipo: 'Aportación', importe: ''}]).titulo), '10,46 %');
  const muchos = Array.from({length: 60}, (_, i) => ({fecha: '2025-01-' + String(1 + (i % 28)).padStart(2, '0'), tipo: 'Aportación', importe: '10'}));
  assert.equal(con({final: '2000'}, muchos).pre, 'Tu rentabilidad personal anual');
  assert.equal(con({desde: '1926-01-01', hasta: '2026-01-01', inicial: '1', final: '50000'}, []).pre, 'Tu rentabilidad personal anual');
  error(() => con({desde: '1925-01-01', hasta: '2026-01-01'}), /100 años/, {extra: 'hasta'});
});

test('el CSV de ejemplo lleva fechas ISO y solo el ejemplo', () => {
  assert.equal(csvEjemplo, '﻿fecha;movimiento;importe\r\n2025-01-01;Valor al empezar;1000,00\r\n2025-02-01;Aportación;1000,00\r\n2026-01-01;Valor al acabar;2200,00\r\n');
  const f = new URL('../../landing/herramientas/descargas/rentabilidad-con-aportaciones-ejemplo.csv', import.meta.url);
  assert.equal(fs.readFileSync(f, 'utf8'), csvEjemplo);
});

test('la página no guarda cifras: sin almacenamiento, sin parámetros en la URL', () => {
  const js = fs.readFileSync(new URL('../../landing/herramientas/assets/flujos.mjs', import.meta.url), 'utf8');
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|history\.(push|replace)State|location\.(search|hash)\s*=/.test(js));
  const html = fs.readFileSync(new URL('../../landing/herramientas/calculadoras/rentabilidad-cartera-aportaciones/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('10,46 %') && html.includes('18,54 %'), 'el HTML inicial trae el ejemplo y la comparación');
  assert.ok(html.includes('Activa JavaScript'));
});

test('revisión financiera R1 (01-01): textos, signos y periodo coherentes con el cálculo', () => {
  const mov = (fecha, tipo, importe) => ({fecha, tipo, importe});
  // 1 · último día compensado sin valor final 0: la nota no dice «valor al acabar es 0».
  const a = con({inicial: '1000', hasta: '2026-06-01', final: '500'}, [mov('2026-03-01', 'Retirada', '800'), mov('2026-06-01', 'Aportación', '500')]);
  assert.equal(nb(a.titulo), '−17,48 %');
  assert.ok(!a.notas.some(n => /valor al acabar es 0/.test(n)));
  assert.deepEqual(a.notas.slice(1).map(nb), ['La tasa se mide del 1 ene 2025 al 1 mar 2026' + ': no cuentan los días en que lo que entra y lo que sale, con el valor al empezar o al acabar, suma 0 € en neto.']);
  // 2 · «−» tipográfico y sin «0,00 %» junto a una pérdida.
  assert.equal(nb(con({inicial: '100000', final: '99999,99'}, []).titulo), '−0,00 %');
  assert.equal(nb(con({inicial: '999999999', final: '999999998,99'}, []).titulo), '−0,00 %');
  // 3 · un cambio de 0 € exacto no se anuncia como pérdida.
  const z = con({inicial: '0,1', final: '0,3'}, [mov('2025-06-01', 'Aportación', '0,2')]);
  assert.equal(nb(z.datos[0][1]), '0,00 €'); assert.match(z.detalle, /Ni ganaste ni perdiste/);
  // 4 · pérdida casi total: se nombra como pérdida, no como error de datos.
  const p = con({inicial: '100000', final: '0,01'}, []);
  assert.equal(p.pre, 'Pérdida casi total'); assert.ok(!/Revisa/.test(p.notas[0]));
  // 5 · primer día compensado: el periodo medido es el real y se explica.
  const q = con({inicial: '1000', hasta: '2026-06-01', final: '1200'}, [mov('2025-01-01', 'Retirada', '1000'), mov('2025-03-01', 'Aportación', '1000')]);
  assert.match(nb(q.detalle), /Periodo medido: 1 mar 2025 – 1 jun 2026/); assert.deepEqual(q.notas.slice(1).map(nb), ['La tasa se mide del 1 mar 2025 al 1 jun 2026' + ': no cuentan los días en que lo que entra y lo que sale, con el valor al empezar o al acabar, suma 0 € en neto.']);
  // 6 · mensaje de la coma ambigua válido para cualquier importe.
  assert.throws(() => leerImporte('10.000', 'x'), /«10\.000» no se sabe si el punto o la coma separa miles o decimales/);
});

test('revisión financiera R2 (01-01): la nota del periodo nunca afirma algo que no escribiste', () => {
  const mov = (fecha, tipo, importe) => ({fecha, tipo, importe});
  const a = con({inicial: '1000', hasta: '2026-06-01', final: '0'}, [mov('2026-03-01', 'Retirada', '900')]);
  assert.equal(nb(a.titulo), '−8,67 %');
  assert.deepEqual(a.notas.slice(1).map(nb), ['La tasa se mide del 1 ene 2025 al 1 mar 2026' + ': no cuentan los días en que lo que entra y lo que sale, con el valor al empezar o al acabar, suma 0 € en neto.' + ' El valor al acabar es 0.']);
  const b = con({inicial: '0', hasta: '2026-06-01', final: '1100'}, [mov('2025-01-01', 'Aportación', '500'), mov('2025-01-01', 'Retirada', '500'), mov('2025-03-01', 'Aportación', '1000')]);
  assert.ok(!b.notas.some(n => /primera aportación|compensa/.test(n)));
  assert.deepEqual(b.notas.slice(1).map(nb), ['La tasa se mide del 1 mar 2025 al 1 jun 2026' + ': no cuentan los días en que lo que entra y lo que sale, con el valor al empezar o al acabar, suma 0 € en neto.']);
  // Periodo normal: sin nota de periodo.
  assert.equal(con({}).notas.length, 1);
});
