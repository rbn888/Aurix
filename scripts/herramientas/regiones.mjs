import { herramienta, dinero, plazo, tasa } from './modelo.mjs';
import { cuota, futuro, mostrar } from "../../landing/herramientas/assets/calculo.mjs";

// Las referencias con fecha no se tratan como cotizaciones en tiempo real.
const fuentes = {
  cetes: ['Cetesdirecto · Cómo calcular el rendimiento bruto y neto', 'https://www.cetesdirecto.com/tablas/recursos/guiaRendimientos.pdf'],
  cat: ['Banco de México · Calculadora oficial del costo anual total', 'https://www.banxico.org.mx/CAT/'],
  auto: ['CONDUSEF · Simulador de crédito automotriz', 'https://phpapps.condusef.gob.mx/condusefautomotriz/index.php'],
  hipoteca: ['CONDUSEF · Simulador de crédito hipotecario', 'https://revista.condusef.gob.mx/credito/2022/05/simulador-de-credito-hipotecario/'],
  uvr: ['Banco de la República · Qué es la UVR y quién la certifica', 'https://www.banrep.gov.co/es/pregunta-frecuente/que-es-uvr-quien-certifica'],
  uf: ['Banco Central de Chile · Serie diaria de la Unidad de Fomento', 'https://si3.bcentral.cl/siete/ES/Siete/Cuadro/CAP_PRECIOS/MN_CAP_PRECIOS/UF_IVP_DIARIO?idSerie=F073.UFF.PRE.Z.D'],
  bcra: ['BCRA · Principales variables e índices', 'https://www.bcra.gob.ar/principales-variables-/'],
  plazo: ['BCRA · Tipos de plazo fijo y rentabilidad', 'https://www.bcra.gob.ar/plazos-fijos-tipos-plazos-y-rentabilidad/'],
  sfc: ['Superintendencia Financiera de Colombia · Conversión de tasas', 'https://www.superfinanciera.gov.co/publicaciones/61554/consumidor-financieroinformacion-generalsimulador-de-conversion-de-tasas-de-interes-61554/'],
  sbs: ['SBS del Perú · Compara y elige créditos y depósitos', 'https://www.sbs.gob.pe/usuarios/aprende-con-la-sbs/compara-y-elige'],
  cae: ['Biblioteca del Congreso Nacional de Chile · Reglamento de créditos de consumo', 'https://www.bcn.cl/leychile/Navegar?idNorma=1041744'],
  fondos: ['CMF Chile · Qué son los fondos mutuos', 'https://www.cmfchile.cl/educa/621/w3-propertyvalue-988.html?articulo=que-son-los-fondos-mutuos'],
  cedear: ['Bolsas y Mercados Argentinos · CEDEARs', 'https://www.byma.com.ar/productos/productos-financieros/cedears'],
  afore: ['CONSAR · Calculadoras oficiales de ahorro y retiro', 'https://www.consar.gob.mx/gobmx/aplicativo/calculadora/Calculadoras/'],
};
const monedas = { MX: 'MXN', CO: 'COP', CL: 'CLP', AR: 'ARS', PE: 'PEN' };
const paginas = [];
function agregar(pais, ids, slug, titulo, grupo, resumen, metodo, fuente, campos, calcular, articulo = []) {
  paginas.push({ ...herramienta(ids, slug, titulo, grupo, resumen, metodo, fuente, campos, calcular), pais, moneda: monedas[pais], articulo });
}
const valor = (label, ejemplo) => [label, ejemplo, 0.000001, 1e10, 'any'];
const anios = (ejemplo = 15) => plazo('Plazo en años', ejemplo, 50);
const meses = (ejemplo = 36) => plazo('Número de cuotas mensuales', ejemplo, 600);
const dias = (ejemplo = 90) => plazo('Días de la operación', ejemplo, 3660);
const tasaEA = (nombre, ejemplo) => tasa(nombre, ejemplo, -95, 500);

agregar('MX', ['A6', 'G25'], 'rendimiento-cetes', 'Calculadora de rendimiento de CETES en México', 'Ahorro',
  'Estima cuánto cobrarías al vencimiento de tus CETES después de la retención provisional que corresponda a tu inversión.',
  'Usa la tasa anual de rendimiento de adjudicación, el importe efectivamente invertido y los días hasta el vencimiento. El interés se calcula sobre 360 días y la retención sobre el capital con los días naturales del ejercicio. Si el plazo cruza dos ejercicios con reglas distintas, separa los periodos.', fuentes.cetes,
  [dinero('Capital invertido en MXN', 10000), tasa('Tasa anual de rendimiento (%)', 8), dias(28), tasa('Retención anual sobre capital según tu ejercicio (%)', 0), ['Días del año fiscal (365 o 366)',365,365,366,1]],
  (capital, tasa, dias, retencion, base) => {
    const bruto = capital * tasa / 100 * dias / 360;
    const retenido = capital * retencion / 100 * dias / base;
    return [['Importe al vencimiento', capital + bruto - retenido, 'dinero'], ['Interés bruto', bruto, 'dinero'], ['Retención provisional', retenido, 'dinero'], ['Interés después de la retención', bruto - retenido, 'dinero']];
  }, [['¿Por qué hay una ganancia si el CETE no paga cupones?', 'Al comprar un CETE pagas un precio inferior a su valor al vencimiento si el rendimiento es positivo. La diferencia se cobra al final. Para replicar tu comprobante, usa la tasa de rendimiento y excluye el efectivo que quedó sin invertir por el redondeo de títulos.'], ['¿Qué ocurre si vendo antes?', 'El precio depende entonces de las tasas y condiciones de mercado. El resultado de esta simulación corresponde a conservar los títulos hasta la fecha final. La retención que aparece en tu constancia puede diferir del ISR definitivo.']]);

agregar('MX', ['D10'], 'cetes-pagare-cuenta-rendimiento', 'CETES, pagaré bancario o cuenta con rendimiento en México', 'Ahorro',
  'Compara el interés bruto en pesos de tres ofertas durante el mismo número de días.',
  'Introduce tasas anuales simples con base 360 para CETES y pagaré y una tasa anual efectiva para la cuenta. Usa la tasa que corresponde al saldo completo y al mismo plazo. Se comparan importes antes de retenciones.', fuentes.cetes,
  [dinero('Monto en MXN', 25000), dias(91), tasa('Rendimiento anual CETES (%)', 8), tasa('Tasa anual simple del pagaré (%)', 7.5), tasa('Tasa anual efectiva de la cuenta (%)', 7)],
  (capital, dias, cetes, pagare, cuenta) => [['Interés de CETES', capital * cetes / 100 * dias / 360, 'dinero'], ['Interés del pagaré', capital * pagare / 100 * dias / 360, 'dinero'], ['Interés de la cuenta', capital * Math.expm1(Math.log1p(cuenta / 100) * dias / 365), 'dinero']],
  [['Qué revisar en cada oferta', 'En CETES importa la fecha de vencimiento. En el pagaré comprueba si puedes cancelar antes y cómo se renueva. En la cuenta revisa si la tasa es promocional, si hay tope de saldo y si puede variar durante el periodo. Una diferencia pequeña en pesos puede pesar menos que necesitar acceso inmediato al dinero.']]);

agregar('CO', ['A7'], 'rendimiento-cdt', 'Simulador de CDT en Colombia', 'Ahorro',
  'Convierte la tasa efectiva anual del CDT en pesos ganados por el plazo pactado y descuenta la retención de tu certificado.',
  'Proyecta un único pago al vencimiento con la base anual que indique el banco. La retención se aplica al interés positivo. Introduce el porcentaje indicado para tu operación.', fuentes.sfc,
  [dinero('Capital en COP', 5000000), tasa('Tasa efectiva anual (%)', 10), dias(180), ['Base anual del contrato (360 o 365 días)',365,360,365,1], tasa('Retención sobre intereses (%)', 0)],
  (capital, tasa, dias, base, retencion) => {
    if (![360, 365].includes(base)) throw new Error('Elige una base de 360 o 365 días según el contrato.');
    const interes = capital * Math.expm1(Math.log1p(tasa / 100) * dias / base);
    const impuesto = interes * retencion / 100;
    return [['Pago estimado al vencimiento', capital + interes - impuesto, 'dinero'], ['Interés bruto', interes, 'dinero'], ['Retención indicada', impuesto, 'dinero']];
  });

agregar('CO', ['D11'], 'cdt-o-cuenta-de-ahorros', 'CDT o cuenta de ahorros en Colombia', 'Ahorro',
  'Compara lo que ganarías con dos tasas efectivas anuales para el mismo saldo y plazo.',
  'Supone tasas constantes, base de 365 días y depósito mantenido hasta el vencimiento. El resultado es bruto y excluye impuestos, comisiones y retiros.', fuentes.sfc,
  [dinero('Saldo en COP', 5000000), dias(180), tasa('CDT, tasa EA (%)', 10), tasa('Cuenta, tasa EA (%)', 8)],
  (capital, dias, cdt, cuenta) => {
    const interes = t => capital * Math.expm1(Math.log1p(t / 100) * dias / 365);
    return [['Interés del CDT', interes(cdt), 'dinero'], ['Interés de la cuenta', interes(cuenta), 'dinero'], ['Ventaja del CDT en el escenario', interes(cdt) - interes(cuenta), 'dinero']];
  }, [['Liquidez y renovación', 'Un CDT fija un vencimiento y una tasa pactada. Consulta las condiciones para disponer del dinero antes o evitar su renovación. Una cuenta permite retirar según sus condiciones, pero el banco puede modificar su tasa. Revisa si la remuneración alcanza la totalidad del saldo.']]);

agregar('AR', ['A8','D12'], 'plazo-fijo-tradicional-o-uva', 'Plazo fijo tradicional o UVA en Argentina', 'Ahorro',
  'Compara los pesos que cobrarías con una TNA fija o con la variación de la UVA más el interés pactado.',
  'Aplica interés simple a la TNA sobre 365 días. Para el depósito UVA multiplica el capital por la relación entre la UVA final e inicial y después incorpora el interés real simple del contrato. Introduce valores correspondientes a sus fechas de liquidación.', fuentes.plazo,
  [dinero('Capital en ARS', 1000000), dias(180), tasa('TNA del tradicional (%)', 35, 0, 1000), valor('UVA inicial en pesos', 1500), valor('UVA final estimada en pesos', 1750), tasa('TNA adicional sobre UVA (%)', 1)],
  (capital, dias, tna, inicio, fin, real) => {
    const fijo = capital * (1 + tna / 100 * dias / 365);
    const indexado = capital * fin / inicio * (1 + real / 100 * dias / 365);
    return [['Monto tradicional', fijo, 'dinero'], ['Monto UVA proyectado', indexado, 'dinero'], ['Diferencia a favor del UVA', indexado - fijo, 'dinero']];
  }, [['Qué cambia al precancelar', 'La comparación supone que ambos depósitos llegan al vencimiento. Verifica los plazos mínimos de tu oferta y, en un UVA precancelable, qué tasa sustitutiva paga el banco si ejercés esa opción. Una UVA final futura es un escenario.']]);

agregar('CL', ['A9'], 'deposito-a-plazo-uf-o-pesos', 'Depósito a plazo en pesos o en UF en Chile', 'Ahorro',
  'Compara en pesos el vencimiento de un depósito nominal y otro reajustable en UF.',
  'Usa la tasa total que te ofrezcan para el periodo completo. Si te cotizan tasas mensuales o anuales, conviértelas primero al plazo del contrato. En el depósito reajustable el capital se convierte a UF al inicio y vuelve a pesos al vencimiento.', fuentes.uf,
  [dinero('Capital en CLP', 2000000), tasaEA('Interés total del periodo en pesos (%)', 4), tasaEA('Interés total del periodo en UF (%)', 1), valor('UF inicial en pesos', 40000), valor('UF final del escenario en pesos', 41500)],
  (capital, pesos, real, inicio, fin) => {
    const nominal = capital * (1 + pesos / 100);
    const reajustado = capital * fin / inicio * (1 + real / 100);
    return [['Depósito en pesos al vencer', nominal, 'dinero'], ['Depósito en UF expresado en pesos', reajustado, 'dinero'], ['Ventaja del depósito en UF', reajustado - nominal, 'dinero']];
  });

agregar('CL', ['D14'], 'deposito-o-fondo-mutuo', 'Depósito a plazo o fondo mutuo en Chile', 'Ahorro',
  'Compara un monto pactado del depósito con un escenario de rescate del fondo, en pesos y a la misma fecha.',
  'Escribe los rendimientos del plazo completo. Utiliza para el fondo la variación esperada del valor cuota después de remuneraciones internas y añade únicamente cargos externos por rescate. Puedes introducir una pérdida.', fuentes.fondos,
  [dinero('Aporte en CLP', 1000000), tasaEA('Interés pactado del depósito en el plazo (%)', 3), tasaEA('Variación estimada del fondo en el plazo (%)', 4), tasa('Cargo de rescate sobre el saldo (%)', 0)],
  (capital, fijo, variable, cargo) => {
    const deposito = capital * (1 + fijo / 100);
    const fondo = capital * (1 + variable / 100) * (1 - cargo / 100);
    return [['Depósito al vencimiento', deposito, 'dinero'], ['Rescate estimado del fondo', fondo, 'dinero'], ['Diferencia del fondo frente al depósito', fondo - deposito, 'dinero']];
  }, [['Cómo interpretar una diferencia positiva', 'El vencimiento del depósito responde a lo pactado. El fondo se rescata al valor cuota que corresponda y puede terminar por debajo de lo invertido. Verifica el plazo de pago del rescate, la serie de cuotas, las comisiones y la moneda de ambos productos.']]);

agregar('PE', ['A10'], 'interes-deposito-a-plazo', 'Interés de un depósito a plazo o cuenta CTS en Perú', 'Ahorro',
  'Calcula el interés que acumularía un saldo en soles con una tasa efectiva y sin movimientos durante el periodo.',
  'Eleva uno más la tasa efectiva anual a la fracción de año del depósito. Confirma la base de días en el contrato. Una TREA permite simular la rentabilidad con los gastos reflejados en la cotización. Una TEA calcula solo intereses.', fuentes.sbs,
  [dinero('Saldo inicial en PEN', 5000), tasa('TEA o TREA de la oferta (%)', 5), dias(180), ['Base anual del contrato (360 o 365 días)',360,360,365,1]],
  (saldo, tasa, dias, base) => {
    if (![360,365].includes(base)) throw new Error('Introduce la base de 360 o 365 días indicada por tu entidad.');
    const interes = saldo * Math.expm1(Math.log1p(tasa / 100) * dias / base);
    return [['Total al vencimiento', saldo + interes, 'dinero'], ['Capital', saldo, 'dinero'], ['Intereses', interes, 'dinero']];
  });

