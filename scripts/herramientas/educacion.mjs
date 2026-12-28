export default [
  {
    ids: ['G1'], slug: 'diferencia-tin-tae', pais: 'ES', grupo: 'Préstamos',
    titulo: '¿Qué diferencia hay entre el TIN y la TAE de un préstamo?',
    resumen: 'El TIN indica el interés nominal pactado. La TAE expresa el coste anual equivalente para quien pide el préstamo y tiene en cuenta las fechas de los pagos y los gastos que corresponda incluir.',
    metodo: 'Para entender una oferta, empieza por el dinero que recibes en la cuenta. Anota cuánto devolverás, en qué fechas y qué comisiones pagarás. Dos préstamos con el mismo TIN pueden tener una TAE distinta.',
    articulo: [
      ['Un préstamo al 6 % con una comisión de 20 euros', 'Imagina que pides 1.000 € y acuerdas devolver 1.060 € en un solo pago dentro de un año. Si el banco descuenta una comisión inicial de 20 €, recibes 980 €. La diferencia entre lo recibido y lo devuelto es de 80 €. Como transcurre exactamente un año, la TAE de este ejemplo es 80 / 980, aproximadamente un 8,16 %.'],
      ['Qué mirar al comparar dos ofertas', 'Para el mismo importe y plazo, compara la TAE y los euros totales que tendrás que devolver. Si un préstamo dura más, una cuota mensual menor puede dar lugar a un coste total mayor. La conversión de TIN a tasa efectiva sin comisiones sirve para aislar el efecto de la frecuencia de los pagos.']
    ],
    fuente: ['Banco de España · El coste de la financiación', 'https://clientebancario.bde.es/pcb/es/blog/Cuidado_con_el_6edceea38293961.html'],
    fuentesAdicionales: [['Banco de España · TAE de un préstamo personal', 'https://clientebancario.bde.es/pcb/es/menu-horizontal/podemosayudarte/simuladores/calculo_tae_prestamo_personal.html']],
    calculadoraId: 'E1', relacionados: ['E1','P2','G2']
  },
  {
    ids: ['G2'], slug: 'tin-tae-cuenta-remunerada', pais: 'ES', grupo: 'Ahorro',
    titulo: 'TIN y TAE en una cuenta remunerada o un depósito',
    resumen: 'El TIN es el tipo que se aplica al saldo remunerado. La TAE expresa el rendimiento anual equivalente teniendo en cuenta la frecuencia de abono y los gastos aplicables. Para saber cuántos euros cobrarás necesitas además el saldo y el plazo.',
    metodo: 'Busca en las condiciones el saldo máximo remunerado, cuánto dura el tipo anunciado y cuándo se abonan los intereses. Comprueba también si los intereses se añaden al saldo que genera el siguiente pago.',
    articulo: [
      ['Cuánto produce un 2,40 % TIN durante tres meses', 'Supón que ingresas 10.000 €, el tipo nominal anual es del 2,40 % y recibes intereses cada mes al 0,20 %. Al reinvertirlos íntegramente, el primer mes ganas 20 € y el segundo, 20,04 €. Al cabo de tres meses el interés bruto acumulado es de unos 60,12 €. El ejemplo supone meses iguales y excluye comisiones, impuestos y redondeos intermedios.'],
      ['Qué significa la TAE de una promoción corta', 'Si esas condiciones duraran doce meses, la tasa anual equivalente sería (1 + 0,002) elevado a 12 menos 1, aproximadamente un 2,43 %. Para una promoción de tres meses, los intereses del trimestre son los 60,12 € del ejemplo. Revisa la remuneración aplicable cuando termine la oferta.']
    ],
    fuente: ['Banco de España · TAE de un depósito o producto de ahorro', 'https://clientebancario.bde.es/pcb/es/menu-horizontal/podemosayudarte/tiposinteres/guia_textual/latae/tae_deposito.html'],
    fuentesAdicionales: [['Banco de España · Remuneración de las cuentas corrientes', 'https://clientebancario.bde.es/pcb/es/menu-horizontal/productosservici/cuentasdepositos/cuentascorriente/guia-textual/remuneracion/Tipo_de_interes.html']],
    calculadoraId: 'A4', relacionados: ['A4','G1','G14']
  },
  {
    ids: ['G14'], slug: 'interes-simple-vs-compuesto', grupo: 'Ahorro',
    titulo: '¿Cuál es la diferencia entre interés simple y compuesto?',
    resumen: 'Con interés simple, cada periodo genera intereses sobre el capital inicial. Con interés compuesto, los intereses se incorporan al saldo y también pueden generar intereses en el periodo siguiente.',
    metodo: 'Para comparar las dos modalidades, mantén iguales el capital inicial, la tasa por periodo y el tiempo. En el siguiente ejemplo inviertes 1.000 al 5 % anual durante tres años, con liquidación anual, sin nuevas aportaciones, gastos ni impuestos.',
    tabla: {
      cabeceras: ['Al terminar','Capital más intereses simples','Capital con reinversión'],
      filas: [['Año 1','1.050,00','1.050,00'],['Año 2','1.100,00','1.102,50'],['Año 3','1.150,00','1.157,63']]
    },
    articulo: [
      ['De dónde salen los 7,63 de diferencia', 'Con interés simple ganas 50 cada año. Con reinversión, el segundo año ganas 52,50 porque partes de 1.050. El tercer año partes de 1.102,50 y ganas otros 55,125 antes del redondeo. La tabla muestra el valor final con dos decimales.'],
      ['Qué cambia si retiras los intereses', 'Si retiras los intereses cada año y los dejas en efectivo sin remuneración, al cabo de tres años tendrás 1.000 invertidos y habrás cobrado 150. Si además haces aportaciones mensuales, cada aportación empieza a generar rendimiento desde su propia fecha.']
    ],
    fuente: ['Investor.gov · Qué es el interés compuesto', 'https://www.investor.gov/introduction-investing/investing-basics/glossary/compound-interest'],
    calculadoraId: 'A1', relacionados: ['A1','A11','A12']
  },
  {
    ids: ['G17'], slug: 'que-es-ter', grupo: 'Inversión',
    titulo: '¿Qué es el TER de un fondo de inversión?',
    resumen: 'El TER, o ratio de gastos totales, expresa los gastos que soporta el fondo como porcentaje de su patrimonio medio. Ayuda a poner en dinero el coste de mantener una inversión durante el año.',
    metodo: 'Localiza el porcentaje y el periodo de referencia en la documentación de la clase concreta que te ofrecen. La ficha debe indicar qué partidas recoge. Algunas clases del mismo fondo tienen costes distintos aunque inviertan en la misma cartera.',
    articulo: [
      ['Cuánto supone un TER del 0,25 %', 'Sobre un saldo medio de 12.000 durante un año, un 0,25 % equivale aproximadamente a 30. Con un 1 %, serían 120. La diferencia es de 90 ese primer año. Si compras participaciones a mitad de año, utiliza el saldo medio que realmente mantuviste durante el periodo.'],
      ['Dónde ves esos gastos', 'El fondo paga sus gastos con su patrimonio y estos se reflejan en el valor de cada participación. Al revisar una rentabilidad ya calculada a partir de ese valor, descontarlos de nuevo duplicaría el coste. Comprueba por separado posibles cargos de compra, venta o custodia que te facture el intermediario.']
    ],
    fuente: ['CNMV · Gastos y comisiones en la documentación del fondo', 'https://www.cnmv.es/portal/inversor/Fondos-DFI'],
    fuentesAdicionales: [['Investor.gov · Comisiones de fondos y ETF', 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/mutual-fund-and-etf-fees-and-expenses-investor-bulletin']],
    calculadoraId: 'I1', relacionados: ['I1','D1','G19']
  },
  {
    ids: ['G19'], slug: 'msci-world-sp500', grupo: 'Inversión',
    titulo: 'MSCI World y S&P 500: ¿qué empresas sigue cada índice?',
    resumen: 'El MSCI World sigue empresas grandes y medianas de mercados desarrollados, entre ellos Estados Unidos. El S&P 500 sigue 500 empresas estadounidenses de gran capitalización. Una parte de las compañías aparece en ambos índices.',
    metodo: 'Un índice sirve de referencia. Para invertir puedes elegir un fondo que intente replicarlo. Identifica el índice exacto que sigue el fondo y consulta en la ficha del proveedor qué países, sectores y empresas tienen mayor peso.',
    articulo: [
      ['Qué ocurre al repartir el dinero entre los dos', 'Imagina que una empresa pesa un 4 % en un índice y un 7 % en el otro. Si inviertes 600 en el primero y 400 en el segundo, tu exposición a esa empresa es 24 + 28 = 52. Representa un 5,2 % de tus 1.000. Los pesos del ejemplo son hipotéticos. Puedes repetir la cuenta con los pesos publicados en la misma fecha.'],
      ['Cómo comparar dos gráficos de rentabilidad', 'Comprueba que ambos cubren las mismas fechas y usan la misma moneda. Una serie de precios recoge las variaciones de cotización. Una serie de rentabilidad total incorpora también la reinversión de dividendos. La versión que elijas puede cambiar la comparación.']
    ],
    fuente: ['MSCI · Ficha del MSCI World Index', 'https://www.msci.com/indexes/index/990100/msci-world-index'],
    fuentesAdicionales: [['S&P Dow Jones Indices · Ficha del S&P 500', 'https://www.spglobal.com/spdji/en/indices/equity/sp-500/']],
    calculadoraId: 'I4', relacionados: ['I24','I4','I9','G17']
  },
  {
    ids: ['G32'], slug: 'regla-del-4', grupo: 'Patrimonio',
    titulo: '¿Cómo funciona la regla del 4 % para la jubilación?',
    resumen: 'La regla propone retirar el primer año un 4 % de la cartera inicial y, en los años siguientes, ajustar esa cantidad por la inflación. Sirve para explorar cuánto capital exigiría un nivel de gasto.',
    metodo: 'Calcula primero qué parte de tus gastos anuales tendrá que pagar la cartera. Descuenta la pensión y otros ingresos previstos en la misma moneda y con el mismo criterio fiscal. Al dividir el gasto pendiente entre 0,04 obtienes 25 veces esa cantidad.',
    articulo: [
      ['Un gasto de 24.000 con otros ingresos de 12.000', 'La cartera tendría que cubrir 12.000 el primer año. Según la regla, esa cantidad equivale al 4 % de un capital inicial de 300.000. Si los precios suben un 2 %, la retirada del segundo año sería 12.240. Esa cifra parte de lo retirado el primer año, incluso si la cartera ha subido o bajado de valor.'],
      ['Hasta dónde llega el ejemplo histórico', 'William Bengen estudió series históricas de acciones y bonos estadounidenses para evaluar cuánto duraban distintas retiradas. En una jubilación concreta influyen el horizonte, los costes, los impuestos y el orden de las rentabilidades. Una caída al principio obliga a vender más participaciones para mantener el mismo gasto.']
    ],
    fuente: ['William P. Bengen · Determining Withdrawal Rates Using Historical Data', 'https://www.financialplanningassociation.org/sites/default/files/2021-04/MAR04%20Determining%20Withdrawal%20Rates%20Using%20Historical%20Data.pdf'],
    calculadoraId: 'T2', relacionados: ['T2','A11','I6']
  }
];
