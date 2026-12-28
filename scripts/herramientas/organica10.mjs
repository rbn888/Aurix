// Org. 10 · Intervención 10, bloques 2 a 4: herramientas nuevas cribadas de las 36 oportunidades de Marketing.
// Las de FILAS usan landing/herramientas/assets/tabla.mjs: calcularTabla(filas, extras, h) devuelve cifras ya
// formateadas y viaja tal cual a la página (sin dependencias: todo lo que usa llega en «h»).
import {herramienta as ficha, dinero, tasa} from './modelo.mjs';
import {efectoDivisa} from './prototipos.mjs';

const reparto = ['Investor.gov · Asignación y diversificación','https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset'];
const rebalanceo = ['FINRA · Rebalancear tu cartera','https://www.finra.org/investors/insights/rebalancing-portfolio'];
const costes = ['Investor.gov · Efecto de las comisiones','https://www.investor.gov/sites/default/files/ib_fees_expenses.pdf'];
const emergencia = ['Finanzas para Todos · Fondo de emergencia','https://www.finanzasparatodos.es/la-importancia-de-contar-con-un-fondo-de-emergencia'];
const presupuesto = ['Finanzas para Todos · Cómo elaborar un presupuesto','https://www.finanzasparatodos.es/como-elaborar-un-presupuesto'];
const decisiones = ['CNMV · Guía para el inversor','https://www.cnmv.es/Portal/Inversor/Guias.aspx'];
const texto = (k, nombre, ancho, ph) => ({k, nombre, tipo: 'texto', ancho, ph});
const num = (k, nombre, ancho = 'minmax(0,1fr)') => ({k, nombre, tipo: 'num', ancho});
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

// ── (a) Rebalanceo de 3 a 10 posiciones con banda de desviación ───────────────────────────────────────────────────
function rebalanceoN(filas, x, h) {
  if (filas.length < 2) throw new Error('Escribe al menos dos posiciones.');
  if (filas.length > 10) throw new Error('Admite hasta 10 posiciones.');
  const pos = filas.map((f, i) => {
    const n = 'la fila ' + (i + 1);
    const nombre = String(f.nombre || '').trim() || 'Posición ' + (i + 1);
    const v = h.num(f.valor, 'el valor de ' + n), w = h.num(f.objetivo, 'el peso objetivo de ' + n, {max: 100});
    if (v === null || w === null) throw new Error('Completa el valor y el peso objetivo de ' + n + '.');
    return {nombre, v, w: w / 100};
  });
  const sumaW = pos.reduce((s, p) => s + p.w, 0);
  if (Math.abs(sumaW - 1) > 1e-6) throw new Error('Los pesos objetivo deben sumar 100 %. Ahora suman ' + h.pct(sumaW * 100) + '.');
  const banda = h.num(x.banda, 'la banda de tolerancia', {max: 50}) ?? 0;
  const c = x.modo === 'Solo aportar' ? (h.num(x.aportacion, 'la aportación') ?? 0) : 0;
  const V = pos.reduce((s, p) => s + p.v, 0), T = V + c;
  if (!(T > 0)) throw new Error('Escribe el valor de las posiciones o la aportación.');
  const fuera = pos.filter(p => V > 0 && Math.abs(100 * p.v / V - 100 * p.w) > banda + 1e-9);
  let mov;
  if (x.modo === 'Solo aportar') {
    // Llenado por niveles: la aportación va a las posiciones más por debajo de su objetivo, sin vender nada.
    const minimo = pos.some(p => p.w === 0 && p.v > 0) ? Infinity : Math.max(0, ...pos.filter(p => p.w > 0).map(p => p.v / p.w)) - V;
    let reparto;
    if (c >= minimo) reparto = pos.map(p => T * p.w - p.v);
    else {
      const activos = pos.filter(p => p.w > 0).sort((a, b) => a.v / a.w - b.v / b.w);
      let nivel = 0, resto = c, pesoActivo = 0;
      for (let i = 0; i < activos.length; i++) {
        pesoActivo += activos[i].w;
        const techo = i + 1 < activos.length ? activos[i + 1].v / activos[i + 1].w : Infinity;
        const base = activos[i].v / activos[i].w, desde = Math.max(nivel, base);
        const coste = (techo - desde) * pesoActivo;
        nivel = desde;
        if (coste >= resto) { nivel += resto / pesoActivo; resto = 0; break; }
        nivel = techo; resto -= coste;
      }
      reparto = pos.map(p => p.w > 0 ? Math.max(0, nivel * p.w - p.v) : 0);
    }
    mov = h.centimos(reparto.map(r => Math.max(0, r)), c);
    const finales = pos.map((p, i) => p.v + mov[i]);
    const maxDesv = Math.max(...pos.map((p, i) => Math.abs(100 * finales[i] / T - 100 * p.w)));
    return {
      pre: 'Desviación máxima tras aportar', titulo: h.cifra(maxDesv) + ' puntos',
      detalle: c >= minimo ? 'Con ' + h.dinero(c) + ' llegas a tu reparto sin vender.' : 'Sin vender, ' + h.dinero(c) + ' te acercan; para llegar harían falta ' + (Number.isFinite(minimo) ? h.dinero(Math.ceil(minimo * 100) / 100) : 'ventas') + '.',
      datos: [['Valor de la cartera antes de aportar', h.dinero(V)], ['Aportación', h.dinero(c)],
        ['Aportación mínima para llegar sin vender', Number.isFinite(minimo) ? h.dinero(Math.ceil(minimo * 100) / 100) : 'No se puede: una posición con objetivo 0 % tiene valor'],
        ['Posiciones fuera de tu banda antes de aportar', fuera.length + ' de ' + pos.length]],
      tabla: {cab: ['Posición', 'Peso actual', 'Objetivo', 'Aportar', 'Peso tras aportar'],
        filas: pos.map((p, i) => ({clase: fuera.includes(p) ? 'fuera' : '', celdas: [p.nombre, V > 0 ? h.pct(100 * p.v / V) : '—', h.pct(100 * p.w), h.dinero(mov[i]), h.pct(100 * finales[i] / T)]}))},
      notas: ['Banda de tolerancia: ±' + h.cifra(banda) + ' puntos. Las filas marcadas estaban fuera antes de aportar.'],
    };
  }
  mov = pos.map(p => T * p.w - p.v);
  const aMover = mov.filter(m => m > 0).reduce((s, m) => s + m, 0);
  return {
    pre: 'Dinero a mover para volver a tu reparto', titulo: h.dinero(aMover),
    detalle: (fuera.length ? 'Fuera de tu banda: ' + fuera.map(p => p.nombre).join(', ') + '.' : 'Todas las posiciones están dentro de tu banda.') + ' Se vende de unas y se compra en otras; el total no cambia.',
    datos: [['Valor de la cartera', h.dinero(V)], ['Banda de tolerancia', '±' + h.cifra(banda) + ' puntos']],
    tabla: {cab: ['Posición', 'Peso actual', 'Objetivo', 'Desviación', 'Ajuste'],
      filas: pos.map((p, i) => ({clase: fuera.includes(p) ? 'fuera' : '', celdas: [p.nombre, h.pct(100 * p.v / V), h.pct(100 * p.w), h.pp(100 * p.v / V - 100 * p.w), h.dineroSigno(mov[i])]}))},
    notas: ['Las filas marcadas superan la banda. Ajuste positivo = comprar; negativo = vender.'],
  };
}