agregar('PE', ['D13'], 'ahorrar-en-soles-o-dolares', 'Ahorrar en soles o dólares en Perú', 'Ahorro',
  'Calcula cuántos soles recuperarías de cada depósito y a qué cambio quedarían empatados.',
  'La entidad te vende los dólares al inicio y te los compra al final. Usa los dos tipos de cambio correspondientes y tasas efectivas para todo el plazo. El resultado presupone que tu gasto final será en soles.', fuentes.sbs,
  [dinero('Capital en soles', 10000, 0.01), valor('Tipo de venta inicial, PEN por USD', 3.8), valor('Tipo de compra final esperado, PEN por USD', 3.85), tasaEA('Rendimiento total del plazo en soles (%)', 4), tasaEA('Rendimiento total del plazo en dólares (%)', 2)],
  (capital, venta, compra, pen, usd) => {
    const saldoSoles = capital * (1 + pen / 100);
    const saldoDolares = capital / venta * (1 + usd / 100);
    return [['Depósito en soles al final', saldoSoles, 'dinero'], ['Depósito en dólares convertido a soles', saldoDolares * compra, 'dinero'], ['Tipo de compra de equilibrio', saldoSoles / saldoDolares, 'PEN/USD']];
  }, [['Moneda del gasto', 'Si vas a pagar en dólares, convertir todo a soles al final introduce una operación que quizá nunca harás. Para gastos en soles, observa cuánto tendría que moverse el tipo de compra para compensar el diferencial de tasas.']]);

// Cuotas mensuales vencidas. La tasa contractual y el indicador de coste se distinguen en cada formulario.
const mensualidadMX = (precio, enganche, tasaAnual, numero, cargos, apertura) => {
  const financiado = precio * (1 - enganche / 100);
  const pago = cuota(financiado, tasaAnual / 1200, numero);
  return [['Pago mensual con cargos', pago + cargos, 'dinero'], ['Capital financiado', financiado, 'dinero'], ['Intereses y cargos del financiamiento', (pago + cargos) * numero - financiado + apertura, 'dinero'], ['Desembolso inicial con apertura', precio - financiado + apertura, 'dinero']];
};
const camposCreditoMX = (precio, enganche, tasaAnual, numero, cargos, apertura) => [dinero('Precio en MXN', precio, 0.01), tasa('Enganche (%)', enganche, 0, 99.99), tasa('Tasa nominal anual fija (%)', tasaAnual), meses(numero), dinero('Seguros y cargos fijos por mes en MXN', cargos), dinero('Comisión inicial pagada en efectivo en MXN', apertura)];
const explicacionCAT = ['¿Dónde se usa el CAT?', 'La cuota se amortiza con la tasa contractual. El CAT permite comparar el costo anual del financiamiento con sus gastos. Introducir el CAT como tasa del préstamo y después sumar seguros puede contar un mismo costo dos veces. Contrasta el CAT informado y el calendario de pagos de cada oferta.'];
agregar('MX', ['H9'], 'credito-hipotecario-mexico', 'Calculadora de crédito hipotecario en México', 'Vivienda',
  'Estima el pago mensual, el enganche y el costo del financiamiento de una vivienda en pesos mexicanos.',
  'Supone tasa nominal fija dividida por doce y mensualidades iguales. Añade seguros constantes y comisión inicial pagada aparte. El desembolso inicial considera el enganche y la apertura. Suma por separado escrituración, avalúo e impuestos de adquisición.', fuentes.hipoteca,
  camposCreditoMX(1800000, 20, 10, 240, 450, 12000), mensualidadMX, [explicacionCAT]);
agregar('MX', ['P7'], 'credito-automotriz-mexico', 'Simulador de crédito automotriz en México', 'Crédito',
  'Calcula la mensualidad de un auto con enganche y separa el costo del financiamiento del precio de compra.',
  'Utiliza tasa fija nominal anual, pagos mensuales iguales y cargos mensuales constantes. Registra el seguro mensual únicamente si lo pagas junto con la mensualidad. Si hay un pago final extraordinario, elige el simulador oficial para ese esquema.', fuentes.auto,
  camposCreditoMX(320000, 20, 15, 48, 480, 2500), mensualidadMX, [explicacionCAT]);

agregar('MX', ['H10'], 'presupuesto-con-precalificacion-infonavit-fovissste', 'Presupuesto de vivienda con precalificación Infonavit o FOVISSSTE', 'Vivienda',
  'Usa el monto de tu precalificación oficial para saber cuánto te falta para comprar la vivienda que elegiste.',
  'Obtén el importe disponible del organismo y verifica si ya incluye el ahorro de tu subcuenta. Suma solo los recursos adicionales que todavía no estén incluidos. Compara ese total con el precio más los gastos a tu cargo.',
  ['FOVISSSTE · Simuladores oficiales de crédito','https://www.gob.mx/fovissste/es/acciones-y-programas/simuladores-de-creditos-fovissste?idiom=es'],
  [dinero('Crédito y subcuenta aplicables según la precalificación, en MXN', 900000), dinero('Ahorro adicional disponible', 100000), dinero('Precio de la vivienda', 1100000), dinero('Gastos adicionales a tu cargo', 35000)],
  (credito, ahorro, precio, gastos) => [['Recursos disponibles', credito + ahorro, 'dinero'], ['Faltante por cubrir', Math.max(0, precio + gastos - credito - ahorro), 'dinero'], ['Saldo sobrante', Math.max(0, credito + ahorro - precio - gastos), 'dinero']],
  [['Dónde obtener el monto', 'En Infonavit consulta la precalificación en Mi Cuenta Infonavit. En FOVISSSTE elige el simulador oficial de tu modalidad. La edad y el salario por sí solos son insuficientes para determinar el crédito autorizado.']]);

agregar('CL', ['H11'], 'credito-hipotecario-en-uf', 'Simulador de crédito hipotecario en UF en Chile', 'Vivienda',
  'Calcula el dividendo mensual en UF y cuánto representarían esas unidades en pesos al pagarlo.',
  'Resta el pie al precio en UF y amortiza el saldo con la tasa mensual pactada sobre UF. Suma los seguros mensuales expresados en UF. Para convertir el dividendo a pesos usa la UF del día de pago o un escenario identificado por ti.', fuentes.uf,
  [valor('Precio de la vivienda en UF', 3000), tasa('Pie (%)', 20, 0, 99.99), anios(20), tasa('Tasa contractual mensual sobre UF (%)', 0.35), ['Seguros mensuales en UF', 0.6, 0, 1000, 'any'], valor('UF del pago en pesos chilenos', 40000)],
  (precio, pie, anios, mensual, seguro, uf) => {
    const capital = precio * (1 - pie / 100);
    const dividendo = cuota(capital, mensual / 100, anios * 12) + seguro;
    return [['Dividendo con seguros', dividendo, 'UF'], ['Dividendo en pesos en la fecha elegida', dividendo * uf, 'dinero'], ['Saldo financiado al inicio', capital, 'UF']];
  });

agregar('CO', ['H12'], 'credito-vivienda-uvr-o-pesos', 'Crédito de vivienda en UVR o en pesos en Colombia', 'Vivienda',
  'Compara la cuota fija en pesos con la primera y la última cuota de un escenario de cuota constante en UVR.',
  'Utiliza dos tasas EA, una en pesos y otra sobre UVR. Para el escenario indexado aplica una variación anual constante desde el desembolso y convierte la cuota a los meses uno y final. Excluye seguros, subsidios y costos de formalización.', fuentes.uvr,
  [dinero('Valor del préstamo en COP', 150000000), anios(15), tasa('Tasa EA en pesos (%)', 12), tasa('Tasa EA sobre UVR (%)', 6), tasaEA('Variación anual esperada de la UVR (%)', 4)],
  (capital, anios, pesos, uvr, variacion) => {
    const numero = anios * 12;
    const fija = cuota(capital, Math.expm1(Math.log1p(pesos / 100) / 12), numero);
    const inicial = cuota(capital, Math.expm1(Math.log1p(uvr / 100) / 12), numero);
    return [['Cuota fija en pesos', fija, 'dinero'], ['Primera cuota UVR proyectada en pesos', inicial * (1 + variacion / 100) ** (1 / 12), 'dinero'], ['Última cuota UVR proyectada en pesos', inicial * (1 + variacion / 100) ** anios, 'dinero']];
  }, [['Qué representa la variación de la UVR', 'El Banco de la República certifica la unidad a partir de la variación del IPC. La cuota constante en unidades puede subir en pesos. Tu banco puede ofrecer otros sistemas de amortización con trayectorias diferentes.']]);

agregar('AR', ['H13'], 'credito-hipotecario-uva', 'Calculadora de crédito hipotecario UVA en Argentina', 'Vivienda',
  'Obtené la cuota en UVA y compará su valor en pesos bajo dos cotizaciones de la unidad.',
  'Convierte el préstamo inicialmente desembolsado a UVA, usa amortización francesa con TNA sobre UVA dividida por doce y multiplica la cuota en unidades por el valor de cada fecha. Los seguros y cargos de la cuota bancaria se abonan aparte.', fuentes.bcra,
  [dinero('Monto prestado en ARS', 50000000), valor('UVA al desembolso en ARS', 1500), tasa('TNA fija sobre UVA (%)', 6), anios(20), valor('UVA del pago en el escenario en ARS', 1650)],
  (capital, inicio, tasa, anios, fin) => {
    const uva = cuota(capital / inicio, tasa / 1200, anios * 12);
    return [['Cuota mensual en UVA', uva, 'UVA'], ['Cuota a valor UVA inicial', uva * inicio, 'dinero'], ['Cuota al valor UVA del escenario', uva * fin, 'dinero']];
  });

agregar('AR', ['H16'], 'actualizacion-alquiler-icl-ipc', 'Calculadora de alquiler por ICL o IPC en Argentina', 'Vivienda',
  'Actualizá el alquiler en pesos con los niveles de índice que correspondan a las fechas de tu contrato.',
  'Multiplicá el alquiler base por el índice final dividido por el inicial. Usá niveles de la misma serie y base, con las fechas y rezagos previstos en tu cláusula. Para IPC, usá el nivel del índice del INDEC y para ICL la serie diaria del BCRA.', fuentes.bcra,
  [dinero('Alquiler base en ARS', 350000), valor('Nivel del índice en la fecha base', 100), valor('Nivel del mismo índice en la fecha final', 120)],
  (importe, inicio, fin) => [['Alquiler actualizado', importe * fin / inicio, 'dinero'], ['Diferencia en pesos', importe * (fin / inicio - 1), 'dinero'], ['Variación entre fechas', (fin / inicio - 1) * 100, '%']],
  [['¿Puedo introducir la inflación mensual?', 'Los campos esperan niveles de índice. Un IPC de 120 frente a 100 implica un aumento del 20 %. Con porcentajes mensuales tendrías que encadenar primero los factores de variación. La periodicidad y el índice aplicables dependen del contrato.']]);

agregar('PE', ['H14'], 'cuota-credito-hipotecario-peru', 'Simulador de crédito hipotecario en Perú', 'Vivienda',
  'Calcula la cuota base de una hipoteca en soles y el primer pago al incorporar los seguros de tu cotización.',
  'Resta la inicial y el bono confirmado que reduce el principal. Convierte la TEA en tasa mensual y amortiza con cuotas iguales. El seguro de desgravamen ingresado corresponde al primer pago y puede disminuir con el saldo. Compara la TCEA en la hoja resumen de la entidad.', fuentes.sbs,
  [dinero('Precio de la vivienda en PEN', 250000), tasa('Cuota inicial (%)', 20, 0, 99.99), dinero('Bono confirmado aplicado al capital', 0), tasa('TEA contractual (%)', 8), anios(20), dinero('Desgravamen del primer mes en PEN', 70), dinero('Seguro del inmueble del primer mes en PEN', 30)],
  (precio, inicial, bono, tea, anios, seguro, inmueble) => {
    const capital = precio * (1 - inicial / 100) - bono;
    if (capital <= 0) throw new Error('Elige un crédito con capital pendiente después de la inicial y el bono.');
    const base = cuota(capital, Math.expm1(Math.log1p(tea / 100) / 12), anios * 12);
    return [['Primer pago con los dos seguros', base + seguro + inmueble, 'dinero'], ['Cuota de capital e interés', base, 'dinero'], ['Capital financiado', capital, 'dinero']];
  });

agregar('CO', ['P8'], 'cuota-credito-vehiculo-colombia', 'Simulador de crédito de vehículo en Colombia', 'Crédito',
  'Pasa de la tasa efectiva anual de tu oferta a la cuota mensual del vehículo, con inicial y seguro fijo.',
  'Calcula la tasa mensual equivalente como la raíz duodécima de uno más la EA menos uno. Amortiza el préstamo en cuotas iguales y añade el seguro indicado. Supone que el crédito no tiene cuota final extraordinaria ni periodos de gracia.', fuentes.sfc,
  [dinero('Precio del vehículo en COP', 65000000), tasa('Cuota inicial (%)', 20, 0, 99.99), tasa('Tasa efectiva anual (%)', 18), meses(48), dinero('Seguro y otros cargos fijos mensuales', 100000)],
  (precio, inicial, ea, numero, seguro) => {
    const capital = precio * (1 - inicial / 100);
    const pago = cuota(capital, Math.expm1(Math.log1p(ea / 100) / 12), numero);
    return [['Cuota mensual con cargos', pago + seguro, 'dinero'], ['Monto financiado', capital, 'dinero'], ['Intereses totales', pago * numero - capital, 'dinero']];
  });

