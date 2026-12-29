// AUR-034 · Intervención 6 · bloque 03. Dos herramientas de «Entender mi cartera» y «Organizar mi ahorro»:
// cierre mensual sin flujos externos y exposición indirecta a una empresa a través de fondos.
import {herramienta as ficha, dinero, tasa} from './modelo.mjs';
import {MESES, anual, euros} from '../../landing/herramientas/assets/cierre.mjs';
import {comparar, pct, resumen} from '../../landing/herramientas/assets/solapamiento.mjs';
import {escenario, filasHtml, frase} from '../../landing/herramientas/assets/impacto.mjs';

const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// Org. 10 · cierre de 12 meses en la misma página (web) y su Excel con el mismo ejemplo.
const EJ = {inicial: '8200', enero: {entradas: '400', retiradas: '100', final: '8620'}};
function cierreAnualHtml() {
  const r = anual(EJ.inicial, MESES.map((_, i) => i ? {entradas: '', retiradas: '', final: ''} : EJ.enero));
  if (euros(r.filas[0].sinFlujos) !== '120,00') throw Error('El ejemplo del cierre anual debe dar 120');
  const celda = (i, k, etiqueta, valor = '') => '<td data-label="'+etiqueta+'"><input inputmode="decimal" autocomplete="off" '+k+' aria-label="'+etiqueta+' de '+MESES[i].toLowerCase()+'" value="'+valor+'"></td>';
  const filas = MESES.map((mes, i) => {
    const f = r.filas[i], e = i ? {} : EJ.enero;
    return '<tr><th scope="row">'+mes+'</th><td data-label="Saldo inicial" data-ini>'+(f ? euros(f.inicial) : i === 1 ? euros(r.filas[0].final) : '—')+'</td>'+
      celda(i,'data-ent','Entradas externas',e.entradas)+celda(i,'data-ret','Retiradas externas',e.retiradas)+celda(i,'data-fin','Saldo final',e.final)+
      '<td data-label="Variación sin flujos" data-var'+(f && f.sinFlujos > 0 ? ' class="pos"' : '')+'>'+(f ? euros(f.sinFlujos) : '—')+'</td></tr>';
  }).join('');
  return '<section class="panel" id="cierre-anual" aria-labelledby="ca-t"><h2 id="ca-t">Tu año, mes a mes</h2>'+
    '<p>Encadena los doce cierres: el saldo inicial de cada mes es el saldo final del anterior. Ejemplo: 8.200 al empezar enero, 400 de entradas, 100 de retiradas y 8.620 al acabar. El saldo sube 420, el flujo neto es 300 y la variación sin flujos, 120.</p>'+
    '<div class="control ca-ini"><label for="ca-inicial">Saldo al empezar enero</label><div class="inp"><input id="ca-inicial" inputmode="decimal" autocomplete="off" value="'+EJ.inicial+'"></div></div>'+
    '<div class="scroll ca"><table><thead><tr><th scope="col">Mes</th><th scope="col">Saldo inicial</th><th scope="col">Entradas externas</th><th scope="col">Retiradas externas</th><th scope="col">Saldo final</th><th scope="col">Variación sin flujos</th></tr></thead><tbody>'+filas+'</tbody></table></div>'+
    '<button type="button" class="bk-vaciar ca-mas" data-todos hidden>Ver los 12 meses</button>'+
    '<p class="ca-total" data-totales aria-live="polite">1 mes cerrado: el saldo cambió 420,00, entraron o salieron 300,00 en neto y la variación sin flujos suma 120,00.</p><p role="status" class="small"></p>'+
    '<p class="small">Solo cuentan como entradas o retiradas el dinero que entra o sale de tu patrimonio; un traspaso entre tus propias cuentas no se anota. Es una variación en dinero, no una rentabilidad porcentual. Los datos se quedan en este dispositivo.</p>'+
    '<div class="actions"><a class="action" download href="/herramientas/descargas/cierre-mensual-cartera.xlsx">Descargar Excel de 12 meses</a><a download href="/herramientas/descargas/cierre-mensual-cartera.csv">Descargar CSV</a></div></section>';
}

