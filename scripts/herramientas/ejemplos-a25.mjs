// A25 · Un ejemplo reproducible y un límite en seis páginas con impresiones y sin clics (Search Console, 14–28 dic.).
// Cada cifra de las tablas la calcula la MISMA función de la página con los datos de cada caso (nunca se escribe a mano)
// y se verifica por separado (docs/marketing/a25/verificacion-independiente.py). Ni títulos, ni URL, ni campos nuevos.
import {mostrar} from '../../landing/herramientas/assets/calculo.mjs';

const MONEDA = {MX: 'MXN', CO: 'COP', CL: 'CLP', AR: 'ARS', PE: 'PEN'};
const valorDe = (filas, etiqueta) => {
  const f = filas.find(x => x[0] === etiqueta);
  if (!f) throw new Error('A25: falta la fila «' + etiqueta + '»');
  return f[1];
};

// casos: [[nombre, datos]] · columnas: [[cabecera, (resultado, datos) => valor, unidad]]
export const EJEMPLOS = {
  'cae-credito-consumo': {
    titulo: 'Tres cotizaciones comparadas con esta calculadora',
    nota: 'Las tres parten de la cotización A. B cambia solo los gastos iniciales; C cambia el plazo y, con él, la cuota.',
    casos: [['A · recibes 2.000.000 y pagas 24 cuotas de 100.000', [2000000, 100000, 24]],
      ['B · recibes 1.950.000 (50.000 de gastos iniciales) y pagas las mismas 24 cuotas de 100.000', [1950000, 100000, 24]],
      ['C · recibes 2.000.000 y lo devuelves en 36 cuotas de 72.000', [2000000, 72000, 36]]],
    columnas: [['Cotización'], ['CAE estimada', r => valorDe(r, 'CAE estimada'), 'pct2'], ['Total de las cuotas', r => valorDe(r, 'Costo total del crédito en cuotas'), 'dinero'],
      ['Costo sobre lo recibido', r => valorDe(r, 'Costo sobre el monto líquido'), 'dinero']],
    articulo: [
      ['¿Buscas el CAE de estudios?', 'En Chile, «CAE» también es el Crédito con Aval del Estado, que financia estudios de educación superior. Esta calculadora no lo simula: estima la carga anual equivalente de un crédito de consumo a partir de lo que recibes y de lo que pagas.'],
      ['Qué datos necesitas', 'Tres cifras de la cotización: el monto líquido que recibes, ya descontados los gastos iniciales; la cuota mensual total, con seguros y cargos, y el número de cuotas. Si la CAE de tu cotización es otra, revisa si tiene periodo de gracia, cuotas distintas o fechas de pago irregulares: esta estimación supone cuotas iguales cada mes.']]
  },
  'tcea-prestamo-cuotas-fijas': {
    titulo: 'Tres cronogramas comparados con esta calculadora',
    nota: 'Los tres parten del cronograma A. B cambia solo la comisión inicial; C cambia el plazo y, con él, la cuota.',
    casos: [['A · recibes PEN 5,000 y pagas 12 cuotas de PEN 460', [5000, 460, 12]],
      ['B · recibes PEN 4,900 (PEN 100 de comisión inicial) y pagas las mismas 12 cuotas de PEN 460', [4900, 460, 12]],
      ['C · recibes PEN 5,000 y lo devuelves en 24 cuotas de PEN 255', [5000, 255, 24]]],
    columnas: [['Cronograma'], ['Costo efectivo anual estimado', r => valorDe(r, 'Costo efectivo anual estimado'), 'pct2'], ['Total de las cuotas', r => valorDe(r, 'Total de las cuotas'), 'dinero'],
      ['Costo sobre lo recibido', r => valorDe(r, 'Diferencia frente al monto recibido'), 'dinero']],
    articulo: [
      ['Qué datos necesitas', 'Del cronograma y de la hoja resumen: el monto que recibes después de los gastos iniciales, la cuota total con seguros y gastos, y el número de cuotas. Si tu entidad informa otra TCEA, puede deberse a cuotas con días distintos entre fechas o a un seguro que cambia cada mes: esta estimación supone cuotas iguales cada mes.']]
  },
  'cat-credito-cuotas-fijas': {
    titulo: 'Tres ofertas comparadas con esta calculadora',
    nota: 'Las tres parten de la oferta A, en MXN. B cambia solo la comisión por apertura; C cambia el plazo y, con él, el pago.',
    casos: [['A · recibes 10,000 y pagas 12 mensualidades de 980', [10000, 980, 12]],
      ['B · recibes 9,700 (300 de comisión por apertura) y pagas las mismas 12 mensualidades de 980', [9700, 980, 12]],
      ['C · recibes 10,000 y lo devuelves en 18 mensualidades de 690', [10000, 690, 18]]],
    columnas: [['Oferta'], ['CAT estimado sin IVA', r => valorDe(r, 'Costo efectivo anual estimado'), 'pct2'], ['Total de los pagos', r => valorDe(r, 'Total de las cuotas'), 'dinero'],
      ['Costo sobre lo recibido', r => valorDe(r, 'Diferencia frente al monto recibido'), 'dinero']],
    articulo: [
      ['Qué datos necesitas', 'El monto que recibes después de la comisión por apertura, el pago mensual completo sin IVA y el número de pagos. El resultado es una estimación para comparar: el CAT oficial de cada oferta lo informa la institución, y puede ser otro si hay fechas irregulares o cargos extraordinarios.']]
  },
  'convertir-tea-a-tem': {
    titulo: 'Tres tasas convertidas con esta calculadora',
    nota: 'La segunda columna es la TEM equivalente. La tercera muestra el error de dividir la TEA entre 12.',
    casos: [['TEA del 12 %', [12]], ['TEA del 20 %', [20]], ['TEA del 40 %', [40]]],
    columnas: [['Tasa'], ['TEM equivalente', r => valorDe(r, 'Tasa efectiva mensual'), 'pct2'], ['TEA dividida entre 12 (no es la TEM)', (r, [tea]) => tea / 12, 'pct2']],
    articulo: [
      ['No dividas la TEA entre 12', 'Dividir la TEA entre 12 da una tasa mensual mayor que la equivalente, porque no tiene en cuenta que cada mes genera intereses sobre los intereses del mes anterior. Para comprobar una TEM, capitalízala doce veces: (1 + 0.9489 %)^12 − 1 = 12 %.']]
  },
  'prima-de-servicios-y-cesantias': {
    titulo: 'Tres casos calculados con esta calculadora',
    nota: 'Salario mínimo de 2027 (1.927.746 COP) más auxilio de transporte (294.254 COP): base de 2.222.000 COP. Liquidación al cierre del periodo indicado.',
    casos: [['A · salario mínimo con auxilio, segundo semestre y año completos', [2222000, 180, 2222000, 360]],
      ['B · salario mínimo con auxilio, 90 días de semestre y de año', [2222000, 90, 2222000, 90]],
      ['C · salario de 4.000.000 (sin auxilio), semestre y año completos', [4000000, 180, 4000000, 360]]],
    columnas: [['Caso'], ['Prima de servicios', r => valorDe(r, 'Prima de servicios'), 'dinero'], ['Cesantías', r => valorDe(r, 'Cesantías causadas'), 'dinero'],
      ['Intereses de cesantías', r => valorDe(r, 'Intereses de cesantías del periodo'), 'dinero']],
    articulo: [
      ['Esto no es la liquidación completa', 'Esta calculadora separa la prima del semestre y las cesantías con sus intereses. Si terminó el contrato, la liquidación suma además las vacaciones no disfrutadas y el salario pendiente, y el auxilio de transporte no entra en la base de vacaciones.']]
  },
  'coche-segun-sueldo': {
    titulo: 'Tres casos calculados con esta calculadora',
    nota: 'Mismos datos en los tres: presupuesto para el coche de 400 € al mes, 150 € de seguro, mantenimiento y uso, TIN del 7 % y 48 meses. Cambia solo lo que indica cada caso.',
    casos: [['A · sueldo de 2.000 €, 1.400 € de otros compromisos y 4.000 € de entrada', [2000, 1400, 400, 150, 4000, 7, 48]],
      ['B · como A, con 1.750 € de otros compromisos', [2000, 1750, 400, 150, 4000, 7, 48]],
      ['C · como A, con 8.000 € de entrada', [2000, 1400, 400, 150, 8000, 7, 48]]],
    columnas: [['Caso'], ['Cuota mensual disponible', r => valorDe(r, 'Cuota mensual disponible'), 'dinero'], ['Precio máximo con esa entrada', r => valorDe(r, 'Precio máximo con esa entrada'), 'dinero']],
    articulo: [
      ['Tu sueldo no es lo que puedes gastar en el coche', 'El precio depende de lo que te queda cada mes después de tus demás compromisos y de los gastos de uso del coche. En la tabla, con el mismo sueldo, 350 € más de compromisos bajan la cuota disponible de 250 € a 100 €, y el precio máximo, de unos 14.440 € a unos 8.176 €.']]
  },
  // 31-12 · los dos que faltaban de la familia 4 del encargo nocturno (RMV/UIT Perú y UVR Colombia).
  'uit-y-remuneracion-minima-2026': {
    edicion: '31 de diciembre de 2026',
    titulo: 'Tres cantidades convertidas con esta calculadora',
    nota: 'La misma cantidad, en soles, según la unidad y el año. La RMV es la vigente desde octubre de 2026 (PEN 1,230).',
    casos: [['1 unidad', [1]], ['4 unidades', [4]], ['Media unidad (0,5)', [0.5]]],
    columnas: [['Cantidad'], ['UIT de 2027', r => valorDe(r, 'Si son UIT de 2027'), 'dinero'], ['UIT de 2026', r => valorDe(r, 'Si son UIT de 2026'), 'dinero'],
      ['RMV vigente', r => valorDe(r, 'Si son RMV vigentes (desde octubre de 2026)'), 'dinero']],
    articulo: [
      ['Qué no decide esta calculadora', 'Convierte una cantidad que ya conoces. No dice si una multa, un límite o un beneficio te corresponde ni en qué unidad está: eso lo fija la norma de tu trámite. La RMV de PEN 1,300 no se aplica hasta que se publique el decreto del segundo tramo.']]
  },
  'credito-vivienda-uvr-o-pesos': {
    edicion: '31 de diciembre de 2026',
    titulo: 'Tres escenarios de la UVR calculados con esta calculadora',
    nota: 'Mismos datos en los tres: 150.000.000 COP a 15 años, 12 % EA en pesos y 6 % EA sobre UVR. Cambia solo la variación anual supuesta de la UVR.',
    casos: [['A · la UVR sube un 4 % al año', [150000000, 15, 12, 6, 4]], ['B · como A, con un 6 % al año', [150000000, 15, 12, 6, 6]], ['C · como A, con un 2 % al año', [150000000, 15, 12, 6, 2]]],
    columnas: [['Escenario'], ['Cuota fija en pesos', r => valorDe(r, 'Cuota fija en pesos'), 'dinero'], ['Primera cuota en UVR', r => valorDe(r, 'Primera cuota UVR proyectada en pesos'), 'dinero'],
      ['Última cuota en UVR', r => valorDe(r, 'Última cuota UVR proyectada en pesos'), 'dinero']],
    articulo: [
      ['La variación de la UVR es un supuesto', 'No es la UVR de hoy: el Banco de la República publica su valor de cada día. En la tabla, la cuota en UVR empieza por debajo de la cuota fija en pesos; con un 4 % al año la última cuota la supera (unos 2,26 millones frente a 1,74 millones) y con un 2 % se queda por debajo (unos 1,69 millones).']]
  }
};

export function aplicarEjemplos(paginas, edicion = '30 de diciembre de 2026') {
  for (const [slug, e] of Object.entries(EJEMPLOS)) {
    const p = paginas.find(q => q.slug === slug);
    if (!p || !p.calcular) throw new Error('A25: no encuentro la calculadora ' + slug);
    if (p.tabla) throw new Error('A25: ' + slug + ' ya tiene tabla');
    const moneda = MONEDA[p.pais] || 'EUR', idioma = p.pais ? 'es-' + p.pais : 'es';
    p.tabla = {titulo: e.titulo, nota: e.nota, cabeceras: e.columnas.map(c => c[0]),
      filas: e.casos.map(([nombre, datos]) => { const r = p.calcular(...datos); return [nombre, ...e.columnas.slice(1).map(([, f, u]) => mostrar(f(r, datos), u, moneda, idioma))]; })};
    p.articulo = [...(p.articulo || []), ...e.articulo];
    p.edicion = e.edicion || edicion;
  }
}
