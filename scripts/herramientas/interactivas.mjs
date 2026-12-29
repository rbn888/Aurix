// AUR-032 · Intervención 6 · Herramientas INTERACTIVAS: filas que se añaden y se quitan, fechas y revisión. Comparten
// diseño, navegación, sitemap, salida /ir/ y «Cómo se calcula» con el resto; su HTML inicial ya trae el ejemplo
// resuelto (se lee sin JavaScript) y lo calcula la MISMA función que usa el navegador.
import {herramienta as ficha} from './modelo.mjs';
import {reunir, notaDe} from '../../landing/herramientas/assets/brokeres.mjs';
import {calendario, sumarMeses, legible, textoDias, formato, DIVISAS} from '../../landing/herramientas/assets/vencimientos.mjs';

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
// Lo que el importador de la app acepta de verdad (app.js · «IMPORTAR DESDE EXCEL O CSV»), dicho sin prometer más.
function importarHtml() {
  return '<section class="panel" id="importar" aria-labelledby="importar-t"><h2 id="importar-t">Cómo importar un Excel o CSV en Aurix</h2>'+
    '<ol class="pasos-imp"><li>Descarga de cada bróker el informe de posiciones o de operaciones en CSV o Excel (.xlsx), hasta 8 MB.</li>'+
    // A16 · 16B — la ruta real de la app (index.html: #portfolioFab, fabAddAsset, #addImportLink y #settingsImportBtn); no existe un botón «Importar».
    '<li>En Aurix, pulsa «Añadir» → «Añadir activo» → «¿Tienes muchos? Impórtalos desde Excel o CSV», o ve a Ajustes → «Importar datos», y elige el archivo. Se lee en tu dispositivo: el archivo no se sube.</li>'+
    '<li>Aurix reconoce las columnas por su nombre, en español o en inglés: ISIN o símbolo, nombre, cantidad, precio de compra, moneda, fecha y compra o venta. Revisas la lista y solo se añade lo que confirmas.</li></ol>'+
    '<p>Archivo de ejemplo con datos ficticios: <a download href="/herramientas/descargas/ejemplo-importacion-aurix.csv">ejemplo-importacion-aurix.csv</a>. Para probar, usa este archivo, no tus extractos.</p>'+
    '<h3>Errores frecuentes</h3><ul><li>El .xls antiguo no se lee: guárdalo como .xlsx o .csv.</li>'+
    '<li>Un «precio de cierre» o «valor actual» no es un precio de compra y no se usa como tal.</li>'+
    '<li>Si una posición ya está en tu cartera, aparece sin marcar para no contarla dos veces.</li>'+
    '<li>La liquidez, el oro físico y los inmuebles se añaden a mano.</li></ul></section>';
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
<p class="small" data-sin-js>Activa JavaScript para añadir o quitar posiciones y recalcular.</p>
<details class="mas bk-revisar"><summary>Cómo revisar dos extractos</summary>
<p>Comprueba que ambos extractos sean de la misma fecha y correspondan a la misma clase. Si mantienes 12,50 unidades en una cuenta y 7,75 en otra, tienes 20,25. Si las has trasladado de una cuenta a otra, revisa que el saldo de origen ya refleje la salida.</p>
<p class="small">Método: se suman unidades del mismo identificador a una fecha de corte común. Límites: no convierte divisas, no suma importes y no detecta traspasos por sí sola.</p></details></div>
<div class="salida" aria-live="polite" aria-atomic="true"><p class="paso"><span>2</span>Posiciones reunidas</p>
<p class="small supuestos">Supuestos: saldos en unidades (no en dinero) de las dos cuentas a la misma fecha de corte. Se suman las unidades del mismo identificador; no se convierten divisas ni se suman importes, y no se elimina nada: cada coincidencia se marca para que decidas si son dos compras o la misma posición contada dos veces.</p>
<div class="res"><div data-res>${tablaHtml(r, nombres)}</div><p role="status"></p>
<a data-cta="resultado" class="micro" href="${esc(ctaUrl)}">Abrir mi cartera en Aurix <span aria-hidden="true">→</span></a>
<p class="small">Para importar después tus archivos, sigue los pasos de <a href="#importar">cómo importar un Excel o CSV</a>.</p>
<p class="small">Los datos se procesan en este dispositivo y no se envían a Aurix. No escribas números de cuenta.</p></div></div>
</section>`;
}

// ── AUR-035 · Vencimientos: cuándo recuperas tu dinero, por divisa ─────────────────────────────────────────────────
const HOY = '2026-12-18';
const DEPOSITOS = [
  {nombre:'Depósito a 180 días', capital:'4000', divisa:'PEN', vence:'2027-06-16'},
  {nombre:'Depósito a 30 días', capital:'2000', divisa:'PEN', vence:'2027-01-17'},
  {nombre:'Depósito a 90 días', capital:'3000', divisa:'PEN', vence:'2027-03-18'},
  {nombre:'Depósito en dólares', capital:'1500', divisa:'USD', vence:'2027-02-26'},
];
function filaVc(i, f, ocultar = true) {
  const opciones = DIVISAS.map(d => '<option'+(d===f.divisa?' selected':'')+'>'+d+'</option>').join('');
  return '<div class="vc-fila" data-fila-pos><input data-nombre autocomplete="off" aria-label="Nombre del depósito '+(i+1)+'" value="'+esc(f.nombre)+'" placeholder="Nombre">'+
    '<input data-capital inputmode="decimal" autocomplete="off" aria-label="Importe del depósito '+(i+1)+'" value="'+esc(f.capital)+'">'+
    '<select data-divisa aria-label="Divisa del depósito '+(i+1)+'">'+opciones+'</select>'+
    '<input data-vence type="date" aria-label="Fecha de vencimiento del depósito '+(i+1)+'" value="'+esc(f.vence)+'">'+
    '<button type="button" class="bk-quitar" data-quitar'+(ocultar?' hidden':'')+' aria-label="Quitar el depósito '+(i+1)+'">Quitar</button></div>';
}
function vencimientosHtml(ctaUrl) {
  const {grupos} = calendario({hoy: HOY, filas: DEPOSITOS});
  const pen = grupos.find(g => g.divisa === 'PEN');
  if (pen.filas.map(f => f.acumulado).join() !== '200000,500000,900000' || sumarMeses('2028-01-31', 1) !== '2028-02-29') throw Error('Ejemplo de vencimientos incoherente');
  const tablas = grupos.map(g => '<h3>En '+g.divisa+' · '+esc(formato(g.total, g.divisa))+' en total</h3><div class="scroll"><table><thead><tr>'+
    ['Vence el','Cuándo','Depósito','Importe','Disponible acumulado'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    g.filas.map(f=>'<tr>'+[legible(f.vence), textoDias(f.dias), f.nombre, formato(f.capital, g.divisa), formato(f.acumulado, g.divisa)].map((c,i)=>'<td data-label="'+['Vence el','Cuándo','Depósito','Importe','Disponible acumulado'][i]+'">'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>').join('')+
    '<p class="small">Cada divisa se acumula por separado: no se suman importes en monedas distintas.</p>';
  return `<section class="panel calc bk vc" id="vencimientos" aria-labelledby="calc-titulo">
<div class="calc-head"><h2 id="calc-titulo">Tu calendario de vencimientos</h2><p class="small">Ejemplo: tres depósitos en soles y uno en dólares, vistos el ${legible(HOY)}.</p></div>
<div class="datos"><p class="paso"><span>1</span>Tus depósitos</p>
<div class="control"><label for="vc-hoy">Fecha de referencia (hoy)</label><input type="date" id="vc-hoy" value="${HOY}"></div>
<div class="vc-cab" aria-hidden="true"><span>Nombre</span><span>Importe</span><span>Divisa</span><span>Vence el</span></div>
<div data-filas>${DEPOSITOS.map((f,i)=>filaVc(i,f)).join('')}</div>
<template data-fila>${filaVc(0,{nombre:'',capital:'',divisa:'EUR',vence:''})}</template>
<div class="actions bk-acciones"><button type="button" class="bk-mas" data-anadir hidden>Añadir depósito</button><button type="button" class="bk-vaciar" data-vaciar hidden>Vaciar todo</button><button type="button" class="bk-imprimir" data-imprimir hidden>Imprimir calendario</button></div>
<details class="vc-ayuda" data-ayuda><summary>¿No sabes la fecha exacta? Calcúlala con la apertura y el plazo en meses</summary>
<div class="fields"><div class="control"><label for="vc-apertura">Fecha de apertura</label><input type="date" id="vc-apertura" value="2028-01-31"></div><div class="control"><label for="vc-meses">Plazo en meses</label><input type="number" id="vc-meses" value="1" min="1" max="600" step="1"></div></div>
<p class="small" data-ayuda-res aria-live="polite">Vence el 29 feb 2028.</p>
<p class="small">Si el día de apertura no existe en el mes de vencimiento, vence el último día de ese mes (31 de enero + 1 mes = 28 de febrero, o 29 en año bisiesto). Confirma la fecha con tu entidad: algunas usan plazos en días.</p>
<button type="button" class="bk-vaciar" data-usar-fecha hidden>Usar esta fecha en un depósito</button></details>
<p class="small" data-sin-js>Activa JavaScript para añadir o quitar depósitos y recalcular.</p></div>
<div class="salida" aria-live="polite"><p class="paso"><span>2</span>Cuándo recuperas tu dinero</p>
<p class="small supuestos">Supuestos: el principal vence en la fecha indicada y no se renueva. No incluye intereses, impuestos, comisiones ni retiradas anticipadas. Los días se cuentan desde la fecha de referencia. Cada divisa se ordena y se acumula por separado.</p>
<div class="res"><div data-res>${tablas}</div><p role="status"></p>
<a data-cta="resultado" class="micro" href="${esc(ctaUrl)}">Revisar mi liquidez junto al resto de mi cartera <span aria-hidden="true">→</span></a>
<p class="small">Los datos se procesan en este dispositivo y no se envían a Aurix.</p></div></div>
</section>`;
}

export default [
  Object.assign(ficha(['I22'],'sumar-mismo-etf-dos-brokeres','Cómo sumar el mismo ETF en dos brókeres','Inversión',
    '¿Tienes el mismo ETF en dos cuentas? Suma sus unidades a una fecha común y revisa las coincidencias antes de reunir tus posiciones.',
    'Escribe, para cada bróker, el saldo en unidades de cada activo en la misma fecha de corte. Usa el mismo identificador en las dos cuentas, preferiblemente el ISIN: un símbolo puede corresponder a activos distintos según el mercado. Ejemplo: 12,5 unidades de un ETF en el bróker A y 7,75 del mismo ETF en el bróker B suman 20,25 unidades. Si los saldos son de fechas distintas, no se suman: una compra o una venta entre una fecha y otra cambiaría el resultado. La herramienta no suma importes ni convierte divisas, y no borra coincidencias: dos compras del mismo activo en cuentas distintas pueden ser legítimas. Después puedes ver el peso de esa posición en tu cartera con la calculadora de peso, o subir el Excel o el CSV de cada bróker a Aurix.',
    isin, [], null),
    {tipo: 'calculadoras', interactiva: {html: brokeresHtml, modulo: 'brokeres.mjs'}, relacionados: ['I21'],
     enlaces: [['/herramientas/calculadoras/peso-inversion-cartera/', 'Calcular el peso de esa posición en tu cartera'], ['#importar', 'Cómo importar un Excel o CSV en Aurix']],
     // Org. 10 · el enlace a «/#faq» acababa en la portada sin explicación: la explicación vive en la propia página.
     extra: importarHtml()}),
  Object.assign(ficha(['T12'],'calendario-vencimientos','Calendario de vencimientos de tus depósitos a plazo','Ahorro',
    'Ordena tus depósitos por fecha de vencimiento y mira cuánto tendrás disponible en cada momento, por divisa.',
    'Escribe el importe, la divisa y la fecha de vencimiento de cada depósito. La hoja los ordena por fecha, cuenta los días que faltan desde la fecha de referencia y acumula el principal que vence hasta cada fecha, por separado para cada divisa: nunca suma soles con dólares. Ejemplo, visto el 18 de diciembre de 2026: 2.000 soles vencen el 17 de enero de 2027 (faltan 30 días), 3.000 el 18 de marzo de 2027 y 4.000 el 16 de junio de 2027; el disponible acumulado en soles pasa de 2.000 a 5.000 y a 9.000. Si solo conoces la apertura y el plazo en meses, la ayuda calcula la fecha: si ese día no existe en el mes de vencimiento, vence el último día del mes (31 de enero de 2028 + 1 mes = 29 de febrero de 2028, año bisiesto). No calcula intereses, impuestos, comisiones, renovaciones ni retiradas anticipadas: para el interés de un depósito usa una calculadora de depósitos.',
    ['Banco de España · Simulador de depósitos','https://clientebancario.bde.es/pcb/es/menu-horizontal/podemosayudarte/simuladores/simulador_intereses_tae_deposito.html'], [], null),
    {tipo: 'plantillas', interactiva: {html: vencimientosHtml, modulo: 'vencimientos.mjs'}}),
];
