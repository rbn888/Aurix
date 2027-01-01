// A100-02 · bloque 04 · 1: «¿Por qué tu rentabilidad no coincide con la del fondo?». Rentabilidad ponderada por el tiempo
// (TWR, la que publica un fondo) frente a la ponderada por el dinero (TIR.NO.PER, la tuya) con los mismos datos fechados.
// Contrato de la revisión financiera previa (01-01): TWR = Π (valor justo antes del movimiento ÷ valor justo después del
// anterior) − 1; se anualiza solo con 365 días o más; sin resultado si el valor antes de un movimiento es 0 con dinero dentro
// (pérdida total) o si se retira más de lo que hay. La TIR hereda los estados de tasaFechada. Texto prohibido: «tu
// rentabilidad real es…» o atribuir la diferencia a una decisión; solo «viene del momento y el tamaño de tus movimientos».
// calcular() viaja tal cual a la página: solo usa «h» y tasaFechada/leerImporte, importados de assets/flujos.mjs.
import {tasaFechada, leerImporte} from '../../landing/herramientas/assets/flujos.mjs';

function twrFrenteTir(filas, x, h) {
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
  const movs = [], dias = new Set();
  filas.forEach((f, i) => {
    if (!String(f.fecha || '').trim() && !String(f.importe || '').trim() && !String(f.antes || '').trim()) return;
    const donde = ' del movimiento ' + (i + 1);
    const d = dia(f.fecha, 'la fecha' + donde, {fila: i, k: 'fecha'});
    if (d <= d0 || d >= d1) throw fallo('La fecha' + donde + ' tiene que estar después de la fecha en que empiezas y antes de la fecha en que acabas.', {fila: i, k: 'fecha'});
    if (dias.has(d)) throw fallo('Hay dos movimientos el mismo día: júntalos en uno' + donde + '.', {fila: i, k: 'fecha'});
    dias.add(d);
    const v = importe(f.importe, 'el importe' + donde, {fila: i, k: 'importe'}, false);
    if (v === null || v === 0) throw fallo('Escribe el importe' + donde + ' o quítalo.', {fila: i, k: 'importe'});
    const antes = importe(f.antes, 'el valor justo antes' + donde, {fila: i, k: 'antes'}, true);
    const sale = f.tipo === 'Retirada';
    if (sale && v > antes) throw fallo('La retirada' + donde + ' es mayor que lo que valía la cartera justo antes.', {fila: i, k: 'importe'});
    movs.push({i, iso: f.fecha, d, v, antes, sale});
  });
  if (!movs.length) throw fallo('Añade al menos un movimiento con su valor justo antes: sin movimientos, las dos rentabilidades coinciden.', {fila: 0, k: 'fecha'});
  movs.sort((a, b) => a.d - b.d);
  if (v0 === 0 && movs[0].sale) throw fallo('Si empiezas en 0, el primer movimiento tiene que ser una aportación.', {fila: movs[0].i, k: 'tipo'});
  // TWR: subperiodos entre movimientos. Un subperiodo sin dinero dentro (0 → 0) no cuenta; con dinero dentro que acaba
  // en 0 es una pérdida total; sin dinero dentro que acaba con valor, los datos no cuadran.
  // Días con dinero dentro: solo los tramos que empiezan con valor (revisión R1: retirarlo todo y volver no suma días vacíos).
  let despues = v0, factor = 1, total = false, dentro = 0, previo = d0;
  const tramo = (antesV, d, campo, donde) => {
    if (despues > 0) dentro += d - previo;
    previo = d;
    if (despues === 0) { if (antesV !== 0) throw fallo('El valor ' + donde + ' tendría que ser 0: justo después del movimiento anterior no quedaba nada.', campo); return; }
    if (antesV === 0) { total = true; return; }
    factor *= antesV / despues;
  };
  movs.forEach(m => {
    tramo(m.antes, m.d, {fila: m.i, k: 'antes'}, 'justo antes del movimiento ' + (m.i + 1));
    despues = m.antes + (m.sale ? -m.v : m.v);
  });
  tramo(v1, d1, {extra: 'final'}, 'al acabar');
  const c = n => Math.round(n * 100), cambio = (c(v1) - c(v0) - movs.reduce((s, m) => s + (m.sale ? -c(m.v) : c(m.v)), 0)) / 100;
  const iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const pctTxt = r => { const p = Math.round(r * 1e4) / 100; return (p < 0 ? '−' : '') + h.pct(Math.abs(p)); };
  const periodo = h.fecha(x.desde) + ' – ' + h.fecha(x.hasta) + ' (' + h.entero(d1 - d0) + ' días)';
  const tabla = {cab: ['Fecha', 'Movimiento', 'Importe', 'Valor justo antes'], filas: [[h.fecha(x.desde), 'Valor al empezar', h.dinero(v0), '—'],
    ...movs.map(m => [h.fecha(m.iso), m.sale ? 'Retirada' : 'Aportación', h.dinero(m.v), h.dinero(m.antes)]), [h.fecha(x.hasta), 'Valor al acabar', h.dinero(v1), '—']]};
  // TIR (la tuya), con los mismos flujos que la calculadora de aportaciones.
  const flujos = [[iso(d0), -v0], ...movs.map(m => [m.iso, m.sale ? m.v : -m.v]), [iso(d1), v1]];
  const r = tasaFechada(flujos);
  const MOTIVO = {corto: 'menos de 365 días entre el primer y el último movimiento neto', ambiguo: 'una retirada seguida de otra aportación',
    fuera: 'fuera del intervalo que calcula la herramienta', sin_base: 'no hay dinero invertido al principio y recuperado al final', fecha: 'revisa las fechas'};
  const tir = r.estado === 'ok' ? pctTxt(r.r) + ' al año' : 'sin cifra (' + MOTIVO[r.estado] + ')';
  const datos = [['Cambio en euros (final − inicial − aportaciones + retiradas)', h.dineroSigno(cambio)], ['Tu rentabilidad personal (TIR, ponderada por el dinero)', tir], ['Periodo', periodo]];
  const notas = ['La TWR encadena lo que rindió la cartera entre un movimiento y el siguiente, sin que importe cuánto dinero había: es la forma en que un fondo publica su rentabilidad. La TIR pesa más los periodos en que tenías más dinero dentro: es tu rentabilidad personal, como TIR.NO.PER en Excel. Las dos son correctas y responden a preguntas distintas.'];
  if (total) return {pre: 'Pérdida total en un tramo', titulo: h.dineroSigno(cambio), detalle: 'En algún momento la cartera llegó a valer 0 con dinero dentro: la rentabilidad ponderada por el tiempo es del −100 % y no hay una comparación útil.', datos, tabla, notas, medible: true};
  const dur = dentro, twr = factor - 1;
  const anual = dur >= 365;
  const twrA = anual ? Math.pow(factor, 365 / dur) - 1 : null;
  datos.splice(1, 0, ['Rentabilidad ponderada por el tiempo (TWR) del periodo', pctTxt(twr)]);
  datos.push(['Días con dinero dentro (los que se usan para pasar la TWR a un año)', h.entero(dur)]);
  if (!anual) notas.push('Hay menos de 365 días con dinero dentro, así que la TWR se muestra para el periodo, sin pasarla a un año.');
  let detalle = 'Tu rentabilidad personal (TIR): ' + tir + '.';
  if (r.estado === 'ok' && anual) {
    const dif = Math.round(r.r * 1e4) - Math.round(twrA * 1e4);
    detalle += dif === 0 ? ' Coinciden: el momento de tus movimientos no cambió el resultado.' : ' La diferencia viene del momento y el tamaño de tus aportaciones y retiradas.';
  }
  return {pre: anual ? 'Rentabilidad ponderada por el tiempo (TWR), anual' : 'Rentabilidad ponderada por el tiempo (TWR) del periodo',
    titulo: pctTxt(anual ? twrA : twr), detalle, datos, tabla, notas, medible: true};
}