const costeEfectivo = (neto, pago, numero) => {
  // El pago de una anualidad crece de forma monótona con la tasa, también para tasas negativas.
  let bajo = -1;
  let alto = Math.max(1, pago / neto);
  for (let i = 0; i < 160; i++) {
    const medio = (bajo + alto) / 2;
    if (cuota(neto, medio, numero) < pago) bajo = medio;
    else alto = medio;
  }
  const tasa = (bajo + alto) / 2;
  return [['Costo efectivo anual estimado', Math.expm1(12 * Math.log1p(tasa)) * 100, '%'], ['Total de las cuotas', pago * numero, 'dinero'], ['Diferencia frente al monto recibido', pago * numero - neto, 'dinero']];
};
agregar('MX', ['P9','G24'], 'cat-credito-cuotas-fijas', 'Calculadora del CAT de un crédito con pagos mensuales en México', 'Crédito',
  'Estima el costo anual total de un crédito de calendario regular a partir del efectivo recibido y sus pagos.',
  'Introduce el monto neto después de los cargos de apertura aplicables y el pago completo sin IVA de intereses ni comisiones. Supone un solo desembolso, primer pago al mes y pagos iguales cada mes. Descuenta las cuotas hasta igualar el monto neto y anualiza la tasa mensual por capitalización.', fuentes.cat,
  [dinero('Monto neto recibido sin IVA de cargos, en MXN', 10000, 0.01), dinero('Pago mensual completo sin IVA, en MXN', 980, 0.01), meses(12)], costeEfectivo,
  [['Qué significa el CAT', 'El costo anual total reúne intereses y los costos inherentes al crédito en un porcentaje anual comparable. Dos ofertas con igual tasa de interés pueden tener distintos CAT si difieren las comisiones. Para fechas irregulares, cargos extraordinarios o tarjetas utiliza el cálculo oficial aplicable del Banco de México.']]);
agregar('PE', ['P13','G30'], 'tcea-prestamo-cuotas-fijas', 'Calculadora de TCEA de un préstamo en Perú', 'Crédito',
  'Estima la tasa de costo efectivo anual a partir del efectivo neto que recibes y las cuotas de tu cronograma.',
  'Introduce los fondos efectivamente recibidos después de los gastos iniciales y la cuota con seguros y gastos aplicables. El ejemplo supone doce meses iguales por año, primera cuota al mes y pagos uniformes. La tasa anual es la que iguala el préstamo neto con el valor actual de esos pagos.', fuentes.sbs,
  [dinero('Monto neto recibido en PEN', 5000, 0.01), dinero('Cuota total mensual en PEN', 460, 0.01), meses(12)], costeEfectivo,
  [['¿Por qué difiere de la TEA?', 'La TEA expresa el interés efectivo. La TCEA refleja el costo total aplicable al préstamo, incluidos los conceptos que correspondan en la hoja resumen. Si el desgravamen cambia cada mes o las fechas tienen intervalos distintos, compara el cronograma íntegro y la TCEA informada por la entidad.']]);

agregar('CL', ['P14','G28'], 'cae-credito-consumo', 'Calculadora de CAE de un crédito de consumo en Chile', 'Crédito',
  'Calcula la carga anual equivalente estimada y el costo total de un crédito en pesos con cuotas mensuales iguales.',
  'Usa el monto líquido recibido y la cuota que incluye los cargos aplicables, con primer pago al mes. Encuentra la carga mensual equivalente que iguala el monto líquido con el valor actual de las cuotas y multiplícala por doce. Verifica los datos en tu cotización.', fuentes.cae,
  [dinero('Monto líquido recibido en CLP', 2000000, 0.01), dinero('Cuota total mensual en CLP', 100000, 0.01), meses(24)],
  (neto, pago, numero) => {
    let bajo = -1;
    let alto = Math.max(1, pago / neto);
    for (let i = 0; i < 160; i++) {
      const medio = (bajo + alto) / 2;
      if (cuota(neto, medio, numero) < pago) bajo = medio;
      else alto = medio;
    }
    return [['CAE estimada', (bajo + alto) / 2 * 1200, '%'], ['Costo total del crédito en cuotas', pago * numero, 'dinero'], ['Costo sobre el monto líquido', pago * numero - neto, 'dinero']];
  }, [['¿Cómo comparar dos CAE?', 'Solicita cotizaciones por el mismo importe y plazo. El porcentaje resume el costo anual y el monto total muestra cuántos pesos pagarías. Las cuotas variables, los períodos de gracia y los pagos extraordinarios requieren modelar sus fechas e importes reales.']]);

agregar('AR', ['P12'], 'cuotas-sin-interes-o-contado', 'Cuotas sin interés o contado en Argentina', 'Crédito',
  'Compará el descuento de contado con el valor de tus cuotas de hoy, usando tu escenario mensual de inflación.',
  'Descuenta cada cuota por la inflación mensual indicada y suma sus valores actuales. Elegí si la primera vence hoy o al próximo mes. Usá el precio financiado completo, que puede diferir del precio al contado aun cuando las cuotas se anuncien sin interés.', fuentes.bcra,
  [dinero('Precio de contado en ARS', 90000), dinero('Suma de las cuotas en ARS', 100000), meses(6), tasaEA('Inflación mensual esperada (%)', 3), ['Primer pago (0 hoy, 1 dentro de un mes)',1,0,1,1]],
  (contado, total, numero, inflacion, primerMes) => {
    let presente = 0;
    for (let i = 0; i < numero; i++) presente += total / numero / (1 + inflacion / 100) ** (i + primerMes);
    return [['Valor actual de las cuotas', presente, 'dinero'], ['Precio de contado', contado, 'dinero'], ['Ahorro al elegir cuotas, en pesos de hoy', contado - presente, 'dinero']];
  });

agregar('AR', ['E2','G29'], 'convertir-tna-a-tea', 'Conversor de TNA a TEA en Argentina', 'Conversores',
  'Pasá de una tasa nominal anual a una efectiva según cada cuántos días capitaliza tu inversión.',
  'Usa una base de 365 días. Multiplicá la TNA por días/365 para hallar la tasa del periodo y capitalizala 365/días veces. Supone que podés reinvertir intereses a la misma tasa.',
  ['Ministerio de Economía de Argentina · TNA, TEA y costo financiero total','https://www.argentina.gob.ar/economia/inclusion-financiera/tarjeta-de-credito'],
  [tasa('Tasa nominal anual (%)', 40, 0, 1000), plazo('Días entre capitalizaciones', 30, 365)],
  (tna, dias) => [['Tasa efectiva anual', 100 * Math.expm1(365 / dias * Math.log1p(tna / 100 * dias / 365)), '%'], ['Tasa por periodo', tna * dias / 365, '%']],
  [['TNA, TEA o CFT', 'La TNA expresa una tasa de referencia anual. La TEA incorpora la capitalización entre periodos. Si estás comparando préstamos, el CFT también incorpora comisiones y otros gastos aplicables. Dos préstamos con igual TEA pueden tener costos finales distintos.']]);

agregar('CO', ['E3','G26'], 'tasa-mensual-a-efectiva-anual', 'Convertir tasa mensual a efectiva anual en Colombia', 'Conversores',
  'Calcula la tasa EA que corresponde a una tasa efectiva mes vencido.',
  'Eleva uno más la tasa mensual a doce periodos y resta uno. Una tasa anticipada se aplica sobre un valor distinto y requiere convertirse a vencida antes de usar este formulario.', fuentes.sfc,
  [tasaEA('Tasa efectiva mes vencido (%)', 1)],
  mensual => [['Tasa efectiva anual', 100 * Math.expm1(12 * Math.log1p(mensual / 100)), '%']],
  [['Por qué el 1 % mensual supera el 12 % EA', 'Con capitalización, el segundo mes genera interés sobre el saldo del primero. Doce periodos de 1 % equivalen aproximadamente a 12,68 % EA. Para comparar ofertas conviértelas a la misma periodicidad y separa los gastos cobrados aparte.']]);

agregar('PE', ['E4'], 'convertir-tea-a-tem', 'Conversor de TEA a TEM en Perú', 'Conversores',
  'Calcula la tasa efectiva mensual equivalente a una tasa efectiva anual de crédito o depósito.',
  'Toma la raíz duodécima de uno más la TEA y resta uno. Representa doce periodos iguales por año. Para cuotas con fechas reales, el contrato puede usar días efectivos sobre la base pactada.', fuentes.sbs,
  [tasaEA('Tasa efectiva anual (%)', 12)],
  anual => [['Tasa efectiva mensual', 100 * Math.expm1(Math.log1p(anual / 100) / 12), '%']]);

const convertirIndice = (unidades, importe, cotizacion) => [['Valor en pesos de las unidades indicadas', unidades * cotizacion, 'dinero'], ['Unidades equivalentes al importe en pesos', importe / cotizacion, 'unidades']];
function conversorIndice(pais, ids, unidad, fecha, ejemplo, fuente, articulo, etiqueta = `Pesos por ${unidad} en tu fecha`, nota = '') {
  agregar(pais, ids, `convertir-${unidad.toLowerCase()}-a-pesos`, `Conversor de ${unidad} a pesos y de pesos a ${unidad}`, 'Conversores',
    `Convierte un importe en ${unidad} a moneda local o calcula cuántas unidades corresponden a una suma en pesos.`,
    `Las dos conversiones son independientes. Multiplica las unidades por la cotización y divide los pesos por esa misma cifra para el sentido inverso. El valor precargado corresponde al ${fecha}.${nota} Para otra fecha, consulta la serie oficial y sustituye el valor.`, fuente,
    [[`Cantidad en ${unidad}`, 10, 0, 1e12, 'any'], dinero(`Importe en pesos (${monedas[pais]})`, 100000), valor(etiqueta, ejemplo)], convertirIndice, articulo);
}
// 01-01 · La UF cambia cada día y la mayoría de las búsquedas piden su valor de hoy («cuánto es 30 UF»): el valor
// precargado se fecha en la propia etiqueta (SII, tabla de 2027: 41.686,55 el 01-01-2027), nunca como «actual».
conversorIndice('CL', ['E5','G27'], 'UF', '1/1/2027', 41686.55,
  ['SII Chile · Tabla oficial diaria de la UF en 2027','https://www.sii.cl/valores_y_fechas/uf/uf2027.htm'],
  [['¿Por qué cambian los pesos de una misma cantidad de UF?', 'La UF es una unidad reajustable vinculada al IPC. Una obligación de 10 UF conserva esa cantidad de unidades, mientras que los pesos necesarios para pagarla varían con la fecha. Confirma cuál establece tu contrato.']],
  'Pesos por UF el 1/1/2027 (cámbialo por el de tu fecha)', ' La UF cambia cada día: el Banco Central de Chile publica cada mes los valores hasta el día 9 del mes siguiente y el SII los recoge en su tabla diaria.');
conversorIndice('CO', ['E7'], 'UVR', '14/12/2026', 422.0357,
  ['Banco de la República · Boletín 28 de 2026, valores de la UVR','https://www.banrep.gov.co/sites/default/files/reglamentacion/archivos/junta-directiva-boletin-28-2026.pdf'],
  [['Qué fecha aplicar', 'El banco central certifica la unidad para cada día. En un crédito puede haber fechas distintas para el desembolso, la actualización del saldo y el pago de una cuota. Para contrastar tu extracto usa exactamente la fecha del movimiento.']]);
// 01-01 · A100-01 SEO-03: la UVA sube en Google (194 impr. en posición 10,2 del 24 al 30-12) con un valor del 23/11 sin
// fecha en la etiqueta. Mismo trato que la UF: valor del BCRA (serie 31, API de estadísticas v4.0) del 01-01-2027, fechado.
conversorIndice('AR', ['E6'], 'UVA', '1/1/2027', 2264.49, fuentes.bcra,
  [['UVA y UVI', 'El BCRA publica ambas unidades por separado. Elegí la serie UVA si es la que figura en tu préstamo o depósito y copiá el valor del día previsto en el contrato.']],
  'Pesos por UVA el 1/1/2027 (cambialo por el de tu fecha)', ' El BCRA publica un valor de la UVA para cada día del calendario.');

agregar('AR', ['I10'], 'rendimiento-cedears-pesos-dolares', 'Rendimiento de CEDEARs en pesos y dólares', 'Inversión',
  'Compará el retorno de tu operación en pesos con el resultado medido al tipo de cambio CCL de cada fecha.',
  'Ingresá precios en pesos por certificado y cantidad de CEDEARs. Al importe de venta restale sus costos; al importe de compra sumale los suyos. Cada flujo en pesos se convierte a dólares al CCL de su propia fecha. El ejemplo corresponde a una compra y una venta sin dividendos, canjes ni cambios de ratio entre fechas.', fuentes.cedear,
  [plazo('Cantidad de CEDEARs', 10, 1e8), dinero('Precio de compra por CEDEAR en ARS', 18000, 0.01), dinero('Precio de venta por CEDEAR en ARS', 22000, 0.01), valor('CCL de compra en ARS por USD', 1200), valor('CCL de venta en ARS por USD', 1400), dinero('Costos totales de compra en ARS', 500), dinero('Costos totales de venta en ARS', 600)],
  (cantidad, compra, venta, cambioInicial, cambioFinal, comisionCompra, comisionVenta) => {
    const inicial = compra * cantidad + comisionCompra;
    const final = venta * cantidad - comisionVenta;
    const inicialUSD = inicial / cambioInicial;
    const finalUSD = final / cambioFinal;
    return [['Resultado en pesos', final - inicial, 'dinero'], ['Rendimiento en pesos', (final / inicial - 1) * 100, '%'], ['Resultado medido en dólares', finalUSD - inicialUSD, 'USD'], ['Rendimiento en dólares', (finalUSD / inicialUSD - 1) * 100, '%']];
  }, [['¿Hay que multiplicar por el ratio?', 'El ratio relaciona certificados con acciones del exterior. Cuando ambos precios son por certificado y el ratio permanece igual, multiplicarlos por ese ratio distorsiona el resultado. Si hubo un cambio de ratio o un split, reconciliá antes las cantidades y el costo por certificado.']]);