// Org. 10 · Solapamiento entre fondos por peso (dos listas completas de la misma fecha).
const SOL = {fecha: '2026-11-28', a: 'ALFA 40\nBETA 35\nGAMMA 25', b: 'ALFA 15\nBETA 30\nDELTA 55'};
function solapamientoHtml() {
  const r = comparar({a: SOL.a, b: SOL.b, fechaA: SOL.fecha, fechaB: SOL.fecha});
  if (pct(r.total) !== '45,00\u00a0%') throw Error('El ejemplo del solapamiento debe dar 45 %');
  const lado = (k, nombre, texto) => '<div class="sol-col"><div class="control"><label for="sol-'+k+'">Fondo '+nombre+'</label>'+
    '<textarea id="sol-'+k+'" rows="7" spellcheck="false" autocomplete="off" aria-describedby="sol-ayuda">'+esc(texto)+'</textarea></div>'+
    '<div class="control"><label for="sol-f'+k+'">Fecha del fondo '+nombre+'</label><input type="date" id="sol-f'+k+'" value="'+SOL.fecha+'"></div></div>';
  const tabla = '<div class="scroll"><table><thead><tr><th scope="col">Identificador</th><th scope="col">Peso en A</th><th scope="col">Peso en B</th><th scope="col">Coincide</th></tr></thead><tbody>'+
    r.comunes.map(c => '<tr><td data-label="Identificador">'+c.id+'</td><td data-label="Peso en A">'+pct(c.a)+'</td><td data-label="Peso en B">'+pct(c.b)+'</td><td data-label="Coincide">'+pct(c.min)+'</td></tr>').join('')+'</tbody></table></div>';
  return `<section class="panel calc bk sol" id="solapamiento" aria-labelledby="calc-titulo">
<div class="calc-head"><h2 id="calc-titulo">Compara dos fondos</h2><p class="small" id="sol-ayuda">Pega dos columnas por fondo: identificador (ISIN o símbolo) y peso en %. Una línea por posición, la lista completa y de la misma fecha en los dos. Admite coma decimal y hasta 4 decimales.</p></div>
<div class="datos"><p class="paso"><span>1</span>Las dos composiciones</p>
<div class="sol-cols">${lado('a', 'A', SOL.a)}${lado('b', 'B', SOL.b)}</div>
<div class="actions bk-acciones"><button type="button" class="bk-vaciar" data-ejemplo hidden>Restaurar ejemplo</button><button type="button" class="bk-vaciar" data-vaciar hidden>Vaciar las dos listas</button></div>
<p class="small" data-sin-js>Activa JavaScript para comparar tus propias listas.</p>
<p class="sol-ejemplo">¿No tienes las listas a mano? <a download href="/herramientas/descargas/solapamiento-fondos-ejemplo.xlsx">Descarga el ejemplo</a> y comprueba por qué coinciden 45 de cada 100 €.</p>
<p class="small">El Excel trae los dos fondos ficticios del ejemplo, con el identificador como texto y un total que se comprueba solo. Si pegas los tuyos, usa listas completas de la misma fecha.</p></div>
<div class="salida" aria-live="polite" aria-atomic="true"><p class="paso"><span>2</span>Cuánto coinciden</p>
<p class="small supuestos">Supuestos: composiciones completas, de posiciones largas, de la misma fecha y con el mismo identificador en los dos fondos. Se suma el menor de los dos pesos de cada posición común. No mide correlación ni riesgo, y no detecta empresas relacionadas ni fondos dentro de fondos.</p>
<div class="veredicto neutro sol-dato"><span class="v-pre">Peso compartido</span><strong class="v-titulo" data-cifra>${pct(r.total)}</strong><span class="sol-barra" aria-hidden="true"><i data-barra style="width:${r.total / 10000}%"></i></span><span class="v-detalle" data-frase>${esc(resumen(r))}</span></div>
<div class="res"><div data-res>${tabla}</div><p role="status"></p>
<p class="small">Las listas se procesan en este dispositivo y no se envían a Aurix ni a ningún servicio de analítica.</p></div></div>
</section>`;
}

const reparto = ['Investor.gov · Asignación y diversificación','https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset'];
const fondos = ['Investor.gov · Fondos cotizados (ETF)','https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4'];
const fecha = (nombre, ejemplo) => [nombre, ejemplo, '2000-01-01', '2100-12-31', 'fecha'];