const ejemplo = {desde: '2025-01-01', inicial: '1000', hasta: '2026-01-01', final: '1620'};
const filasEjemplo = [{fecha: '2025-07-01', tipo: 'Aportación', importe: '1000', antes: '1200'}];

const ficha = {
  ids: ['I30'], slug: 'twr-frente-a-tir', tipo: 'calculadoras', grupo: 'Inversión',
  titulo: 'Rentabilidad ponderada por el tiempo (TWR) frente a tu TIR',
  resumen: 'Con tus movimientos y el valor de la cartera justo antes de cada uno, compara la rentabilidad que publicaría un fondo con la tuya.',
  metodo: 'TWR = el producto, para cada tramo entre movimientos, del valor justo antes del movimiento dividido entre el valor justo después del anterior, menos 1. Se pasa a un año con (1 + TWR) elevado a 365 ÷ días con dinero dentro, solo si son 365 o más. La TIR es la misma que la de la calculadora de rentabilidad con aportaciones (TIR.NO.PER). Ejemplo: 1.000 € el 1 de enero de 2025; el 1 de julio la cartera vale 1.200 € y aportas 1.000 €; el 1 de enero de 2026 vale 1.620 €. TWR = 1.200 ÷ 1.000 × 1.620 ÷ 2.200 − 1 = −11,64 %. TIR = −24,68 % al año: la aportación llegó justo antes de la caída, así que más dinero sufrió la bajada. Si la cartera llega a valer 0 con dinero dentro, la TWR es del −100 % y solo se muestran el cambio en euros y tu TIR; si se retira más de lo que hay, los datos no cuadran y no hay resultado. Una sola moneda y las mismas cuentas.',
  fuente: ['CFA Institute · Global Investment Performance Standards (GIPS)', 'https://www.gipsstandards.org/standards/'],
  fuentesExtra: [['Microsoft · Función TIR.NO.PER', 'https://support.microsoft.com/es-es/excel/functions/xirr-function']],
  relacionados: ['I29', 'I7', 'I27'], campos: [], calcular: null,
  edicion: '1 de enero de 2027',
  calcularTabla: twrFrenteTir, modulo: 'flujos.mjs', estilos: 'flujos.css',
  tablaFilas: {
    fila: 'Movimiento', titulo: 'Tu cartera, tus movimientos y su valor justo antes', max: 60,
    intro: 'Ejemplo: 1.000 € al empezar; el 1 de julio la cartera vale 1.200 € y aportas 1.000 €; al acabar vale 1.620 €. Cámbialo por tus datos.',
    supuestos: 'Supuestos: una sola moneda y las mismas cuentas. «Valor justo antes» es lo que valía la cartera antes de ese movimiento, sin contarlo. Un movimiento por día: si hubo varios, júntalos. Los traspasos entre tus cuentas no cuentan. Tu TWR puede seguir sin coincidir con la publicada por el fondo por comisiones que no están dentro del fondo, dividendos que cobras fuera o la fecha del valor liquidativo: aquí solo se separa el efecto del momento y el tamaño de tus movimientos.',
    columnas: [{k: 'fecha', nombre: 'Fecha', tipo: 'fecha', ancho: 'minmax(9.6rem,1fr)'}, {k: 'tipo', nombre: 'Movimiento', tipo: 'sel', opciones: ['Aportación', 'Retirada']},
      {k: 'importe', nombre: 'Importe (€)', tipo: 'num'}, {k: 'antes', nombre: 'Valor justo antes (€)', tipo: 'num'}],
    extras: [{k: 'desde', nombre: 'Fecha en que empiezas', tipo: 'fecha', valor: ejemplo.desde},
      {k: 'inicial', nombre: 'Valor al empezar', tipo: 'num', valor: ejemplo.inicial, unidad: '€', ayuda: 'Lo que valía tu cartera ese día. Escribe 0 si empezaste de cero.'},
      {k: 'hasta', nombre: 'Fecha en que acabas', tipo: 'fecha', valor: ejemplo.hasta},
      {k: 'final', nombre: 'Valor al acabar', tipo: 'num', valor: ejemplo.final, unidad: '€', ayuda: 'Lo que vale tu cartera ese día.'}],
    ejemplo: filasEjemplo, vaciar: true, imprimir: true},
};

export {twrFrenteTir};
export default [ficha];
