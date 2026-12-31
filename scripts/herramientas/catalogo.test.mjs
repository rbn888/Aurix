// Catálogo 31-12 · el componente y la hoja del catálogo (catalogo.css, .cat-cards, .guia) viven SOLO en las páginas de
// catálogo (/herramientas/ y el índice de cada país). Las páginas de herramienta, entre ellas los pilotos A13, no los cargan.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

const LANDING = new URL('../../landing/', import.meta.url).pathname;
const generadas = [];
(function recorrer(dir) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p);
    else if (e.name === 'index.html') { const h = fs.readFileSync(p, 'utf8'); if (h.includes('<!-- generado: herramientas -->')) generadas.push([path.relative(LANDING, p), h]); }
  }
})(LANDING);
const esCatalogo = r => r === 'herramientas/index.html' || /^[a-z]{2}\/index\.html$/.test(r);
const MARCAS = ['catalogo.css', 'cat-cards', 'data-color=', 'guia-grid'];

test('las páginas de catálogo llevan la hoja y las tarjetas de color', () => {
  const cat = generadas.filter(([r]) => esCatalogo(r));
  assert.equal(cat.length, 7);
  for (const [r, h] of cat) {
    assert.ok(h.includes('catalogo.css') && h.includes('cat-cards'), r);
    assert.ok(!h.includes('Todos los países · '), r + ': etiqueta «Todos los países ·»');
  }
  assert.ok(cat.find(([r]) => r === 'herramientas/index.html')[1].includes('guia-grid'));
});

test('ninguna página de herramienta carga el componente del catálogo', () => {
  const resto = generadas.filter(([r]) => !esCatalogo(r));
  assert.ok(resto.length > 100);
  for (const [r, h] of resto) for (const m of MARCAS) assert.ok(!h.includes(m), r + ' contiene ' + m);
});

test('cada tarjeta del catálogo tiene un color conocido', () => {
  for (const [r, h] of generadas.filter(([r]) => esCatalogo(r)))
    for (const [, c] of h.matchAll(/data-color="([^"]*)"/g)) assert.ok(['azul', 'ambar', 'verde', 'violeta', 'gris'].includes(c), r + ': ' + c);
});
