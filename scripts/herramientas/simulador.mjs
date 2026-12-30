// A22 · HTML del simulador de interés compuesto (/herramientas/calculadoras/interes-compuesto/). El ejemplo inicial es el
// mismo que ya estaba publicado (5.000 + 150 al mes, 4 % efectivo, 10 años) y lo resuelve la MISMA función que usa el
// navegador, así que se lee sin JavaScript.
import {proyectar, filasDe, detalleDe, anualDe, plazoTexto, dinero, graficoDe, otraTexto, MODOS, PIDE} from '../../landing/herramientas/assets/simulador.mjs';

const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const MONEDAS = ['EUR','MXN','COP','CLP','ARS','PEN','USD'];
export const EJEMPLO = {modo: 'saldo', capital: 5000, aporte: 150, tasa: 4, tipo: 'efectiva', meses: 120, meta: 30000, moneda: 'EUR', momento: 'final'};

const ayuda = (texto, que) => '<details class="help"><summary aria-label="Qué significa: '+esc(texto)+'"><span aria-hidden="true">?</span></summary><p>'+esc(que)+'</p></details>';
function numero(k, id, texto, valor, {min = 0, max = 1e10, step = '0.01', u = '', que = '', label = ''} = {}) {
  const oculto = !PIDE.saldo.includes(k) ? ' hidden' : '';
  return '<div class="control" data-campo-de="'+k+'"'+oculto+'><div class="lab"><label for="'+id+'">'+(label || esc(texto))+'</label>'+(que ? ayuda(texto, que) : '')+'</div>'+
    '<div class="inp"><input data-k="'+k+'" id="'+id+'" type="number" value="'+valor+'" min="'+min+'" max="'+max+'" step="'+step+'" required>'+(u ? '<span class="u">'+u+'</span>' : '')+'</div></div>';
}
function tablaAnual(r) {
  const cab = ['Año', 'Aportado', 'Saldo', 'Interés acumulado'];
  return '<table><thead><tr>'+cab.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    anualDe(r).map(x=>'<tr>'+[x.mes % 12 ? plazoTexto(x.mes) : String(x.mes / 12), dinero(x.neto, r.moneda), dinero(x.saldo, r.moneda), dinero(x.interes, r.moneda)].map((v,i)=>'<td data-label="'+cab[i]+'">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}

function graficoHtml(r) {
  const g = graficoDe(r);
  return '<svg class="sim-barras" viewBox="0 0 '+g.ancho+' 100" preserveAspectRatio="none" aria-hidden="true">'+g.barras.map(b=>'<rect x="'+b.x+'" width="7" y="'+b.y+'" height="'+b.alto+'" class="'+b.clase+'"></rect>').join('')+'</svg>'+
    '<div class="sim-ejes" aria-hidden="true" style="--n:'+g.etiquetas.length+'">'+g.etiquetas.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div><p class="sim-eje-t small" aria-hidden="true">Años</p>';
}

export function simuladorHtml(ctaUrl) {
  const r = proyectar(EJEMPLO), filas = filasDe(r);
  if (filas[0][1].replace(/\s/g, ' ') !== '29.405,61 EUR') throw Error('El ejemplo del simulador debe dar 29.405,61 EUR');
  const modos = Object.entries(MODOS).map(([v, t]) => '<option value="'+v+'"'+(v === EJEMPLO.modo ? ' selected' : '')+'>'+esc(t)+'</option>').join('');
  return `<section class="panel calc sim" id="simulador" data-moneda="EUR" aria-labelledby="calc-titulo">
<div class="calc-head"><h2 id="calc-titulo">Haz tus cuentas</h2><p class="small">Cambia los datos del ejemplo o elige otra pregunta: cuánto aportar, cuánto tiempo, qué tasa o cuánto retirar.</p></div>
<div class="datos"><p class="paso"><span>1</span>Tus datos</p>
<fieldset disabled aria-labelledby="calc-titulo"><div class="fields">
<div class="control sim-modo"><label for="sim-modo">Qué quieres calcular</label><select data-k="modo" id="sim-modo">${modos}</select></div>
${numero('meta', 'sim-meta', 'Meta que quieres alcanzar', EJEMPLO.meta, {label: '<span data-meta-label>Meta que quieres alcanzar</span>', que: 'El importe que quieres tener al final. Si calculas una retirada, el saldo que quieres conservar (0 si no quieres conservar nada).'})}
${numero('capital', 'sim-capital', 'Capital inicial', EJEMPLO.capital, {que: 'La cantidad con la que empiezas.'})}
${numero('aporte', 'sim-aporte', 'Aportación mensual', EJEMPLO.aporte, {que: 'Lo que añades cada mes. Elige abajo si lo aportas al principio o al final del mes.'})}
${numero('tasa', 'sim-tasa', 'Tasa anual', EJEMPLO.tasa, {min: -95, max: 100, u: '%', que: 'Lo que esperas que crezca tu dinero cada año. Es un supuesto: prueba con varios valores.'})}
${numero('anos', 'sim-anos', 'Años', EJEMPLO.meses / 12, {min: 1, max: 100, step: '1', que: 'Cuántos años vas a mantener el dinero.'})}
<div class="control" data-campo-de="tasa"><label for="sim-tipo">Tipo de tasa</label><select data-k="tipo" id="sim-tipo"><option value="efectiva" selected>Efectiva anual</option><option value="nominal">Nominal anual, capitalización mensual</option></select><p class="small sim-nota" data-tipo-nota>Tasa efectiva: lo que crece el dinero en un año completo.</p></div>
<div class="control"><label for="sim-momento">Cuándo aportas o retiras</label><select data-k="momento" id="sim-momento"><option value="final" selected>Al final de cada mes</option><option value="inicio">Al principio de cada mes</option></select></div>
<div class="control"><label for="sim-moneda">Moneda de los importes</label><select data-k="moneda" id="sim-moneda">${MONEDAS.map(m=>'<option>'+m+'</option>').join('')}</select></div>
</div></fieldset></div>
<div class="salida" aria-live="polite" aria-atomic="true"><p class="paso"><span>2</span>Tu resultado</p>
<div class="veredicto neutro" data-veredicto><span class="v-pre">${esc(filas[0][0])}</span><strong class="v-titulo">${esc(filas[0][1])}</strong><span class="v-detalle">${esc(detalleDe(r))}</span></div>
<div class="res"><dl data-filas-res>${filas.slice(1).map(([dt, dd])=>'<div><dt>'+esc(dt)+'</dt><dd>'+esc(dd)+'</dd></div>').join('')}</dl><p class="small sim-otra" data-otra>${esc(otraTexto(r))}</p><p role="status" data-estado></p><a data-cta="resultado" class="micro" href="${esc(ctaUrl)}">Ver cómo encaja en mi patrimonio <span aria-hidden="true">→</span></a></div></div>
<div class="sim-extras" data-extras>
<figure class="sim-fig"><div data-grafico>${graficoHtml(r)}</div><figcaption class="small"><span class="sim-ley sim-ley-a" aria-hidden="true"></span>Aportado <span class="sim-ley sim-ley-i" aria-hidden="true"></span>Interés acumulado, al final de cada año. Proyección con una tasa constante: no es la evolución de un precio. Las cifras están en la tabla.</figcaption></figure>
<details class="mas sim-anual" data-plegable-movil open><summary>Saldo al final de cada año</summary><div class="scroll" data-anual>${tablaAnual(r)}</div></details>
<details class="mas" data-mensual><summary>Ver el saldo de cada mes</summary><div data-tabla-mensual></div></details>
<section class="sim-cmp" aria-labelledby="sim-cmp-t"><h3 id="sim-cmp-t">Compara dos escenarios</h3>
<p class="small" data-cmp-intro>Fija este escenario y cambia un dato, como la aportación, la tasa o el plazo: verás la diferencia y los supuestos de los dos, uno al lado del otro.</p>
<button type="button" class="sim-btn sim-btn-p" data-fijar hidden>Fijar este escenario</button>
<div data-comparacion hidden aria-live="polite"></div></section>
<div class="sim-acciones"><button type="button" class="sim-btn" data-csv hidden>Descargar CSV</button><button type="button" class="sim-btn" data-imprimir hidden>Imprimir</button></div>
<p class="small sim-sup">Supuestos: tasa constante, aportación o retirada al final o al principio de cada mes según elijas, sin impuestos, comisiones ni inflación. Los datos se procesan en este dispositivo y no se envían a Aurix ni se guardan en la dirección.</p>
<p class="small" data-sin-js>Activa JavaScript para cambiar la pregunta, ver cada mes, comparar o descargar.</p>
</div>
<noscript>El resultado corresponde a los datos del ejemplo. Activa JavaScript para modificarlos.</noscript></section>`;
}
