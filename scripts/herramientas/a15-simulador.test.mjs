// A14 (dentro de la Intervención 15) · «¿Qué pasaría si esta empresa subiera o bajara?»: casos de aceptación del §2.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import cartera from './cartera.mjs';
import {escenario, leerCambio, firmado as firmadoNbsp, filas as filasNbsp, frase as fraseNbsp} from '../../landing/herramientas/assets/impacto.mjs';

// Intl separa la cifra y la moneda con un espacio duro (U+00A0); las comparaciones se escriben con espacio normal.
const sp = t => t.replace(/\u00a0/g, ' ');
const firmado = (...a) => sp(firmadoNbsp(...a)), frase = (...a) => sp(fraseNbsp(...a)), filas = (...a) => filasNbsp(...a).map(([n, v]) => [n, sp(v)]);

const cerca = (a, b, n) => assert.ok(Math.abs(a - b) < 1e-9, n + ': ' + a + ' ≠ ' + b);
const caso = (r, ...v) => escenario(...(v.length ? v : [10000, 120, 3000, 6, 2000, 4]), r);
const ficha = cartera.find(p => p.slug === 'exposicion-indirecta');
const dia = Date.parse('2026-11-30T00:00:00Z') / 864e5;
const pagina = sp(readFileSync(new URL('../../landing/herramientas/calculadoras/exposicion-indirecta/index.html', import.meta.url), 'utf8'));

