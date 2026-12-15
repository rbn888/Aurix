// Ayuda breve («?») de cada casilla y reparto entre datos principales y ajustes opcionales.
// Las reglas se evalúan en orden: la primera que coincide gana. Las ayudas por página van antes.

const porPagina = {
  'alquilar-o-comprar': {
    'Capital hipotecario': 'Lo que le pides prestado al banco: el precio de la casa menos lo que pones tú de entrada.',
    'Años que vivirás en ella': 'Cuántos años piensas quedarte en la casa antes de venderla.',
    'Alquiler mensual comparable': 'Lo que pagarías al mes por alquilar una vivienda parecida.',
    'Gastos de compra y futura venta': 'Impuestos, notaría, registro y comisiones al comprar, más lo que te costaría venderla.',
    'Gastos anuales del propietario': 'Lo que pagas cada año solo por ser dueño: IBI, comunidad, seguro y mantenimiento.',
    'Cambio anual del precio de venta': 'Cuánto esperas que suba (o baje, en negativo) el precio de la casa cada año. Si no lo sabes, déjalo como está; con 0 supones que el precio no cambia.'
  },
  'interes-compuesto': {'Tasa efectiva anual': 'Lo que esperas que crezca tu dinero cada año. Es un supuesto: prueba con varios valores.'},
  'ahorro-mensual-para-una-meta': {'Tasa efectiva anual': 'Lo que esperas que crezca tu dinero cada año. Si lo guardas sin invertir, pon 0.'},
  'regla-del-72': {'Tasa efectiva anual': 'Lo que esperas que crezca tu dinero cada año.'},
  'dinero-parado-inflacion': {'Interés efectivo anual': 'Lo que te paga tu cuenta al año. Si no paga nada, pon 0.'}
};

