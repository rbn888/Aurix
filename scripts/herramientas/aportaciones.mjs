// 01-01-2027 · Dirección · «¿Qué rentabilidad has obtenido con tus aportaciones?». Rentabilidad personal anual
// ponderada por el dinero (TIR.NO.PER) a partir del valor al empezar, los movimientos fechados y el valor al acabar.
// calcular() viaja tal cual a la página: solo usa «h» (tabla.mjs) y tasaFechada/leerImporte, que la página importa de
// assets/flujos.mjs con el mismo nombre. Distinta de rentabilidad-anualizada (CAGR sin movimientos), del cierre
// mensual (importe del cambio sin flujos) y de interes-compuesto (proyección futura).
import {tasaFechada, leerImporte} from '../../landing/herramientas/assets/flujos.mjs';

function rentabilidadAportaciones(filas, x, h) {
  const fallo = (m, donde) => Object.assign(new Error(m), donde);
  const dia = (iso, donde, campo) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) throw fallo('Escribe ' + donde + '.', campo);
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw fallo('Revisa ' + donde + ': ese día no existe.', campo);
    if (+m[1] < 1900 || +m[1] > 2100) throw fallo('Revisa ' + donde + ': usa un año entre 1900 y 2100.', campo);
    return t / 864e5;
  };
  const importe = (texto, donde, campo, obligatorio) => {
    let n;
    try { n = leerImporte(texto, donde); } catch (e) { throw fallo(e.message, campo); }
    if (n === null && obligatorio) throw fallo('Escribe ' + donde + ' (0 si no había nada).', campo);
    return n;
  };
  const d0 = dia(x.desde, 'la fecha en que empiezas', {extra: 'desde'});
  const v0 = importe(x.inicial, 'el valor al empezar', {extra: 'inicial'}, true);
  const d1 = dia(x.hasta, 'la fecha en que acabas', {extra: 'hasta'});
  if (d1 <= d0) throw fallo('La fecha en que acabas tiene que ser posterior a la fecha en que empiezas.', {extra: 'hasta'});
  if (d1 - d0 > 36525) throw fallo('Revisa las fechas: el periodo admite hasta 100 años.', {extra: 'hasta'});
  const v1 = importe(x.final, 'el valor al acabar', {extra: 'final'}, true);
  const movs = [];
  filas.forEach((f, i) => {
    const vacia = !String(f.fecha || '').trim() && !String(f.importe || '').trim();
    if (vacia) return;
    const donde = ' del movimiento ' + (i + 1);
    const d = dia(f.fecha, 'la fecha' + donde, {fila: i, k: 'fecha'});
    if (d < d0 || d > d1) throw fallo('La fecha' + donde + ' tiene que estar entre la fecha en que empiezas y la fecha en que acabas.', {fila: i, k: 'fecha'});
    const v = importe(f.importe, 'el importe' + donde, {fila: i, k: 'importe'}, false);
    if (v === null || v === 0) throw fallo('Escribe el importe' + donde + ' o quítalo.', {fila: i, k: 'importe'});
    movs.push({iso: f.fecha, d, v, sale: f.tipo === 'Retirada'});
  });
  const entra = movs.filter(m => !m.sale).reduce((s, m) => s + m.v, 0), sale = movs.filter(m => m.sale).reduce((s, m) => s + m.v, 0);
  // En céntimos: un cambio de 0 € es exactamente 0 y su signo no depende de restos de coma flotante (revisión R1 01-01).
  const c = n => Math.round(n * 100), cambio = (c(v1) - c(v0) - movs.reduce((s, m) => s + (m.sale ? -c(m.v) : c(m.v)), 0)) / 100;
  const iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const periodo = h.fecha(x.desde) + ' – ' + h.fecha(x.hasta);
  const datos = [['Cambio en euros (final − inicial − aportaciones + retiradas)', h.dineroSigno(cambio)], ['Valor al empezar', h.dinero(v0)],
    ['Aportaciones', h.dinero(entra)], ['Retiradas', h.dinero(sale)], ['Valor al acabar', h.dinero(v1)], ['Periodo', periodo + ' (' + h.entero(d1 - d0) + ' días)']];
  const lineas = [[x.desde, 'Valor al empezar', v0, 0], ...movs.map(m => [m.iso, m.sale ? 'Retirada' : 'Aportación', m.v, 1]), [x.hasta, 'Valor al acabar', v1, 2]]
    .sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[3] - b[3]);
  const tabla = {cab: ['Fecha', 'Movimiento', 'Importe'], filas: lineas.map(([f, t, v]) => [h.fecha(f), t, h.dinero(v)])};
  const ganancia = cambio === 0 ? 'Ni ganaste ni perdiste, descontando lo que aportaste y retiraste.' : (cambio > 0 ? 'Ganaste ' : 'Perdiste ') + h.dinero(Math.abs(cambio)) + ' descontando lo que aportaste y retiraste.';
  const sinTasa = (pre, detalle, nota) => ({pre, titulo: h.dineroSigno(cambio), detalle, datos, tabla, notas: [nota], medible: true});
  if (v0 === 0 && entra === 0) throw fallo('Sin valor al empezar ni aportaciones no hay dinero sobre el que medir la rentabilidad. Escribe el valor al empezar o una aportación.', {extra: 'inicial'});
  if (v1 === 0 && sale === 0)
    return sinTasa('Pérdida total', 'El valor al acabar es 0 y no retiraste nada: perdiste el 100 % de lo que tenías y aportaste.', 'Con una pérdida total no hay una tasa anual que calcular: la rentabilidad personal es del −100 %.');
  const flujos = [[iso(d0), -v0], ...movs.map(m => [m.iso, m.sale ? m.v : -m.v]), [iso(d1), v1]];
  const r = tasaFechada(flujos);
  const MOTIVO = {
    corto: 'Entre la primera y la última fecha con dinero que entra o sale hay menos de 365 días. Para no extrapolar un periodo corto a un año entero, la herramienta muestra solo el cambio en euros.',
    ambiguo: 'Hay una retirada seguida de otra aportación. Con esa secuencia, este método simplificado no puede garantizar una única rentabilidad anual, así que solo muestra el cambio en euros.',
    fuera: r.lado === 'abajo' ? 'Pérdida casi total: la rentabilidad personal anual es inferior a −99,9999 %, el límite que calcula esta herramienta.'
      : 'La rentabilidad anual superaría el +100.000 % al año, el límite que calcula esta herramienta. Revisa los importes y las fechas.',
    sin_base: 'Con estos movimientos no hay dinero invertido al principio y recuperado al final sobre el que medir una rentabilidad anual. Revisa los valores y el tipo de cada movimiento.',
    fecha: 'Revisa las fechas.'};
  if (r.estado !== 'ok') return sinTasa(r.lado === 'abajo' ? 'Pérdida casi total' : 'Cambio en euros · sin rentabilidad anual', ganancia, MOTIVO[r.estado]);
  const notas = ['Es una rentabilidad ponderada por el dinero, la misma que TIR.NO.PER en Excel o Google Sheets: el tiempo en que tenías más dinero dentro pesa más. No es la rentabilidad fiscal ni la del gestor de un fondo.'];
  // La tasa se mide entre el primer y el último día con dinero neto distinto de 0. Si no son las fechas escritas, se dice
  // con un texto que vale para cualquier causa (revisión R2 01-01); solo se da el motivo cuando es un dato escrito: valor final 0.
  if (r.desde > d0 || r.hasta < d1) notas.push('La tasa se mide del ' + h.fecha(iso(r.desde)) + ' al ' + h.fecha(iso(r.hasta)) +
    ': no cuentan los días en que lo que entra y lo que sale, con el valor al empezar o al acabar, suma 0 € en neto.' + (v1 === 0 && r.hasta < d1 ? ' El valor al acabar es 0.' : ''));
  // Porcentaje a 2 decimales con «−» tipográfico; si redondea a 0, el signo es el del cambio en euros.
  const pct = Math.round(r.r * 1e4) / 100, signo = pct < 0 || (pct === 0 && cambio < 0) ? '−' : '';
  return {pre: 'Tu rentabilidad personal anual', titulo: signo + h.pct(Math.abs(pct)),
    detalle: ganancia + ' Periodo medido: ' + h.fecha(iso(r.desde)) + ' – ' + h.fecha(iso(r.hasta)) + '.', datos, tabla, notas, medible: true};
}