// ── (b) Concentración: cinco mayores, número efectivo de posiciones y reparto por divisa ─────────────────────────
const DIVISAS = ['—', 'EUR', 'USD', 'GBP', 'CHF', 'JPY', 'MXN', 'COP', 'CLP', 'ARS', 'PEN', 'Otra'];
function concentracion(filas, x, h) {
  if (!filas.length) throw new Error('Escribe al menos una posición.');
  const pos = filas.map((f, i) => {
    const v = h.num(f.valor, 'el valor de la fila ' + (i + 1));
    if (v === null) throw new Error('Escribe el valor de la fila ' + (i + 1) + '.');
    return {nombre: String(f.nombre || '').trim() || 'Posición ' + (i + 1), v, d: f.divisa};
  }).sort((a, b) => b.v - a.v);
  const V = pos.reduce((s, p) => s + p.v, 0);
  if (!(V > 0)) throw new Error('El valor total debe ser mayor que cero.');
  const w = pos.map(p => p.v / V), top = Math.min(5, pos.length);
  const cinco = w.slice(0, top).reduce((s, x) => s + x, 0), hhi = w.reduce((s, x) => s + x * x, 0);
  let acum = 0;
  const porDivisa = new Map();
  pos.forEach(p => { if (p.d && p.d !== '—') porDivisa.set(p.d, (porDivisa.get(p.d) || 0) + p.v); });
  const sinDivisa = pos.filter(p => !p.d || p.d === '—').reduce((s, p) => s + p.v, 0);
  return {
    pre: 'Las ' + (top === 5 ? 'cinco' : top) + ' mayores posiciones pesan', titulo: h.pct(100 * cinco, 1),
    detalle: 'La mayor, ' + pos[0].nombre + ', es el ' + h.pct(100 * w[0], 1) + ' del total.',
    datos: [['Valor total', h.dinero(V)], ['Posiciones', h.entero(pos.length)],
      ['Número efectivo de posiciones', h.cifra(1 / hhi, 1) + ' de ' + pos.length]],
    tabla: {cab: ['Posición', 'Valor', 'Peso', 'Acumulado'], filas: pos.map((p, i) => { acum += w[i]; return {clase: i < top ? 'destacada' : '', celdas: [p.nombre, h.dinero(p.v), h.pct(100 * w[i]), h.pct(100 * acum)]}; })},
    tabla2: porDivisa.size ? {titulo: 'Por divisa en la que cotiza', cab: ['Divisa', 'Valor', 'Peso'],
      filas: [...porDivisa].sort((a, b) => b[1] - a[1]).map(([d, v]) => [d, h.dinero(v), h.pct(100 * v / V)]).concat(sinDivisa > 0 ? [['Sin indicar', h.dinero(sinDivisa), h.pct(100 * sinDivisa / V)]] : [])} : null,
    notas: ['El número efectivo (1 ÷ suma de los pesos al cuadrado) dice a cuántas posiciones del mismo tamaño equivale tu reparto.',
      ...(porDivisa.size ? ['La divisa en la que cotiza un fondo o una acción no es necesariamente la de sus empresas: un ETF en euros puede invertir en dólares.'] : [])],
  };
}

