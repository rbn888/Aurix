// AUR-034 · Intervención 6 · bloque 03. Dos herramientas de «Entender mi cartera» y «Organizar mi ahorro»:
// cierre mensual sin flujos externos y exposición indirecta a una empresa a través de fondos.
import {herramienta as ficha, dinero, tasa} from './modelo.mjs';

const reparto = ['Investor.gov · Asignación y diversificación','https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset'];
const fondos = ['Investor.gov · Fondos cotizados (ETF)','https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4'];
const fecha = (nombre, ejemplo) => [nombre, ejemplo, '2000-01-01', '2100-12-31', 'fecha'];

export default [
  Object.assign(ficha(['T11'],'cierre-mensual-cartera','Cierre mensual de tu cartera: aportaciones y cambio de valor','Patrimonio',
    'Separa lo que aportaste o retiraste en el mes del cambio de valor de tu cartera, con el mismo perímetro y las mismas fechas.',
    'Cambio total del saldo = valor al acabar el mes − valor al empezar. Dinero que entró o salió = aportaciones desde fuera − retiradas hacia fuera. Cambio sin contar aportaciones ni retiradas = cambio total − dinero que entró o salió. Ejemplos: con 10.000 € al empezar, 500 € aportados y 10.500 € al acabar, el cambio sin flujos es 0 (el mercado no se movió); con 800 € retirados y 9.300 € al acabar, es +100 €; con 500 € aportados y 9.800 € al acabar, es −700 € (pérdida). Quedan FUERA, porque no son dinero que entra o sale de tu patrimonio: los traspasos entre tus propias cuentas (no los anotes en ninguno de los dos campos). Quedan DENTRO del cambio de valor: precios, dividendos y cupones que se quedan en la cartera, comisiones e impuestos cobrados dentro. No es una tasa de rentabilidad ni ajusta por las fechas en que entró o salió cada importe.',
    reparto,[dinero('Valor de la cartera al empezar el mes',10000),dinero('Aportaciones desde fuera en el mes',500),dinero('Retiradas hacia fuera en el mes',0),dinero('Valor de la cartera al acabar el mes',10800)],
    (inicio,aportado,retirado,fin)=>{
      const neto = aportado-retirado, cambio = fin-inicio;
      return [['Cambio sin contar aportaciones ni retiradas',cambio-neto,'dinero'],['Cambio total del saldo',cambio,'dinero'],['Dinero que entró o salió (neto)',neto,'dinero']];
    }),
    {tipo:'plantillas'}),
  ficha(['I23'],'exposicion-indirecta','Exposición a una empresa a través de tus fondos','Inversión',
    'Suma lo que tienes en una empresa de forma directa y lo que tienes a través de tus fondos, con los pesos que publica cada fondo en una misma fecha.',
    'Exposición a través de un fondo = lo que tienes en el fondo × peso de la empresa en ese fondo ÷ 100. Exposición conjunta = posición directa + exposición a través de los fondos. Porcentaje de tu cartera = exposición conjunta ÷ valor total de la cartera. Los pesos los escribes tú, copiados de la ficha o la cartera publicada de cada fondo, y deben ser de la misma fecha (la composición cambia). Ejemplo: 500 € directos, 8.000 € en un fondo donde la empresa pesa el 5 % y 6.000 € en otro donde pesa el 3 %: 500 + 400 + 180 = 1.080 €, el 5,4 % de una cartera de 20.000 €. La herramienta no descarga ni detecta la composición de ningún fondo, y excluye derivados, apalancamiento y fondos dentro de fondos.',
    fondos,[dinero('Valor total de tu cartera',20000,0.01),dinero('Posición directa en la empresa',500),dinero('Inversión en el fondo A',8000),tasa('Peso de la empresa en el fondo A (%)',5),dinero('Inversión en el fondo B',6000),tasa('Peso de la empresa en el fondo B (%)',3),fecha('Fecha de los pesos publicados','2026-11-30')],
    (total,directa,a,pa,b,pb,dia)=>{
      if (!Number.isFinite(dia)) throw new Error('Indica la fecha de los pesos publicados por los fondos.');
      if (Math.round((directa+a+b)*100) > Math.round(total*100)) throw new Error('La posición directa y los dos fondos no pueden sumar más que el valor total de tu cartera, que ya los incluye.');
      const indirecta = a*pa/100 + b*pb/100;
      return [['Exposición conjunta (% de tu cartera)',100*(directa+indirecta)/total,'%'],['Posición directa',directa,'dinero'],['A través de los fondos (indirecta)',indirecta,'dinero'],['Exposición conjunta',directa+indirecta,'dinero']];
    }),
];
