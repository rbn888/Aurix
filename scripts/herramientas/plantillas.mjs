const presupuesto = ['Finanzas para Todos · Cómo elaborar un presupuesto', 'https://www.finanzasparatodos.es/como-elaborar-un-presupuesto'];
const deudas = ['Finanzas para Todos · Cómo gestionar las deudas', 'https://www.finanzasparatodos.es/c-mo-gestionar-mis-deudas'];

function plantilla(id, slug, titulo, resumen, metodo, fuente, articulo) {
  return { ids: [id], slug, titulo, grupo: 'Plantillas', resumen, metodo, fuente, articulo,
    descarga: slug + '.xlsx', csv: slug + '.csv' };
}

const conTexto = (p, textoDescarga) => Object.assign(p, {textoDescarga});

export default [
  plantilla('T-1', 'control-gastos-mensuales', 'Plantilla de control de gastos mensuales en Excel',
    'Registra cada gasto y compara lo que llevas gastado este mes con tu presupuesto por categoría.',
    'El resumen suma los movimientos de cada categoría desde el primer día del mes elegido hasta el inicio del mes siguiente. El disponible es el presupuesto menos el gasto.',
    presupuesto, [
      ['Cómo registrar tus gastos', 'Elige el mes y la moneda en Resumen. Asigna un presupuesto a cada categoría. En Gastos, añade la fecha, el concepto, la categoría y el importe de cada compra. Para un reembolso, utiliza la categoría original y escribe el importe en negativo.'],
      ['Qué significa un disponible negativo', 'Si reservas 250 para alimentación, gastas 280 y te devuelven 15, el gasto neto es 265 y el disponible es −15. Revisa esa categoría para decidir si ajustar el presupuesto del próximo mes. Guarda una copia si quieres conservar presupuestos distintos para varios meses.']
    ]),
  plantilla('T-2', 'ingresos-y-gastos-personales', 'Plantilla de ingresos y gastos personales en Excel',
    'Lleva el saldo de tus cuentas mes a mes y comprueba cuánto dinero entró, cuánto salió y con cuánto terminas el año.',
    'Se agrupan cobros y pagos por fecha. Cada saldo final incorpora el saldo del mes anterior y el flujo neto del mes.',
    presupuesto, [
      ['Cómo empezar el registro anual', 'Indica el año y el dinero disponible a 1 de enero en las cuentas que vas a seguir. Registra cada cobro o pago una sola vez. Si el mismo dinero pasa de una de tus cuentas a otra incluida en el registro, omite ese traslado.'],
      ['Cómo conciliar el saldo', 'Si empiezas enero con 500, cobras 1.800 y pagas 1.450, el saldo final es 850. Compáralo con el total de tus cuentas al cierre del mes. Si difiere, busca cargos pendientes, movimientos duplicados o una cuenta excluida del saldo inicial.']
    ]),
  plantilla('T-3', 'presupuesto-50-30-20', 'Plantilla de presupuesto 50/30/20 en Excel',
    'Reparte tus ingresos netos entre necesidades, deseos y ahorro. Compara los objetivos con los importes que realmente destinaste a cada grupo.',
    'Multiplica el ingreso neto por cada porcentaje objetivo. Suma el detalle de cada grupo y muestra cuánto te queda por asignar. Los tres porcentajes deben sumar el 100 %.',
    ['Consumer Financial Protection Bureau · Analyzing budgets', 'https://files.consumerfinance.gov/f/documents/cfpb_building_block_activities_analyzing-budgets_guide.pdf'], [
      ['Qué importe se reparte', 'Parte del ingreso mensual que llega a tu cuenta después de deducciones. Con 2.000 netos, el reparto inicial marca 1.000 para necesidades, 600 para deseos y 400 para ahorro. Cambia las proporciones si tus gastos esenciales requieren otra distribución.'],
      ['Cómo clasificar un gasto dudoso', 'El transporte necesario para trabajar puede ir en necesidades. Un viaje de ocio encaja en deseos. Registra en ahorro la cantidad que efectivamente apartaste y asigna cada importe a un solo grupo para poder compararlo con su objetivo.']
    ]),
  plantilla('T-4', 'patrimonio-neto-personal', 'Plantilla de patrimonio neto personal en Excel',
    'Haz inventario de lo que tienes y lo que debes. Compara dos fechas teniendo en cuenta tu porcentaje de titularidad.',
    'El patrimonio en cada fecha es el valor de tus activos menos el saldo de tus deudas. La hoja aplica la participación indicada a los dos valores de cada fila.',
    ['Finanzas para Todos · Mi valor neto', 'https://www.finanzasparatodos.es/herramientas/mi-valor-neto'], [
      ['Cómo valorar bienes y préstamos', 'Usa valores de mercado razonables y los saldos pendientes en las dos fechas elegidas. Escribe activos y deudas con signo positivo y asigna el tipo de cada fila. Convierte a la moneda de la hoja antes de anotar un valor en otra divisa.'],
      ['Ejemplo de una vivienda compartida', 'Si posees la mitad de una vivienda valorada en 180.000, tu parte vale 90.000. Si te corresponde la mitad de una hipoteca pendiente de 100.000, registra además 50.000 de deuda atribuible. El efecto conjunto sobre tu patrimonio es 40.000. Si cambia tu participación entre fechas, utiliza dos filas y un cero en la fecha que corresponda.']
    ]),
  plantilla('T-5', 'registro-dividendos', 'Plantilla de registro de dividendos en Excel',
    'Lleva un historial de dividendos en efectivo con acciones, importe por acción, retenciones, comisiones y conversión a tu moneda.',
    'El bruto es el número de acciones por el dividendo unitario. Se restan las retenciones y las comisiones del cobro y se multiplica el neto por el cambio a la moneda base.',
    ['CNMV · La cotización y el dividendo', 'https://www.cnmv.es/Portal/Inversor/Acciones-Rentabilidad?lang=es'], [
      ['Qué copiar del extracto', 'Usa la fecha de abono y las acciones con derecho al pago. Introduce el dividendo por acción, las retenciones totales y los cargos del cobro en la moneda de origen. Si el pago ya está en tu moneda base, escribe 1 en la columna de cambio.'],
      ['Cómo revisar un pago extranjero', 'Un pago de 0,50 por cada una de 100 acciones da 50 brutos. Con 7,50 de retención, 1 de comisión y un cambio de 0,90 unidades de moneda base por unidad de origen, el neto convertido es 37,35. Contrástalo con el abono de tu intermediario. El registro recoge retenciones practicadas, sin calcular tu impuesto final.']
    ]),
  plantilla('T-6', 'plan-pagar-deudas', 'Plantilla de plan para pagar deudas en Excel',
    'Distribuye tu presupuesto mensual entre varias deudas y estima cuántos meses tardarías en saldar cada una con una cuota fija.',
    'La hoja suma la cuota mínima y el extra que asignas a cada deuda. Estima el plazo con pagos mensuales vencidos y un tipo nominal anual constante dividido entre doce, sin nuevas disposiciones ni comisiones.',
    deudas, [
      ['Cómo repartir el pago mensual', 'Anota el saldo pendiente, el tipo nominal anual y la cuota mínima de cada contrato. Introduce el presupuesto total e indica a qué deuda asignarás cada pago adicional. Un margen negativo indica que has comprometido más de lo presupuestado.'],
      ['Cómo interpretar el plazo', 'Con un saldo de 1.200, un tipo del 0 % y una cuota de 100, el plazo estimado es de 12 meses. Si una cuota apenas cubre los intereses, la hoja lo señala. Al liquidar una deuda, actualiza sus datos y decide cómo redistribuir ese dinero. Verifica las condiciones de amortización con tu entidad.']
    ]),
  plantilla('T-7', 'fondo-de-emergencia', 'Plantilla de fondo de emergencia en Excel',
    'Calcula cuántos meses de gastos esenciales cubre tu reserva y registra las aportaciones y retiradas que cambian esa cobertura.',
    'La meta es el gasto esencial mensual por los meses que elijas. El saldo actual parte del ahorro inicial, suma aportaciones y descuenta retiradas. El plazo estimado supone una aportación futura constante.',
    deudas, [
      ['Qué gastos incluir', 'Anota lo que tendrías que seguir pagando si tus ingresos bajasen, como vivienda, alimentación, suministros, transporte y salud. Convierte gastos anuales en una media mensual. Decide cuántos meses quieres cubrir según tu situación.'],
      ['Cómo actualizar la reserva', 'Si gastas 900 al mes y eliges cuatro meses de cobertura, la meta es 3.600. Con 1.500 disponibles te faltan 2.100. Aportando 175 cada mes, la alcanzarías en 12 meses, siempre que los gastos se mantengan y no hagas retiradas.']
    ]),
  // A24 · la que más encaja con quien usaría Aurix («excel inversiones personales / fondos indexados / rentabilidad»):
  // su hoja de posiciones y su CSV usan la cabecera del importador de Aurix, así que se puede pasar a la app tal cual.
  conTexto(plantilla('T-9', 'seguimiento-inversiones-excel', 'Plantilla de Excel para seguir tus inversiones',
    'Lleva en una hoja tus acciones, ETF y fondos: coste, valor actual, ganancia, peso de cada posición, aportaciones y evolución mes a mes.',
    'Coste = cantidad × precio de compra. Valor actual = cantidad × precio actual. Ganancia = valor − coste, y su porcentaje se calcula sobre el coste. El peso es el valor de cada posición sobre el total. En «Evolución», el cambio sin contar aportaciones es el valor del mes menos el del mes anterior menos el dinero que aportaste o retiraste ese mes. Los totales suman importes de la misma moneda y no convierten divisas; los precios no se actualizan solos.',
    ['CNMV · Guías para el inversor', 'https://www.cnmv.es/Portal/Inversor/Guias.aspx'], [
      ['Cómo empezar', 'En «Posiciones» escribe una fila por inversión: el ISIN, el nombre, la cantidad, el precio medio de compra, la moneda y la fecha. Añade el precio actual cuando lo consultes. En «Aportaciones» anota cada vez que metes o sacas dinero, y en «Evolución», el valor de tu cartera al acabar cada mes.'],
      ['Ejemplo', 'Con 12,5 participaciones de un ETF compradas a 98,40 y un precio actual de 104,20, el coste es 1.230,00, el valor 1.302,50 y la ganancia 72,50 (un 5,89 % sobre el coste). Si en enero aportas 100 y retiras 30 y la cartera pasa de 2.852,65 a 2.950, el cambio sin contar aportaciones es 27,35.'],
      ['De la hoja a Aurix', 'Las columnas de «Posiciones» coinciden con las que lee el importador de Aurix (ISIN, Nombre, Cantidad, Precio de compra, Moneda y Fecha). Guarda esa hoja como CSV y súbela en la app: verás tus posiciones con precios actualizados, sin rellenar el precio a mano cada mes.'],
    ]), 'El Excel trae las fórmulas y se abre también en Google Sheets o Numbers. El CSV tiene el formato que importa Aurix: si lo subes en la app, verás tus posiciones con precios actualizados.'),
  // A100-01 §7 · Control multibróker (Workspace, d0aa1497 + c61749c8 con el PASS de Fiabilidad; hoja en multibroker.mjs). Texto según el contrato real del
  // importador y las condiciones de Fiabilidad: un archivo por bróker o cuenta, la primera hoja, sin comisiones ni dividendos.
  Object.assign(conTexto(plantilla('T-10', 'control-multibroker', 'Plantilla de Excel para inversiones en varios brókeres',
    'Reúne en una hoja lo que tienes en cada bróker o banco: coste, valor, ganancia y el peso de cada cuenta en euros, con avisos de filas repetidas y datos que faltan.',
    'Coste = cantidad × precio de compra. Valor actual = cantidad × precio actual. Ganancia = valor − coste, y su porcentaje se calcula sobre el coste. Cada fila se pasa a euros con el tipo de cambio que escribes en «Resumen»: la hoja nunca suma monedas distintas sin convertirlas y, si falta un tipo de cambio, esa fila no cuenta y lo avisa. El peso de cada cuenta es su valor en euros sobre el total. Los precios no se actualizan solos.',
    ['CNMV · Guías para el inversor', 'https://www.cnmv.es/Portal/Inversor/Guias.aspx'], [
      ['Cómo empezar', 'En «Posiciones» escribe una fila por activo y cuenta: la cuenta, el nombre, el ISIN o el ticker, la cantidad, el precio de compra, la moneda y la fecha. Si tienes el mismo fondo en dos brókeres, escribe una fila en cada uno. En «Resumen», pon el nombre de tus cuentas y cuántos euros vale 1 unidad de cada moneda. Si prefieres anotar cada compra y venta, usa «Operaciones» en lugar de «Posiciones».'],
      ['Ejemplo', 'El ejemplo es ficticio. Con 12,5 participaciones de un ETF en un bróker y 5,25 del mismo ETF en otro, a un precio actual de 104,20, cada cuenta vale 1.302,50 y 547,05: en total, 17,75 participaciones y 1.849,55 €. Una posición de 807,20 USD con un tipo de ejemplo de 0,92 € por dólar cuenta como 742,62 € en el total.'],
      ['De la hoja a Aurix', 'Aurix importa un CSV por cuenta o bróker, y de un Excel lee solo los datos de la primera hoja, que es «Posiciones». Si tienes una sola cuenta, sube el Excel tal cual. Con varias, copia las filas de cada cuenta con la fila de títulos a un archivo propio, guárdalo como CSV y súbelo escribiendo el nombre de esa cuenta; los tres CSV de ejemplo, uno por bróker, muestran cómo queda. Si subes un Excel con varias cuentas, se juntarían en una: la primera fila de «Posiciones» te lo avisa. De una misma cuenta sube «Posiciones» u «Operaciones», no las dos, o esas compras contarían dos veces. Las comisiones, los dividendos y los traspasos no se importan: la hoja los deja para tu control.'],
    ]), 'El Excel no tiene macros y se abre en Excel, Google Sheets o Numbers. Hay una versión con el ejemplo ficticio y otra vacía. Los CSV siguen el formato que lee el importador de Aurix: un CSV por cuenta o bróker.'),
    {csv: 'control-multibroker-vacia.csv', relacionados: ['T-9', 'I22', 'I21'],
     mas: [['control-multibroker-vacia.xlsx', 'Excel vacío'], ['control-multibroker-broker-a.csv', 'CSV de ejemplo: bróker A'], ['control-multibroker-broker-b.csv', 'Bróker B'], ['control-multibroker-broker-c.csv', 'Bróker C'], ['control-multibroker-operaciones.csv', 'Operaciones (ejemplo)']]}),
  plantilla('T-8', 'checklist-compra-vivienda', 'Checklist para comprar vivienda con documentos y gastos',
    'Organiza los documentos, las comprobaciones y el efectivo necesario para comprar una vivienda. Asigna responsables y compara gastos previstos y confirmados.',
    'El efectivo total a aportar es el precio menos la financiación, más los gastos del comprador. Cada gasto confirmado sustituye su estimación. Los anticipos a cuenta del precio y los gastos ya pagados reducen lo pendiente.',
    ['Consejo General del Notariado · Viviendas e inmuebles (España)', 'https://notariado.org/portal/viviendas-e-inmuebles'], [
      ['Qué revisar antes de firmar', 'La lista propone comprobar titularidad, cargas, estado de la vivienda, financiación y condiciones de pago. Anota el justificante, la persona responsable y la fecha límite. Confirma los documentos y los plazos que se aplican en tu localidad. La referencia enlazada describe el proceso en España.'],
      ['Cómo evitar contar dos veces la señal', 'Si el precio es 150.000, obtienes financiación de 120.000, ya entregaste 5.000 a cuenta y estimas 9.000 de gastos aún sin pagar, te faltan 34.000. Introduce cada anticipo a cuenta del precio en su campo y cada gasto en su fila. Sustituye la estimación por el importe confirmado cuando lo conozcas.']
    ])
];