// ── (c) Dos fotos de la cartera: qué posiciones movieron el valor y cómo cambió el reparto ───────────────────────
function dosFotos(filas, x, h) {
  if (!filas.length) throw new Error('Escribe al menos una posición.');
  const pos = filas.map((f, i) => {
    const n = 'la fila ' + (i + 1);
    const a = h.num(f.inicio, 'el valor al empezar de ' + n) ?? 0, b = h.num(f.fin, 'el valor al acabar de ' + n) ?? 0;
    const flujo = h.num(f.flujo, 'el dinero aportado o retirado de ' + n, {negativo: true, min: -1e12}) ?? 0;
    if (a === 0 && b === 0) throw new Error('La fila ' + (i + 1) + ' no tiene valor ni al empezar ni al acabar.');
    if (a === 0 && flujo <= 0 && b > 0) throw new Error('La fila ' + (i + 1) + ' empieza en 0: anota lo que aportaste para comprarla, o su cambio parecería una ganancia.');
    return {nombre: String(f.nombre || '').trim() || 'Posición ' + (i + 1), a, b, flujo, var: b - a - flujo};
  });
  const A = pos.reduce((s, p) => s + p.a, 0), B = pos.reduce((s, p) => s + p.b, 0), F = pos.reduce((s, p) => s + p.flujo, 0);
  if (!(A > 0)) throw new Error('El valor total al empezar debe ser mayor que cero.');
  const total = B - A - F;
  const orden = [...pos].sort((p, q) => Math.abs(q.var) - Math.abs(p.var));
  return {
    pre: 'Cambio sin contar aportaciones ni retiradas', titulo: h.dineroSigno(total),
    detalle: orden[0] && Math.round(orden[0].var * 100) !== 0 ? 'La que más lo movió: ' + orden[0].nombre + ' (' + h.dineroSigno(orden[0].var) + ').' : 'Ninguna posición cambió de valor por sí misma.',
    datos: [['Valor al empezar', h.dinero(A)], ['Valor al acabar', h.dinero(B)], ['Dinero aportado o retirado (neto)', h.dineroSigno(F)],
      ['Cambio sin flujos sobre el valor inicial', h.pp(100 * total / A).replace('p. p.', '%')]],
    tabla: {cab: ['Posición', 'Cambio sin flujos', 'Contribución', 'Peso al empezar', 'Peso al acabar', 'Cambio de peso'],
      filas: orden.map(p => [p.nombre, h.dineroSigno(p.var), h.pp(100 * p.var / A), h.pct(100 * p.a / A), B > 0 ? h.pct(100 * p.b / B) : '—', B > 0 ? h.pp(100 * p.b / B - 100 * p.a / A) : '—'])},
    notas: ['La contribución es el cambio sin flujos de cada posición sobre el valor total al empezar: las contribuciones suman el cambio de la cartera.',
      'No es una rentabilidad ponderada por tiempo: no tiene en cuenta en qué día entró o salió cada importe.'],
  };
}

// ── (i) Gastos irregulares anuales ⇒ cuánto apartar cada mes ────────────────────────────────────────────────────
function irregulares(filas, x, h, MES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']) {
  if (!filas.length) throw new Error('Escribe al menos un gasto.');
  const pagos = new Array(12).fill(0);
  const gastos = filas.map((f, i) => {
    const v = h.num(f.importe, 'el importe de la fila ' + (i + 1));
    if (v === null) throw new Error('Escribe el importe de la fila ' + (i + 1) + '.');
    pagos[MES.indexOf(f.mes)] += v;
    return {nombre: String(f.nombre || '').trim() || 'Gasto ' + (i + 1), v, mes: f.mes};
  });
  const total = gastos.reduce((s, g) => s + g.v, 0), cuota = Math.ceil(total / 12 * 100) / 100;
  const inicio = MES.indexOf(x.inicio);
  // Saldo de la hucha mes a mes desde el mes en que empiezas, aportando la cuota antes de pagar.
  let saldo = 0, minimo = 0;
  const filasT = [];
  for (let k = 0; k < 12; k++) {
    const m = (inicio + k) % 12;
    saldo += cuota - pagos[m];
    minimo = Math.min(minimo, saldo);
    filasT.push([MES[m], h.dinero(cuota), pagos[m] ? h.dinero(pagos[m]) : '—', h.dineroSigno(saldo)]);
  }
  const inicial = Math.ceil(-minimo * 100) / 100;
  const caro = pagos.indexOf(Math.max(...pagos));
  return {
    pre: 'Cuota mensual para cubrirlos', titulo: h.dinero(cuota),
    detalle: inicial > 0 ? 'Empezando en ' + x.inicio.toLowerCase() + ', necesitas ' + h.dinero(inicial) + ' ya apartados para no quedarte corto antes de que la hucha se llene.' : 'Empezando en ' + x.inicio.toLowerCase() + ', la hucha llega a cada pago con saldo suficiente.',
    datos: [['Gastos irregulares al año', h.dinero(total)], ['Mes con más pagos', MES[caro] + ' (' + h.dinero(pagos[caro]) + ')'], ['Saldo inicial necesario', h.dinero(inicial)]],
    tabla: {cab: ['Mes', 'Apartas', 'Pagas', 'Saldo si empiezas con 0 €'], filas: filasT},
    notas: ['La cuota se redondea al céntimo hacia arriba. La columna «Saldo si empiezas con 0 €» no incluye el saldo inicial necesario.'],
    // Calendario descargable (.ics): cada pago se repite cada año en su mes; la cuota, cada mes desde el de inicio.
    calendario: [{mes: inicio, titulo: 'Apartar ' + h.dinero(cuota) + ' para gastos irregulares', cada: 'MONTHLY'},
      ...gastos.map(g => ({mes: MES.indexOf(g.mes), titulo: 'Pago: ' + g.nombre + ' · ' + h.dinero(g.v), cada: 'YEARLY'}))],
  };
}