// A14 · bajo el resultado de la exposición indirecta: el mismo ejemplo con un cambio de la empresa. El bloque solo se
// muestra con JavaScript (sin él, la continuación a «peso-inversion-cartera» hace la misma pregunta con una inversión).
function impactoHtml(ctaUrl) {
  const e = escenario(20000, 500, 8000, 5, 6000, 3, -20);
  if (Math.round(e.impacto * 100) !== -21600 || Math.round(e.final * 100) !== 1978400) throw Error('El ejemplo del simulador debe dar −216 y 19.784');
  const boton = r => '<button type="button" class="imp-b" data-r="'+r+'" aria-pressed="'+(r === '-20')+'">'+(r[0] === '-' ? '−'+r.slice(1) : '+'+r)+'\u00a0%</button>';
  return '<section class="panel imp" id="impacto" aria-labelledby="imp-t" hidden><h2 id="imp-t">¿Qué pasaría si esta empresa subiera o bajara?</h2>'+
    '<p class="small">Usa los datos de la calculadora de arriba. Elige un cambio o escribe el tuyo.</p>'+
    '<form class="imp-form" novalidate><div class="imp-bs" role="group" aria-label="Cambios rápidos">'+['-20','-10','10'].map(boton).join('')+'</div>'+
    '<div class="control imp-c"><label for="imp-r">Otro cambio de la empresa (%)</label><div class="imp-fila"><div class="inp"><input id="imp-r" type="text" autocomplete="off" spellcheck="false" value="-20" aria-describedby="imp-ayuda imp-error"><span class="u">%</span></div><button type="submit" class="imp-ok">Calcular</button></div></div>'+
    '<p class="small imp-ayuda" id="imp-ayuda">Con signo menos si baja (−15) y con coma o punto para los decimales (5,5). De −100\u00a0% a 1.000\u00a0%.</p></form>'+
    '<p class="imp-error" id="imp-error" data-imp-error></p>'+
    '<div class="res" data-imp-res><p class="imp-frase" data-imp-frase>'+esc(frase(e))+'</p><dl>'+filasHtml(e)+'</dl></div>'+
    '<p class="imp-sr" role="status" data-imp-aviso></p>'+
    '<p class="small supuestos">Solo cambia esta empresa. El resto de inversiones y los tipos de cambio se mantienen constantes. Es una simulación. Los pesos se introducen a mano, corresponden a la misma fecha y se refieren a fondos sin apalancamiento ni derivados.</p>'+
    '<p class="imp-ir"><a data-cta="simulador" class="micro" href="'+esc(ctaUrl)+'">Ver el reparto de mi cartera en Aurix <span aria-hidden="true">→</span></a></p>'+
    '<p class="small">En Aurix podrás añadir tus posiciones. Los datos de este ejemplo se quedan aquí.</p></section>'+
    '<noscript><section class="panel"><p class="small">Para ver cuánto cambiaría tu cartera si una inversión sube o baja, sin JavaScript: <a href="/herramientas/calculadoras/peso-inversion-cartera/">peso de una inversión en tu cartera</a>.</p></section></noscript>';
}

