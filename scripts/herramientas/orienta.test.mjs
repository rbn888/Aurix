// Noche 30-12 · Marketing · pruebas del módulo «¿Por dónde empiezo?»: ejemplos recalculados aparte, destinos que
// existen en el build, HTML sin H1 ni ids repetidos, sin importes de usuario y textos sin promesas prohibidas.
// node scripts/herramientas/orienta.test.mjs   (desde la raíz del repositorio, con landing/ generado)
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SITUACIONES, DESTACADAS, DESPUES, orientaHtml } from './orienta.mjs';

let ok = 0;
const t = (nombre, fn) => { fn(); ok++; console.log('✓ ' + nombre); };
const num = s => Number(String(s).replace(/\./g, '').replace(',', '.'));
const existe = url => url.startsWith('#') || existsSync('landing' + url + 'index.html');

t('seis situaciones con id único y tres destacadas que existen', () => {
  assert.equal(SITUACIONES.length, 6);
  assert.equal(new Set(SITUACIONES.map(s => s.id)).size, 6);
  for (const id of DESTACADAS) assert.ok(SITUACIONES.some(s => s.id === id));
});

t('ejemplos recalculados sin el motor', () => {
  const r2 = x => Math.round(x * 100) / 100;
  assert.equal(r2(12.5 + 7.75), 20.25);
  assert.equal(11000 - 10000 - 1200, -200);
  assert.equal(Math.min(6, 4), 4);
  const exp = 120 + 3000 * 0.06 + 2000 * 0.04;
  assert.equal(r2(exp), 380);
  assert.equal(r2(exp / 10000 * 100), 3.8);
  assert.equal(r2(-exp * 0.20), -76);
  assert.equal(3 * 12, 36); assert.equal(3 * 4, 12);
  assert.equal(9000 / 1500, 6);
  // y los textos dicen esas mismas cifras
  const ej = Object.fromEntries(SITUACIONES.map(s => [s.id, s.ejemplo + ' ' + s.nota]));
  assert.match(ej['dos-brokeres'], /20,25/); assert.match(ej['cierre-mensual'], /−200 €/); assert.match(ej['dos-fondos'], /4 puntos/);
  assert.match(ej['exposicion'], /380 €/); assert.match(ej['exposicion'], /3,8 %/); assert.match(ej['exposicion'], /−76 €/);
  assert.match(ej['comisiones'], /36 €/); assert.match(ej['comisiones'], /12 €/); assert.match(ej.ahorro, /6 meses/);
  assert.equal(num('9.000') / num('1.500'), 6);
});

t('cada destino (primero, para seguir y después del resultado) existe en el build', () => {
  const urls = SITUACIONES.flatMap(s => [s.primero.url, ...s.seguir.map(l => l.url)]).concat(Object.values(DESPUES).map(d => d.destino));
  const faltan = urls.filter(u => !existe(u));
  assert.deepEqual(faltan, []);
  for (const slug of Object.keys(DESPUES)) assert.ok(existsSync('landing/herramientas/calculadoras/' + slug + '/index.html') || existsSync('landing/herramientas/plantillas/' + slug + '/index.html'), slug);
});

t('el destino del simulador de exposición es un ancla real de la página', () => {
  const html = readFileSync('landing/herramientas/calculadoras/exposicion-indirecta/index.html', 'utf8');
  assert.match(html, /id="impacto"/);
});

t('«para seguir» nunca repite el primer cálculo ni pasa de dos enlaces', () => {
  for (const s of SITUACIONES) {
    assert.ok(s.seguir.length <= 2, s.id);
    assert.ok(!s.seguir.some(l => l.url === s.primero.url), s.id);
  }
});

for (const variante of ['a', 'b']) {
  t('variante ' + variante + ': HTML sin H1, ids únicos, se aparta al buscar y enlaza las seis', () => {
    const html = orientaHtml({ variante });
    assert.ok(!/<h1/i.test(html));
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    assert.match(html, /data-sin-busqueda/);
    assert.equal((html.match(/class="ori-sit"/g) || []).length, 6);
    assert.equal((html.match(/class="ori-ir"/g) || []).length, 6);
    assert.ok(!/<(dialog|iframe|form)\b/i.test(html));
    assert.ok(!/(carousel|popup|modal)/i.test(html));
    assert.match(html, /orienta\.css/); assert.match(html, /orienta\.mjs/);
  });
}

t('textos sin promesas prohibidas ni urgencias', () => {
  const todo = JSON.stringify({ SITUACIONES, DESPUES }).toLowerCase();
  for (const mal of ['sincroniz', 'automátic', 'todo tu histórico', 'premium gratis', 'gratis para siempre', 'recomendamos', 'deberías', 'últimas plazas', 'solo hoy', 'garantiz'])
    assert.ok(!todo.includes(mal), mal);
});

t('el script no usa almacenamiento, red ni la dirección', () => {
  const js = readFileSync('landing/herramientas/assets/orienta.mjs', 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const mal of ['localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'sendBeacon', 'XMLHttpRequest', 'location.search', 'location.hash =', 'pushState', 'document.cookie'])
    assert.ok(!js.includes(mal), mal);
  assert.match(js, /history\.replaceState/);
});

t('el CSS solo declara reglas bajo .ori', () => {
  const css = readFileSync('landing/herramientas/assets/orienta.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectores = [...css.matchAll(/([^{}@]+)\{/g)].map(m => m[1].trim()).filter(s => s && !s.startsWith('media '));
  const fuera = selectores.flatMap(s => s.split(',')).map(s => s.trim()).filter(s => s && !s.startsWith('.ori') && !s.startsWith('h2.ori'));
  assert.deepEqual(fuera, []);
});

console.log(ok + ' pruebas en verde');