// ── (j) Suscripciones y renovaciones ───────────────────────────────────────────────────────────────────────────
function suscripciones(filas, x, h, PERIODO = {Mensual: 12, Trimestral: 4, Semestral: 2, Anual: 1}) {
  if (!filas.length) throw new Error('Escribe al menos una suscripción.');
  const ref = x.hoy;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ref || '')) throw new Error('Indica la fecha de referencia.');
  const dia = s => Date.parse(s + 'T00:00:00Z') / 864e5;
  const subs = filas.map((f, i) => {
    const v = h.num(f.importe, 'el importe de la fila ' + (i + 1));
    if (v === null) throw new Error('Escribe el importe de la fila ' + (i + 1) + '.');
    if (f.renueva && !/^\d{4}-\d{2}-\d{2}$/.test(f.renueva)) throw new Error('Revisa la fecha de renovación de la fila ' + (i + 1) + '.');
    return {nombre: String(f.nombre || '').trim() || 'Suscripción ' + (i + 1), v, anual: v * PERIODO[f.frecuencia], frecuencia: f.frecuencia, renueva: f.renueva || '', dias: f.renueva ? dia(f.renueva) - dia(ref) : null};
  });
  const anual = subs.reduce((s, x) => s + x.anual, 0);
  const pronto = subs.filter(s => s.dias !== null && s.dias >= 0 && s.dias <= 30);
  const orden = [...subs].sort((a, b) => (a.dias ?? 1e9) - (b.dias ?? 1e9) || b.anual - a.anual);
  const cara = [...subs].sort((a, b) => b.anual - a.anual)[0];
  return {
    pre: 'Gasto anual en suscripciones', titulo: h.dinero(anual),
    detalle: 'Equivale a ' + h.dinero(anual / 12) + ' al mes. ' + (pronto.length ? pronto.length + (pronto.length === 1 ? ' se renueva' : ' se renuevan') + ' en los próximos 30 días.' : 'Ninguna se renueva en los próximos 30 días.'),
    datos: [['Suscripciones', h.entero(subs.length)], ['La que más cuesta al año', cara.nombre + ' (' + h.dinero(cara.anual) + ')'],
      ['A renovar en 30 días', pronto.length ? h.dinero(pronto.reduce((s, x) => s + x.v, 0)) : h.dinero(0)]],
    tabla: {cab: ['Suscripción', 'Importe', 'Frecuencia', 'Al año', 'Se renueva'],
      filas: orden.map(s => ({clase: pronto.includes(s) ? 'fuera' : '', celdas: [s.nombre, h.dinero(s.v), s.frecuencia, h.dinero(s.anual), s.renueva ? h.fecha(s.renueva) + (s.dias < 0 ? ' (pasada)' : s.dias === 0 ? ' (hoy)' : ' (en ' + s.dias + (s.dias === 1 ? ' día)' : ' días)')) : '—']}))},
    notas: ['Las filas marcadas se renuevan en los próximos 30 días: es el momento de decidir si las mantienes.'],
  };
}

