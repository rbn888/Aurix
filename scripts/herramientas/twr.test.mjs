// A100-02 · 04 · 1 · TWR frente a TIR: casos del contrato de la revisión financiera previa (01-01), calculados a mano.
import assert from 'node:assert/strict';
import test from 'node:test';
import {twrFrenteTir} from './twr.mjs';

const h = {fecha: s => s, dinero: n => n.toFixed(2), dineroSigno: n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2), entero: n => String(n), pct: n => n.toFixed(2).replace('.', ',') + ' %'};
const X = {desde: '2025-01-01', inicial: '1000', hasta: '2026-01-01'};
const ap = (fecha, importe, antes, tipo = 'Aportación') => ({fecha, tipo, importe: String(importe), antes: String(antes)});
const r = (x, filas) => twrFrenteTir(filas, x, h);

test('la aportación antes de la caída: TWR −11,64 % y TIR −24,68 %', () => {
  const s = r({...X, final: '1620'}, [ap('2025-07-01', 1000, 1200)]);
  assert.equal(s.titulo, '−11,64 %');
  assert.match(s.detalle, /TIR\): −24,68 % al año\. La diferencia viene del momento y el tamaño/);
});
test('la aportación antes de la subida: TWR 21,00 % y TIR 20,94 %', () => {
  const s = r({...X, final: '2310'}, [ap('2025-07-01', 1000, 1100)]);
  assert.equal(s.titulo, '21,00 %');
  assert.match(s.detalle, /20,94 %/);
});
test('dos años: se anualiza con 365 ÷ días', () => {
  const s = r({desde: '2025-01-01', inicial: '1000', hasta: '2027-01-01', final: '2640'}, [ap('2026-01-01', 1000, 1100)]);
  assert.equal(s.titulo, (100 * (Math.pow(1.1 * 2640 / 2100, 365 / 730) - 1)).toFixed(2).replace('.', ',') + ' %');   // 17,59 %
});
test('menos de 365 días: TWR del periodo, sin pasarla a un año', () => {
  const s = r({desde: '2025-01-01', inicial: '1000', hasta: '2025-07-01', final: '2200'}, [ap('2025-03-01', 1000, 1100)]);
  assert.match(s.pre, /del periodo/);
  assert.equal(s.titulo, '15,24 %');
  assert.match(s.detalle, /sin cifra/);
});
test('valor 0 con dinero dentro: pérdida total, sin comparación', () => {
  const s = r({...X, final: '1000'}, [ap('2025-07-01', 1000, 0)]);
  assert.equal(s.pre, 'Pérdida total en un tramo');
});
test('empezar en 0: el primer tramo sin dinero no cuenta', () => {
  const s = r({...X, inicial: '0', final: '1100'}, [ap('2025-02-01', 1000, 0)]);
  assert.match(s.pre, /del periodo/);   // 334 días con dinero dentro
  assert.equal(s.titulo, '10,00 %');
});
test('retirarlo todo y volver: los días vacíos no cuentan para anualizar', () => {
  const s = r({...X, final: '1100'}, [ap('2025-02-01', 1100, 1100, 'Retirada'), ap('2025-12-01', 1000, 0)]);
  assert.match(s.pre, /del periodo/);   // 31 + 31 días con dinero dentro
  assert.ok(s.datos.some(([k, v]) => /Días con dinero dentro/.test(k) && v === '62'));
});
test('errores con el campo señalado', () => {
  assert.throws(() => r({...X, final: '1000'}, [ap('2025-07-01', 2000, 1200, 'Retirada')]), e => e.fila === 0 && e.k === 'importe');
  assert.throws(() => r({...X, final: '1000'}, [ap('2025-07-01', 100, 1200), ap('2025-07-01', 100, 1300)]), e => e.fila === 1 && e.k === 'fecha');
  assert.throws(() => r({...X, final: '1000'}, []), /al menos un movimiento/);
  assert.throws(() => r({...X, inicial: '0', final: '1000'}, [ap('2025-07-01', 100, 50)]), e => e.fila === 0 && e.k === 'antes');
});
