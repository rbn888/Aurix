// AUR-032 · Intervención 6 · Herramientas INTERACTIVAS: filas que se añaden y se quitan, fechas y revisión. Comparten
// diseño, navegación, sitemap, salida /ir/ y «Cómo se calcula» con el resto; su HTML inicial ya trae el ejemplo
// resuelto (se lee sin JavaScript) y lo calcula la MISMA función que usa el navegador.
import {herramienta as ficha} from './modelo.mjs';
import {reunir, notaDe} from '../../landing/herramientas/assets/brokeres.mjs';

const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const isin = ['ANNA · Identificadores ISIN','https://anna-web.org/identifiers/'];

// ── Bróker: reunir el mismo activo de dos cuentas ───────────────────────────────────────────────────────────────────
const CORTE = '2026-12-18';
const EJEMPLO = {corte: CORTE, brokers: [
  {nombre: 'A', fecha: CORTE, filas: [['ETF-1', '12,5']]},
  {nombre: 'B', fecha: CORTE, filas: [['ETF-1', '7,75']]},
]};
function filaHtml(b, i, [activo, unidades], conQuitar = true) {
  return '<div class="bk-fila" data-fila-pos><input data-activo autocomplete="off" spellcheck="false" aria-label="Activo '+(i+1)+' del bróker '+b+'" value="'+esc(activo)+'">'+
    '<input data-unidades inputmode="decimal" autocomplete="off" aria-label="Unidades del activo '+(i+1)+' del bróker '+b+'" value="'+esc(unidades)+'">'+
    (conQuitar ? '<button type="button" class="bk-quitar" data-quitar hidden aria-label="Quitar la posición '+(i+1)+' del bróker '+b+'">Quitar</button>' : '')+'</div>';
}
function tablaHtml(r, nombres) {
  const cab = ['Activo', ...nombres.map(n => 'Bróker '+n), 'Unidades totales'];
  return '<div class="scroll"><table><thead><tr>'+cab.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
    r.filas.map(f=>'<tr>'+[f.id, ...nombres.map(n=>f.porBroker[n]||'—'), f.total].map((c,i)=>'<td data-label="'+esc(cab[i])+'">'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
    '<ul class="bk-notas">'+r.filas.map(f=>'<li><strong>'+esc(f.id)+'</strong> · '+esc(notaDe(f))+'</li>').join('')+'</ul>';
}
function brokeresHtml(ctaUrl) {
  const r = reunir(EJEMPLO), nombres = EJEMPLO.brokers.map(b => b.nombre);
  if (r.filas[0]?.total !== '20,25') throw Error('El ejemplo del bróker debe sumar 20,25 unidades');
  const fieldsets = EJEMPLO.brokers.map(b => '<fieldset data-broker="'+b.nombre+'"><legend>Bróker '+b.nombre+'</legend>'+
    '<div class="control"><label for="bk-fecha-'+b.nombre+'">Fecha del saldo</label><input type="date" id="bk-fecha-'+b.nombre+'" data-fecha value="'+b.fecha+'"></div>'+
    '<div class="bk-cab" aria-hidden="true"><span>Activo (ISIN o símbolo)</span><span>Unidades</span></div>'+
    '<div data-filas>'+b.filas.map((f,i)=>filaHtml(b.nombre,i,f)).join('')+'</div>'+
    '<button type="button" class="bk-mas" data-anadir hidden>Añadir posición al bróker '+b.nombre+'</button></fieldset>').join('');
  return `<section class="panel calc bk" id="brokeres" aria-labelledby="calc-titulo">
<div class="calc-head"><h2 id="calc-titulo">Reúne tus saldos</h2><p class="small">Ejemplo: el mismo ETF en dos cuentas, con 12,5 y 7,75 unidades a la misma fecha.</p></div>
<div class="datos"><p class="paso"><span>1</span>Tus saldos</p>
<div class="control"><label for="bk-corte">Fecha de corte común</label><input type="date" id="bk-corte" value="${CORTE}"></div>
${fieldsets}
<template data-fila>${filaHtml('', 0, ['', ''])}</template>
<div class="actions bk-acciones"><button type="button" class="bk-vaciar" data-vaciar hidden>Vaciar todo</button><button type="button" class="bk-imprimir" data-imprimir hidden>Imprimir resumen</button></div>
<p class="small" data-sin-js>Activa JavaScript para añadir o quitar posiciones y recalcular.</p></div>
<div class="salida" aria-live="polite" aria-atomic="true"><p class="paso"><span>2</span>Posiciones reunidas</p>
<p class="small supuestos">Supuestos: saldos en unidades (no en dinero) de las dos cuentas a la misma fecha de corte. Se suman las unidades del mismo identificador; no se convierten divisas ni se suman importes, y no se elimina nada: cada coincidencia se marca para que decidas si son dos compras o la misma posición contada dos veces.</p>
<div class="res"><div data-res>${tablaHtml(r, nombres)}</div><p role="status"></p>
<a data-cta="resultado" class="micro" href="${esc(ctaUrl)}">Cómo importar mis posiciones <span aria-hidden="true">→</span></a>
<p class="small">Los datos se procesan en este dispositivo y no se envían a Aurix. No escribas números de cuenta.</p></div></div>
</section>`;
}

export default [
  Object.assign(ficha(['I22'],'sumar-mismo-etf-dos-brokeres','Cómo sumar el mismo ETF en dos brókeres','Inversión',
    '¿Tienes el mismo ETF en dos cuentas? Suma sus unidades a una fecha común y revisa las coincidencias antes de reunir tus posiciones.',
    'Escribe, para cada bróker, el saldo en unidades de cada activo en la misma fecha de corte. Usa el mismo identificador en las dos cuentas, preferiblemente el ISIN: un símbolo puede corresponder a activos distintos según el mercado. Ejemplo: 12,5 unidades de un ETF en el bróker A y 7,75 del mismo ETF en el bróker B suman 20,25 unidades. Si los saldos son de fechas distintas, no se suman: una compra o una venta entre una fecha y otra cambiaría el resultado. La herramienta no suma importes ni convierte divisas, y no borra coincidencias: dos compras del mismo activo en cuentas distintas pueden ser legítimas. Después puedes ver el peso de esa posición en tu cartera con la calculadora de peso, o subir el Excel o el CSV de cada bróker a Aurix.',
    isin, [], null),
    {tipo: 'calculadoras', interactiva: {html: brokeresHtml, modulo: 'brokeres.mjs'}, relacionados: ['I21'],
     enlaces: [['/herramientas/calculadoras/peso-inversion-cartera/', 'Calcular el peso de esa posición en tu cartera'], ['/#faq', 'Cómo funciona la importación de un Excel o CSV en Aurix']]}),
];