export default [
  Object.assign(ficha(['I25'], 'rebalanceo-varias-posiciones', 'Rebalancear una cartera de 3 a 10 posiciones', 'Inversión',
    'Compara el reparto de hasta diez posiciones con el peso que eliges para cada una: qué está fuera de tu banda de tolerancia, cuánto mover si redistribuyes y cómo repartir una aportación sin vender.',
    'Peso actual = valor de la posición ÷ valor total. Desviación = peso actual − peso objetivo, en puntos. Una posición está fuera de la banda si su desviación, en valor absoluto, supera la tolerancia que eliges. Redistribuir: el valor objetivo de cada posición es el total por su peso objetivo; el ajuste es la diferencia y el total no cambia. Solo aportar: la aportación va primero a las posiciones más por debajo de su objetivo, en proporción a sus pesos, hasta igualarlas, sin vender nada; la aportación mínima para llegar exactamente es el mayor de los cocientes «valor de la posición ÷ su peso objetivo», menos el total actual. Ejemplo: 5.200, 2.300, 1.500 y 1.000 con objetivos 50/30/10/10 y banda de ±5 puntos: la segunda (23 % frente a 30 %) está fuera. Redistribuir exige mover 700. Con 1.000 nuevos y sin vender, 866,67 van a la segunda, 77,78 a la primera y 55,55 a la cuarta. Harían falta 5.000 para llegar exactamente. Sin cotizaciones, compras mínimas, gastos ni impuestos. La banda y los pesos los eliges tú: no es una recomendación.',
    rebalanceo, [], null),
    {tipo: 'calculadoras', relacionados: ['I9', 'I26', 'I21'], calcularTabla: rebalanceoN, tablaFilas: {
      fila: 'Posición', titulo: 'Tus posiciones y tu reparto objetivo', max: 10,
      intro: 'Ejemplo: cuatro posiciones con objetivo 50/30/10/10 y banda de ±5 puntos. Cambia los datos o añade hasta diez.',
      supuestos: 'Supuestos: todas las posiciones en la misma moneda; los pesos objetivo suman 100 % y los eliges tú. Sin cotizaciones, compras mínimas, gastos ni impuestos.',
      columnas: [texto('nombre', 'Posición', 'minmax(0,1.5fr)', 'Nombre'), num('valor', 'Valor actual'), num('objetivo', 'Peso objetivo (%)')],
      extras: [{k: 'modo', nombre: 'Modo', tipo: 'sel', opciones: ['Redistribuir lo que tengo', 'Solo aportar'], valor: 'Redistribuir lo que tengo', ayuda: 'Redistribuir: vendes de unas posiciones y compras en otras; el total no cambia. Solo aportar: no vendes nada y repartes dinero nuevo.'},
        {k: 'aportacion', nombre: 'Aportación (solo aportar)', tipo: 'num', valor: '1000', unidad: '€'},
        {k: 'banda', nombre: 'Banda de tolerancia', tipo: 'num', valor: '5', unidad: 'puntos', ayuda: 'Cuántos puntos dejas que se aleje cada peso de su objetivo antes de considerarlo fuera. Lo eliges tú.'}],
      ejemplo: [{nombre: 'Fondo global', valor: '5200', objetivo: '50'}, {nombre: 'Bonos', valor: '2300', objetivo: '30'}, {nombre: 'Emergentes', valor: '1500', objetivo: '10'}, {nombre: 'Oro', valor: '1000', objetivo: '10'}]}}),
  Object.assign(ficha(['I26'], 'concentracion-cartera', 'Concentración de tu cartera: las cinco mayores y por divisa', 'Inversión',
    'Mira lo que pesan tus cinco mayores posiciones, a cuántas posiciones iguales equivale tu reparto y, si quieres, cuánto tienes en cada divisa.',
    'Peso de cada posición = su valor ÷ valor total. Las cinco mayores se suman tras ordenar de mayor a menor. Número efectivo de posiciones = 1 ÷ (suma de los pesos al cuadrado): con diez posiciones iguales vale 10; si una domina, baja hacia 1. Ejemplo: 3.400, 2.100, 1.500, 1.000, 800, 600, 400 y 200 suman 10.000; las cinco mayores son el 88 % y el número efectivo es 4,9 de 8. El reparto por divisa suma las posiciones según la moneda en la que cotizan; esa moneda no es necesariamente la de las empresas en las que invierte un fondo. No mide correlación ni riesgo: dos posiciones distintas pueden moverse igual.',
    reparto, [], null),
    {tipo: 'calculadoras', relacionados: ['I21', 'I24', 'I25'], calcularTabla: concentracion, tablaFilas: {
      fila: 'Posición', titulo: 'Tus posiciones', max: 30,
      intro: 'Ejemplo: ocho posiciones que suman 10.000. La divisa es opcional.',
      supuestos: 'Supuestos: valores actuales en la misma moneda de cálculo. La divisa solo agrupa; no convierte importes.',
      columnas: [texto('nombre', 'Posición', 'minmax(0,1.6fr)', 'Nombre'), num('valor', 'Valor actual'), {k: 'divisa', nombre: 'Divisa (opcional)', tipo: 'sel', opciones: DIVISAS}],
      ejemplo: [['Fondo global', '3400', 'EUR'], ['Acciones EE. UU.', '2100', 'USD'], ['Bonos', '1500', 'EUR'], ['Emergentes', '1000', 'USD'], ['Oro', '800', 'USD'], ['Bitcoin', '600', 'USD'], ['Acción española', '400', 'EUR'], ['Liquidez', '200', 'EUR']].map(([nombre, valor, divisa]) => ({nombre, valor, divisa}))}}),
  Object.assign(ficha(['I27'], 'que-movio-tu-cartera', 'Qué posiciones movieron tu cartera entre dos fechas', 'Inversión',
    'Compara dos fotos de tu cartera: cuánto cambió cada posición sin contar lo que aportaste o retiraste, cuánto aportó al cambio total y cómo se movió su peso.',
    'Cambio sin flujos de una posición = valor al acabar − valor al empezar − dinero aportado (o + retirado) en esa posición. Contribución = ese cambio ÷ valor total al empezar; las contribuciones suman el cambio de la cartera. Peso = valor de la posición ÷ total en cada fecha. Ejemplo: 5.000, 3.000 y 2.000 al empezar; 5.600, 2.700 y 2.900 al acabar, con 500 aportados a la tercera. Cambio sin flujos: +600, −300 y +400, en total +700, un 7 % del valor inicial. La primera contribuye con 6 puntos, la segunda con −3 y la tercera con 4. Una posición nueva empieza en 0 y su compra se anota como aportación; una vendida acaba en 0 y su venta, como retirada. No es una rentabilidad ponderada por tiempo.',
    reparto, [], null),
    {tipo: 'calculadoras', relacionados: ['T11', 'I26', 'I21'], calcularTabla: dosFotos, tablaFilas: {
      fila: 'Posición', titulo: 'Tus dos fotos', max: 30,
      intro: 'Ejemplo: tres posiciones y una aportación de 500 a la tercera. Usa las mismas cuentas en las dos fechas.',
      supuestos: 'Supuestos: valores en la misma moneda en las dos fechas. Aportación positiva (compra con dinero nuevo) y retirada negativa (venta que sale de la cartera). Un cambio entre posiciones de la misma cartera se anota como retirada en una y aportación en otra.',
      columnas: [texto('nombre', 'Posición', 'minmax(0,1.4fr)', 'Nombre'), num('inicio', 'Valor al empezar'), num('fin', 'Valor al acabar'), {k: 'flujo', nombre: 'Aportado (+) o retirado (−)', tipo: 'num'}],
      ejemplo: [{nombre: 'Fondo global', inicio: '5000', fin: '5600', flujo: ''}, {nombre: 'Bonos', inicio: '3000', fin: '2700', flujo: ''}, {nombre: 'Oro', inicio: '2000', fin: '2900', flujo: '500'}]}}),

  // ── Bloque 3 · comisiones y seguimiento ──
  Object.assign(ficha(['F20'], 'comision-compras-periodicas', 'Comisión fija en compras pequeñas: cada mes o cada trimestre', 'Inversión',
    'Una comisión fija pesa más cuanto más pequeña es la compra. Compara lo que pagas al año comprando cada mes o cada trimestre y cuánto tendría que subir cada compra solo para recuperar su comisión.',
    'Importe de cada compra = aportación anual ÷ número de compras al año (12 compras al año si compras cada mes o 4 al año si compras cada trimestre); es el dinero que sale de tu cuenta, comisión incluida. Comisión de cada compra = comisión fija + comisión variable × importe. Peso de la comisión = comisión ÷ importe. Subida necesaria para recuperarla = comisión ÷ (importe − comisión), porque lo invertido es el importe menos la comisión. Ejemplo: 3.600 al año y 2 de comisión fija. Cada mes son 300: 24 al año, un 0,67 % de cada compra, y hace falta una subida del 0,67 % para recuperarlo. Cada trimestre son 900: 8 al año, un 0,22 %. A precio constante: no tiene en cuenta que, comprando cada trimestre, el dinero espera más tiempo antes de invertirse, ni cómo se mueve el precio entre compras.',
    costes, [dinero('Aportación al año', 3600, 0.01), dinero('Comisión fija por compra', 2), tasa('Comisión variable por compra (%)', 0, 0, 10)],
    (anual, fija, variable) => {
      const fila = n => {
        const importe = anual / n, comision = fija + importe * variable / 100;
        if (comision >= importe) throw new Error('La comisión de cada compra no puede ser igual o mayor que lo que inviertes en ella. Revisa la comisión o la aportación.');
        return {anual: comision * n, peso: 100 * comision / importe, subida: 100 * comision / (importe - comision)};
      };
      const m = fila(12), t = fila(4);
      return [['Comisiones al año comprando cada mes', m.anual, 'dinero'], ['Comisiones al año comprando cada trimestre', t.anual, 'dinero'],
        ['Comisión sobre cada compra mensual', m.peso, '%'], ['Subida necesaria para recuperarla (compra mensual)', m.subida, '%'],
        ['Comisión sobre cada compra trimestral', t.peso, '%'], ['Subida necesaria para recuperarla (compra trimestral)', t.subida, '%']];
    }), {tipo: 'calculadoras', relacionados: ['I1', 'I4', 'F5']}),
  Object.assign(efectoDivisa, {tipo: 'calculadoras', relacionados: ['I21', 'N2', 'I27']}),
  Object.assign(ficha(['I28'], 'recuperar-una-caida', 'Cuánto tiene que subir una inversión para recuperar una caída', 'Inversión',
    'Una caída del 30 % no se recupera con una subida del 30 %. Calcula la subida necesaria para volver al valor anterior y cuántos años tardaría con el rendimiento que tú supongas.',
    'Subida necesaria = 1 ÷ (1 − caída) − 1. Tras una caída del 30 %, 10.000 pasan a 7.000 y hacen falta 3.000 más, un 42,86 % sobre 7.000. Años para recuperarlo con un rendimiento anual constante r = ln(1 ÷ (1 − caída)) ÷ ln(1 + r): con un 6 % supuesto, 6,12 años. Sin aportaciones ni retiradas. El rendimiento es un supuesto tuyo, no una previsión: en la realidad no es constante y puede ser negativo.',
    reparto, [dinero('Valor antes de la caída', 10000, 0.01), tasa('Caída desde ese valor (%)', 30, 0, 99.99), tasa('Rendimiento anual supuesto (%)', 6, 0, 50)],
    (valor, caida, r) => {
      const d = caida / 100, subida = 100 * (1 / (1 - d) - 1);
      if (d > 0 && r === 0) throw new Error('Con un rendimiento supuesto del 0 % y sin aportar, el valor no vuelve a subir. Prueba con otro supuesto.');
      return [['Subida necesaria para volver al valor anterior', subida, '%'], ['Valor tras la caída', valor * (1 - d), 'dinero'],
        ['Lo que tiene que recuperar', valor * d, 'dinero'], ['Años a ese rendimiento supuesto', d === 0 ? 0 : Math.log(1 / (1 - d)) / Math.log(1 + r / 100), 'años']];
    }), {tipo: 'calculadoras', relacionados: ['I27', 'A1', 'I26']}),

  // ── Bloque 4 · hogar y plantillas ──
  Object.assign(ficha(['E20'], 'meses-de-autonomia', 'Meses de autonomía con ingresos parciales', 'Ahorro',
    'Si tus ingresos bajan o haces una pausa, calcula cuánto tiene que cubrir tu ahorro cada mes, cuántos meses llegas y cuánto te faltaría para la pausa que planeas.',
    'Lo que tu ahorro cubre cada mes = gasto esencial mensual + gastos extra del año ÷ 12 − ingresos que seguirías teniendo. Meses de autonomía = ahorro disponible ÷ esa cantidad. Ahorro necesario para la pausa = esa cantidad × meses de la pausa. Ejemplo: 6.000 ahorrados, 1.500 de gasto esencial, 600 al año de gastos extra (seguros, colegio…) y 500 de ingresos parciales: el ahorro cubre 1.050 al mes, llega a 5,7 meses y, para una pausa de 6 meses, harían falta 6.300: faltan 300. No incluye intereses, impuestos ni cambios de precios.',
    emergencia, [dinero('Ahorro disponible', 6000), dinero('Gasto esencial al mes', 1500, 0.01), dinero('Ingresos que seguirías teniendo al mes', 500), dinero('Gastos extra al año', 600), ['Meses de pausa que quieres cubrir', 6, 1, 120, 1]],
    (ahorro, gasto, ingreso, extra, meses) => {
      const cubre = gasto + extra / 12 - ingreso;
      if (cubre <= 0) throw new Error('Con esos ingresos tu gasto esencial queda cubierto: el ahorro no tendría que bajar.');
      return [['Meses que cubre tu ahorro', ahorro / cubre, 'meses'], ['Lo que tu ahorro cubre cada mes', cubre, 'dinero'],
        ['Ahorro necesario para la pausa', cubre * meses, 'dinero'], ['Te faltaría para la pausa', Math.max(0, cubre * meses - ahorro), 'dinero-minimo'],
        ['Te sobraría tras la pausa', Math.max(0, ahorro - cubre * meses), 'dinero']];
    }), {tipo: 'calculadoras', relacionados: ['E12', 'A11', 'E21']}),
  Object.assign(ficha(['E21'], 'gastos-compartidos-proporcionales', 'Repartir gastos comunes según los ingresos de cada uno', 'Ahorro',
    'Calcula cuánto pone cada persona si los gastos comunes se reparten en proporción a sus ingresos, compáralo con pagar a medias y mira quién compensa a quién según lo que ya ha pagado cada una.',
    'Parte de cada persona = gastos comunes × sus ingresos ÷ ingresos de las dos. Así cada una pone el mismo porcentaje de lo que gana. Ejemplo: 2.400 y 1.600 de ingresos netos al mes y 1.500 de gastos comunes: la primera pone 900 (60 %) y la segunda 600 (40 %); las dos ponen el 37,5 % de sus ingresos. A medias, cada una pondría 750. Compensación = lo que ya pagó la persona A − su parte. Se presupone que la persona B pagó el importe restante de los gastos comunes: si A pagó 1.000 de esos 1.500, B pagó 500 y le transfiere 100 y las dos quedan en su parte. Es una forma de repartir entre otras: también se puede repartir a medias, por uso o con un fondo común. Usa ingresos netos del mismo periodo.',
    presupuesto, [dinero('Ingresos netos al mes de la persona A', 2400), dinero('Ingresos netos al mes de la persona B', 1600), dinero('Gastos comunes al mes', 1500), dinero('De esos gastos, ya pagó la persona A', 1000)],
    (a, b, gastos, pagoA) => {
      if (!(a + b > 0)) throw new Error('Escribe los ingresos de al menos una de las dos personas.');
      if (pagoA > gastos) throw new Error('Lo que ya pagó la persona A no puede superar los gastos comunes.');
      const pa = gastos * a / (a + b), pb = gastos - pa;
      // Compensación en céntimos: quien pagó por encima de su parte recibe la diferencia.
      const comp = Math.round((pagoA - pa) * 100) / 100;
      return [['Pone la persona A', pa, 'dinero'], ['Pone la persona B', pb, 'dinero'], ['Parte de la persona A', 100 * a / (a + b), '%'],
        ['Parte de sus ingresos que pone cada una', 100 * gastos / (a + b), '%'], ['Le queda a la persona A', a - pa, 'dinero'], ['Le queda a la persona B', b - pb, 'dinero'],
        ['Diferencia de A frente a pagar a medias', pa - gastos / 2, 'dinero'],
        [comp > 0 ? 'La persona B transfiere a la persona A' : comp < 0 ? 'La persona A transfiere a la persona B' : 'Ninguna tiene que transferir', Math.abs(comp), 'dinero']];
    }), {tipo: 'calculadoras', relacionados: ['T-3', 'T-1', 'E20']}),
  Object.assign(ficha(['T13'], 'gastos-irregulares-anuales', 'Gastos irregulares del año: cuánto apartar cada mes', 'Ahorro',
    'Seguros, impuestos, vacaciones o regalos: suma los gastos que no pagas cada mes, mira cuánto apartar al mes para cubrirlos y si te hace falta un saldo inicial para no quedarte corto.',
    'Cuota mensual = total de los gastos irregulares del año ÷ 12, redondeada al céntimo hacia arriba. La tabla sigue la hucha mes a mes desde el mes en que empiezas: suma la cuota y resta los pagos de ese mes. Si en algún mes el saldo queda negativo, ese mínimo es el saldo inicial necesario. Ejemplo: seguro del coche 480 en marzo, revisión 240 en mayo, vacaciones 1.200 en agosto, IBI 360 en octubre y regalos 400 en diciembre suman 2.680: 223,34 al mes. Empezando en enero, la hucha no llega a las vacaciones sin 133,28 apartados de antes.',
    presupuesto, [], null),
    {tipo: 'plantillas', relacionados: ['T-1', 'E12', 'E20'], calcularTabla: irregulares, tablaFilas: {
      fila: 'Gasto', titulo: 'Tus gastos irregulares', max: 20, calendario: 'gastos-irregulares-aurix.ics',
      intro: 'Ejemplo: cinco gastos que suman 2.680 al año. Cambia los importes, el mes o añade los tuyos.',
      supuestos: 'Supuestos: cada gasto se paga una vez al año en el mes indicado. La hucha no genera intereses. Si un gasto se paga en varios meses, añádelo una vez por mes.',
      columnas: [texto('nombre', 'Gasto', 'minmax(0,1.5fr)', 'Concepto'), num('importe', 'Importe al año'), {k: 'mes', nombre: 'Mes en que se paga', tipo: 'sel', opciones: MESES}],
      extras: [{k: 'inicio', nombre: 'Mes en que empiezas a apartar', tipo: 'sel', opciones: MESES, valor: 'Enero'}],
      ejemplo: [['Seguro del coche', '480', 'Marzo'], ['Revisión del coche', '240', 'Mayo'], ['Vacaciones', '1200', 'Agosto'], ['IBI', '360', 'Octubre'], ['Regalos', '400', 'Diciembre']].map(([nombre, importe, mes]) => ({nombre, importe, mes}))}}),
  Object.assign(ficha(['T14'], 'suscripciones-y-renovaciones', 'Inventario de suscripciones y renovaciones', 'Ahorro',
    'Apunta tus suscripciones con su importe, frecuencia y próxima renovación: cuánto suman al año, cuál pesa más y cuáles se renuevan en los próximos 30 días.',
    'Coste anual de cada suscripción = importe × renovaciones al año (12 mensual, 4 trimestral, 2 semestral, 1 anual). Equivalente mensual = suma anual ÷ 12. Los días hasta la renovación se cuentan desde la fecha de referencia. Ejemplo, visto el 28 de diciembre de 2026: vídeo 12,99 al mes, música 10,99 al mes, almacenamiento 29,99 al año (renueva el 15 de enero de 2027), gimnasio 120 al trimestre (renueva el 5 de enero de 2027) y prensa 7,99 al mes: 893,63 al año, 74,47 al mes. El gimnasio y el almacenamiento se renuevan en los próximos 30 días. No cancela nada ni se conecta a tus cuentas.',
    presupuesto, [], null),
    {tipo: 'plantillas', relacionados: ['T-1', 'T13', 'E16'], calcularTabla: suscripciones, tablaFilas: {
      fila: 'Suscripción', titulo: 'Tus suscripciones', max: 30,
      intro: 'Ejemplo: cinco suscripciones vistas el 28 de diciembre de 2026. La fecha de renovación es opcional.',
      supuestos: 'Supuestos: importes con impuestos incluidos, tal como te los cobran. Las renovaciones se cuentan en días naturales desde la fecha de referencia.',
      columnas: [texto('nombre', 'Suscripción', 'minmax(0,1.4fr)', 'Servicio'), num('importe', 'Importe'), {k: 'frecuencia', nombre: 'Frecuencia', tipo: 'sel', opciones: ['Mensual', 'Trimestral', 'Semestral', 'Anual']}, {k: 'renueva', nombre: 'Próxima renovación', tipo: 'fecha', ancho: 'minmax(9.6rem,1fr)'}],
      extras: [{k: 'hoy', nombre: 'Fecha de referencia', tipo: 'fecha', valor: '2026-12-28'}],
      ejemplo: [['Vídeo', '12,99', 'Mensual', ''], ['Música', '10,99', 'Mensual', ''], ['Almacenamiento', '29,99', 'Anual', '2027-01-15'], ['Gimnasio', '120', 'Trimestral', '2027-01-05'], ['Prensa', '7,99', 'Mensual', '']].map(([nombre, importe, frecuencia, renueva]) => ({nombre, importe, frecuencia, renueva}))}}),
  {ids: ['T15'], slug: 'diario-decisiones-inversion', titulo: 'Plantilla de diario de decisiones de inversión en Excel', grupo: 'Plantillas',
    resumen: 'Anota cada decisión de inversión con su motivo, lo que esperas y qué te haría cambiar de opinión, y revísala en una fecha fijada para aprender de tus aciertos y errores.',
    metodo: 'Cada fila es una decisión: fecha, qué hiciste (comprar, vender, aportar, mantener), activo, importe, por qué, qué esperas, qué te haría cambiar de opinión y cuándo la revisarás. La hoja calcula los días que faltan hasta la revisión. Al revisar, anota qué pasó y qué aprendiste, sin cambiar lo que escribiste el primer día: así comparas la decisión con la información que tenías entonces y no solo con el resultado.',
    fuente: decisiones, descarga: 'diario-decisiones-inversion.xlsx', csv: 'diario-decisiones-inversion.csv', relacionados: ['T11', 'I27', 'T-5'],
    articulo: [['Por qué separar la decisión del resultado', 'Una buena decisión puede salir mal por mala suerte y una mala puede salir bien. Si solo miras el resultado, aprendes de la suerte. Apuntar el motivo y la información del momento te permite revisar el razonamiento.'],
      ['Qué escribir en cada columna', 'Sé concreto: «compro 500 del fondo global para acercarme al 60 % en acciones» es mejor que «buena oportunidad». En «qué me haría cambiar de opinión», escribe un hecho comprobable, no una cifra de precio.']]},
];

export {rebalanceoN, concentracion, dosFotos, irregulares, suscripciones};