const ejemplo = {desde: '2025-01-01', inicial: '1000', hasta: '2026-01-01', final: '2200'};
const filasEjemplo = [{fecha: '2025-02-01', tipo: 'Aportación', importe: '1000'}];
const comparar = [['Aportas 1.000 € el 1 de febrero', '2025-02-01'], ['Aportas 1.000 € el 1 de diciembre', '2025-12-01']];

const ficha = {
  ids: ['I29'], slug: 'rentabilidad-cartera-aportaciones', tipo: 'calculadoras', grupo: 'Inversión',
  titulo: 'Rentabilidad de tu cartera con aportaciones y retiradas',
  resumen: 'Indica cuánto tenías al empezar, qué dinero entró o salió y cuánto tienes al final. Las fechas importan.',
  metodo: 'Cambio en euros = valor al acabar − valor al empezar − aportaciones + retiradas. Rentabilidad personal anual: la tasa r que hace cero la suma de cada movimiento dividido entre (1 + r) elevado a los días desde el primero ÷ 365, con el valor al empezar y las aportaciones en negativo y las retiradas y el valor al acabar en positivo, como TIR.NO.PER en Excel o Google Sheets. Los movimientos del mismo día se suman. Se calcula por aproximaciones sucesivas entre −99,9999 % y +100.000 % al año y se comprueba que el resultado anula la suma. Ejemplo: 1.000 € el 1 de enero de 2025, 1.000 € más el 1 de febrero y 2.200 € el 1 de enero de 2026: cambio de +200 € y un 10,46 % anual. Si los 1.000 € entran el 1 de diciembre, el cambio sigue siendo +200 €, pero la rentabilidad es del 18,54 %, porque casi todo el año solo había 1.000 € dentro: el cálculo reparte la ganancia como si el dinero hubiera rendido a un ritmo constante. Para no dar una cifra poco fiable, solo calcula la tasa con al menos 365 días entre el primer y el último movimiento neto y cuando todo el dinero entra antes de salir; en los demás casos muestra el cambio en euros y el motivo. Una sola moneda y las mismas cuentas: los traspasos entre tus cuentas, las reinversiones y los dividendos que se quedan dentro no son aportaciones ni retiradas. No es la rentabilidad fiscal ni la del gestor de un fondo.',
  fuente: ['Microsoft · Función TIR.NO.PER', 'https://support.microsoft.com/es-es/excel/functions/xirr-function'],
  fuentesExtra: [['Google · TIR.NO.PER (XIRR) en Hojas de cálculo', 'https://support.google.com/docs/answer/3093266?hl=es']],
  relacionados: ['T11', 'I30', 'I7', 'I27'], campos: [], calcular: null,   // A100-02 · 04 · 2: + TWR frente a TIR
  edicion: '1 de enero de 2027',
  calcularTabla: rentabilidadAportaciones, modulo: 'flujos.mjs', estilos: 'flujos.css',
  tablaFilas: {
    fila: 'Movimiento', titulo: 'Tu cartera y el dinero que entró o salió', max: 60,
    intro: 'Ejemplo: 1.000 € al empezar, otra aportación de 1.000 € el 1 de febrero y 2.200 € al acabar. Cámbialo por tus datos.',
    supuestos: 'Supuestos: una sola moneda y las mismas cuentas al empezar y al acabar. El valor al empezar es de antes de los movimientos de ese día y el valor al acabar, de después. Los traspasos entre tus cuentas no cuentan.',
    columnas: [{k: 'fecha', nombre: 'Fecha', tipo: 'fecha', ancho: 'minmax(9.6rem,1fr)'}, {k: 'tipo', nombre: 'Movimiento', tipo: 'sel', opciones: ['Aportación', 'Retirada']}, {k: 'importe', nombre: 'Importe (€)', tipo: 'num'}],
    extras: [{k: 'desde', nombre: 'Fecha en que empiezas', tipo: 'fecha', valor: ejemplo.desde},
      {k: 'inicial', nombre: 'Valor al empezar', tipo: 'num', valor: ejemplo.inicial, unidad: '€', ayuda: 'Lo que valía tu cartera ese día, antes de los movimientos de ese día. Escribe 0 si empezaste de cero.'},
      {k: 'hasta', nombre: 'Fecha en que acabas', tipo: 'fecha', valor: ejemplo.hasta},
      {k: 'final', nombre: 'Valor al acabar', tipo: 'num', valor: ejemplo.final, unidad: '€', ayuda: 'Lo que vale tu cartera ese día, después de los movimientos de ese día.'}],
    ejemplo: filasEjemplo,
    vaciar: true, imprimir: true, csv: 'rentabilidad-con-aportaciones-ejemplo.csv',
    comparar: {titulo: 'Compara: la misma aportación en febrero o en diciembre', casos: comparar.map(([nombre, fecha]) => ({nombre, extras: ejemplo, filas: [{fecha, tipo: 'Aportación', importe: '1000'}]})),
      texto: 'Los dos empiezan con 1.000 €, aportan 1.000 € y acaban con 2.200 €: el cambio es +200 € en los dos. El cálculo no sabe en qué día se ganó cada euro: reparte la ganancia como si el dinero hubiera rendido a un ritmo constante. Con la aportación en febrero hubo 2.000 € dentro durante once meses, y ese ritmo es del 10,46 % al año. Con la aportación en diciembre solo hubo 1.000 € dentro durante once meses, así que los mismos 200 € equivalen a un 18,54 %. No significa que aportar tarde sea mejor: el porcentaje mide cómo rindió el dinero mientras estuvo dentro, no cuánto ganaste.'}},
};

// CSV de ejemplo (fechas ISO, punto y coma y coma decimal, como lo abre Excel en español). Solo el ejemplo: nunca datos escritos.
export const csvEjemplo = '﻿fecha;movimiento;importe\r\n' + [[ejemplo.desde, 'Valor al empezar', ejemplo.inicial], ...filasEjemplo.map(f => [f.fecha, f.tipo, f.importe]), [ejemplo.hasta, 'Valor al acabar', ejemplo.final]]
  .map(([f, t, v]) => f + ';' + t + ';' + v + ',00').join('\r\n') + '\r\n';

export {rentabilidadAportaciones};
export default [ficha];
