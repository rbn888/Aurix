import {herramienta, dinero, plazo} from './modelo.mjs';

export default [
  herramienta(['N1'], 'recuperar-gastos-refinanciacion', 'Cuándo recuperas los gastos de refinanciar tu hipoteca', 'Vivienda',
    'Calcula cuántos recibos necesitas para recuperar el coste inicial de cambiar una hipoteca y cuánto ahorrarías durante el tiempo que piensas conservarla.',
    'Compara cuotas fijas con el mismo capital pendiente y el mismo plazo restante. Divide los gastos pagados al inicio entre el ahorro mensual y redondea al mes siguiente. Si alargas el plazo o extraes capital, cambia la deuda pendiente y esta comparación de cuotas deja de medir el ahorro. Con un gasto de 1.500 y un ahorro mensual de 80, recuperas el desembolso al pagar el recibo 19.',
    ['Freddie Mac · Cómo calcular el punto de equilibrio al refinanciar', 'https://myhome.freddiemac.com/refinancing/planning-to-refinance'],
    [dinero('Cuota mensual actual',800,0.01), dinero('Cuota mensual nueva',720,0.01), dinero('Gastos iniciales del cambio',1500), plazo('Meses que conservarás la hipoteca',60,600)],
    (actual,nueva,gastos,meses) => {
      const ahorro = actual - nueva;
      const saldo = ahorro * meses - gastos;
      const filas = [['Ahorro neto en el periodo elegido', saldo, 'dinero'], ['Diferencia mensual a tu favor', ahorro, 'dinero']];
      if (ahorro > 0) filas.push(['Primer mes con los gastos recuperados', Math.ceil(gastos / ahorro), 'meses']);
      if (ahorro <= 0 && gastos > 0) filas.push(['Gastos pendientes al final del periodo', gastos, 'dinero']);
      return filas;
    }),
  herramienta(['N2'], 'importe-neto-transferencia-internacional', 'Cuánto llega de una transferencia con cambio de moneda', 'Patrimonio',
    'Introduce el presupuesto total, el tipo de cambio de la oferta y las comisiones para calcular cuánto recibirá el destinatario en su moneda.',
    'Resta al presupuesto la comisión cobrada en origen. Multiplica el resto por las unidades de destino que entrega la entidad por cada unidad de origen y resta los cargos en destino. Por ejemplo, con 110 de presupuesto, 10 de cargos en origen, un cambio de 12,27 y 30 de cargos en destino, llegan 1.197. Si el tipo está publicado al revés, invierte el cociente antes de introducirlo.',
    ['Consumer Financial Protection Bureau · Qué recibe el destinatario de una transferencia', 'https://www.consumerfinance.gov/consumer-tools/money-transfers/send-money-abroad-with-more-confidence/'],
    [dinero('Presupuesto con comisión incluida (moneda de origen)',110,0.01),dinero('Comisión total en moneda de origen',10),['Cambio ofrecido (destino por una unidad de origen)',12.27,0.000001,1e7,'any'],dinero('Cargos en moneda de destino',30)],
    (presupuesto,comision,cambio,cargos) => {
      if (comision >= presupuesto) throw Error('La comisión en origen debe ser menor que el presupuesto.');
      const bruto = (presupuesto - comision) * cambio;
      if (cargos > bruto) throw Error('Los cargos de destino superan el importe convertido.');
      return [['Importe neto que llega', bruto - cargos, 'en moneda de destino'], ['Importe antes de los cargos de destino', bruto, 'en moneda de destino']];
    })
];