// 31-12 · Circular SII 50 de 09-12-2026: tabla de enero de 2027 en UTM igual a la vigente; UTM de enero 73.239. URL igual.
agregar('CL', ['T4'], 'calcular-sueldo-liquido-chile', 'Calculadora de sueldo líquido en Chile para 2027', 'Ingresos',
  'Reconstruye tu sueldo líquido con los haberes y las cotizaciones de tu liquidación y calcula el impuesto mensual.',
  'Para una remuneración ordinaria dependiente, resta las cotizaciones deducibles ya topadas por tu empleador. Aplica al saldo el factor y la rebaja del tramo SII según la UTM del mes. Añade haberes no imponibles y resta los descuentos adicionales que correspondan.',
  ['SII Chile · Circular 50 de 2026, tablas del impuesto único de segunda categoría para enero de 2027','https://www.sii.cl/normativa_legislacion/circulares/2026/circu50.pdf'],
  [dinero('Haberes imponibles y tributables en CLP', 1500000), dinero('AFP y comisión a cargo del trabajador', 165000), dinero('Salud y cesantía deducibles a cargo del trabajador', 114000), dinero('Haberes no imponibles ni tributables', 50000), dinero('Otros descuentos del líquido', 0), valor('UTM del mes en pesos (enero de 2027)', 73239)],
  (bruto, afp, salud, haberes, otros, utm) => {
    if (afp + salud > bruto) throw new Error('Las cotizaciones introducidas superan el sueldo imponible.');
    const base = bruto - afp - salud;
    const tramos = [[13.5,0,0],[30,0.04,0.54],[50,0.08,1.74],[70,0.135,4.49],[90,0.23,11.14],[120,0.304,17.8],[310,0.35,23.32],[Infinity,0.4,38.82]];
    const [,factor, rebaja] = tramos.find(([limite]) => base <= limite * utm);
    const impuesto = Math.max(0, Math.round(base * factor - rebaja * utm));
    return [['Sueldo líquido estimado', base - impuesto + haberes - otros, 'dinero'], ['Impuesto único mensual', impuesto, 'dinero'], ['Renta líquida imponible para el impuesto', base, 'dinero']];
  }, [['Qué cotizaciones introducir', 'Busca en tu liquidación la AFP, su comisión y las cotizaciones obligatorias a tu cargo. Incluye solo los importes deducibles en esos campos y lleva los descuentos voluntarios sin beneficio tributario a «Otros descuentos». Se excluyen reliquidaciones y regímenes especiales.']]);

// 31-12 · Anexo 8 de la RMF para 2027 (DOF 29-12-2026, apartado B.V): tarifa mensual idéntica a la de 2026. Corrige el límite
// inferior del tramo del 34 %: 141.880,67 (los dos anexos oficiales), no 141.880,68. URL igual.
agregar('MX', ['T5'], 'isr-nomina-mensual-2026', 'Calculadora del ISR mensual de nómina en México en 2027', 'Ingresos',
  'Ubica el ingreso gravable mensual en la tarifa del SAT y calcula el ISR antes y después del subsidio que te corresponde.',
  'Para un mes completo con sueldo ordinario sujeto a retención, aplica la tarifa mensual del Anexo 8 de la Resolución Miscelánea Fiscal para 2027, igual a la de 2026. A la cuota fija suma el porcentaje sobre el excedente del límite inferior y resta el subsidio acreditable indicado en tu recibo. Excluye pagos por separación y casos con excepción de retención.',
  ['SAT · Anexo 8 de la Resolución Miscelánea Fiscal para 2027, tarifa mensual','https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/documentos2027/rmf/anexos/Anexo8_RMF2027_DOF-29122026.pdf'],
  [dinero('Ingreso gravable mensual en MXN', 20000), dinero('Subsidio para el empleo aplicable en ese mes', 0)],
  (ingreso, subsidio) => {
    const tramos = [[0,0,0],[0.01,0,1.92],[844.6,16.22,6.4],[7168.52,420.95,10.88],[12598.03,1011.68,16],[14644.65,1339.14,17.92],[17533.65,1856.84,21.36],[35362.84,5665.16,23.52],[55736.69,10457.09,30],[106410.51,25659.23,32],[141880.67,37009.69,34],[425642,133488.54,35]];
    const [limite, fija, tasa] = tramos.findLast(([limite]) => limite <= ingreso);
    const causado = Math.round((fija + (ingreso - limite) * tasa / 100) * 100) / 100;
    return [['ISR estimado a retener', Math.max(0, causado - subsidio), 'dinero'], ['ISR antes del subsidio', causado, 'dinero'], ['Tasa marginal del tramo', tasa, '%']];
  });

agregar('MX', ['T6'], 'aguinaldo-proporcional-mexico', 'Calculadora de aguinaldo proporcional en México', 'Ingresos',
  'Calcula el aguinaldo bruto a partir del salario diario ordinario, la prestación anual y los días computables.',
  'Multiplica el salario diario por los días de aguinaldo pactados y por la fracción del año trabajada. Para el régimen general de la Ley Federal del Trabajo, el mínimo anual es de 15 días. Usa la base salarial que corresponda a tu modalidad de pago.',
  ['PROFEDET · Aguinaldo y derechos laborales','https://www.gob.mx/profedet/articulos/la-profedet-es-tu-aliada-en-el-pago-del-aguinaldo-conoce-todo-sobre-este-tema-y-haz-valer-tu-derecho?idiom=es'],
  [dinero('Salario diario ordinario en MXN', 500), ['Días de aguinaldo por año completo',15,15,365,0.5], ['Días computables trabajados en el año',180,0,366,1], ['Días naturales del año',365,365,366,1]],
  (salario, derecho, trabajados, base) => {
    if (trabajados > base) throw new Error('Los días computables no pueden superar los días del año.');
    return [['Aguinaldo bruto proporcional', salario * derecho * trabajados / base, 'dinero'], ['Días de aguinaldo generados', derecho * trabajados / base, 'días']];
  });

agregar('CO', ['T7'], 'calcular-cuatro-por-mil', 'Calculadora del 4 por mil en Colombia', 'Fiscalidad',
  'Calcula el GMF sobre la parte gravada de un movimiento en pesos y el débito total si la entidad lo cobra aparte.',
  'Introduce el movimiento y la parte que tu entidad te aplica como exenta. La base restante se multiplica por 0,004 (tarifa del art. 872 del Estatuto Tributario). El simulador no determina el derecho a la exención: depende de tu entidad y de tus movimientos del mes, y su forma de aplicarse está en revisión judicial (revisado el 21-12-2026).',
  ['DIAN · Concepto 6727 de 2026 sobre la exención del GMF (arts. 879 y 881-1 del Estatuto Tributario)','https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_6727_2026.htm'],
  [dinero('Monto del movimiento en COP', 1000000), dinero('Parte exenta que te aplica tu entidad en COP', 0)],
  (monto, exento) => {
    if (exento > monto) throw new Error('La porción exenta no puede superar el movimiento.');
    const base = monto - exento;
    return [['GMF del movimiento', base * 0.004, 'dinero'], ['Base gravada', base, 'dinero'], ['Débito total si pagas el GMF aparte', monto + base * 0.004, 'dinero']];
  });

agregar('CO', ['T8'], 'prima-de-servicios-y-cesantias', 'Calculadora de prima de servicios y cesantías en Colombia', 'Ingresos',
  'Calcula por separado la prima del semestre, las cesantías causadas y los intereses sobre esas cesantías.',
  'Para un contrato laboral ordinario con derecho a ambas prestaciones, introduce cada base salarial computable, incluido el auxilio de transporte cuando corresponda. La prima usa los días del semestre y las cesantías los días del año pendientes de liquidar. El interés legal se prorratea sobre las cesantías causadas. El auxilio de transporte entra en la base si ganas hasta dos salarios mínimos: en 2027 es de 294.254 COP, con un salario mínimo de 1.927.746 COP, así que el tope es 3.855.492 COP (decretos 1985 y 1986 de 2026). La prima se paga en dos partes, hasta el 30 de junio y hasta el 20 de diciembre; las cesantías se consignan en tu fondo antes del 15 de febrero y sus intereses se te pagan a más tardar el 31 de enero.',
  ['Ministerio de Justicia de Colombia · Liquidación de un contrato de trabajo','https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/Como-liquidar-un-contrato-de-trabajo.aspx'],
  [dinero('Base mensual de prima en COP', 2200000), ['Días computables para la prima',180,0,180,1], dinero('Base mensual de cesantías en COP', 2200000), ['Días computables para cesantías en el año',360,0,360,1]],
  (basePrima, diasPrima, baseCesantias, diasCesantias) => {
    const cesantias = baseCesantias * diasCesantias / 360;
    return [['Prima de servicios', basePrima * diasPrima / 360, 'dinero'], ['Cesantías causadas', cesantias, 'dinero'], ['Intereses de cesantías del periodo', cesantias * diasCesantias / 360 * 0.12, 'dinero']];
  });
paginas.at(-1).edicion = '30 de diciembre de 2026';
paginas.at(-1).fuentesExtra = [['Presidencia de Colombia · Decreto 1985 de 2026, salario mínimo de 2027','https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201985%20DEL%2023%20DE%20DICIEMBRE%20DE%202026.pdf'], ['Presidencia de Colombia · Decreto 1986 de 2026, auxilio de transporte de 2027','https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201986%20DEL%2023%20DE%20DICIEMBRE%20DE%202026.pdf']];

agregar('PE', ['T9'], 'gratificacion-y-cts-peru', 'Calculadora de gratificación y CTS en Perú', 'Ingresos',
  'Estima la gratificación, la bonificación extraordinaria y la CTS del régimen privado general usando sus periodos respectivos.',
  'Para la gratificación usa los meses calendario completos computables de enero a junio o julio a diciembre. Para la CTS introduce los meses y días computables del semestre noviembre–abril o mayo–octubre. La base CTS incorpora un sexto de la última gratificación semestral percibida, sin la bonificación extraordinaria.',
  ['Ministerio de Trabajo del Perú · Calcula tus beneficios sociales','https://www.gob.pe/72288-calcula-tus-beneficios-sociales'],
  [dinero('Remuneración mensual computable para gratificación en PEN', 2400), ['Meses completos para la gratificación',6,0,6,1], ['Bonificación de EsSalud (9 %) o EPS (6,75 %)',9,6.75,9,'any'], dinero('Base mensual CTS antes de sumar 1/6 de gratificación', 2400), dinero('Última gratificación semestral percibida', 2400), ['Meses computables para CTS',6,0,6,1], ['Días adicionales computables para CTS',0,0,29,1]],
  (sueldo, mesesGrat, bonificacion, base, gratAnterior, mesesCTS, dias) => {
    if (![6.75,9].includes(bonificacion)) throw new Error('Indica 9 para EsSalud o 6,75 para EPS.');
    if (mesesCTS === 6 && dias > 0) throw new Error('El periodo de CTS no puede superar seis meses.');
    const grat = sueldo * mesesGrat / 6;
    return [['Gratificación ordinaria', grat, 'dinero'], ['Bonificación extraordinaria', grat * bonificacion / 100, 'dinero'], ['CTS estimada del periodo', (base + gratAnterior / 6) * (mesesCTS / 12 + dias / 360), 'dinero']];
  }, [['Antes de copiar tu sueldo', 'Incluye la asignación familiar y los conceptos computables en cada base. Los trabajadores de regímenes especiales pueden tener otras condiciones. Selecciona únicamente los periodos en que corresponde el beneficio.']]);

agregar('MX', ['T10'], 'proyeccion-ahorro-afore', 'Proyección de ahorro en tu Afore en México', 'Jubilación',
  'Estima el saldo que podrías acumular y cuánto provendría de tus aportaciones futuras.',
  'Introduce aportaciones mensuales que efectivamente se abonarían a la cuenta, al final de cada mes. El rendimiento anual efectivo supuesto debe ser neto de comisiones. Para proyectar en pesos de hoy usa rendimiento real y aportaciones constantes en poder adquisitivo.', fuentes.afore,
  [dinero('Saldo actual en MXN', 100000), dinero('Aportaciones mensuales totales en MXN', 1800), anios(20), tasaEA('Rendimiento efectivo anual neto elegido (%)', 4)],
  (saldo, aporte, anios, tasa) => {
    const total = futuro(saldo, aporte, tasa / 100, anios * 12);
    return [['Saldo estimado al final', total, 'dinero'], ['Saldo inicial más aportaciones', saldo + aporte * anios * 12, 'dinero'], ['Rendimiento acumulado del escenario', total - saldo - aporte * anios * 12, 'dinero']];
  }, [['¿Sirve para conocer mi pensión mensual?', 'El resultado es un saldo de ahorro. Para una estimación de pensión usa el simulador oficial de tu régimen, que incorpora variables como semanas cotizadas, edad y modalidad de retiro.']]);

export default paginas;

const lif2026 = ['Cámara de Diputados de México · Ley de Ingresos de la Federación 2026','https://gaceta.diputados.gob.mx/PDF/66/2025/oct/DOF07NOV2025-LeyIngresos2026.pdf'];
const lif2027 = ['SHCP · Ley de Ingresos de la Federación 2027','https://www.finanzaspublicas.hacienda.gob.mx/work/models/Finanzas_Publicas/docs/paquete_economico/lif/lif_2027.pdf'];
const uma = ['INEGI · UMA de 2026','https://inegi.org.mx/contenidos/saladeprensa/boletines/2026/uma/UMA2026.pdf'];
// 31-12 · UVT 2027 = 55.673 COP (DIAN, Resolución 000045 de 23-12-2026, art. 1, leída en el PDF firmado: «regirá durante
// el año gravable 2027»). La de 2026 (52.374 COP) se conserva para las operaciones de 2026. Las cifras van escritas
// dentro de cada cálculo porque la función se ejecuta también en el navegador, sin acceso a constantes del módulo.
const uvt = ['DIAN · Resolución 000045 de 2026, valor de la UVT para el año 2027','https://www.dian.gov.co/normatividad/Normatividad/Resolucion-000045-23-12-2026.pdf'];
const uvt2026 = ['DIAN · Valor de la UVT para el año 2026','https://www.dian.gov.co/aduanas/Documents/Cuadro-Valores-Patrimonio-Garantias-UA-2026.pdf'];
const utm = ['SII · Valor de la UTM por mes en 2026','https://www.sii.cl/valores_y_fechas/utm/utm2026.htm'];
const uit = ['SUNAT · Valores anuales de la UIT','https://www.sunat.gob.pe/indicestasas/uit.html'];

