export default [
  {
    ids: ['G3'], slug: 'tir-vs-tin', grupo: 'Inversión', titulo: 'TIR y TIN: qué diferencia hay y cómo se calculan',
    resumen: 'El TIN indica el interés nominal pactado. La TIR mide el rendimiento que implican todos los pagos y cobros de una inversión, teniendo en cuenta cuándo se producen.',
    metodo: 'Para calcular la TIR necesitas el desembolso inicial y el calendario completo de flujos. Si hay un único cobro dentro de un año, divide ese cobro entre el desembolso inicial y resta uno. Con varios flujos hay que encontrar la tasa que hace cero su valor actual neto.',
    articulo: [
      ['Un bono comprado por debajo de su valor nominal', 'Imagina un bono de nominal 1.000 que paga un cupón anual del 4 %. Lo compras por 980 y vence en un año. Desembolsas 980 hoy y cobras 1.040 al vencimiento, entre cupón y devolución del principal. El cupón sigue siendo 40, pero el rendimiento sobre lo pagado es 1.040 / 980 − 1, aproximadamente un 6,12 %, antes de costes e impuestos.'],
      ['Qué ocurre si cambian los cobros', 'Cobrar parte del dinero antes modifica la TIR aunque la suma final sea idéntica. Si un proyecto alterna cobros y desembolsos varias veces, puede haber varias soluciones o ninguna TIR útil. En ese caso revisa también los flujos y su valor actual.'],
      ['Qué usar para tu cartera', 'Si solo conoces dos saldos y no hubo aportaciones ni retiradas, puedes anualizar la variación entre el inicio y el final. Si moviste dinero entre esas fechas, conserva cada importe con su fecha para calcular una rentabilidad ponderada por dinero.']
    ],
    fuente: ['CNMV · Tasa interna de rentabilidad', 'https://www.cnmv.es/portal/inversor/glosario?id=0&idlang=1&lang=es&term=TIR'],
    relacionados: ['I7','P2']
  },
  {
    ids: ['D16'], slug: 'aurix-excel-kubera-getquin', grupo: 'Patrimonio', titulo: 'Excel, AURIX, Kubera o getquin para seguir tu patrimonio',
    resumen: 'Elige según lo que necesitas seguir: un inventario editable, la evolución y composición de tu patrimonio, un balance con varias entidades o el calendario de dividendos de tu cartera.',
    tabla: {cabeceras:['Si necesitas…','Por dónde empezar','Qué comprobar'],filas:[
      ['Un inventario puntual','Plantilla de Excel','Puedes cambiar categorías, fórmulas y moneda.'],
      ['Entender el peso de cada activo','AURIX','Registra tus posiciones y consulta cómo cambia el reparto.'],
      ['Separar patrimonios y entidades','Kubera','Comprueba qué estructura y conexiones admite tu plan.'],
      ['Seguir dividendos','getquin','Revisa qué brókeres admite y cómo concilia los cobros.'],
      ['Conciliar dos fechas','Excel o AURIX','Usa las mismas fechas y separa aportaciones de cambios de valor.']
    ]},
    metodo: 'Elige dos fechas de cierre y prueba cada opción con los mismos activos, deudas y moneda. Revisa si puedes explicar las diferencias de saldo y cuánto tiempo necesitas para actualizar el registro.',
    articulo: [['Una prueba con dos saldos', 'Con 10.000 en fondos, 5.000 en efectivo y una deuda de 3.000, tu patrimonio neto es 12.000. Si al mes siguiente ingresas 500 de tu sueldo y todo lo demás sigue igual, el patrimonio sube a 12.500. Ese aumento procede del ahorro. Una vista que solo compara los dos saldos podría confundirse con una ganancia de inversión.']],
    fuente:['AURIX · Plataforma de patrimonio','https://aurixsystem.io/'],
    fuentesAdicionales:[['Kubera · Seguimiento patrimonial','https://www.kubera.com/'],['getquin · Seguimiento de cartera','https://www.getquin.com/portfolio-tracker/']],
    relacionados:['T-4','E15']
  }
];
