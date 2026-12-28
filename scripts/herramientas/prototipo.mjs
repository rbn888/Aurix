// A08-06 · Construye los PROTOTIPOS en local (docs/marketing/prototipos/<slug>/index.html), fuera de landing/: no se
// publican, no entran en el sitemap ni en el catálogo y llevan noindex. Misma maqueta, estilos y motor de cálculo que las
// herramientas públicas. Para verlos: python3 -m http.server 8787 (en la raíz del repo) y abrir
// http://localhost:8787/docs/marketing/prototipos/efecto-divisa-inversion/
// Uso: node scripts/herramientas/prototipo.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import prototipos from './prototipos.mjs';
import {mostrar} from '../../landing/herramientas/assets/calculo.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '../..');
const assets = '/landing/herramientas/assets/';
const esc = v => String(v).replace(/(\d) %/g, '$1 %').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const PAGINAS = {
  'efecto-divisa-inversion': {
    h1: '¿Por qué gano en dólares y pierdo en euros?',
    lead: 'Porque el resultado en tu moneda depende del precio de la inversión y del tipo de cambio. Separa cuánto viene de cada uno con tus propias cifras.',
    ayudas: {
      'Tipo de cambio al empezar': 'Cuántas unidades de tu moneda valía 1 unidad de la moneda de la inversión. Ejemplo: si 1 USD = 0,95 EUR, escribe 0,95.',
      'Tipo de cambio al final': 'Lo mismo, en la fecha final. Si el dólar vale menos euros que al empezar, el tipo de cambio resta.',
      'Valor final en la moneda de la inversión': 'El valor de la misma posición al final, sin haber añadido ni retirado dinero.'
    },
    supuestos: 'Supuestos: una sola posición, sin aportaciones, ventas, dividendos, comisiones, impuestos ni coberturas. El tipo de cambio es tu moneda por 1 unidad extranjera.'
  }
};

for (const p of prototipos) {
  const pg = PAGINAS[p.slug];
  const ejemplo = p.calcular(...p.campos.map(c => c[1]));
  const campos = p.campos.map(([nombre, valor, min, max, step], i) => {
    const ayuda = pg.ayudas[nombre];
    return '<div class="control"><div class="lab"><label for="v' + i + '">' + esc(nombre) + '</label>' +
      (ayuda ? '<details class="help"><summary aria-label="Qué significa: ' + esc(nombre) + '"><span aria-hidden="true">?</span></summary><p>' + esc(ayuda) + '</p></details>' : '') +
      '</div><div class="inp"><input data-campo id="v' + i + '" type="number" value="' + valor + '" min="' + min + '" max="' + max + '" step="' + step + '" required></div></div>';
  }).join('\n');
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>PROTOTIPO · ${esc(p.titulo)} | Aurix</title>
<link rel="icon" href="/landing/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${assets}recursos.css">
<style>.proto{margin:0 0 1rem;padding:.6rem .9rem;border:1px dashed #f3c26b;border-radius:.6rem;color:#f3c26b;font-size:.85rem}
.cascada{margin-top:1rem;display:grid;gap:.45rem}.cascada div{display:grid;grid-template-columns:minmax(0,9.5rem) minmax(0,1fr);gap:.6rem;align-items:center;font-size:.8rem;color:#c8d6e6}
.cascada i{display:block;height:.7rem;border-radius:.35rem;background:#8fc7ff;min-width:2px}.cascada i.neg{background:#ff8f8f}.cascada i.tot{background:#cfe9ff}</style>
</head>
<body><a class="skip" href="#contenido">Saltar al contenido</a>
<header><div class="wrap top"><span class="brand">AURIX</span></div></header>
<main id="contenido" class="wrap"><div class="intro"><p class="proto">Prototipo local · no publicado, fuera del sitemap y del catálogo. Ruta candidata: /herramientas/calculadoras/${esc(p.slug)}/</p><h1>${esc(pg.h1)}</h1><p class="lead">${esc(pg.lead)}</p></div>
<section class="panel calc" id="calculadora" data-moneda="EUR" aria-labelledby="calc-titulo">
<div class="calc-head"><h2 id="calc-titulo">Haz tus cuentas</h2><p class="small">Cambia los datos del ejemplo para ver tu resultado.</p></div>
<div class="datos"><p class="paso"><span>1</span>Tus datos</p>
<fieldset disabled aria-labelledby="calc-titulo"><div class="fields">${campos}<div class="control"><label for="moneda">Tu moneda</label><select id="moneda"><option>EUR</option><option>MXN</option><option>COP</option><option>CLP</option><option>ARS</option><option>PEN</option><option>USD</option></select></div></div></fieldset></div>
<div class="salida" aria-live="polite" aria-atomic="true"><p class="paso"><span>2</span>Tu resultado</p><p class="small supuestos">${esc(pg.supuestos)}</p>
<div class="veredicto neutro" data-veredicto><span class="v-pre">${esc(ejemplo[0][0])}</span><strong class="v-titulo">${esc(mostrar(ejemplo[0][1], ejemplo[0][2]))}</strong><span class="v-detalle"></span></div>
<div class="res"><dl></dl><p role="status"></p></div>
<figure class="cascada" aria-hidden="true" id="cascada"></figure></div>
<noscript>El resultado corresponde a los datos del ejemplo. Activa JavaScript para modificarlos.</noscript></section>
<section class="how"><h2>Cómo se calcula</h2><p>${esc(p.metodo)}</p></section>
<section class="source"><h2>Fuentes y alcance</h2><p><a href="${esc(p.fuente[1])}">${esc(p.fuente[0])}</a></p><p class="small">Prototipo de Marketing · 28 de diciembre de 2026. Información educativa: no es una recomendación.</p></section>
</main>
<script type="module">
import {activar} from '${assets}interaccion.mjs';
activar(${p.calcular.toString()});
// Cascada visual (la lista de arriba es la versión accesible): valor inicial, precio, tipo de cambio y valor final.
const pintar = () => {
  const v = [...document.querySelectorAll('[data-campo]')].map(x => Number(String(x.value).replace(',', '.')));
  const [i, f, t0, t1] = v; const c = document.getElementById('cascada');
  if (!(i > 0 && t0 > 0 && t1 > 0) || v.some(x => !Number.isFinite(x))) { c.replaceChildren(); return; }
  const filas = [['Valor inicial', i * t0, 'tot'], ['Precio', (f - i) * t0], ['Tipo de cambio', f * (t1 - t0)], ['Valor final', f * t1, 'tot']];
  const max = Math.max(...filas.map(r => Math.abs(r[1]))) || 1;
  c.replaceChildren(...filas.map(([n, x, k]) => { const d = document.createElement('div'); const s = document.createElement('span'); s.textContent = n; const b = document.createElement('i'); b.className = k || (x < 0 ? 'neg' : ''); b.style.width = (100 * Math.abs(x) / max) + '%'; d.append(s, b); return d; }));
};
document.addEventListener('input', pintar); pintar();
</script>
</body></html>
`;
  const destino = join(raiz, 'docs/marketing/prototipos', p.slug, 'index.html');
  mkdirSync(dirname(destino), {recursive: true});
  writeFileSync(destino, html);
  console.log('Prototipo escrito: ' + destino.slice(raiz.length + 1));
}