agregar('MX', ['F7'], 'retencion-isr-intereses-capital', 'Retención de ISR sobre intereses en México en 2026 y 2027', 'Fiscalidad',
  'Estima la retención provisional sobre capital para una inversión que puede abarcar dos ejercicios fiscales.',
  'Para capital constante sujeto al régimen general, separa los días de cada ejercicio. La tasa anual es del 0,90 % en 2026 y del 0,68 % en 2027. Ambos años tienen 365 días. Si varía el capital, calcula cada periodo de saldo constante por separado.', lif2026,
  [dinero('Capital sujeto a retención en MXN', 100000), ['Días invertidos en 2026',100,0,365,1], ['Días invertidos en 2027',0,0,365,1]],
  (saldo, dias2026, dias2027) => {
    const primero = saldo * 0.009 * dias2026 / 365;
    const segundo = saldo * 0.0068 * dias2027 / 365;
    return [['Retención provisional estimada', primero + segundo, 'dinero'], ['Parte de 2026', primero, 'dinero'], ['Parte de 2027', segundo, 'dinero']];
  }, [['Base y declaración anual', 'La retención se calcula sobre el capital que genera los intereses. El impuesto definitivo y las cantidades que debas declarar pueden depender del interés real y de tu situación fiscal. Comprueba los importes de tu constancia.']]);

agregar('MX', ['F8'], 'isr-dividendos-y-acciones-en-bolsa', 'ISR sobre dividendos y ganancias en bolsa en México', 'Fiscalidad',
  'Separa la retención adicional de dividendos mexicanos del impuesto sobre la ganancia bursátil elegible de una persona física.',
  'Introduce solo dividendos de sociedades mexicanas sujetos al impuesto adicional del artículo 140, y la ganancia fiscal neta positiva del ejercicio que cumpla el artículo 129. El impuesto bursátil se aplica a la ganancia fiscal y la retención de dividendos a la distribución sujeta.',
  ['SAT · Artículo 129, enajenación de acciones en bolsa','https://wwwmat.sat.gob.mx/articulo/59621/articulo-129'],
  [dinero('Dividendos sujetos al impuesto adicional en MXN', 10000), dinero('Ganancia fiscal bursátil elegible del ejercicio en MXN', 30000)],
  (dividendos, ganancia) => [['Retención adicional sobre dividendos', dividendos * 0.1, 'dinero'], ['Impuesto definitivo sobre ganancia elegible', ganancia * 0.1, 'dinero']],
  [['Qué significa la cifra de dividendos', 'La retención adicional del 10 % tiene su propia mecánica. La acumulación de dividendos y el eventual acreditamiento del impuesto pagado por la sociedad requieren revisar la constancia. El precio total que recibiste al vender acciones tampoco es la ganancia fiscal.']]);

agregar('MX', ['F9'], 'uma-salario-minimo-2026', 'Salario mínimo 2027 y UMA en México, en pesos', 'Fiscalidad',
  'Convierte una referencia diaria a pesos con el salario mínimo de 2027 de tu zona o con la UMA vigente.',
  // A23 · mínimos de 2027 publicados por la Conasami (DOF 21-12-2026): 348,12 MXN zona general y 462,91 MXN frontera norte,
  // desde el 1 de enero de 2027. La UMA de 2027 la publica el INEGI el 7 de enero y rige desde el 1 de febrero: hasta
  // entonces se usa la de 2026.
  'Multiplica el número de unidades por el valor diario. Los salarios mínimos de 2027 son de 348,12 MXN en la zona general y 462,91 MXN en la Zona Libre de la Frontera Norte, desde el 1 de enero de 2027 (en 2026 eran 315,04 y 440,87 MXN). La UMA de 117,31 MXN rige desde el 1 de febrero de 2026 hasta el 31 de enero de 2027; la de 2027 la publica el INEGI en enero. Para una UMA mensual o anual utiliza su valor oficial específico.', uma,
  [['Número de unidades diarias',10,0,1e8,'any']],
  cantidad => [['Importe si son salarios mínimos de 2027 de la zona general', cantidad * 348.12, 'dinero'], ['Importe si son salarios mínimos de 2027 de frontera norte', cantidad * 462.91, 'dinero'], ['Importe si son UMA diarias (vigente hasta el 31 de enero de 2027)', cantidad * 117.31, 'dinero']],
  [['Qué unidad escoger', 'Localiza la unidad que nombra el contrato, trámite o norma. La UMA sirve como referencia de obligaciones. El salario mínimo depende de la zona y puede existir un mínimo profesional aplicable a una ocupación.']]);
paginas.at(-1).edicion = '30 de diciembre de 2026';
paginas.at(-1).fuentesExtra = [['Conasami · Incremento a los salarios mínimos para 2027','https://www.gob.mx/conasami/articulos/incremento-a-los-salarios-minimos-para-2027?idiom=es']];

agregar('CO', ['F10'], 'retencion-rendimientos-uvt-2026', 'Retención sobre rendimientos financieros y UVT en Colombia en 2026', 'Fiscalidad',
  'Mide la retención sobre el rendimiento gravado y expresa ese rendimiento en UVT de 2026.',
  'Aplica la tarifa confirmada por el pagador al rendimiento sujeto a retención. El valor de la UVT es de 55.673 COP para el año gravable 2027 (Resolución DIAN 000045 de 2026) y de 52.374 COP para 2026: usa el del año de tu operación. La tarifa y la base dependen del instrumento y de la operación. El ejemplo del 4 % corresponde a títulos de renta fija comprendidos en el decreto.',
  ['DIAN · Decreto 1625 de 2016, retención sobre rendimientos financieros','https://normograma.dian.gov.co/dian/compilacion/docs/pdf/decreto_1625_2016.pdf'],
  [dinero('Rendimiento gravado en COP', 500000), tasa('Retención aplicable a tu operación (%)', 4)],
  (interes, retencion) => [['Retención estimada', interes * retencion / 100, 'dinero'], ['Rendimiento después de retener', interes * (1 - retencion / 100), 'dinero'], ['Rendimiento bruto en UVT de 2027', interes / 55673, 'UVT'], ['Rendimiento bruto en UVT de 2026 (operaciones de 2026)', interes / 52374, 'UVT']],
  [['Cómo leer un certificado', 'Distingue el capital devuelto del interés o descuento generado. Confirma la clasificación del producto con la entidad antes de trasladar a otro instrumento la tarifa observada en un CDT.']]);

// A25 · Enero de 2027: Resolución SFC 2148 de 29-12-2026, art. 1 (leída en el PDF oficial): interés bancario corriente de
// consumo y ordinario del 18,93 % EA entre el 1 y el 31 de enero de 2027. La usura es 1,5 veces ese interés (art. 884 del
// Código de Comercio): 1,5 × 18,93 = 28,395, que Aurix redondea a dos decimales (28,40 %) con la misma regla del máximo que
// la Superintendencia publicó para diciembre (1,5 × 19,51 = 29,265 → 29,27 %). Diciembre vale hasta el 31-12. URL igual.
// 31-12 · la Superintendencia publicó 28,40 % en el comunicado de la Resolución 2148: la cifra queda confirmada.
agregar('CO', ['F11'], 'tasa-usura-consumo-diciembre-2026', 'Tasa de usura para crédito de consumo en Colombia en diciembre de 2026', 'Fiscalidad',
  'Compara la tasa EA de consumo y ordinario con el máximo publicado para diciembre de 2026.',
  'La Superintendencia Financiera certificó un interés bancario corriente del 19,51 % EA para diciembre de 2026, con un máximo publicado de 29,27 % EA para consumo y ordinario hasta el 31 de diciembre. Para enero de 2027 certificó un 18,93 % EA (Resolución 2148 de 2026) y publicó un máximo de 28,40 % EA para consumo y ordinario entre el 1 y el 31 de enero (1,5 veces el interés bancario corriente). Usa el mes de la fecha de tu operación; la comparación requiere la misma modalidad y periodicidad.',
  ['Superfinanciera · Resolución 1908 de 2026 y límites para diciembre','https://www.superfinanciera.gov.co/publicaciones/10116342/superfinanciera-certifica-el-interes-bancario-corriente/'],
  [tasa('Tasa efectiva anual de consumo y ordinario (%)', 25, 0, 1000)],
  ea => [['Máximo de enero de 2027 (del 1 al 31 de enero)', 28.40, '% EA'], ['Margen hasta el máximo de enero (negativo si lo supera)', Math.round((28.40 - ea) * 1e6) / 1e6, 'puntos porcentuales'], ['Máximo de diciembre de 2026 (hasta el 31 de diciembre)', 29.27, '% EA'], ['Margen hasta el máximo de diciembre', Math.round((29.27 - ea) * 1e6) / 1e6, 'puntos porcentuales'], ['Equivalente mensual vencido del máximo de enero', 100 * Math.expm1(Math.log1p(0.284) / 12), '%']]);
paginas.at(-1).edicion = '31 de diciembre de 2026';   // 31-12 · máximo de enero confirmado en el comunicado oficial (28,40 %)
paginas.at(-1).fuentesExtra = [['Superfinanciera · Resolución 2148 de 2026 y límites para enero de 2027','https://www.superfinanciera.gov.co/publicaciones/10116374/superfinanciera-certifica-el-interes-bancario-corriente/']];

agregar('CO', ['F12'], 'retencion-dividendos-persona-natural', 'Retención de dividendos para personas naturales residentes en Colombia', 'Fiscalidad',
  'Estima la retención sobre dividendos nacionales según la tabla del artículo 242 y las UVT del año 2026.',
  'Para utilidades con tratamiento de no gravadas en cabeza de la sociedad según el artículo 49, usa el acumulado bruto pagado o decretado exigible por el mismo pagador en el ejercicio. La tabla aplica 15 % al excedente sobre 1.090 UVT: 60.683.570 COP con la UVT de 2027 (55.673 COP) y 57.087.660 COP con la de 2026 (52.374 COP); usa la del año del pago o abono en cuenta. Descuenta la retención que ese pagador ya efectuó para obtener el saldo.',
  ['DIAN · Estatuto Tributario, artículos 241, 242 y 254-1','https://normograma.dian.gov.co/dian/compilacion/docs/estatuto_tributario.htm'],
  [dinero('Dividendos acumulados elegibles en COP en el año', 70000000), dinero('Retención previa de la misma distribución en COP', 0)],
  (dividendos, previo) => {
    const retenido = Math.max(0, dividendos - 1090 * 55673) * 0.15, retenido2026 = Math.max(0, dividendos - 1090 * 52374) * 0.15;
    return [['Retención adicional estimada en 2027', Math.max(0, retenido - previo), 'dinero'], ['Retención de la tabla sobre el acumulado en 2027', retenido, 'dinero'], ['Umbral de 1.090 UVT en 2027', 1090 * 55673, 'dinero'],
      ['Retención adicional estimada si el pago es de 2026', Math.max(0, retenido2026 - previo), 'dinero'], ['Retención de la tabla con la UVT de 2026', retenido2026, 'dinero'], ['Umbral de 1.090 UVT en 2026', 1090 * 52374, 'dinero']];
  }, [['¿Es el impuesto anual definitivo?', 'La tabla estima la retención durante el ejercicio. La declaración anual aplica la escala y el descuento que correspondan. Una distribución de utilidades gravadas a nivel societario u originadas en otro régimen exige un tratamiento diferente.']]);

agregar('CL', ['F13'], 'ganancia-acciones-articulo-107-2026-2027', 'Ganancia por acciones del artículo 107 en Chile en 2026 y 2027', 'Fiscalidad',
  'Compara el tratamiento de una ganancia ya determinada que reúne los requisitos del artículo 107 en dos fechas de venta.',
  'Para un inversionista particular en el supuesto general sujeto al impuesto único de 2026, aplica el 10 % al mayor valor tributario positivo. Desde el 1 de enero de 2027, la reforma considera ingreso no renta el mayor valor si se cumplen las condiciones legales. El cálculo parte de la ganancia fiscal ya determinada y de operaciones elegibles.',
  ['SII · Circular 49 de 2026, artículo 107 y fecha de entrada en vigor','https://www.sii.cl/normativa_legislacion/circulares/2026/circu49.pdf'],
  [dinero('Mayor valor tributario positivo elegible en CLP', 1000000)],
  ganancia => [['Impuesto único del supuesto general, venta en 2026', ganancia * 0.1, 'dinero'], ['Impuesto sobre el mayor valor elegible, venta desde enero de 2027', 0, 'dinero']],
  [['Qué fecha y condiciones revisar', 'La vigencia se determina por la fecha de enajenación o rescate. Que una acción cotice en bolsa no basta por sí solo: revisa la presencia bursátil, cómo se adquirió y cómo se enajena. Los inversionistas institucionales y los activos fuera del artículo 107 tienen reglas propias.']]);

agregar('CL', ['F14'], 'uf-y-utm-en-pesos', 'UF y UTM en pesos chilenos', 'Fiscalidad',
  'Convierte una obligación expresada en UF y otra en UTM usando la fecha y el mes correctos.',
  'La UF tiene valor diario y la UTM valor mensual. El ejemplo usa 41.542 pesos por UF el 14 de diciembre de 2026 y 72.802 pesos por UTM en diciembre de 2026; la UTM de enero de 2027 es de 73.239 pesos (SII). Para otras fechas sustituye los valores consultando ambas tablas del SII.', utm,
  [['Cantidad en UF',2,0,1e8,'any'], valor('Pesos por UF del día',41542), ['Cantidad en UTM',1,0,1e8,'any'], valor('Pesos por UTM del mes',72802)],
  (nUF, uf, nUTM, utm) => [['Importe en pesos de las UF', nUF * uf, 'dinero'], ['Importe en pesos de las UTM', nUTM * utm, 'dinero']]);

function guia(pais, ids, slug, titulo, resumen, metodo, fuente, articulo) {
  paginas.push({ pais, ids, slug, titulo, grupo: 'Fiscalidad', resumen, metodo, fuente, articulo });
}
const leyGanancias = ['Argentina · Texto actualizado de la Ley de Impuesto a las Ganancias, artículo 26','https://www.argentina.gob.ar/normativa/nacional/decreto-824-2019-332890/actualizacion'];
guia('AR', ['F15'], 'ganancias-renta-financiera-personas-humanas', 'Ganancias y renta financiera de personas humanas en Argentina en 2026',
  'Distingue el interés de un depósito, el rendimiento de un fondo y la venta de un CEDEAR antes de revisar su tratamiento fiscal.',
  'Primero identifica el flujo cobrado: interés, distribución o resultado de una venta. Después verifica la residencia fiscal, la entidad, el mercado y el instrumento en el certificado. La tenencia y la renta pueden generar obligaciones diferentes.', leyGanancias,
  [['Depósitos a plazo fijo', 'Para el ejercicio fiscal 2026 el artículo 26 inciso h) contempla los intereses de depósitos a plazo fijo en entidades alcanzadas por la ley 21.526. La redacción abarca también moneda extranjera. Una cuenta en un intermediario extranjero requiere otro análisis.'], ['Bonos y fondos comunes', 'ARCA indica condiciones de oferta pública para los intereses y rendimientos de títulos públicos, obligaciones negociables, determinados fideicomisos y fondos. En un FCI pide su composición y su informe impositivo. Una distribución del fondo y un rescate de cuotapartes pueden requerir reglas diferentes.'], ['CEDEARs', 'Para personas humanas residentes, el artículo 26 inciso u) contempla una exención del resultado de venta de certificados de depósito de acciones bajo las condiciones de negociación legalmente previstas. Un dividendo del subyacente es un flujo distinto y debe analizarse por separado. Conservá el comprobante de la operación y el detalle del intermediario.']]);

