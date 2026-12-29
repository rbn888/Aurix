// A16 · 16B — de la calculadora de dos brókeres a una acción útil. Lee la página GENERADA (lo que se publica).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const raiz = new URL('../../landing/herramientas/', import.meta.url);
const html = readFileSync(new URL('calculadoras/sumar-mismo-etf-dos-brokeres/index.html', raiz), 'utf8');
const ir = readFileSync(new URL('ir/sumar-mismo-etf-dos-brokeres/index.html', raiz), 'utf8');
const texto = s => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('ayuda «Cómo revisar dos extractos» desplegable, en HTML inicial (visible sin JavaScript)', () => {
  const m = html.match(/<details[^>]*class="[^"]*bk-revisar"[^>]*>\s*<summary>Cómo revisar dos extractos<\/summary>([\s\S]*?)<\/details>/);
  assert.ok(m, 'falta el <details> de ayuda');
  const t = texto(m[1]);
  for (const f of ['misma fecha', 'misma clase', '12,50 unidades en una cuenta y 7,75 en otra, tienes 20,25', 'saldo de origen ya refleje la salida'])
    assert.ok(t.includes(f), 'falta: ' + f);
});
test('el botón dice lo que hace: el destino abre el panel (no hay ruta directa a importar)', () => {
  assert.match(html, /data-cta="resultado"[^>]*href="\/herramientas\/ir\/sumar-mismo-etf-dos-brokeres\/">Abrir mi cartera en Aurix/);
  assert.ok(!/Cómo importar mis posiciones/.test(html), 'el texto antiguo prometía instrucciones al otro lado');
  assert.ok(!/Revisar mis archivos/.test(html), 'no existe una revisión directa de archivos tras el acceso');
});
test('instrucciones de importación con la ruta real de la app', () => {
  const t = texto(html.match(/<section class="panel" id="importar"[\s\S]*?<\/section>/)[0]);
  assert.ok(t.includes('«Añadir» → «Añadir activo» → «¿Tienes muchos? Impórtalos desde Excel o CSV»'), 'ruta por Añadir');
  assert.ok(t.includes('Ajustes → «Importar datos»'), 'ruta por Ajustes');
  assert.ok(!t.includes('abre «Importar»'), 'botón «Importar» inexistente');
});
test('salida /ir/: atribución por recurso y sin valores financieros', () => {
  assert.match(ir, /from=sumar-mismo-etf-dos-brokeres/);
  const urls = [...ir.matchAll(/https:\/\/app\.aurixsystem\.io\/login\.html\?[^"']+/g)].map(x => x[0].replace(/&amp;/g, '&'));
  assert.ok(urls.length >= 2);
  for (const u of urls) {
    const q = new URL(u).searchParams;
    assert.deepEqual([...q.keys()].sort(), ['from', 'lang', 'utm_content', 'utm_medium', 'utm_source']);
    for (const v of q.values()) assert.ok(!/\d/.test(v), 'cifra en la URL: ' + v);
  }
});