export default [
  Object.assign(ficha(['T11'],'cierre-mensual-cartera','Cierre mensual de tu cartera: aportaciones y cambio de valor','Patrimonio',
    'Separa lo que aportaste o retiraste en el mes del cambio de valor de tu cartera, con el mismo perímetro y las mismas fechas.',
    'Cambio total del saldo = valor al acabar el mes − valor al empezar. Dinero que entró o salió = aportaciones desde fuera − retiradas hacia fuera. Cambio sin contar aportaciones ni retiradas = cambio total − dinero que entró o salió. Ejemplo principal: 8.200 € al empezar, 400 € aportados, 100 € retirados y 8.620 € al acabar: el saldo sube 420 €, el dinero neto que entró es 300 € y el cambio sin flujos, 120 €. Otros casos: con 10.000 € al empezar, 500 € aportados y 10.500 € al acabar, el cambio sin flujos es 0 (el mercado no se movió); con 800 € retirados y 9.300 € al acabar, es +100 €; con 500 € aportados y 9.800 € al acabar, es −700 € (pérdida). Quedan FUERA, porque no son dinero que entra o sale de tu patrimonio: los traspasos entre tus propias cuentas (no los anotes en ninguno de los dos campos). Quedan DENTRO del cambio de valor: precios, dividendos y cupones que se quedan en la cartera, comisiones e impuestos cobrados dentro. No es una tasa de rentabilidad ni ajusta por las fechas en que entró o salió cada importe.',
    reparto,[dinero('Valor de la cartera al empezar el mes',8200),dinero('Aportaciones desde fuera en el mes',400),dinero('Retiradas hacia fuera en el mes',100),dinero('Valor de la cartera al acabar el mes',8620)],
    (inicio,aportado,retirado,fin)=>{
      const neto = aportado-retirado, cambio = fin-inicio;
      return [['Cambio sin contar aportaciones ni retiradas',cambio-neto,'dinero'],['Cambio total del saldo',cambio,'dinero'],['Dinero que entró o salió (neto)',neto,'dinero']];
    }),
    {tipo:'plantillas', extra: cierreAnualHtml(), modulos: ['cierre.mjs']}),
  Object.assign(ficha(['I23'],'exposicion-indirecta','Exposición a una empresa a través de tus fondos','Inversión',
    'Suma lo que tienes en una empresa de forma directa y lo que tienes a través de tus fondos, con los pesos que publica cada fondo en una misma fecha.',
    'Exposición a través de un fondo = lo que tienes en el fondo × peso de la empresa en ese fondo ÷ 100. Exposición conjunta = posición directa + exposición a través de los fondos. Porcentaje de tu cartera = exposición conjunta ÷ valor total de la cartera. Los pesos los escribes tú, copiados de la ficha o la cartera publicada de cada fondo, y deben ser de la misma fecha (la composición cambia). Ejemplo: 500 € directos, 8.000 € en un fondo donde la empresa pesa el 5 % y 6.000 € en otro donde pesa el 3 %: 500 + 400 + 180 = 1.080 €, el 5,4 % de una cartera de 20.000 €. La herramienta no descarga ni detecta la composición de ningún fondo, y excluye derivados, apalancamiento y fondos dentro de fondos.',
    fondos,[dinero('Valor total de tu cartera',20000,0.01),dinero('Posición directa en la empresa',500),dinero('Inversión en el fondo A',8000),tasa('Peso de la empresa en el fondo A (%)',5),dinero('Inversión en el fondo B',6000),tasa('Peso de la empresa en el fondo B (%)',3),fecha('Fecha de los pesos publicados','2026-11-30')],
    (total,directa,a,pa,b,pb,dia)=>{
      if (!Number.isFinite(dia)) throw new Error('Indica la fecha de los pesos publicados por los fondos.');
      if (Math.round((directa+a+b)*100) > Math.round(total*100)) throw new Error('La posición directa y los dos fondos no pueden sumar más que el valor total de tu cartera, que ya los incluye.');
      const indirecta = a*pa/100 + b*pb/100;
      return [['Exposición conjunta (% de tu cartera)',100*(directa+indirecta)/total,'%'],['Posición directa',directa,'dinero'],['A través de los fondos (indirecta)',indirecta,'dinero'],['Exposición conjunta',directa+indirecta,'dinero']];
    }), {relacionados: ['I24'], tras: impactoHtml, modulos: ['impacto.mjs']}),
  Object.assign(ficha(['I24'],'solapamiento-fondos','Solapamiento entre dos fondos o ETF por peso','Inversión',
    '¿Cuánto se parecen tus dos fondos? Pega sus composiciones completas y mira qué parte de cada 100 € está en las mismas posiciones.',
    'Para cada identificador que aparece en los dos fondos se toma el menor de sus dos pesos y se suman esos mínimos: es la parte de cada 100 € que coincide en los dos. Ejemplo ficticio: el fondo A tiene ALFA 40 %, BETA 35 % y GAMMA 25 %; el fondo B, ALFA 15 %, BETA 30 % y DELTA 55 %. ALFA aporta 15 puntos y BETA 30: coinciden 45 de cada 100 €. Usa composiciones completas de la misma fecha, con el mismo identificador en los dos fondos (mejor el ISIN de cada posición: un símbolo puede corresponder a valores distintos según el mercado). Los pesos publicados suelen venir redondeados; se admite la pequeña diferencia de ese redondeo y se muestra la suma real, sin repartirla. Se rechazan listas parciales, filas como «Otros», pesos negativos y sumas por encima del 100 %. Solo posiciones largas: no detecta empresas relacionadas, coberturas ni la composición de fondos dentro de fondos, y no mide correlación ni riesgo.',
    fondos, [], null),
    {tipo: 'calculadoras', interactiva: {html: solapamientoHtml, modulo: 'solapamiento.mjs'}, relacionados: ['I23', 'G19']}),
];