const reglas = [
  [/^Años$/, 'Cuántos años vas a mantener el dinero.'],
  [/^Amortización extraordinaria/, 'La cantidad que adelantas al banco de una sola vez.'],
  [/^Importe disponible para amortizar/, 'El dinero que tienes ahora y podrías usar de una de las dos formas.'],
  [/^Apertura y otros gastos/, 'La comisión de apertura y otros pagos al firmar. Encarecen el préstamo y suben la TAE.'],
  [/^Liquidaciones por año/, 'Cuántas veces al año se pagan o cobran los intereses: 12 si es cada mes, 4 si es cada trimestre.'],
  [/^Gastos obligatorios iniciales/, 'Matriculación, gestoría y otros pagos obligatorios al comprar el coche.'],
  [/^Seguro, mantenimiento y uso/, 'Lo que cuesta cada mes tener el coche sin contar la cuota: seguro, mantenimiento, combustible y aparcamiento.'],
  [/^Precio del eléctrico/, 'Lo que cuesta el coche eléctrico, con el cargador de casa si lo necesitas.'],
  [/^Precio del coche de combustión/, 'Lo que cuesta el coche de combustión equivalente.'],
  [/^Entrada del renting/, 'El pago inicial que pide el renting. Si no hay, déjalo en 0.'],
  [/^Importe en euros del año de origen/, 'La cantidad que quieres comparar con los precios de otro año.'],
  [/^Año de origen/, 'El año en que tenías ese importe.'],
  [/^Año de destino/, 'El año al que quieres llevar el importe.'],
  [/^Importe en pesetas/, 'La cantidad en pesetas. Un euro equivale a 166,386 pesetas.'],
  [/^Diciembre del año de origen/, 'El año del que parte el importe, medido en diciembre.'],
  [/^Comisión de cobro/, 'Lo que te cobra tu bróker o banco por pagarte el dividendo. Si no cobra, déjalo en 0.'],
  [/^Tipo medio efectivo/, 'El porcentaje medio de impuesto que pagas sobre tu base del ahorro. Aparece en tu declaración.'],
  [/^Gastos de venta/, 'Comisiones y gastos de la venta.'],
  [/^Gasto medio por operación/, 'Lo que cobra el bróker en cada compra o venta del ETF.'],
  [/^Comunidad o ciudad/, 'Elige dónde está la vivienda: cada comunidad aplica su propio tipo.'],
  [/^(Tasa anual de rendimiento|Rendimiento anual CETES|Tasa anual simple)/, 'El rendimiento anual que anuncia el producto. Lo verás en la oferta de tu institución o, en CETES, en la subasta.'],
  [/^Comisión inicial pagada/, 'La comisión de apertura que pagas de tu bolsillo al firmar.'],
  [/^Crédito y subcuenta/, 'El crédito y el saldo de vivienda que te indica tu precalificación.'],
  [/^Ahorro adicional disponible/, 'Dinero tuyo, aparte del crédito, que puedes poner en la compra.'],
  [/^Seguros mensuales/, 'Lo que pagas al mes por los seguros del crédito.'],
  [/^Variación anual esperada de la UVR/, 'Cuánto esperas que suba la UVR cada año. Sigue la inflación, así que es un supuesto.'],
  [/^Alquiler base/, 'El alquiler que pagas hoy, el de la fecha base.'],
  [/^(Desgravamen|Seguro del inmueble)/, 'Lo que pagas por ese seguro el primer mes. Está en tu simulación o cronograma.'],
  [/^Suma de las cuotas/, 'Lo que pagarás en total sumando todas las cuotas.'],
  [/^Primer pago/, 'Pon 0 si pagas la primera cuota hoy, o 1 si es dentro de un mes.'],
  [/^Precio de venta por CEDEAR/, 'Lo que cobras por cada CEDEAR al venderlo.'],
  [/^Días de aguinaldo/, 'Los que fija tu contrato. La ley exige al menos 15 días.'],
  [/^(Días computables|Meses completos|Meses computables)/, 'Los días o meses que trabajaste en el periodo.'],
  [/^Días naturales del año/, '365, o 366 si el año es bisiesto.'],
  [/^Monto del movimiento/, 'El importe de la transacción financiera.'],
  [/^Última gratificación/, 'El importe de la última gratificación que cobraste.'],
  [/^Aportaciones mensuales totales/, 'Lo que se aporta cada mes a tu Afore, sumando las tres partes.'],
  [/^Rendimiento efectivo anual neto/, 'Lo que esperas que rinda tu Afore al año, ya sin comisiones. Es un supuesto.'],
  [/^(Dividendos sujetos|Ganancia fiscal|Mayor valor tributario)/, 'Dato fiscal de tus operaciones. Lo verás en la constancia de tu casa de bolsa o corredora.'],
  [/^Dividendos acumulados/, 'Los dividendos que recibes en el año.'],
  [/^(Tus depósitos elegibles)/, 'Lo que tienes depositado en esa entidad, sumando todas tus cuentas.'],
  [/^Intereses computables/, 'Los intereses que generan esos depósitos.'],
  [/^Intereses exonerados/, 'Los intereses de depósitos que la norma deja libres de impuesto.'],
  [/^Otros intereses brutos/, 'Los intereses que sí pagan impuesto.'],
  [/^Capital inicial|^Inversión inicial|^Saldo actual|^Valor inicial/, 'La cantidad con la que empiezas.'],
  [/^Valor final/, 'Lo que vale ahora tu inversión.'],
  [/^Aportación (al final del mes|mensual)/, 'Lo que añades cada mes.'],
  [/^Tiempo transcurrido/, 'Los años que han pasado entre el valor inicial y el final.'],
  [/^Activos totales/, 'Todo lo que tienes: cuentas, inversiones, vivienda y otros bienes.'],
  [/^Deudas pendientes/, 'Todo lo que debes: préstamos, hipoteca y tarjetas.'],
  [/^Meta de ahorro/, 'La cantidad total que quieres reunir.'],
  [/^Ahorro actual/, 'Lo que ya has ahorrado para esta meta.'],
  [/^Meses disponibles/, 'En cuántos meses quieres conseguir la meta.'],
  [/^Gastos esenciales al mes/, 'Lo imprescindible cada mes: vivienda, comida, suministros, transporte y deudas.'],
  [/^Meses que quieres cubrir/, 'Cuántos meses podrías vivir con tu reserva sin ingresos.'],
  [/^Reserva disponible/, 'El dinero que tienes a mano para emergencias.'],
  [/^Ingresos? neto/, 'Lo que cobras al mes después de impuestos y cotizaciones.'],
  [/^Sueldo neto mensual/, 'Lo que cobras al mes después de impuestos y cotizaciones.'],
  [/^Gastos del mes/, 'Todo lo que has gastado este mes.'],
  [/^Cuota hipotecaria/, 'Lo que pagas al mes por la hipoteca.'],
  [/^Otras cuotas( de deuda| al mes)/, 'Lo que pagas al mes por otros préstamos y tarjetas.'],
  [/^Rentabilidad nominal del periodo/, 'Lo que ha crecido tu dinero en el periodo, antes de descontar la inflación.'],
  [/^Inflación (del periodo|anual supuesta|mensual esperada)/, 'La subida de precios en ese tiempo. Búscala en el dato oficial de tu país.'],
  [/^Rentabilidad (bruta anual supuesta|neta anual estimada|alternativa neta anual)|^Rendimiento bruto anual supuesto/, 'Lo que esperas ganar cada año. Nadie lo sabe de antemano: es un supuesto, así que prueba con varios.'],
  [/^(Gasto anual|Coste anual supuesto|Gastos corrientes)/, 'Lo que cobra cada año el fondo, en porcentaje. Se llama «gastos corrientes» y está en su ficha.'],
  [/^Valor de la posición/, 'Lo que vale ahora esa inversión.'],
  [/^Peso objetivo/, 'El porcentaje de tu cartera que quieres tener en esa inversión.'],
  [/^Gasto anual que cubrirá/, 'Lo que necesitas gastar al año cuando te jubiles.'],
  [/^Retirada inicial anual/, 'El porcentaje de tu ahorro que retirarás el primer año. La regla del 4 % es una referencia habitual.'],
  [/^Unidades de la compra|^Unidades/, 'Cuántas unidades compraste (acciones, participaciones, monedas).'],
  [/^Precio por unidad/, 'Lo que pagaste por cada unidad.'],
  [/^Comisiones totales/, 'La suma de las comisiones de todas tus compras.'],
  [/^(Tipo de interés nominal anual|TIN( anual| fijo| del| de)|Tasa nominal anual|Tasa contractual|TNA)/, 'El interés anual que fija el banco, sin contar comisiones. Aparece como TIN en tu oferta o contrato.'],
  [/^(Tasa efectiva anual|Tasa anual efectiva|Interés efectivo anual|Tasa EA|TAE|TEA|TREA|CDT, tasa EA|Cuenta, tasa EA|Tasa efectiva mes)/, 'El interés de un año completo, ya con los intereses sobre intereses. En las ofertas aparece como TAE, TEA o EA.'],
  [/^Euríbor/, 'El índice al que se ajusta una hipoteca variable. Búscalo en la web del Banco de España; aquí puedes probar varios valores.'],
  [/^Diferencial/, 'Lo que el banco suma al Euríbor. Está en tu contrato.'],
  [/^(Plazo en años|Plazo de la hipoteca|Años restantes)/, 'En cuántos años devolverás el préstamo.'],
  [/^(Plazo \(meses\)|Plazo \(meses|Número de cuotas mensuales|Meses pendientes)/, 'El número de cuotas mensuales que te quedan por pagar.'],
  [/^Meses de uso/, 'Cuántos meses vas a usar el coche.'],
  [/^Años de uso/, 'Cuántos años piensas quedarte con el coche.'],
  [/^(Capital pendiente|Saldo pendiente)/, 'Lo que todavía debes, sin contar los intereses futuros.'],
  [/^(Capital del préstamo|Importe del préstamo|Principal)/, 'La cantidad que te presta el banco.'],
  [/^(Monto prestado|Valor del préstamo)/, 'La cantidad que te presta el banco.'],
  [/^(Enganche|Cuota inicial|Pie)\b/, 'Lo que pagas tú al empezar, como porcentaje del precio. El resto lo financia el banco.'],
  [/^(Entrada financiando|Entrada disponible)/, 'Lo que pagas tú al empezar, sin financiar.'],
  [/^Porcentaje del precio que financias/, 'La parte del precio que te presta el banco.'],
  [/^(Precio de compra|Precio de la casa|Precio de la vivienda|Precio del inmueble|Precio en MXN|Precio del vehículo|Precio al contado|Precio de contado)/, 'El precio acordado del bien, sin contar gastos ni impuestos aparte.'],
  [/^(Impuestos y gastos de compra|Gastos de compra|Otros gastos de compra|Gastos iniciales)/, 'Impuestos, notaría, registro, gestoría y otros pagos que van además del precio.'],
  [/^Ahorro disponible/, 'Lo que tienes ahorrado y puedes destinar a la compra.'],
  [/^Ahorro adicional al mes/, 'Lo que puedes seguir ahorrando cada mes para la compra.'],
  [/^Gastos anuales del propietario/, 'Lo que pagas cada año solo por ser dueño: impuesto, comunidad, seguro y mantenimiento.'],
  [/^Renta mensual/, 'El alquiler que cobras cada mes.'],
  [/^Meses alquilados/, 'Cuántos meses al año tienes la vivienda alquilada.'],
  [/^Cuota mensual de la financiación/, 'Lo que pagas al mes por el préstamo de la vivienda.'],
  [/^(Cuota mensual actual|Cuota mensual nueva)/, 'Lo que pagas (o pagarías) al mes por la hipoteca.'],
  [/^Meses que conservarás/, 'Cuántos meses más vas a mantener esa hipoteca.'],
  [/^(Cuota mensual con seguros|Cuota mensual del renting|Seguro o gasto obligatorio mensual|Seguros y cargos fijos|Seguro y otros cargos)/, 'Lo que pagas cada mes además del préstamo o del alquiler del coche.'],
  [/^(Valor de reventa|Reventa)/, 'Lo que esperas que valga al venderlo al final.'],
  [/^Pago final adicional/, 'Si tu contrato pide un último pago grande (cuota final), ponlo aquí. Si no, déjalo en 0.'],
  [/^Gastos totales de propiedad/, 'Seguro, impuestos, mantenimiento y otros costes de tener el coche durante ese tiempo.'],
  [/^Extras totales del renting/, 'Lo que añade el renting aparte de la cuota: cargos de entrega, kilómetros extra…'],
  [/^Kilómetros al año/, 'Cuántos kilómetros recorres al año.'],
  [/^Consumo eléctrico/, 'Lo que gasta el coche cada 100 km. Está en la ficha del fabricante.'],
  [/^Consumo de combustible/, 'Lo que gasta el coche cada 100 km. Está en la ficha del fabricante.'],
  [/^Precio medio de la recarga/, 'Lo que pagas por cada kWh. Lo verás en tu factura de la luz o en el punto de carga.'],
  [/^Precio del combustible/, 'Lo que pagas por cada litro.'],
  [/^Otros gastos anuales/, 'Seguro, mantenimiento e impuestos del coche al año.'],
  [/^Presupuesto total mensual para el coche/, 'Lo máximo que quieres gastar al mes en tener coche.'],
  [/^Otros compromisos y gastos mensuales/, 'Todo lo que pagas ya cada mes: vivienda, deudas y gastos fijos.'],
  [/^Límite elegido/, 'El porcentaje máximo de tus ingresos que aceptas dedicar a pagar deudas.'],
  [/^Pago mensual fijo|^Pago mínimo fijo|^Pago mínimo/, 'Lo que pagas cada mes de esa deuda.'],
  [/^Saldo de la/, 'Lo que debes ahora de esa deuda.'],
  [/^TIN de la/, 'El interés anual de esa deuda. Está en tu contrato.'],
  [/^Dinero extra mensual/, 'Lo que puedes pagar de más cada mes, además de los mínimos.'],
  [/^Gasto fijo mensual/, 'Lo que sigues gastando con esa tarjeta cada mes.'],
  [/^Saldo remunerado/, 'El dinero que tienes en el depósito o la cuenta.'],
  [/^Meses remunerados/, 'Cuántos meses te pagan intereses.'],
  [/^Retención/, 'El porcentaje que se descuenta antes de que cobres. Lo indica tu entidad o la normativa de tu país.'],
  [/^(Gastos adicionales|Gastos totales de las Letras|Gastos deducibles)/, 'Comisiones y otros costes. Si no hay, déjalo en 0.'],
  [/^(Días de la operación|Días hasta el vencimiento|Días comparados|Días invertidos|Días entre capitalizaciones)/, 'Los días que dura la inversión o el plazo.'],
  [/^Base anual del contrato/, 'Algunos contratos cuentan el año con 360 días y otros con 365. Está en tu contrato; si dudas, usa 365.'],
  [/^Días del año fiscal/, 'Los días del año que usa la norma fiscal. Si dudas, usa 365.'],
  [/^(Capital disponible|Capital invertido|Capital en|Monto en|Saldo en|Saldo inicial|Aporte en|Capital sujeto)/, 'El dinero que vas a invertir o depositar.'],
  [/^Número de Letras/, 'Cuántas Letras del Tesoro compras. Cada una es de 1.000 €.'],
  [/^Precio (pagado por|de) una Letra/, 'Lo que pagas por cada Letra de 1.000 € en la subasta o en el mercado.'],
  [/^Dividendo bruto/, 'El dividendo que anuncia la empresa, antes de impuestos.'],
  [/^Precio de compra de los títulos/, 'Lo que pagaste en total por los títulos que has vendido.'],
  [/^Importe bruto de venta/, 'Lo que obtienes por la venta, antes de impuestos y gastos.'],
  [/^Base liquidable|^Otra base liquidable/, 'La parte de tus ingresos sobre la que se calcula el impuesto. Aparece en tu declaración.'],
  [/^Tipo efectivo del ITP/, 'El porcentaje del impuesto de compra que aplica tu comunidad autónoma.'],
  [/^(Base del impuesto|Base fiscal)/, 'Suele ser el precio de compra o, si es mayor, el valor de referencia que fija Hacienda.'],
  [/^AJD/, 'El impuesto de Actos Jurídicos Documentados. Si no lo sabes, déjalo en 0.'],
  [/^Parte de base liquidable/, 'La parte de tu base del ahorro que corresponde a este dividendo. Aparece en tu declaración.'],
  [/^(Subsidio|Porción exenta|Bono confirmado|Retención previa|Días adicionales|Otros descuentos|Otras deducciones)/, 'Si no te aplica, déjalo en 0.'],
  [/^Tipo efectivo/, 'El porcentaje real de impuesto que pagas. Aparece en tu declaración.'],
  [/^Salario bruto|^Base anual sujeta|^Cotizaciones anuales|^Otras deducciones/, 'Lo que figura en tu contrato o nómina, en el total del año.'],
  [/^Número de pagas/, 'Cuántas pagas cobras al año (12 o 14).'],
  [/^Base reguladora/, 'La media de tus bases de cotización que usa la Seguridad Social. Está en tu informe de vida laboral.'],
  [/^Meses cotizados/, 'Los meses que has cotizado en total a la Seguridad Social.'],
  [/^Saldo medio/, 'Lo que de media tienes invertido durante el año.'],
  [/^(Órdenes cobradas|Número de operaciones)/, 'Cuántas compras o ventas haces al año.'],
  [/^Importe medio por orden/, 'Lo que mueves de media en cada compra o venta.'],
  [/^(Tarifa variable|Mínimo por orden|Máximo por orden|Comisión fija)/, 'Está en la tabla de tarifas de tu bróker.'],
  [/^(Coste de cambio|Importe total convertido)/, 'Lo que cobra el bróker por cambiar de divisa. Está en su tabla de tarifas.'],
  [/^(Costes fijos anuales|Costes anuales sobre|Custodia)/, 'Costes que cobra el bróker cada año aparte de las operaciones.'],
  [/^Retención extranjera/, 'El porcentaje que ya te descuentan en el país de la empresa.'],
  [/^(Tipo de venta|Tipo de compra)/, 'El precio al que cambias dólares por soles (o al revés) en tu casa de cambio.'],
  [/^Rendimiento total del plazo/, 'Lo que esperas ganar en todo el plazo, no al año.'],
  [/^Interés (pactado|total del periodo)/, 'El interés de todo el plazo, no al año. Está en tu oferta.'],
  [/^Variación estimada del fondo/, 'Lo que esperas que suba o baje el fondo en el plazo. Es un supuesto.'],
  [/^Cargo de rescate/, 'Lo que cobra el fondo al retirar el dinero. Si no cobra, déjalo en 0.'],
  [/^Importe en pesos/, 'La cantidad en pesos que quieres convertir.'],
  [/^(UVA|UVR|UF|UTM|UIT|UMA|Pesos por (UVA|UVR|UF|UTM)|Nivel del)/, 'Es un valor oficial que se publica cada día o cada mes. Búscalo en la web del organismo que lo publica.'],
  [/^(Cantidad (en|de) (UF|UVA|UVR|UTM|unidades)|Número de unidades)/, 'La cantidad que quieres convertir.'],
  [/^(CCL|Cantidad de CEDEARs|Costos totales)/, 'Los datos de tu operación en tu bróker.'],
  [/^Presupuesto con comisión|^Comisión total|^Cambio ofrecido|^Cargos en moneda/, 'Los datos que te indica tu banco o servicio de envío antes de confirmar.'],
  [/^(Haberes|AFP|Salud y cesantía|Otros descuentos|Remuneración|Salario diario|Base mensual|Bonificación|Ingreso gravable|Rendimiento gravado)/, 'Lo que figura en tu nómina o contrato.'],
  [/^(Monto (neto|líquido)|Cuota total mensual|Pago mensual completo)/, 'Lo que figura en tu contrato de préstamo.']
];

export function ayudaDe(slug, etiqueta) {
  const limpia = etiqueta.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const p = porPagina[slug];
  if (p && p[limpia]) return p[limpia];
  for (const [patron, texto] of reglas) if (patron.test(limpia) || patron.test(etiqueta)) return texto;
  return null;
}

// Ajustes que no hace falta tocar para obtener el resultado: valen por defecto 0 o un supuesto prudente.
const opcionalesExplicitos = /^(Cambio anual del precio de venta|Rentabilidad alternativa neta anual|Pago final adicional|Extras totales del renting|Otros gastos anuales del eléctrico|Otros gastos anuales de combustión)/;
const opcionalesPorCero = /^(Gastos adicionales|Otros|Otras deducciones|Comisión fija adicional|Costes fijos|Costes anuales sobre|Custodia|Cargo de rescate|Entrada del renting|Gasto fijo mensual|Importe total convertido|Gastos deducibles|AJD|Bono confirmado|Subsidio|Porción exenta|Días adicionales|Retención previa|Comisión de cobro|Retención extranjera)/;

export function esOpcional(etiqueta, valorInicial) {
  return opcionalesExplicitos.test(etiqueta) || (valorInicial === 0 && opcionalesPorCero.test(etiqueta));
}

// Unidad que se muestra dentro de la casilla para que la etiqueta quepa en una línea.
const unidadesConocidas = /^(€|%|años|meses|días|[A-Z]{3}|UF|UVA|UVR|UTM|kWh\/100 km|l\/100 km|€\/kWh|€\/l|puntos porcentuales)$/;
export function partirEtiqueta(etiqueta) {
  const m = etiqueta.match(/^(.*?)\s*\(([^()]{1,24})\)\s*$/);
  if (m && unidadesConocidas.test(m[2])) return {texto: m[1].trim(), unidad: m[2]};
  const moneda = etiqueta.match(/^(.*?),?\s+en\s+(MXN|COP|CLP|ARS|PEN|USD|UF|UVA|UVR|UTM)$/);
  if (moneda) return {texto: moneda[1].trim(), unidad: moneda[2]};
  return {texto: etiqueta, unidad: ''};
}

// Títulos más llanos para las casillas de las páginas más buscadas (la ayuda sigue la etiqueta original).
const etiquetas = {
  'alquilar-o-comprar': {
    'Capital hipotecario': 'Hipoteca que pides',
    'Tipo de interés nominal anual': 'Interés de la hipoteca',
    'Plazo de la hipoteca': 'Años de hipoteca',
    'Años que vivirás en ella': 'Años que vivirás en la casa',
    'Gastos de compra y futura venta': 'Gastos de compra y venta',
    'Gastos anuales del propietario': 'Gastos anuales de la casa',
    'Cambio anual del precio de venta': 'Subida anual del precio'
  },
  'cuota-hipoteca': {
    'Capital del préstamo': 'Hipoteca que pides',
    'Tipo de interés nominal anual': 'Interés de la hipoteca',
    'Plazo de la hipoteca': 'Años para pagarla'
  }
};
export const etiquetaDe = (slug, texto) => etiquetas[slug]?.[texto] || texto;