agregar('AR', ['F16'], 'garantia-depositos-plazo-fijo', 'Garantía de depósitos a plazo fijo en Argentina', 'Fiscalidad',
  'Estima qué parte de tus depósitos elegibles en una misma entidad entra en el límite de garantía comunicado en 2026.',
  'La Comunicación A 8407 elevó a 50.000.000 ARS el máximo desde el 1 de abril de 2026. Para titularidad individual, sumá los depósitos elegibles en la entidad y sus intereses computables. En titularidad conjunta revisá antes el prorrateo de la garantía entre los titulares.',
  ['SEDESA · Aplicación del sistema de seguro de garantía de los depósitos','https://www.sedesa.com.ar/wp-content/uploads/2026/04/TO-al-05032026-Incorpora-A-8407.pdf'],
  [dinero('Tus depósitos elegibles individuales en la entidad, en ARS', 45000000), dinero('Intereses computables en ARS', 2000000)],
  (capital, interes) => [['Importe dentro del tope del ejemplo', Math.min(50000000, capital + interes), 'dinero'], ['Importe que supera el tope', Math.max(0, capital + interes - 50000000), 'dinero']],
  [['Quién puede quedar excluido', 'SEDESA identifica exclusiones por tasas superiores a las de referencia según las reglas del BCRA, depósitos adquiridos por endoso y personas vinculadas a la entidad. La garantía depende de la elegibilidad del depósito y del procedimiento del seguro.']]);

agregar('PE', ['F17'], 'impuesto-intereses-depositos-renta-segunda', 'Intereses de depósitos y renta de segunda categoría en Perú', 'Fiscalidad',
  'Distingue el interés exonerado de un depósito del interés gravado de un préstamo de una persona natural.',
  'Introduce por separado intereses que cumplan el artículo 19 inciso i) y otros intereses de segunda categoría a los que corresponda la deducción del 20 %. Sobre estos últimos se aplica 6,25 % a la renta neta, equivalente a 5 % de la bruta. La prórroga publicada extiende las exoneraciones del artículo 19 hasta el 31 de diciembre de 2029.',
  ['El Peruano · Prórroga de las exoneraciones del artículo 19 de la Ley del Impuesto a la Renta','https://busquedas.elperuano.pe/dispositivo/NL/2580518-2'],
  [dinero('Intereses exonerados de depósitos elegibles en PEN', 1500), dinero('Otros intereses brutos gravados al 5 % efectivo en PEN', 2000)],
  (deposito, otros) => [['Impuesto sobre los intereses gravados', otros * 0.05, 'dinero'], ['Interés de depósito exonerado', deposito, 'dinero'], ['Renta neta gravada tras la deducción', otros * 0.8, 'dinero']],
  [['Cómo clasificar cada ingreso', 'El supuesto exonerado exige un depósito en las condiciones de la ley del sistema financiero y que el ingreso no sea renta de tercera categoría. Los préstamos entre particulares pueden generar intereses gravados. Los dividendos y las ganancias por venta de valores tienen reglas propias.']]);

agregar('PE', ['F18'], 'uit-y-remuneracion-minima-2026', 'UIT 2027 y remuneración mínima vital en Perú, en soles', 'Fiscalidad',
  'Convierte unidades tributarias de 2027 o de 2026 y remuneraciones mínimas a soles, con los valores oficiales vigentes.',
  // A23 · UIT 2027 = S/ 5.700 (Decreto Supremo 325-2026-EF, art. 1, firmado el 29-12-2026). La RMV de 2027 (S/ 1.300) depende de
  // un decreto del primer semestre de 2027 que aún no existe: se mantiene la vigente.
  'La UIT de 2027 es de S/ 5.700 (Decreto Supremo 325-2026-EF) y la de 2026, de S/ 5.500. El primer tramo del Decreto Supremo 015-2026-TR fija en S/ 1.230 la RMV mensual del régimen laboral privado desde el 1 de octubre de 2026; el segundo tramo, hasta S/ 1.300, se aprobará por decreto durante el primer semestre de 2027. Elige la unidad y el año que indique la norma de tu trámite.', uit,
  [['Cantidad de unidades',1,0,1e8,'any']],
  cantidad => [['Si son UIT de 2027', cantidad * 5700, 'dinero'], ['Si son UIT de 2026', cantidad * 5500, 'dinero'], ['Si son RMV vigentes (desde octubre de 2026)', cantidad * 1230, 'dinero']],
  [['Fecha de referencia', 'La UIT es anual: una multa o un beneficio de 2027 se calcula con la de 2027 y uno de 2026, con la de 2026, aunque se pague después. La RMV puede cambiar durante el año: cuando se publique el decreto del segundo tramo, pasará a S/ 1.300. Consulta qué unidad y qué fecha de devengo determina la norma aplicable.']]);

const tarifas = [
  ['Cetesdirecto México · Mínimos y comisiones','https://www.cetesdirecto.com/sites/portal/preguntasfrecuentes.cetesdirecto'],
  ['GBM México · Comisiones de inversión','https://gbm.com/faqs/que-comisiones-cobran-al-invertir-en-gbm'],
  ['Nu México · Folleto de Cuenta Nu','https://cdn.nu.com.mx/MX/audit/folleto-informativo-cuenta.pdf'],
  ['Mercado Pago México · Condiciones de ganancias sobre el saldo','https://www.mercadopago.com.mx/blog/saldo-mercado-pago-genera-ganancias'],
  ['Nu Colombia · Costos y límites de la cuenta','https://blog.nu.com.co/cuenta-nu-preguntas-frecuentes/'],
  ['trii Colombia · Tarifas según mercado y monto','https://trii.co/'],
  ['Fintual Chile · Costos de las series de Risky Norris','https://ayuda.fintual.cl/es/articles/5643758-que-es-el-fondo-mutuo-fintual-risky-norris'],
  ['Racional Chile · Precios y planes','https://racional.cl/precios'],
  ['IOL Argentina · Tarifario','https://www.invertironline.com/Servicios/Tarifas'],
  ['Cocos Argentina · Tarifario por segmento','https://cocos.capital/tarifario'],
  ['Mercado Pago Argentina · Condiciones de la cuenta y del fondo','https://www.mercadopago.com.ar/cuenta'],
  ['trii Perú · Montos y comisiones','https://trii.pe/faq']
];
guia(undefined, ['F19'], 'comisiones-brokers-apps-inversion-latinoamerica', 'Comisiones de brókeres y apps de inversión en Latinoamérica',
  'Consulta tarifas de productos concretos en México, Colombia, Chile, Argentina y Perú, con referencias directas de cada proveedor.',
  'Al comparar dos ofertas, anota cuánto invertirás, qué producto comprarás, cuántas órdenes ejecutarás y cuánto tiempo mantendrás la posición. Una comisión por orden, un gasto anual del fondo y un cargo de retiro tienen bases distintas. Las condiciones de esta edición corresponden al 14 de diciembre de 2026.', tarifas[0],
  [['Qué significa una comisión mínima', 'Para una orden de 500.000 COP con una comisión fija de 12.500 COP, el cargo representa el 2,5 % antes de IVA. Si repites una venta por el mismo importe y tarifa, se cobra otra orden. Por eso el costo porcentual efectivo de un importe pequeño puede superar al de una orden grande.'], ['Qué más revisar en la confirmación', 'Confirma mercado, moneda de liquidación, diferencial de cambio, tributos, cargos de terceros y mínimo negociable del instrumento. En un depósito mira el monto de apertura y los requisitos de la tasa. En un fondo revisa el gasto anual de la serie concreta y si ya está descontado del valor cuota.']]);
paginas.at(-1).fuentesAdicionales = tarifas.slice(1);
paginas.at(-1).tabla = { cabeceras: ['País y proveedor','Producto','Dato para la comparación'], filas: [
  ['México · Cetesdirecto','CETES','Inversión directa desde 100 MXN, sin comisión. El mínimo publicado para ahorro recurrente o domiciliación de CETES es 300 MXN.'],
  ['México · GBM','Fondos de renta variable en Trading MX y portafolios recomendados','Corretaje entre 0,10 % y 0,25 % según el promedio operado de los últimos tres meses. Confirma la comisión propia del fondo en su DICI.'],
  ['México · Nu','Cuenta Nu','El folleto indica apertura sin mínimo, sin saldo promedio requerido y sin comisión de la cuenta. La tasa de las Cajitas puede cambiar.'],
  ['México · Mercado Pago','Cuenta con ganancias','La cuenta no cobra mantenimiento. Verifica qué saldo genera ganancias y las condiciones para obtener la tasa ofrecida.'],
  ['Colombia · Nu','Cuenta de ahorros','Sin cuota de manejo. Las comisiones por retiros dependen del canal y de cuántos hagas al mes.'],
  ['Colombia · trii','Acciones en bolsa colombiana','Por compra o venta hasta 5.000.000 COP, 12.500 COP más IVA. Por encima del umbral, 0,25 % más IVA por cada orden.'],
  ['Chile · Fintual','Fondo Risky Norris','Comisión anual del 1,19 % en serie A y del 0,49 % en serie APV. Verifica el tipo de ahorro y el tratamiento del rescate.'],
  ['Chile · Racional','Racional Portafolios','Comisión general del 1 % anual con IVA. Revisa las excepciones del portafolio, el plan y los costos de cambio para otros productos.'],
  ['Argentina · IOL','Acciones y CEDEARs en el mercado local','Tarifas por segmento del 0,50 %, 0,30 % y 0,10 % según volumen operado. Consulta IVA, derechos de mercado y las condiciones para clientes referenciados.'],
  ['Argentina · Cocos','Acciones y CEDEARs','El tarifario distingue segmentos y operaciones. Revisa la columna de tu cuenta y los posibles cargos de terceros al cobrar dividendos de CEDEARs.'],
  ['Argentina · Mercado Pago','Mercado Fondo','El saldo invertido corresponde a cuotapartes. Verifica el reglamento y rendimiento del fondo. La tasa anunciada puede variar.'],
  ['Perú · trii','Compra o venta de valores','La cuenta puede mantenerse sin monto mínimo de portafolio. Para operar necesitas el valor mínimo negociable más las comisiones y contribuciones del mercado correspondiente.']
] };

const deId = id => paginas.find(p => p.ids.includes(id));
function ampliar(id, datos) { Object.assign(deId(id), datos); }
ampliar('A6', { fuentesAdicionales: [lif2026, lif2027], relacionados: ['F7','D10'] });
deId('A6').campos[3][1] = 0.9;
deId('A6').campos[3][0] = 'Retención anual sobre capital (ejemplo 2026: 0,90 %)';
ampliar('A7', { relacionados: ['F10','D11','E3'] });
deId('A7').campos[4][1] = 4;
deId('A7').campos[4][0] = 'Retención confirmada sobre intereses (ejemplo 4 %)';
ampliar('H9', { relacionados: ['P9','H10'] });
ampliar('P7', { relacionados: ['P9','H9'] });
ampliar('H10', { fuentesAdicionales: [['Infonavit · Trámite de precalificación','https://www.gob.mx/public/tramites/detalleTramite.xhtml?homoclave=INFONAVIT-2020-214-006-A']], relacionados: ['H9'] });
ampliar('H11', { relacionados: ['E5','F14'] });
ampliar('H12', { relacionados: ['E7','E3'] });
ampliar('H13', { relacionados: ['E6','E2'] });
ampliar('H14', { relacionados: ['P13','E4'] });
ampliar('A8', { relacionados: ['E6','F16','E2'] });
ampliar('A9', { relacionados: ['E5','D14'] });
ampliar('A10', { relacionados: ['T9','F17','E4'] });
ampliar('E7', { fuentesAdicionales: [['Banco de la República · Serie diaria histórica de UVR','https://suameca.banrep.gov.co/descarga-multiple-de-datos/']], relacionados: ['H12'] });
// 31-12 · UTM de enero de 2027 (SII, tabla de 2027) y edición del día en que se comprobaron la tabla y la tarifa de 2027.
ampliar('T4', { fuentesAdicionales: [['SII · Valor de la UTM por mes en 2027','https://www.sii.cl/valores_y_fechas/utm/utm2027.htm'], ['Superintendencia de Pensiones · Cotizaciones previsionales','https://www.spensiones.cl/portal/institucional/594/w3-article-12683.html']], edicion: '31 de diciembre de 2026' });
ampliar('T5', { edicion: '31 de diciembre de 2026' });
ampliar('T9', { fuentesAdicionales: [['SUNAFIL · Gratificación y bonificación extraordinaria','https://www.gob.pe/institucion/sunafil/noticias/1202932-mas-de-6-000-denuncias-atendio-la-sunafil-por-incumplimientos-en-el-pago-de-las-gratificaciones-en-este-2025'],['Ministerio de Trabajo del Perú · Guía de CTS','https://cdn.www.gob.pe/uploads/document/file/8050277/6757898-guia_compensacion_tiempo_servicios.pdf']] });
ampliar('F7', { fuentesAdicionales: [lif2027, fuentes.cetes], relacionados: ['A6'] });
ampliar('F8', { fuentesAdicionales: [['SAT · Acumulación de dividendos e impuesto adicional del artículo 140','https://wwwmat.sat.gob.mx/articulo/32450/articulo-140']] });
ampliar('F9', { fuentesAdicionales: [['CONASAMI · Salarios mínimos vigentes desde enero de 2026','https://www.gob.mx/conasami/articulos/se-publican-en-el-diario-oficial-de-la-federacion-los-salarios-minimos-vigentes-a-partir-del-1-de-enero-de-2026?idiom=es']] });
ampliar('F10', { fuentesAdicionales: [uvt, uvt2026], relacionados: ['A7'], edicion: '31 de diciembre de 2026' });
ampliar('F12', { fuentesAdicionales: [uvt, uvt2026], edicion: '31 de diciembre de 2026' });
// 01-01 · F14 conserva la tabla de 2026: su ejemplo es del 14-12-2026 (E5 ya cita la de 2027).
ampliar('F14', { edicion: '30 de diciembre de 2026', fuentesAdicionales: [['SII Chile · Tabla oficial diaria de la UF en 2026','https://www.sii.cl/valores_y_fechas/uf/uf2026.htm']], relacionados: ['E5','H11'] });
ampliar('E5', { edicion: '1 de enero de 2027' });
ampliar('E6', { edicion: '1 de enero de 2027' });
ampliar('F15', { fuentesAdicionales: [['ARCA · Alcance del impuesto cedular','https://www.arca.gob.ar/impuesto-cedular/definiciones/default.asp']], relacionados: ['I10','A8'] });
ampliar('F16', { fuentesAdicionales: [['SEDESA · Garantía, exclusiones y tasas de referencia','https://www.sedesa.com.ar/sistema-de-garantia-de-los-depositos/'],fuentes.plazo], relacionados: ['A8'] });
ampliar('F17', { fuentesAdicionales: [['SUNAT · Tasa aplicable a otras rentas de segunda categoría','https://orientacion.sunat.gob.pe/otras-rentas-de-segunda-categoria'],['SBS · Alcance del inciso i) del artículo 19','https://www.sbs.gob.pe/Portals/0/9-OFICIO-N-68371-2026-SBS-PL-439.pdf']], relacionados: ['A10'] });
ampliar('F18', { edicion: '30 de diciembre de 2026', fuentesAdicionales: [['El Peruano · Decreto Supremo 325-2026-EF, UIT para 2027','https://busquedas.elperuano.pe/dispositivo/NL/2587830-4'], ['El Peruano · Decreto Supremo 015-2026-TR sobre la RMV','https://busquedas.elperuano.pe/dispositivo/EX/2559163-1']] });

