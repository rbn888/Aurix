// A08-05 · Rebalancear con aportaciones sin vender: el modo nuevo y el original, contra el anexo matemático de Marketing.
import assert from 'node:assert/strict';
import test from 'node:test';
import patrimonio from './patrimonio.mjs';
import {mostrar} from '../../landing/herramientas/assets/calculo.mjs';

const f = patrimonio.find(p => p.slug === 'rebalanceo-dos-activos');
const filas = (...d) => Object.fromEntries(f.calcular(...d).map(([k, v, u]) => [k, {v, u}]));
const cerca = (x, y, e = 1e-7) => assert.ok(Math.abs(x - y) < e, `${x} ≠ ${y}`);

test('modo «Redistribuir lo que tengo» no cambia (total constante)', () => {
  assert.deepEqual(f.calcular(6500, 3500, 60, 0, 500).map(r => r[1]), [6000, -500, 500]);
  assert.deepEqual(f.calcular(6500, 3500, 60).map(r => r[1]), [6000, -500, 500]);
});

test('ejemplo del encargo: 6.500 / 3.500, objetivo 60/40', () => {
  const con500 = filas(6500, 3500, 60, 1, 500);
  assert.equal(con500['Aportar a A'].v, 0);
  assert.equal(con500['Aportar a B'].v, 500);
  cerca(con500['Peso de A tras aportar'].v, 61.9047619048);
  cerca(con500['Aportación total mínima para llegar sin vender'].v, 833.33333333);
  // A céntimos, la pantalla muestra 833,34: alcanza o cruza el umbral (no es un reparto exacto).
  assert.equal(mostrar(con500['Aportación total mínima para llegar sin vender'].v, 'dinero-minimo').replace(/\s/g, ' '), '833,34 EUR');
  assert.equal(mostrar(con500['Faltaría además de tu aportación'].v, 'dinero-minimo').replace(/\s/g, ' '), '333,34 EUR');
  const con1000 = filas(6500, 3500, 60, 1, 1000);
  assert.equal(con1000['Aportar a A'].v, 100);
  assert.equal(con1000['Aportar a B'].v, 900);
  assert.equal(con1000['Peso de A tras aportar'].v, 60);
  assert.equal(con1000['Desviación frente a tu objetivo'].v, 0);
  assert.equal(con1000['Faltaría además de tu aportación'].v, 0);
});

test('casos dirigidos del anexo (modelo continuo)', () => {
  const r = filas(200, 800, 50, 1, 200);
  assert.equal(r['Aportar a A'].v, 200); assert.equal(r['Aportar a B'].v, 0);
  cerca(r['Peso de A tras aportar'].v, 100 / 3); cerca(r['Aportación total mínima para llegar sin vender'].v, 600);
  const vacia = filas(0, 0, 40, 1, 100);
  assert.equal(vacia['Aportar a A'].v, 40); assert.equal(vacia['Aportar a B'].v, 60);
  assert.equal(vacia['Peso de A tras aportar'].v, 40); assert.equal(vacia['Aportación total mínima para llegar sin vender'].v, 0);
  assert.ok(!('Peso actual de A (sin aportar)' in vacia), 'sin posiciones no hay peso actual que mostrar');
});

test('objetivo extremo inalcanzable y datos vacíos', () => {
  assert.throws(() => f.calcular(50, 50, 100, 1, 100), /No se puede alcanzar solo aportando/);
  assert.throws(() => f.calcular(50, 50, 0, 1, 100), /No se puede alcanzar solo aportando/);
  assert.doesNotThrow(() => f.calcular(0, 50, 0, 1, 100));
  assert.throws(() => f.calcular(0, 0, 50, 1, 0), /Escribe el valor/);
});

test('8.484 combinaciones: reparto sin ventas, suma exacta y el mejor peso alcanzable a céntimos', () => {
  let n = 0;
  for (let a = 0; a <= 100; a += 5) for (let t = 0; t <= 100; t++) for (const c of [0, 20, 50, 500]) {
    const total = 100 + c;
    let r;
    try { r = filas(a, 100 - a, t, 1, c); } catch (e) {
      // Sólo es inalcanzable un objetivo extremo con la otra posición con valor.
      assert.ok((t === 0 && a > 0) || (t === 100 && a < 100), `error inesperado a=${a} t=${t} c=${c}`);
      n++; continue;
    }
    const x = r['Aportar a A'].v, y = r['Aportar a B'].v;
    assert.ok(x >= 0 && y >= 0, 'nunca se vende');
    assert.equal(Math.round((x + y) * 100), Math.round(c * 100), 'la aportación se reparte entera');
    const optimo = Math.max(100 * a / total, Math.min(t, 100 * (a + c) / total));
    cerca(r['Peso de A tras aportar'].v, optimo, 100 * 0.005 / total + 1e-9);   // medio céntimo de redondeo
    n++;
  }
  assert.equal(n, 21 * 101 * 4);
});

test('la ficha explica los dos modos y no recomienda', () => {
  assert.match(f.metodo, /Solo aportar/); assert.match(f.metodo, /no se vende nada/);
  assert.doesNotMatch(f.resumen + f.metodo, /te recomendamos|deberías/i);
});

// A08-06 · prototipo del efecto divisa (no publicado): casos del anexo de Marketing.
import {efectoDivisa} from './prototipos.mjs';
test('efecto divisa: ejemplo, tipo constante, pérdida total y bases inválidas', () => {
  const v = (...d) => efectoDivisa.calcular(...d).map(r => r[1]);
  const [res, ini, precio, cambio, fin, pctExt, pctLocal] = v(1000, 1100, .95, .85);
  cerca(res, -15); cerca(ini, 950); cerca(precio, 95); cerca(cambio, -110); cerca(fin, 935); cerca(pctExt, 10); cerca(pctLocal, -1.57894736842);
  cerca(precio + cambio, res);   // las dos partes suman el resultado; los porcentajes no se suman
  assert.equal(v(1000, 1100, .9, .9)[3], 0);   // con tipo constante, el efecto divisa es cero
  const r2 = v(1000, 1000, .9, 1); cerca(r2[2], 0); cerca(r2[3], 100); cerca(r2[6], 100 / 9);
  const r3 = v(1000, 0, 1, .8); cerca(r3[0], -1000); cerca(r3[3], 0); cerca(r3[6], -100);
  assert.throws(() => efectoDivisa.calcular(100, 110, 0, .95), /mayores que cero/);
  assert.throws(() => efectoDivisa.calcular(0, 110, 1, .95), /mayores que cero/);
});

// Org. 10 · «Solo aportar» es el estado inicial y el resultado destacado es el peso de A tras aportar (61,90 %).
test('estado inicial «Solo aportar» y comparación 0 / 500 / 1.000', () => {
  const modo = f.campos.find(c => c[0] === 'Modo');
  assert.equal(modo[1], 1);
  const r = f.calcular(...f.campos.map(c => c[1]));
  assert.equal(r[0][0], 'Peso de A tras aportar');
  assert.equal(mostrar(r[0][1], r[0][2]), '61,90 %');
  const k = Object.fromEntries(r.map(([e, v, u]) => [e, mostrar(v, u)]));
  assert.equal(k['Peso actual de A (sin aportar)'], '65,00 %');
  assert.equal(k['Peso de A aportando 500'], '61,90 %');
  assert.equal(k['Peso de A aportando 1.000 (el doble)'], '60,00 %');
  assert.equal(k['Peso de B tras aportar'], '38,10 %');
  assert.ok(!f.calcular(6500, 3500, 60, 1, 0).some(([e]) => /aportando/.test(e)), 'sin aportación no hay comparación');
});