test('caso 1 · −20 %: −76 € (−24, −36, −16), −0,76 % y 9.924 €', () => {
  const e = caso(-20);
  cerca(e.partes.directa, -24, 'directa'); cerca(e.partes.a, -36, 'fondo A'); cerca(e.partes.b, -16, 'fondo B');
  cerca(e.impacto, -76, 'impacto'); cerca(e.variacion, -0.76, 'variación'); cerca(e.final, 9924, 'final');
  assert.deepEqual(filas(e).map(f => f[1]), ['−24,00 EUR', '−36,00 EUR', '−16,00 EUR', '−76,00 EUR', '−0,76 %', '9.924,00 EUR']);
  assert.equal(frase(e), 'Si la empresa bajara un 20 %, tu cartera bajaría 76,00 EUR (−0,76 %) y quedaría en 9.924,00 EUR.');
});
test('caso 1 · +10 %: +38 €, +0,38 %, 10.038 €', () => {
  const e = caso(10);
  cerca(e.impacto, 38, 'impacto'); cerca(e.variacion, 0.38, 'variación'); cerca(e.final, 10038, 'final');
  assert.deepEqual(filas(e).slice(3).map(f => f[1]), ['+38,00 EUR', '+0,38 %', '10.038,00 EUR']);
  assert.match(frase(e), /subiera un 10 %, tu cartera subiría 38,00 EUR \(\+0,38 %\)/);
});
test('caso 1 · −100 %: −380 €, −3,80 %, 9.620 €', () => {
  const e = caso(-100);
  cerca(e.impacto, -380, 'impacto'); cerca(e.variacion, -3.8, 'variación'); cerca(e.final, 9620, 'final');
  assert.equal(filas(e)[4][1], '−3,80 %');
});
test('ejemplo público · 20.000 €, 500 directos, 8.000 al 5 % y 6.000 al 3 %, −20 %: −216 €, −1,08 %, 19.784 €', () => {
  const e = caso(-20, 20000, 500, 8000, 5, 6000, 3);
  cerca(e.impacto, -216, 'impacto'); cerca(e.variacion, -1.08, 'variación'); cerca(e.final, 19784, 'final');
  // La exposición es la misma que calcula la herramienta original (no hay un segundo motor).
  assert.equal(ficha.calcular(20000, 500, 8000, 5, 6000, 3, dia)[3][1], e.exposicion);
  // Y es lo que la página publica sin tocar nada.
  assert.match(pagina, /<dd>−216,00 EUR<\/dd>/); assert.match(pagina, /<dd>19\.784,00 EUR<\/dd>/);
});
test('equivalencia de la exposición con la calculadora en varios datos', () => {
  for (const v of [[10000, 120, 3000, 6, 2000, 4], [100, 0, 100, 2.5, 0, 0], [1e9, 1e8, 3e8, 7.25, 2e8, 0.01], [50, 50, 0, 0, 0, 0]])
    cerca(caso(1, ...v).exposicion, ficha.calcular(...v, dia)[3][1], v.join('/'));
});
test('bordes: exposición cero, cambio cero, un solo fondo y −0 nunca visible', () => {
  const cero = caso(-20, 10000, 0, 3000, 0, 2000, 0);
  assert.equal(cero.impacto, 0); assert.deepEqual(filas(cero).map(f => f[1]).slice(0, 5), ['0,00 EUR', '0,00 EUR', '0,00 EUR', '0,00 EUR', '0,00 %']);
  assert.match(frase(cero), /tu cartera no cambiaría: seguiría en 10\.000,00 EUR/);
  const nada = caso(0);
  assert.equal(nada.impacto, 0); assert.match(frase(nada), /^Si la empresa no cambiara, tu cartera no cambiaría/);
  const uno = caso(-10, 100, 0, 100, 2.5, 0, 0);
  cerca(uno.impacto, -0.25, 'un fondo'); cerca(uno.final, 99.75, 'final'); assert.equal(filas(uno)[2][1], '0,00 EUR');
  // Céntimos: −0,004 se muestra 0,00 sin signo, y −0,005 redondea a −0,01 (el redondeo solo se aplica al mostrar).
  assert.equal(firmado(-0.004, 'dinero'), '0,00 EUR'); assert.equal(firmado(-0, 'dinero'), '0,00 EUR'); assert.equal(firmado(-0.0001, 'pct2'), '0,00 %');
  assert.equal(firmado(-0.006, 'dinero'), '−0,01 EUR'); assert.equal(firmado(1234567.891, 'dinero'), '+1.234.567,89 EUR');
  assert.equal(firmado(-12, 'dinero', 'CLP'), '−12 CLP');
  assert.ok(!filas(caso(-0.01, 1, 0.01, 0, 0, 0, 0)).some(f => /−0,00|-0,00/.test(f[1])), 'sin −0,00');
});
test('campo del cambio: signo, coma y punto, 0 y −100 válidos; vacío, < −100 y no finitos rechazados', () => {
  for (const [t, r] of [['-20', -20], ['−20', -20], ['+10', 10], ['10', 10], ['-2,5', -2.5], ['-2.5', -2.5], [' -15 % ', -15], ['0', 0], ['-0', 0], ['-100', -100], ['1000', 1000], [',5', 0.5]])
    assert.equal(leerCambio(t), r, t);
  assert.ok(Object.is(leerCambio('-0'), 0), '−0 se normaliza a 0');
  assert.throws(() => leerCambio(''), /Escribe cuánto sube o baja/);
  assert.throws(() => leerCambio('   '), /Escribe cuánto sube o baja/);
  assert.throws(() => leerCambio('-100,01'), /más del 100 %/);
  assert.throws(() => leerCambio('-101'), /más del 100 %/);
  assert.throws(() => leerCambio('1000,5'), /mayor que 1\.000 %/);
  for (const t of ['Infinity', '-Infinity', 'NaN', '1e3', 'abc', '1.000,5', '--5', '5-', '0x10']) assert.throws(() => leerCambio(t), /solo un número/, t);
  assert.throws(() => leerCambio('2,555'), /2 decimales/);
  assert.throws(() => escenario(0, 0, 0, 0, 0, 0, -20), /Corrige los datos/);
  assert.throws(() => escenario(NaN, 0, 0, 0, 0, 0, -20), /Corrige los datos/);
});
test('las entradas inválidas las rechaza la calculadora original (el simulador solo calcula con su resultado válido)', () => {
  assert.throws(() => ficha.calcular(1000, 500, 800, 5, 0, 0, dia), /no pueden sumar más/, 'posiciones superiores al total');
  assert.throws(() => ficha.calcular(20000, 500, 8000, 5, 6000, 3, NaN), /fecha de los pesos/);
  // Pesos fuera de 0–100 y total cero: límites del propio formulario (validity del navegador).
  assert.match(pagina, /id="v0" type="number" value="20000" min="0\.01"/);
  assert.match(pagina, /id="v3" type="number" value="5" min="0" max="100"/);
  assert.match(pagina, /id="v5" type="number" value="3" min="0" max="100"/);
});
test('página: bloque bajo el resultado, enlace único, supuestos, sin promesas de detección y sin importes fuera', () => {
  const bloque = pagina.slice(pagina.indexOf('id="impacto"'), pagina.indexOf('</noscript>', pagina.indexOf('id="impacto"')));
  assert.ok(pagina.indexOf('id="calculadora"') < pagina.indexOf('id="impacto"') && pagina.indexOf('id="impacto"') < pagina.indexOf('class="panel continua"'));
  assert.match(bloque, /¿Qué pasaría si esta empresa subiera o bajara\?/);
  assert.equal((bloque.match(/<a /g) || []).length, 2, 'un enlace a Aurix y la alternativa sin JavaScript');
  assert.match(bloque, /<a data-cta="simulador" class="micro" href="\/herramientas\/ir\/exposicion-indirecta\/">Ver el reparto de mi cartera en Aurix/);
  assert.match(bloque, /En Aurix podrás añadir tus posiciones\. Los datos de este ejemplo se quedan aquí\./);
  assert.match(bloque, /Solo cambia esta empresa\. El resto de inversiones y los tipos de cambio se mantienen constantes\. Es una simulación\./);
  assert.match(bloque, /Los pesos se introducen a mano, corresponden a la misma fecha y se refieren a fondos sin apalancamiento ni derivados\./);
  assert.match(bloque, /<noscript>.*peso-inversion-cartera/);
  assert.doesNotMatch(bloque, /detecta(mos|rá)? automáticamente|importa(mos|rá)? (la|tu) simulación|sincroniza/i);
  assert.match(pagina, /<section class="panel imp" id="impacto" aria-labelledby="imp-t" hidden>/, 'sin JavaScript no se ve');
  assert.match(pagina, /role="status" data-imp-aviso/);
  // Título, canonical y cálculo previo intactos.
  assert.match(pagina, /<title>Exposición a una empresa a través de tus fondos \| Aurix<\/title>/);
  assert.match(pagina, /<link rel="canonical" href="https:\/\/aurixsystem\.io\/herramientas\/calculadoras\/exposicion-indirecta\/">/);
  assert.match(pagina, /<strong class="v-titulo">5,4 %<\/strong>/);
  const modulo = readFileSync(new URL('../../landing/herramientas/assets/impacto.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(modulo, /localStorage|sessionStorage|indexedDB|document\.cookie|history\.|location\.(href|search|hash)\s*=|window\.va|fetch\(|sendBeacon|XMLHttpRequest/);
});