ampliar('D10', { relacionados: ['A6','F7'], tabla: { cabeceras: ['Pregunta','CETES','Pagaré','Cuenta'], filas: [
  ['¿Qué cotización usar?', 'Rendimiento de adjudicación.', 'Tasa y base del pagaré.', 'Tasa efectiva aplicable a todo el saldo.'],
  ['¿Cuándo cobro?', 'Al vencimiento si conservas el título.', 'En la fecha pactada.', 'Según la frecuencia de abono de la cuenta.'],
  ['¿Puede cambiar la tasa?', 'El vencimiento del título comprado está fijado.', 'Depende del contrato y de una futura renovación.', 'Puede cambiar según las condiciones de la cuenta.'],
  ['¿Puedo retirar antes?', 'Una venta anticipada depende del precio disponible.', 'Verifica si se admite cancelación anticipada.', 'Consulta disponibilidad y límites de retiros.'],
  ['¿Qué falta en el ejemplo?', 'Redondeo de títulos y retenciones.', 'Retenciones, renovaciones y cancelación.', 'Topes remunerados, promociones y cargos.']
] } });
ampliar('D11', { relacionados: ['A7','F10','E3'], tabla: { cabeceras: ['Qué revisar','CDT','Cuenta de ahorros'], filas: [
  ['Plazo', 'Vencimiento pactado.', 'Horizonte elegido por el ahorrador.'],
  ['Tasa', 'La acordada para el certificado.', 'La entidad puede modificarla.'],
  ['Intereses', 'Comprueba cuándo se pagan.', 'Comprueba abono y capitalización.'],
  ['Disponibilidad', 'Revisa vencimiento y negociación del título.', 'Depende de retiros y límites de la cuenta.'],
  ['Renovación y saldo', 'Revisa si hay prórroga automática.', 'Revisa saldo mínimo y topes remunerados.']
] } });
ampliar('D12', { tabla: { cabeceras: ['Qué revisar','Tradicional','UVA'], filas: [
  ['Base del capital', 'Pesos depositados.', 'Equivalencia inicial en UVA.'],
  ['Qué determina el cobro', 'TNA por el plazo pactado.', 'UVA al vencimiento más el interés pactado.'],
  ['Qué se conoce hoy', 'Saldo al vencimiento si la tasa es fija.', 'Cantidad de unidades y condiciones del contrato.'],
  ['Liquidez', 'Fecha de vencimiento del depósito.', 'Plazo y cláusula de precancelación, si existe.'],
  ['Supuesto crítico', 'Mantener el depósito hasta el final.', 'Cuánto valdrá la unidad al convertirla a pesos.']
] } });
ampliar('D13', { relacionados: ['A10','E4'], tabla: { cabeceras: ['Qué revisar','Depósito en soles','Depósito en dólares'], filas: [
  ['Moneda del gasto', 'Alineado si vas a pagar en soles.', 'Alineado si vas a pagar en dólares.'],
  ['Rentabilidad', 'Compara la tasa para todo el plazo.', 'Usa la tasa en USD para ese mismo plazo.'],
  ['Entrada', 'Se invierte el importe en soles.', 'Necesitas el tipo de venta de la entidad.'],
  ['Salida a soles', 'No requiere conversión.', 'Se usa el tipo de compra al vencimiento.'],
  ['Incertidumbre', 'Condiciones del depósito.', 'Condiciones del depósito y cambio futuro.']
] } });
ampliar('D14', { relacionados: ['A9','E5'], tabla: { cabeceras: ['Qué revisar','Depósito','Fondo mutuo'], filas: [
  ['Ingreso', 'Capital pactado en la moneda elegida.', 'Aporte convertido en cuotas de una serie.'],
  ['Valor final', 'Depende del contrato y su reajustabilidad.', 'Depende del valor cuota al rescate.'],
  ['Acceso al dinero', 'Vencimiento o condiciones de cancelación.', 'Plazo y condiciones de rescate del reglamento.'],
  ['Costos', 'Revisa cargos asociados al contrato.', 'Remuneración de la serie y posibles comisiones de rescate.'],
  ['Qué pasa si baja el mercado', 'Se mantiene la condición pactada al vencimiento.', 'El valor de rescate puede ser menor que el aporte.']
] } });

// ── A23 · Profundidad en las cuatro páginas de crédito con más demanda ──────────────────────────────────────────────
// Lo que una búsqueda de «simulador de crédito» espera y un banco no da: comparar ofertas por su costo total. Las cifras
// de cada tabla las calcula la MISMA fórmula de la página con los datos de cada oferta (nunca se escriben a mano).
function comparar(id, nota, cabeceras, ofertas, fila) {
  const p = deId(id), divisa = monedas[p.pais], f = v => mostrar(v, 'dinero', divisa, 'es-' + p.pais);
  p.tabla = { titulo: 'Tres ofertas comparadas con esta calculadora', nota: 'Mismos datos en las tres: ' + nota + '. Cambia solo lo que indica cada oferta.', cabeceras, filas: ofertas.map(([nombre, datos]) => [nombre, ...fila(p.calcular(...datos), datos).map(f)]) };
  p.edicion = '30 de diciembre de 2026';
}
const valorDe = (filas, etiqueta) => filas.find(x => x[0] === etiqueta)[1];

comparar('P8', 'vehículo de 65.000.000 COP, 20 % de cuota inicial y seguro de 100.000 COP al mes', ['Oferta', 'Cuota mensual con seguro', 'Intereses totales', 'Total pagado con la inicial'],
  [['A · 18 % EA a 48 cuotas', [65000000, 20, 18, 48, 100000]], ['B · 22 % EA a 48 cuotas', [65000000, 20, 22, 48, 100000]], ['C · 18 % EA a 72 cuotas', [65000000, 20, 18, 72, 100000]]],
  (r, [precio, inicial, , n]) => [valorDe(r, 'Cuota mensual con cargos'), valorDe(r, 'Intereses totales'), valorDe(r, 'Cuota mensual con cargos') * n + precio * inicial / 100]);
deId('P8').articulo = [
  ['Cómo comparar dos ofertas de crédito de vehículo', 'Compara siempre la tasa efectiva anual (EA), no la mensual, con el mismo plazo, la misma cuota inicial y los mismos seguros. Alargar el plazo baja la cuota, pero sube los intereses: en la tabla, la oferta a 72 cuotas tiene la cuota más baja y los intereses más altos.'],
  ['Qué preguntar antes de firmar', 'Pide por escrito la tasa EA, el valor del seguro de vida deudores y del seguro todo riesgo del vehículo (y si se cobran con la cuota o aparte) y si el crédito tiene una cuota final extraordinaria. Ninguna tasa puede superar la tasa de usura que certifica la Superintendencia Financiera para el mes del desembolso.'],
  ['Puedes pagar antes sin penalización', 'Por la Ley 1555 de 2012, en créditos de hasta 880 salarios mínimos puedes abonar o pagar el total antes de tiempo sin penalización (la regla no aplica a los créditos hipotecarios). Si abonas una parte, pregunta si se reduce la cuota o el plazo.'],
];
deId('P8').fuentesExtra = [['Función Pública · Ley 1555 de 2012, pago anticipado','https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=48301'], ['Superintendencia Financiera · El pago anticipado de un crédito de consumo','https://www.superfinanciera.gov.co/publicaciones/11284/']];

comparar('P7', 'auto de 320,000 MXN, 20 % de enganche y seguro de 480 MXN al mes', ['Oferta', 'Pago mensual con cargos', 'Intereses, cargos y apertura', 'Desembolso inicial'],
  [['A · 15 % a 48 meses, apertura 2,500', [320000, 20, 15, 48, 480, 2500]], ['B · 13.5 % a 48 meses, apertura 9,000', [320000, 20, 13.5, 48, 480, 9000]], ['C · 15 % a 60 meses, apertura 2,500', [320000, 20, 15, 60, 480, 2500]]],
  r => [valorDe(r, 'Pago mensual con cargos'), valorDe(r, 'Intereses y cargos del financiamiento'), valorDe(r, 'Desembolso inicial con apertura')]);
deId('P7').articulo = [explicacionCAT,
  ['Cómo comparar ofertas de crédito automotriz', 'Pide el CAT de cada oferta con el mismo plazo y el mismo enganche: reúne intereses y comisiones en un porcentaje comparable. Una tasa más baja con una comisión de apertura mayor puede salir más cara o más barata según el plazo; la tabla lo calcula con los datos de cada oferta.'],
  ['Qué revisar del seguro', 'Comprueba si el seguro del auto y el de vida se pagan con la mensualidad, aparte o financiados dentro del crédito: si se financian, también generan intereses. El simulador de CONDUSEF permite elegir esa opción para comparar.'],
];
deId('P7').enlaces = [['/mx/calculadoras/cat-credito-cuotas-fijas/', 'Calcular el CAT de una oferta']];
deId('P7').fuentesExtra = [['CONDUSEF · Revisa, compara y decide','https://www.condusef.gob.mx/?idc=1635&p=contenido']];

comparar('H9', 'vivienda de 1,800,000 MXN, 20 % de enganche, seguros de 450 MXN al mes y apertura de 12,000 MXN', ['Oferta', 'Pago mensual con cargos', 'Intereses, cargos y apertura', 'Desembolso inicial'],
  [['A · 10 % a 20 años', [1800000, 20, 10, 240, 450, 12000]], ['B · 10.5 % a 20 años', [1800000, 20, 10.5, 240, 450, 12000]], ['C · 10 % a 15 años', [1800000, 20, 10, 180, 450, 12000]]],
  r => [valorDe(r, 'Pago mensual con cargos'), valorDe(r, 'Intereses y cargos del financiamiento'), valorDe(r, 'Desembolso inicial con apertura')]);
deId('H9').articulo = [explicacionCAT,
  ['Cómo comparar ofertas de crédito hipotecario', 'Con el mismo monto, compara el CAT, el pago mensual y el total que pagarás. Medio punto de tasa a 20 años cambia mucho el total; un plazo más corto sube el pago mensual, pero reduce los intereses, como muestra la tabla.'],
  ['Gastos que no están en la mensualidad', 'Además del enganche y la comisión de apertura, presupuesta el avalúo, los gastos notariales y de escrituración y el impuesto de adquisición, que dependen del estado. Si usas Infonavit o FOVISSSTE, empieza por su precalificación.'],
];
deId('H9').enlaces = [['/mx/calculadoras/cat-credito-cuotas-fijas/', 'Calcular el CAT de una oferta'], ['/mx/calculadoras/presupuesto-con-precalificacion-infonavit-fovissste/', 'Presupuesto con tu precalificación Infonavit o FOVISSSTE']];
deId('H9').fuentesExtra = [['CONDUSEF · Revisa, compara y decide','https://www.condusef.gob.mx/?idc=1635&p=contenido']];

comparar('H14', 'vivienda de 250,000 PEN, 20 % de cuota inicial y seguros de 100 PEN el primer mes', ['Oferta', 'Primer pago con seguros', 'Cuota de capital e interés', 'Intereses en todo el plazo'],
  [['A · TEA 8 % a 20 años', [250000, 20, 0, 8, 20, 70, 30]], ['B · TEA 9 % a 20 años', [250000, 20, 0, 9, 20, 70, 30]], ['C · TEA 8 % a 15 años', [250000, 20, 0, 8, 15, 70, 30]]],
  (r, d) => [valorDe(r, 'Primer pago con los dos seguros'), valorDe(r, 'Cuota de capital e interés'), valorDe(r, 'Cuota de capital e interés') * d[4] * 12 - valorDe(r, 'Capital financiado')]);
deId('H14').articulo = [
  ['Cómo comparar ofertas de crédito hipotecario', 'Compara la TCEA de la hoja resumen de cada entidad: incluye la TEA, el desgravamen y otros costos. Con el mismo monto y plazo, un punto de TEA cambia la cuota y el total de intereses, como muestra la tabla; un plazo más corto sube la cuota y reduce los intereses.'],
  ['Puedes pagar por adelantado', 'El artículo 86 del Código de Protección y Defensa del Consumidor (Ley 29571) reconoce tu derecho a pagar por adelantado, total o parcialmente, sin penalidades. Si haces un prepago parcial, pregunta si se reduce la cuota o el plazo.'],
  ['Si compras con un bono de vivienda', 'Si la entidad te confirma un bono de un programa de vivienda, como los del Fondo MIVIVIENDA, escríbelo en «Bono confirmado» (ajustes opcionales): reduce el capital que financias.'],
];
deId('H14').enlaces = [['/pe/calculadoras/tcea-prestamo-cuotas-fijas/', 'Calcular la TCEA de una oferta']];
deId('H14').fuentesExtra = [['El Peruano · Código de Protección y Defensa del Consumidor (Ley 29571)','https://diariooficial.elperuano.pe/Normas/obtenerDocumento?idNorma=17']];

// ── A23 · Herramienta nueva 2 · Liquidación laboral en Colombia ──────────────────────────────────────────────────────
// Normas leídas en su fuente oficial: CST art. 306 (prima, 30 días de salario por año, Ley 1788 de 2016), art. 249
// (cesantía, un mes por año y proporcional), art. 253 (base: último salario o promedio si varió o es variable), Ley 995
// de 2005 art. 1 (vacaciones no disfrutadas, proporcionales al tiempo trabajado: 15 días de salario por año) y Ley 52 de
// 1975 / Decreto 1072 de 2015 art. 2.2.1.3.4 (intereses del 12 % anual sobre las cesantías). Auxilio de transporte 2027:
// 294.254 COP, solo hasta dos salarios mínimos (2 × 1.927.746 = 3.855.492 COP; decretos 1985 y 1986 de 2026); entra en la
// base de prima y cesantías, no en la de vacaciones.
agregar('CO', ['T16'], 'liquidacion-laboral-colombia', 'Calculadora de liquidación laboral en Colombia 2027', 'Ingresos',
  'Calcula la liquidación al terminar el contrato: prima, cesantías, intereses sobre las cesantías y vacaciones no disfrutadas.',
  'Prima = (salario + auxilio de transporte) × días del semestre ÷ 360. Cesantías = (salario + auxilio) × días del año aún no liquidados ÷ 360. Intereses = cesantías × esos días × 12 % ÷ 360. Vacaciones = salario sin auxilio × días pendientes ÷ 720, porque son 15 días de salario por cada año. El auxilio de transporte de 2027 (294.254 COP) solo corresponde si ganas hasta dos salarios mínimos: 3.855.492 COP. Si tu salario cambió en los últimos tres meses o es variable, usa el promedio de lo devengado en el último año (art. 253 del Código Sustantivo del Trabajo). Con salario integral (al menos 13 salarios mínimos, 25.060.698 COP en 2027, art. 132), la prima, las cesantías y sus intereses ya están incluidos en el salario: solo se liquidan las vacaciones. No incluye salarios pendientes, horas extra ni la indemnización por despido sin justa causa.',
  ['Función Pública · Código Sustantivo del Trabajo (Decreto 2663 de 1950), arts. 132, 249, 253 y 306','https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=199983'],
  [dinero('Salario mensual en COP', 2000000), ['Tipo de salario', 0, 0, 1, 1, ['Ordinario', 'Integral (13 salarios mínimos o más)']], dinero('Auxilio de transporte mensual en COP', 294254), ['Días trabajados en el semestre (prima)', 180, 0, 180, 1], ['Días del año aún sin cesantías liquidadas', 360, 0, 360, 1], ['Días trabajados con vacaciones pendientes', 360, 0, 1800, 1]],
  (salario, integral, auxilio, diasPrima, diasCesantias, diasVacaciones) => {
    // Dos salarios mínimos de 2027 (Decreto 1985 de 2026): por encima no hay auxilio de transporte.
    if (auxilio > 0 && salario > 3855492) throw new Error('Con un salario de más de dos mínimos (3.855.492 COP en 2027) no corresponde auxilio de transporte: escribe 0.');
    // Salario integral (art. 132 CST): al menos 13 mínimos (25.060.698 COP en 2027); ya incluye prima, cesantías e intereses,
    // así que solo se liquidan las vacaciones.
    if (integral && salario < 25060698) throw new Error('El salario integral no puede ser menor de 13 salarios mínimos (25.060.698 COP en 2027). Si tu salario es menor, elige «Ordinario».');
    const base = salario + auxilio;
    const prima = integral ? 0 : base * diasPrima / 360, cesantias = integral ? 0 : base * diasCesantias / 360, intereses = cesantias * diasCesantias * 0.12 / 360, vacaciones = salario * diasVacaciones / 720;
    return [['Total de la liquidación', prima + cesantias + intereses + vacaciones, 'dinero'], ['Prima de servicios', prima, 'dinero'], ['Cesantías', cesantias, 'dinero'], ['Intereses sobre las cesantías', intereses, 'dinero'], ['Vacaciones no disfrutadas', vacaciones, 'dinero']];
  },
  [['Qué días escribir', 'En la prima, los días trabajados en el semestre en curso (hasta 180). En las cesantías, los días desde la última liquidación o consignación al fondo (hasta 360). En las vacaciones, los días trabajados desde el último periodo que disfrutaste o te pagaron.'],
   ['Cuándo se paga', 'La liquidación se paga al terminar el contrato. Si el contrato sigue, la prima se paga en dos mitades (a más tardar el 30 de junio y en los primeros veinte días de diciembre), las cesantías se consignan al fondo antes del 15 de febrero y los intereses se te pagan a más tardar el 31 de enero.'],
   ['Qué no incluye', 'Salarios o recargos pendientes, horas extra, bonificaciones y la indemnización por terminar el contrato sin justa causa, que depende del tipo de contrato y del tiempo trabajado. Contrasta el resultado con la calculadora del Ministerio del Trabajo.']]);
paginas.at(-1).edicion = '30 de diciembre de 2026';
paginas.at(-1).fuentesExtra = [
  ['Función Pública · Ley 995 de 2005 (vacaciones al terminar el contrato)','https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=18192'],
  ['Función Pública · Decreto 1072 de 2015 (intereses sobre cesantías)','https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173'],
  ['Presidencia de Colombia · Decreto 1986 de 2026, auxilio de transporte de 2027','https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201986%20DEL%2023%20DE%20DICIEMBRE%20DE%202026.pdf']];
paginas.at(-1).relacionados = ['T8'];

// ── A23 · Herramienta nueva 1 · Boleta de honorarios en Chile ────────────────────────────────────────────────────────
// Retención de la Ley 21.133 según el año de EMISIÓN de la boleta: 15,25 % en 2026 y 16 % en 2027 (SII, «Boleta de
// Honorarios 2027: Nueva Retención del 16%»). La retención se redondea al peso; desde el líquido se busca el bruto entero
// cuyo líquido sea exactamente el pedido (o el primero que lo supera).
agregar('CL', ['T17'], 'boleta-de-honorarios-chile', 'Calculadora de boleta de honorarios 2027 en Chile: líquido y retención', 'Ingresos',
  'Calcula el bruto, la retención y el líquido de tu boleta de honorarios con el 16 % de 2027, desde el bruto o desde lo que quieres recibir.',
  'La retención es un porcentaje del monto bruto que se fija por el año en que se emite la boleta: 15,25 % en 2026 y 16 % en 2027 (Ley 21.133; el 17 % llega en 2028). Líquido = bruto − retención, con la retención redondeada al peso. Para recibir un líquido concreto, bruto = líquido ÷ (1 − retención): con 500.000 pesos líquidos en 2027, la boleta es de 595.238 pesos. Si quien te paga es una empresa, ella retiene y declara; si es una persona sin contabilidad, recibes el bruto y pagas tú la retención.',
  ['SII · Boleta de Honorarios 2027: nueva retención del 16 %','https://www.sii.cl/destacados/boletas_honorarios/index.html'],
  [['Qué monto tienes', 0, 0, 1, 1, ['El bruto de la boleta', 'Lo que quiero recibir (líquido)']], dinero('Monto en CLP', 500000), ['Año de emisión de la boleta', 2027, 2026, 2027, 1, ['2026', '2027']]],
  (desdeLiquido, monto, anio) => {
    const tasa = {2026: 0.1525, 2027: 0.16}[anio];
    if (!tasa) throw new Error('Elige 2026 o 2027.');
    const retencionDe = bruto => Math.round(bruto * tasa);
    let bruto = Math.round(monto);
    if (desdeLiquido) {
      bruto = Math.round(monto / (1 - tasa));
      while (bruto - retencionDe(bruto) > monto && bruto > 0) bruto--;
      while (bruto - retencionDe(bruto) < monto) bruto++;
    }
    const retencion = retencionDe(bruto);
    return [[desdeLiquido ? 'Monto bruto de la boleta' : 'Líquido que recibes', desdeLiquido ? bruto : bruto - retencion, 'dinero'], ['Retención (' + String(tasa * 100).replace('.', ',') + ' %)', retencion, 'dinero'], [desdeLiquido ? 'Líquido que recibes' : 'Monto bruto de la boleta', desdeLiquido ? bruto - retencion : bruto, 'dinero']];
  },
  [['El año que cuenta es el de emisión', 'Un trabajo de diciembre boleteado el 4 de enero retiene el 16 %; si emites la boleta el 30 de diciembre, el 15,25 %.'],
   ['La retención no es un gasto perdido', 'Se abona al impuesto anual y a tus cotizaciones de seguridad social en la Operación Renta: en abril puedes recibir devolución o tener que pagar la diferencia.']]);
paginas.at(-1).edicion = '30 de diciembre de 2026';
paginas.at(-1).relacionados = ['T4'];

// ── A24 · Herramienta nueva · Finiquito y prima vacacional en México ────────────────────────────────────────────────
// Ley Federal del Trabajo, texto vigente (Cámara de Diputados, última reforma DOF 14-05-2026), leído en el PDF oficial:
// art. 76 (vacaciones: 12 días el primer año, +2 por año hasta 20; desde el sexto año, +2 por cada cinco), art. 79
// (proporcionales si la relación termina antes del año), art. 80 (prima vacacional, al menos 25 % del salario de las
// vacaciones) y art. 87 (aguinaldo, al menos 15 días, proporcional al tiempo trabajado). Importes brutos (antes de ISR). No
// incluye prima de antigüedad (art. 162) ni indemnización por despido: dependen de cómo termina la relación.
agregar('MX', ['T18'], 'finiquito-prima-vacacional-mexico', 'Calculadora de finiquito y prima vacacional en México', 'Ingresos',
  'Calcula tu finiquito: salario pendiente, aguinaldo y vacaciones proporcionales y prima vacacional, con los días de la Ley Federal del Trabajo.',
  'Aguinaldo proporcional = salario diario × días de aguinaldo (al menos 15) × días trabajados en el año ÷ 365 (art. 87). Vacaciones = salario diario × (días de vacaciones del año de servicio en curso × días trabajados desde tu último aniversario ÷ 365 + días vencidos sin disfrutar) (arts. 76 y 79). Los días del año en curso salen de tu antigüedad: 12 el primer año, 14 el segundo, 16 el tercero, 18 el cuarto, 20 el quinto y, desde el sexto, 2 más por cada cinco años (22 del sexto al décimo). Prima vacacional = vacaciones × porcentaje (al menos 25 %, art. 80). Son importes brutos, antes de ISR. El finiquito NO incluye la indemnización por despido injustificado: tres meses de salario y, en un contrato por tiempo indeterminado, veinte días por cada año trabajado (arts. 48 y 50 de la LFT), además de la prima de antigüedad cuando corresponde (art. 162). Eso es la liquidación.',
  ['Cámara de Diputados · Ley Federal del Trabajo (texto vigente)','https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf'],
  [dinero('Salario diario en MXN', 500), ['Días de salario pendientes de pago', 10, 0, 31, 1], ['Años de servicio cumplidos', 2, 0, 60, 1], ['Días trabajados desde tu último aniversario', 180, 0, 365, 1], ['Días de vacaciones vencidas sin disfrutar', 0, 0, 200, 1], ['Días trabajados en el año (desde el 1 de enero)', 180, 0, 365, 1], ['Días de aguinaldo (mínimo 15)', 15, 15, 90, 1], ['Prima vacacional (%)', 25, 25, 100, 0.01]],
  (salario, pendientes, anios, diasAniversario, vencidas, diasAnio, diasAguinaldo, prima) => {
    // Art. 76: días de vacaciones del año de servicio n (1 = primer año).
    const diasVacaciones = n => n <= 5 ? 12 + 2 * (n - 1) : 20 + 2 * Math.ceil((n - 5) / 5);
    const salarioPendiente = salario * pendientes;
    const aguinaldo = salario * diasAguinaldo * diasAnio / 365;
    const diasVac = diasVacaciones(anios + 1) * diasAniversario / 365 + vencidas;
    const vacaciones = salario * diasVac;
    const primaVacacional = vacaciones * prima / 100;
    return [['Finiquito bruto', salarioPendiente + aguinaldo + vacaciones + primaVacacional, 'dinero'], ['Salario pendiente', salarioPendiente, 'dinero'], ['Aguinaldo proporcional', aguinaldo, 'dinero'], ['Vacaciones proporcionales', vacaciones, 'dinero'], ['Prima vacacional', primaVacacional, 'dinero'], ['Días de vacaciones que te corresponden este año de servicio', diasVacaciones(anios + 1), 'días']];
  },
  [['Finiquito o liquidación', 'El finiquito es lo que siempre te corresponde al terminar, también si renuncias: salario pendiente, aguinaldo, vacaciones y prima vacacional proporcionales. Si te despiden sin causa justificada, la liquidación suma además la indemnización (tres meses de salario y, en un contrato por tiempo indeterminado, veinte días por año trabajado; arts. 48 y 50) y, en su caso, la prima de antigüedad (doce días por año, art. 162). Esta calculadora no incluye esa parte.'],
   ['De dónde sacar los días', 'Tu antigüedad está en tu contrato o en la constancia que el patrón debe entregarte cada año (art. 81). Los días desde tu último aniversario son los transcurridos desde la fecha en que cumpliste el último año de servicio.'],
   ['Antes de firmar', 'Revisa el desglose del finiquito con tus recibos de nómina. Si tienes dudas, la Procuraduría Federal de la Defensa del Trabajo (PROFEDET) asesora gratis.']]);
paginas.at(-1).edicion = '30 de diciembre de 2026';
paginas.at(-1).relacionados = ['T6'];

