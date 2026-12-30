import {herramienta, dinero, plazo, tasa, fuentes} from './modelo.mjs';
import {cuota, futuro} from '../../landing/herramientas/assets/calculo.mjs';

const vivienda = 'Vivienda';
const deuda = 'Préstamos y deudas';
const ahorro = 'Ahorro';
const inversion = 'Inversión';
const fiscalidad = 'Fiscalidad';
const irpf = ['BOE · Ley del IRPF, artículos 66, 76, 80 y 101', 'https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764'];
const comunidades = ['Ministerio de Hacienda · Tributación autonómica 2026, capítulo I', 'https://www.hacienda.gob.es/SGFAL/FinanciacionTerritorial/Autonomica/Capitulo-I-Tributacion-Autonomica-2026.pdf'];
const euribor = ['Banco de España · Euríbor de noviembre de 2026', 'https://www.bde.es/wbe/es/noticias-eventos/actualidad-banco-espana/notas-banco-espana/el-euribor-se-situa-en-el-3314-en-noviembre-1097-puntos-mas-que-hace-un-ano.html'];
const letras = ['Tesoro Público · Letras del Tesoro', 'https://www.tesoro.es/es/deuda-publica/los-valores-del-tesoro/letras-del-tesoro'];
const fondos = ['CNMV · Fiscalidad de los fondos de inversión en el IRPF', 'https://www.cnmv.es/DocPortal/Publicaciones/Guias/GuiaFiscalidadFondosInversion2026.pdf'];
const paginas = [];
function ficha(ids, slug, titulo, grupo, resumen, metodo, fuente, campos, calcular, articulo = [], preguntas = []) {
  paginas.push({...herramienta(ids, slug, titulo, grupo, resumen, metodo, fuente, campos, calcular), pais:'ES', moneda:'EUR', articulo, preguntas});
}
function guia(ids, slug, titulo, grupo, resumen, metodo, fuente, articulo) {
  paginas.push({ids, slug, titulo, grupo, resumen, metodo, fuente, articulo, pais:'ES', moneda:'EUR'});
}
const añosHipoteca = plazo('Plazo de la hipoteca (años)', 25, 50);
const tinHipoteca = tasa('Tipo de interés nominal anual (%)', 3, 0, 25);
const mesesPrestamo = plazo('Plazo (meses)', 48, 480);

ficha(['H1','G9'], 'cuota-hipoteca', 'Calculadora de cuota de hipoteca', vivienda,
  'Calcula la mensualidad y descubre cuánto del primer recibo se destina a intereses y cuánto reduce tu deuda.',
  'La cuota francesa es constante mientras se mantengan el tipo y el plazo. Cada mes se aplican intereses al saldo vivo y el resto de la cuota amortiza principal. El cálculo usa el TIN dividido entre doce y excluye seguros, gastos y comisiones.',
  fuentes.hipoteca, [dinero('Capital del préstamo (€)',180000,0.01), tinHipoteca, añosHipoteca],
  (capital,tin,años) => {
    const mensual = cuota(capital,tin/1200,años*12);
    const interes = capital*tin/1200;
    return [['Cuota mensual',mensual,'dinero'],['Intereses del primer recibo',interes,'dinero'],['Capital devuelto el primer mes',mensual-interes,'dinero'],['Intereses durante todo el plazo',mensual*años*12-capital,'dinero']];
  }, [['¿Por qué al principio se pagan más intereses?', 'En una hipoteca de 180.000 € al 3 %, el primer mes se calculan 450 € de intereses. Cuando queden 90.000 €, el interés mensual será de 225 € al mismo tipo. La parte de la cuota que devuelve capital crece a medida que baja el saldo.']]);

ficha(['H2'], 'hipoteca-segun-sueldo', 'Cuánta hipoteca puedo pedir con mi sueldo', vivienda,
  'Traduce el margen de tu presupuesto mensual a un importe de préstamo y comprueba cuánto te queda para vivir.',
  'Multiplicamos el ingreso neto por la parte que decides dedicar a todas tus deudas. Restamos las otras cuotas y calculamos el capital que encaja con ese pago en un préstamo francés. La entrada, la tasación y la evaluación del banco se estudian aparte.',
  fuentes.hipoteca,[dinero('Ingreso neto mensual (€)',2500,0.01),dinero('Otras cuotas al mes (€)',150),tasa('Límite elegido para todas las cuotas (%)',30), tinHipoteca,añosHipoteca],
  (ingreso,otras,limite,tin,años) => {
    const disponible=Math.max(0, ingreso*limite/100-otras);
    return [['Capital financiable con ese presupuesto',disponible/cuota(1,tin/1200,años*12),'dinero'],['Cuota hipotecaria disponible',disponible,'dinero'],['Ingreso restante tras todas las cuotas',ingreso-otras-disponible,'dinero']];
  });

ficha(['H3','G7'], 'gastos-compra-vivienda', 'Calculadora de gastos de compra de vivienda', vivienda,
  'Presupuesta los impuestos y gastos de comprar una casa. Consulta el régimen autonómico y utiliza la base y el porcentaje que correspondan a tu operación.',
  'Introduce el precio sin impuestos, la base fiscal aplicable y el tipo efectivo. Para un impuesto con tramos, divide la cuota autonómica calculada entre la base y multiplica por cien. Añade el AJD de la escritura de compraventa cuando proceda y el resto de gastos una sola vez.',
  comunidades,[dinero('Precio de la vivienda (€)',200000,0.01),dinero('Base del impuesto principal (€)',200000,0.01),tasa('Tipo efectivo del ITP, IVA o IGIC (%)',6),dinero('AJD aplicable a la compraventa (€)',0),dinero('Otros gastos de compra (€)',1500)],
  (precio,base,tipo,ajd,otros) => {
    const impuesto=base*tipo/100;
    return [['Gastos de adquisición',impuesto+ajd+otros,'dinero'],['Impuesto principal',impuesto,'dinero'],['Precio y gastos',precio+impuesto+ajd+otros,'dinero']];
  }, [
    ['Vivienda nueva y usada', 'En el territorio del IVA, la primera entrega por el promotor suele llevar IVA del 10 %, con un 4 % para determinadas viviendas protegidas. La segunda transmisión entre particulares tributa habitualmente por ITP. Canarias aplica su propio impuesto indirecto. Comprueba también el valor de referencia cuando exista.'],
    ['Qué incluir además del impuesto', 'Anota los presupuestos de notaría, registro, tasación y gestión a cargo del comprador. En vivienda nueva, comprueba el AJD de la escritura de compraventa. La escritura del préstamo hipotecario tiene su propio reparto de gastos.']
  ]);
paginas.at(-1).relacionados=['F3','H4','H1'];
paginas.at(-1).fuentesExtra=[['Agencia Tributaria · IVA o ITP en vivienda', 'https://sede.agenciatributaria.gob.es/Sede/iva/iva-operaciones-inmobiliarias/compro-vivienda-tengo-que-pagar-itp.html']];

ficha(['H4','G6'], 'entrada-vivienda', 'Cuánto necesito ahorrar para comprar una casa', vivienda,
  'Suma la entrada y los gastos de compra y calcula los meses que te faltan al ritmo de ahorro actual.',
  'Multiplicamos el precio por el porcentaje financiado que has acordado o estimado. El ahorro inicial cubre el resto del precio más los gastos. Si la financiación depende de una tasación inferior, convierte la oferta del banco en porcentaje sobre el precio de compra.',
  fuentes.hipoteca,[dinero('Precio de compra (€)',200000,0.01),tasa('Porcentaje del precio que financias (%)',80),dinero('Impuestos y gastos de compra (€)',15000),dinero('Ahorro disponible para la compra (€)',30000),dinero('Ahorro adicional al mes (€)',700,0.01)],
  (precio,financiado,gastos,ahorrado,aporte) => {
    const entrada=precio*(1-financiado/100), falta=Math.max(0,entrada+gastos-ahorrado);
    return [['Ahorro necesario',entrada+gastos,'dinero'],['Entrada',entrada,'dinero'],['Pendiente de ahorrar',falta,'dinero'],['Tiempo para alcanzar el objetivo',Math.ceil(falta/aporte),'meses']];
  });

ficha(['H5','G8'], 'amortizar-hipoteca-cuota-o-plazo', 'Amortizar hipoteca reduciendo cuota o plazo', vivienda,
  'Compara el nuevo recibo, los meses que adelantas y los intereses que ahorras con una amortización anticipada.',
  'Partimos de un préstamo francés a tipo constante justo después de pagar una cuota. Al reducir plazo mantenemos el recibo original y ajustamos el último pago a su saldo exacto. Los ahorros de intereses se miden frente a continuar como hasta ahora y antes de comisiones.',
  fuentes.amortizar,[dinero('Capital pendiente (€)',140000,0.01),tinHipoteca,plazo('Meses pendientes',240,600),dinero('Amortización extraordinaria (€)',10000)],
  (capital,tin,n,abono) => {
    if(abono>capital) throw Error('La amortización no puede superar el capital pendiente.');
    const r=tin/1200, pago=cuota(capital,r,n), restante=capital-abono, menorCuota=cuota(restante,r,n);
    let saldo=restante, intereses=0, meses=0;
    while(saldo>0.000001 && meses<n) {
      intereses+=saldo*r;
      saldo=Math.max(0,saldo-(pago-saldo*r));
      meses++;
    }
    const base=pago*n-capital;
    return [['Nueva cuota conservando plazo',menorCuota,'dinero'],['Ahorro de intereses al reducir cuota',base-(menorCuota*n-restante),'dinero'],['Meses ahorrados conservando cuota',n-meses,'meses'],['Ahorro de intereses al reducir plazo',base-intereses,'dinero']];
  },[['Qué opción libera dinero antes', 'Reducir la cuota deja más margen en el presupuesto desde el próximo recibo. Reducir el plazo concentra el esfuerzo al principio y elimina recibos al final. Para comparar ofertas con comisión, descuenta su importe del ahorro de intereses.']]);

ficha(['H6','G10','D3'], 'amortizar-hipoteca-o-invertir', 'Amortizar hipoteca o invertir el ahorro', vivienda,
  'Compara el capital final al invertir hoy un importe o amortizarlo e invertir cada mes la rebaja de cuota.',
  'Usamos el plazo pendiente completo y el mismo esfuerzo mensual en ambos caminos. El importe amortizado reduce la cuota de un préstamo francés. La inversión se capitaliza con la tasa efectiva neta anual que indiques. Se supone un tipo hipotecario fijo, sin comisión de amortización ni deducción por vivienda.',
  fuentes.amortizar,[dinero('Importe disponible para amortizar o invertir (€)',10000,0.01),tinHipoteca,plazo('Años restantes',15,50),tasa('Rentabilidad neta anual estimada (%)',4,-95,30)],
  (importe,tin,años,rendimiento) => {
    const n=años*12, liberado=cuota(importe,tin/1200,n);
    const inversionInicial=futuro(importe,0,rendimiento/100,n), amortizacion=futuro(0,liberado,rendimiento/100,n);
    return [['Capital invirtiendo hoy',inversionInicial,'dinero'],['Capital invirtiendo la rebaja de cuota',amortizacion,'dinero'],['Diferencia a favor de invertir hoy',inversionInicial-amortizacion,'dinero'],['Rebaja de cuota mensual',liberado,'dinero']];
  },[['Cómo interpretar el punto de equilibrio','Si el rendimiento neto iguala el coste efectivo de la deuda, ambos caminos terminan con el mismo capital en este escenario. Una hipoteca a tipo fijo tiene un calendario conocido. La inversión puede perder valor y su rendimiento puede variar mientras conservas la deuda.']]);

ficha(['H7','D4','G4','G5','F6'], 'hipoteca-fija-o-variable', 'Hipoteca fija o variable con euríbor y diferencial', vivienda,
  'Compara dos cuotas sobre el mismo capital. Cambia el euríbor para comprobar el efecto de la próxima revisión.',
  'El tipo variable resulta de sumar el índice de referencia y el diferencial en puntos porcentuales. Aplicamos el tipo de cada oferta al mismo plazo pendiente. El ejemplo estima la cuota de un periodo y no proyecta el euríbor durante el resto de la hipoteca.',
  euribor,[dinero('Capital pendiente (€)',180000,0.01),añosHipoteca,tasa('TIN fijo (%)',3,0,30),['Euríbor de la revisión (%)',3.314,-5,25,0.001],tasa('Diferencial (puntos porcentuales)',0.75,0,10)],
  (capital,años,fijo,indice,diferencial) => {
    const variable=Math.max(0,indice+diferencial), a=cuota(capital,fijo/1200,años*12), b=cuota(capital,variable/1200,años*12);
    return [['Cuota fija',a,'dinero'],['Cuota variable estimada',b,'dinero'],['Diferencia mensual (variable menos fija)',b-a,'dinero'],['Euríbor que iguala las cuotas',fijo-diferencial,'%']];
  },[['Qué mes del euríbor usar','El Banco de España publicó un 3,314 % para el euríbor a un año de noviembre de 2026. Es un dato fechado. La escritura indica qué índice, qué mes y qué frecuencia de revisión aplica. Para un resultado posterior introduce el dato correspondiente a tu contrato.'],
    ['Cómo encaja una hipoteca mixta','Durante el tramo fijo utiliza el TIN pactado para ese periodo. Al comenzar el tramo variable, introduce el capital y el plazo que queden en ese momento. La simulación supone un tipo mínimo del 0 % y omite las bonificaciones y el coste de los productos vinculados.']]);

ficha(['H8','D6'], 'alquilar-o-comprar', 'Alquilar o comprar vivienda según los años de estancia', vivienda,
  'Compara el coste de vivir de alquiler frente al coste de tener la vivienda durante un número concreto de años.',
  'Al comprar sumamos gastos de adquisición y venta, intereses efectivamente devengados y gastos del propietario. Restamos la variación esperada del precio del inmueble. Al alquilar sumamos las rentas. El principal amortizado se conserva como patrimonio. El escenario mantiene las rentas y costes constantes y excluye la inversión alternativa de la entrada, los impuestos sobre la venta y la inflación.',
  fuentes.hipoteca,[dinero('Precio de la casa (€)',210000,0.01),dinero('Capital hipotecario (€)',160000),tinHipoteca,añosHipoteca,plazo('Años que vivirás en ella',8,50),dinero('Alquiler mensual comparable (€)',850),dinero('Gastos de compra y futura venta (€)',20000),dinero('Gastos anuales del propietario (€)',2200),tasa('Cambio anual del precio de venta (%)',1,-30,30)],
  (precio,capital,tin,años,estancia,alquiler,gastos,fijos,cambio) => {
    if(capital>precio) throw Error('El capital financiado debe caber en el precio de la vivienda.');
    const r=tin/1200, pago=cuota(capital,r,años*12);
    let saldo=capital, intereses=0;
    for(let i=0;i<Math.min(estancia,años)*12;i++) {intereses+=saldo*r; saldo=Math.max(0,saldo*(1+r)-pago);}
    const comprar=gastos+intereses+fijos*estancia-precio*Math.expm1(estancia*Math.log1p(cambio/100));
    const alquilar=alquiler*estancia*12;
    return [['Coste estimado de comprar',comprar,'dinero'],['Coste de alquilar',alquilar,'dinero'],['Diferencia (comprar menos alquilar)',comprar-alquilar,'dinero'],['Deuda pendiente al salir',saldo,'dinero']];
  });

ficha(['H15'], 'rentabilidad-alquiler', 'Rentabilidad bruta y neta de un piso en alquiler', vivienda,
  'Distingue el rendimiento del inmueble del efectivo que te queda tras pagar los gastos y la hipoteca.',
  'La rentabilidad bruta divide la renta anual teórica entre el precio. La neta operativa descuenta meses sin cobrar y gastos de explotación, y divide por el coste de compra completo. La cuota hipotecaria afecta al flujo de caja. El resultado se expresa antes del IRPF personal.',
  fuentes.presupuesto,[dinero('Precio del inmueble (€)',180000,0.01),dinero('Gastos de compra y puesta a punto (€)',18000),dinero('Renta mensual (€)',850),['Meses alquilados al año',11,0,12,1],dinero('Gastos anuales del propietario (€)',2300),dinero('Cuota mensual de la financiación (€)',550)],
  (precio,gastos,renta,meses,costes,cuotaMes) => {
    const operativo=renta*meses-costes;
    return [['Rentabilidad bruta teórica',renta*12/precio*100,'%'],['Rentabilidad neta operativa',operativo/(precio+gastos)*100,'%'],['Flujo de caja anual tras la hipoteca',operativo-cuotaMes*12,'dinero']];
  });

ficha(['P1'],'prestamo-personal','Calculadora de préstamo personal y cuota mensual',deuda,
  'Calcula la mensualidad y el importe total que devolverás por un préstamo con cuota fija.',
  'Dividimos el TIN entre doce y usamos cuotas mensuales constantes al final de cada mes. El coste mostrado recoge intereses, sin comisión de apertura ni seguros. Para ofertas con gastos obligatorios utiliza también la calculadora de TAE.',
  fuentes.tae,[dinero('Importe del préstamo (€)',12000,0.01),tasa('TIN anual (%)',7),mesesPrestamo],
  (capital,tin,n) => {
    const pago=cuota(capital,tin/1200,n);
    return [['Cuota mensual',pago,'dinero'],['Intereses totales',pago*n-capital,'dinero'],['Total devuelto',pago*n,'dinero']];
  });

ficha(['P2'],'tae-prestamo','Calcular la TAE de un préstamo con comisiones',deuda,
  'Incluye la apertura y el seguro obligatorio para estimar la tasa anual equivalente de un préstamo de cuotas fijas.',
  'El desembolso inicial recibido es el principal menos los gastos obligatorios iniciales que pagas al contado. Cada recibo incluye cuota y coste mensual obligatorio. Buscamos el tipo mensual que iguala el valor actual de los recibos al desembolso neto y lo convertimos a tasa anual efectiva. Los meses son iguales y el primer recibo se paga al cabo de un mes.',
  fuentes.tae,[dinero('Principal (€)',10000,0.01),tasa('TIN anual (%)',6),mesesPrestamo,dinero('Apertura y otros gastos iniciales (€)',150),dinero('Seguro o gasto obligatorio mensual (€)',8)],
  (capital,tin,n,apertura,seguro) => {
    if(apertura>=capital) throw Error('Los gastos iniciales deben ser menores que el principal.');
    const neto=capital-apertura, pago=cuota(capital,tin/1200,n)+seguro;
    let bajo=0, alto=Math.max(1,pago/neto);
    for(let i=0;i<120;i++) {
      const tipo=(bajo+alto)/2;
      if(cuota(neto,tipo,n)<pago) bajo=tipo;
      else alto=tipo;
    }
    const tae=apertura===0 && seguro===0 ? Math.expm1(12*Math.log1p(tin/1200)) : Math.expm1(12*Math.log1p((bajo+alto)/2));
    return [['TAE estimada',tae*100,'%'],['Recibo mensual con gastos',pago,'dinero'],['Coste total del crédito',pago*n-neto,'dinero']];
  });

ficha(['E1'],'convertir-tin-tae','Conversor de TIN a TAE sin comisiones',ahorro,
  'El TIN expresa el interés pactado. La TAE recoge el efecto de la capitalización y los gastos exigibles. Convierte el TIN a TAE para una operación sin comisiones.',
  'Con un TIN constante y sin comisiones, la tasa anual equivalente es (1 + TIN dividido entre el número de liquidaciones) elevado al número de liquidaciones, menos uno. En una cuenta o depósito se supone que cada interés se reinvierte. Con gastos o flujos irregulares se necesita calcular la TAE a partir de los movimientos.',
  fuentes.tae,[tasa('TIN anual (%)',4,0,100),plazo('Liquidaciones por año (12 si son mensuales)',12,366)],
  (tin,periodos)=>[['TAE sin gastos',100*Math.expm1(periodos*Math.log1p(tin/(100*periodos))),'%'],['Tipo por liquidación',tin/periodos,'%']],
  [['Qué significa cada porcentaje','El TIN determina el interés de cada periodo. La TAE resume un año completo con capitalización e incorpora los gastos exigibles según el producto. Un depósito al 4 % nominal pagadero al vencimiento anual y otro que capitaliza cada mes tienen TAE distintas.'],
   ['Qué comparar en una cuenta promocional','Contrasta el plazo remunerado, el importe máximo y las condiciones posteriores. Una TAE anualizada aplicada durante tres meses proporciona intereses solo durante esos tres meses.']]);

ficha(['P3','D5','G11'],'coche-financiado-o-contado','Comprar un coche financiado o al contado',deuda,
  'Compara el descuento por financiar con las cuotas, la entrada, los gastos y la última cuota del concesionario.',
  'Introduce los importes de la oferta firmada. Los pagos mensuales se descuentan al rendimiento alternativo neto que esperas obtener por tu dinero. El pago final adicional se añade en el último mes. Con rendimiento cero, la comparación equivale a sumar todos los pagos.',
  fuentes.tae,[dinero('Precio al contado (€)',22000,0.01),dinero('Entrada financiando (€)',4000),dinero('Gastos obligatorios iniciales (€)',200),dinero('Cuota mensual con seguros obligatorios (€)',360),mesesPrestamo,dinero('Pago final adicional (€)',3000),tasa('Rentabilidad alternativa neta anual (%)',2,-50,50)],
  (contado,entrada,gastos,pago,n,final,alternativa) => {
    const r=Math.expm1(Math.log1p(alternativa/100)/12);
    const valor=entrada+gastos+pago/cuota(1,r,n)+final/(1+r)**n;
    return [['Coste actual de financiar',valor,'dinero'],['Precio al contado',contado,'dinero'],['Sobrecoste actual de financiar',valor-contado,'dinero'],['Total nominal financiando',entrada+gastos+pago*n+final,'dinero']];
  },[['Cómo introducir la última cuota','Si el último recibo sustituye al normal, introduce como pago final adicional solo la parte que exceda la mensualidad. Si exige una recompra o la devolución del coche, compara opciones que dejen el mismo vehículo en propiedad al final.']]);

ficha(['P4','G12'],'coche-segun-sueldo','Qué coche puedo permitirme según mi sueldo',deuda,
  'Convierte tu presupuesto mensual de transporte en un precio orientativo después de reservar dinero para usar el coche.',
  'Se toma el menor entre el presupuesto para el coche y el ingreso que queda tras los demás compromisos, y se le restan los gastos de uso: lo que queda es el margen para la cuota. Ese pago se convierte en capital de préstamo y se suma a la entrada. Introduce importes que dejen margen para gastos imprevistos.',
  fuentes.presupuesto,[dinero('Sueldo neto mensual (€)',2000),dinero('Otros compromisos y gastos mensuales (€)',1400),dinero('Presupuesto total mensual para el coche (€)',400),dinero('Seguro, mantenimiento y uso al mes (€)',150),dinero('Entrada disponible (€)',4000),tasa('TIN del préstamo (%)',7),mesesPrestamo],
  (sueldo,otros,presupuesto,uso,entrada,tin,n) => {
    const disponible=Math.max(0,Math.min(presupuesto,sueldo-otros)-uso), financiable=disponible/cuota(1,tin/1200,n);
    return [['Precio máximo con esa entrada',entrada+financiable,'dinero'],['Cuota mensual disponible',disponible,'dinero'],['Capital financiable',financiable,'dinero']];
  });

ficha(['P5','D8'],'coche-electrico-o-gasolina','Coche eléctrico o de gasolina por coste total',deuda,
  'Compara la depreciación, la energía y los gastos de dos vehículos para los mismos kilómetros y años de uso.',
  'El coste total suma el precio pagado, los costes anuales y la energía consumida, y descuenta el valor de reventa. Usa el precio final tras ayudas que realmente percibas. Incluye la instalación del cargador en el precio del eléctrico y usa un consumo medido en el punto de carga para incorporar pérdidas.',
  ['IDAE · Guía de consumos de vehículos','https://coches.idae.es/guia-emisiones-consumos'],
  [plazo('Años de uso',6,40),['Kilómetros al año',15000,0,300000,1],dinero('Precio del eléctrico con cargador (€)',34000),dinero('Reventa del eléctrico (€)',17000),tasa('Consumo eléctrico (kWh/100 km)',18,0,150),dinero('Precio medio de la recarga (€/kWh)',0.25),dinero('Otros gastos anuales del eléctrico (€)',700),dinero('Precio del coche de combustión (€)',26000),dinero('Reventa del coche de combustión (€)',12000),tasa('Consumo de combustible (l/100 km)',6.2,0,100),dinero('Precio del combustible (€/l)',1.55),dinero('Otros gastos anuales de combustión (€)',950)],
  (años,km,precioE,ventaE,consumoE,kwh,fijoE,precioG,ventaG,consumoG,litro,fijoG) => {
    const electrico=precioE-ventaE+años*(fijoE+km/100*consumoE*kwh), gasolina=precioG-ventaG+años*(fijoG+km/100*consumoG*litro);
    return [['Coste total del eléctrico',electrico,'dinero'],['Coste total de combustión',gasolina,'dinero'],['Diferencia (eléctrico menos combustión)',electrico-gasolina,'dinero']];
  });

ficha(['P6','D7'],'renting-o-compra','Renting o compra de coche a igualdad de plazo',deuda,
  'Compara el coste mensual equivalente de comprar y revender el coche con el de contratar un renting.',
  'En la compra restamos del precio el valor de reventa estimado, sin actualizarlo, y sumamos los gastos de propiedad. En el renting sumamos entrada, cuotas y extras previstos. Utiliza el mismo kilometraje. Incluye en cada oferta todo lo que varíe entre alternativas, como seguro, franquicia, ruedas, intereses o exceso de kilómetros.',
  ['Banco de España · El renting para particulares','https://clientebancario.bde.es/pcb/es/blog/el-renting--una-opcion-tambien-para-particulares.html'],
  [plazo('Meses de uso',48,240),dinero('Precio de compra (€)',24000),dinero('Valor de reventa estimado (€)',12500),dinero('Gastos totales de propiedad durante el plazo (€)',4500),dinero('Entrada del renting (€)',0),dinero('Cuota mensual del renting, IVA incluido (€)',350),dinero('Extras totales del renting (€)',500)],
  (n,compra,reventa,propiedad,entrada,pago,extras) => {
    const propio=compra-reventa+propiedad, renting=entrada+pago*n+extras;
    return [['Compra por mes de uso',propio/n,'dinero'],['Renting por mes de uso',renting/n,'dinero'],['Diferencia total (renting menos compra)',renting-propio,'dinero']];
  });

ficha(['P10','G13'],'tarjeta-revolving-pago-minimo','Cuánto tardas en pagar una tarjeta revolving',deuda,
  'Calcula los meses y los intereses de una tarjeta con pago mensual fijo si dejas de hacer nuevas compras.',
  'Cada mes aplicamos el tipo nominal mensual al saldo y descontamos la cuota. El último pago se ajusta al importe exacto pendiente. Usa el TIN del extracto y suma aparte el cargo mensual fijo cuando lo haya. Las tarjetas con cuotas mínimas porcentuales requieren simular cada revisión.',
  fuentes.tae,[dinero('Saldo pendiente (€)',2500,0.01),tasa('TIN anual del saldo (%)',18,0,100),dinero('Pago mensual fijo (€)',100,0.01),dinero('Gasto fijo mensual (€)',0)],
  (capital,tin,pago,gasto) => {
    const r=tin/1200;
    if(pago<=capital*r+gasto) throw Error('La cuota no reduce el saldo. Auméntala por encima de los intereses y gastos del mes.');
    let saldo=capital, meses=0, intereses=0;
    while(saldo>0.000001 && meses<1200) {
      intereses+=saldo*r; saldo=Math.max(0,saldo*(1+r)+gasto-pago); meses++;
    }
    if(saldo>0.000001) throw Error('El plazo supera 100 años con ese pago. Prueba una cuota mayor.');
    return [['Tiempo para liquidar',meses,'meses'],['Intereses totales',intereses,'dinero'],['Total de pagos',capital+intereses+meses*gasto,'dinero']];
  },[['Por qué puede crecer la deuda pagando cada mes','Una nueva compra o una cuota que apenas cubre los intereses mantiene el saldo abierto. Compara el importe de los intereses del extracto con el pago realizado y revisa cuánto capital ha bajado realmente.']]);

ficha(['P11','D15'],'bola-de-nieve-o-avalancha','Bola de nieve o avalancha para pagar tres deudas',deuda,
  'Compara los intereses y los meses de dos formas de repartir un mismo presupuesto entre hasta tres deudas.',
  'Cada mes aplicamos intereses, pagamos los mínimos fijos y destinamos el dinero disponible a la deuda con mayor TIN (avalancha) o menor saldo (bola de nieve). Al liquidar una deuda, su cuota pasa a la siguiente. Usa cero para cualquier deuda que no tengas.',
  ['CFPB · Métodos para reducir deudas','https://www.consumerfinance.gov/archive/blog/how-reduce-your-debt/'],
  [dinero('Saldo de la primera deuda',1000),tasa('TIN de la primera (%)',8),dinero('Pago mínimo fijo de la primera',40),dinero('Saldo de la segunda deuda',3000),tasa('TIN de la segunda (%)',18),dinero('Pago mínimo fijo de la segunda',90),dinero('Saldo de la tercera deuda',4000),tasa('TIN de la tercera (%)',6),dinero('Pago mínimo fijo de la tercera',75),dinero('Dinero extra mensual',100)],
  (s1,t1,m1,s2,t2,m2,s3,t3,m3,extra) => {
    const cuentas=[[s1,t1/1200,m1],[s2,t2/1200,m2],[s3,t3/1200,m3]].filter(([saldo])=>saldo>0);
    if(!cuentas.length) throw Error('Introduce al menos una deuda con saldo.');
    const presupuesto=cuentas.reduce((s,c)=>s+c[2],extra);
    const simular=(avalancha)=>{
      let deudas=cuentas.map(c=>[...c]), meses=0, interes=0;
      while(deudas.length && meses<1200) {
        let disponible=presupuesto;
        for(const c of deudas) {
          const cargo=c[0]*c[1]; interes+=cargo; c[0]+=cargo;
          const minimo=Math.min(c[0],c[2]); c[0]-=minimo; disponible-=minimo;
        }
        deudas.sort((a,b)=>avalancha ? b[1]-a[1] || a[0]-b[0] : a[0]-b[0] || b[1]-a[1]);
        for(const c of deudas) {
          const pago=Math.min(c[0],Math.max(0,disponible)); c[0]-=pago; disponible-=pago;
        }
        deudas=deudas.filter(c=>c[0]>0.000001); meses++;
      }
      if(deudas.length) throw Error('El presupuesto no liquida todas las deudas en 100 años. Aumenta el ingreso extra.');
      return [interes,meses];
    };
    const [ia,ma]=simular(true),[inieve,mn]=simular(false);
    return [['Intereses con avalancha',ia,'dinero'],['Intereses con bola de nieve',inieve,'dinero'],['Tiempo con avalancha',ma,'meses'],['Tiempo con bola de nieve',mn,'meses']];
  });
delete paginas.at(-1).pais;
delete paginas.at(-1).moneda;

ficha(['A2','G15'],'inflacion-ipc-espana','Calculadora de inflación en España entre dos años',ahorro,
  'Actualiza un importe entre 2002 y 2025 con las medias anuales del IPC general nacional del INE.',
  'Dividimos el índice medio del año de destino entre el del año de origen y multiplicamos por el importe. Usamos la serie nacional IPC278296, base 2021, con años naturales completos. Para un contrato que exige meses concretos consulta la herramienta mensual del INE.',
  ['INE · IPC general nacional, medias anuales','https://www.ine.es/consul/serie.do?c=2&d=true&s=IPC278296'],
  [dinero('Importe en euros del año de origen',1000),['Año de origen',2010,2002,2025,1],['Año de destino',2025,2002,2025,1]],
  (importe,origen,destino) => {
    const indices=[71.092,73.253,75.479,78.022,80.765,83.015,86.399,86.150,87.701,90.504,92.717,94.023,93.881,93.412,93.222,95.046,96.638,97.314,97,100,108.391,112.219,115.333,118.415];
    const factor=indices[destino-2002]/indices[origen-2002];
    return [['Importe equivalente en el año de destino',importe*factor,'dinero'],['Variación acumulada del IPC',(factor-1)*100,'%']];
  },[['Qué mide el IPC','El INE registra la evolución de una cesta representativa del consumo de los hogares. El equivalente indica qué importe conservaría, de media, la capacidad de compra inicial. Tu cesta puede tener más alquiler, energía o alimentación que el promedio.']]);

ficha(['E11'],'pesetas-a-euros-con-inflacion','Pesetas a euros con la inflación de España',ahorro,
  'Convierte pesetas a euros nominales y calcula su poder adquisitivo en diciembre de 2025 según el año de origen.',
  'Dividimos las pesetas entre el cambio fijo de 166,386 por euro. Después aplicamos la variación del IPC general nacional publicada por el INE entre diciembre del año elegido y diciembre de 2025. El INE redondea esta variación a una décima. Los resultados son comparables entre diciembres.',
  ['INE · Variación del IPC general nacional desde 1961','https://www.ine.es/varipc/index.do'],
  [['Importe en pesetas',100000,0,1e15,1],['Diciembre del año de origen',1999,1961,2001,1]],
  (pesetas,año) => {
    const variaciones=[4575.5,4154,3933,3479.6,3172.8,3009.4,2817.9,2736.2,2642.2,2468.2,2242.4,2082.1,1810.7,1520.9,1320.7,1086.1,838.5,705.3,596.7,504.7,428.5,363.6,313.1,278.9,250.3,223.6,209.3,192.3,173.4,156.6,143.2,130.8,120,110.9,102.1,95.8,92,89.3,83.9,76.9,72.3];
    const euros=pesetas/166.386, ipc=variaciones[año-1961];
    return [['Equivalente en diciembre de 2025',euros*(1+ipc/100),'dinero'],['Euros al cambio fijo',euros,'dinero'],['Variación acumulada del IPC',ipc,'%']];
  });
paginas.at(-1).fuentesExtra=[['Comisión Europea · Cambio fijo de la peseta','https://economy-finance.ec.europa.eu/euro/eu-countries-and-euro/spain-and-euro_en']];

ficha(['A4'],'intereses-netos-deposito','Intereses netos de un depósito o cuenta remunerada',ahorro,
  'Calcula lo que cobrarías en un plazo concreto después de la retención del banco y los gastos de la cuenta.',
  'Partimos de la TAE y obtenemos un rendimiento bruto equivalente durante el número de meses elegido. Suponemos saldo y tipo constantes, un único cobro y retención al final. Incluye solo los gastos que todavía no estén incorporados en la TAE. La retención es un anticipo del IRPF.',
  irpf,[dinero('Saldo remunerado (€)',10000,0.01),tasa('TAE ofrecida (%)',3),plazo('Meses remunerados',6,120),tasa('Retención a cuenta (%)',19),dinero('Gastos adicionales del periodo (€)',0)],
  (capital,tae,meses,retencion,gastos) => {
    const intereses=capital*Math.expm1(meses/12*Math.log1p(tae/100)), retenido=intereses*retencion/100;
    return [['Interés de bolsillo tras retención y gastos',intereses-retenido-gastos,'dinero'],['Interés bruto',intereses,'dinero'],['Retención',retenido,'dinero']];
  },[['¿Qué saldo remunera realmente el banco?','Si una promoción remunera hasta 10.000 € y tienes 15.000 € en la cuenta, introduce 10.000 €. Si hay dos tipos para dos tramos del saldo, calcula cada tramo por separado y suma los intereses.']]);

ficha(['A5','G23'],'rentabilidad-letras-tesoro','Rentabilidad neta de las Letras del Tesoro',ahorro,
  'Calcula el beneficio al vencimiento desde el precio de adquisición de la Letra, sus costes y el impuesto estimado.',
  'Una Letra devuelve 1.000 € nominales por título al vencimiento. El rendimiento antes del impuesto es el cobro menos el pago de compra y los gastos introducidos. Estimamos la tributación de ganancias con el porcentaje que elijas y anualizamos sobre 365 días. El Tesoro utiliza su propia convención de cotización. Las Letras están exentas de retención a cuenta en el IRPF, aunque tributa el rendimiento.',
  letras,[plazo('Número de Letras de 1.000 €',10,1000000),dinero('Precio pagado por una Letra (€)',975,0.01),plazo('Días hasta el vencimiento',365,380),dinero('Gastos deducibles pagados al comprar (€)',0),dinero('Gastos deducibles de reembolso (€)',5),tasa('Tipo efectivo estimado sobre la ganancia (%)',19)],
  (titulos,precio,dias,compra,reembolso,tipo) => {
    if(reembolso>=titulos*1000) throw Error('Los gastos deben ser inferiores al importe que cobrarás al vencimiento.');
    const inversion=titulos*precio+compra, beneficio=titulos*1000-inversion-reembolso;
    const neto=beneficio-Math.max(0,beneficio)*tipo/100;
    const anual=100*Math.expm1(365/dias*Math.log1p(neto/inversion));
    if(!Number.isFinite(anual)) throw Error('Ese precio y plazo producen una tasa anual fuera de rango. Revisa los datos de la Letra.');
    return [['Beneficio después del impuesto estimado',neto,'dinero'],['Beneficio tras gastos, antes de IRPF',beneficio,'dinero'],['Rendimiento neto sobre el desembolso inicial',100*neto/inversion,'%'],['Rendimiento anual equivalente neto (365 días)',anual,'%']];
  },[['Qué precio introducir en una subasta','El resultado de una subasta puede expresar el precio como porcentaje del nominal. Un precio del 97,50 % equivale a 975 € por cada Letra. Introduce el precio efectivamente adjudicado y los días reales hasta el vencimiento.'],
    ['Cómo se compran las Letras','Se pueden solicitar en una subasta del Tesoro por sus canales habilitados o mediante una entidad financiera. Una venta antes del vencimiento depende del precio de mercado. Si necesitas el dinero antes, el nominal de reembolso deja de ser un importe asegurado en esa fecha.']]);

ficha(['D2'],'letra-deposito-cuenta-remunerada','Letras del Tesoro, depósito o cuenta remunerada',ahorro,
  'Compara el beneficio antes de impuestos de las tres alternativas con el mismo capital y los mismos días.',
  'El precio de cada Letra determina cuántos títulos enteros de 1.000 € nominales puedes comprar. El efectivo sobrante queda sin remunerar. Las otras alternativas capitalizan la TAE por la fracción de año elegida. Los gastos introducidos se descuentan una vez al final. Se supone que el depósito vence en ese plazo y la cuenta mantiene su oferta.',
  letras,[dinero('Capital disponible (€)',10000,0.01),plazo('Días comparados hasta el vencimiento',180,366),dinero('Precio de una Letra de 1.000 € (€)',987,0.01),dinero('Gastos totales de las Letras (€)',5),tasa('TAE del depósito (%)',3),dinero('Gastos adicionales del depósito (€)',0),tasa('TAE de la cuenta (%)',2.5),dinero('Gastos adicionales de la cuenta (€)',0)],
  (capital,dias,precio,gastosL,deposito,gastosD,cuenta,gastosC) => {
    const titulos=Math.floor(capital/precio);
    return [['Beneficio de las Letras',titulos*(1000-precio)-(titulos?gastosL:0),'dinero'],['Beneficio del depósito',capital*Math.expm1(dias/365*Math.log1p(deposito/100))-gastosD,'dinero'],['Beneficio de la cuenta',capital*Math.expm1(dias/365*Math.log1p(cuenta/100))-gastosC,'dinero'],['Efectivo sin invertir al comprar Letras',capital-titulos*precio,'dinero']];
  },[['Qué cambia si necesitas retirar el dinero','Una cuenta permite retirar el saldo según sus condiciones. En un depósito, revisa la cancelación anticipada y su penalización. En una Letra, recuperar el dinero antes del vencimiento exige vender al precio disponible.'],
    ['Cómo hacer comparable el plazo','Introduce el vencimiento de la Letra y comprueba que la TAE del depósito y la remuneración de la cuenta correspondan a esos mismos días, importe y requisitos de vinculación. Los depósitos y las Letras tienen emisores y mecanismos de protección distintos.']]);

const dividendos=['Agencia Tributaria · Dividendos procedentes de otro país','https://sede.agenciatributaria.gob.es/Sede/ciudadanos-familias-personas-discapacidad/residentes-rentas-procedentes-extranjero/obtencion-dividendos-procedentes-otro-pais.html'];
ficha(['I2','E8','G20','F2'],'dividendo-bruto-neto','Dividendo bruto a neto y retenciones en España',fiscalidad,
  'Calcula el importe que llega a tu cuenta después de aplicar las retenciones en origen y en España.',
  'Primero descontamos el impuesto retenido en el país de origen. Cuando una depositaria española practica retención, la aplicamos sobre el importe que recibe después de la retención extranjera. Para dividendos españoles, pon cero en origen y la retención española correspondiente. Si tu intermediario no practica retención española, pon cero en ese campo.',
  dividendos,[dinero('Dividendo bruto en euros',1000,0.01),tasa('Retención extranjera en origen (%)',0),tasa('Retención española a cuenta (%)',19),dinero('Comisión de cobro (€)',0)],
  (bruto,origen,es,comision) => {
    const exterior=bruto*origen/100, interior=(bruto-exterior)*es/100;
    return [['Dividendo ingresado',bruto-exterior-interior-comision,'dinero'],['Retención extranjera',exterior,'dinero'],['Retención española',interior,'dinero']];
  },[['Por qué el abono no equivale al neto fiscal definitivo','El 19 % general de retención a cuenta en dividendos e intereses de régimen común figura en el artículo 101.4 de la Ley del IRPF. La liquidación anual depende de la base del ahorro, los pagos a cuenta y, cuando proceda, la deducción por doble imposición. Conserva el justificante con el bruto y cada retención.']]);
paginas.at(-1).fuentesExtra=[irpf];

ficha(['I3','G21'],'dividendos-estados-unidos-w8ben','Dividendos de EE. UU., W-8BEN y doble imposición',fiscalidad,
  'Estima el límite de la deducción por un dividendo ordinario estadounidense cobrado por una persona física residente en España.',
  'En el caso general del convenio, el impuesto computable en origen está limitado al 15 % del bruto. Comparamos el menor entre ese límite y la retención efectiva con el importe obtenido al aplicar el tipo medio efectivo español del ahorro a la parte de base liquidable gravada en el extranjero. Usa los datos de tu declaración. Se excluyen vehículos y residentes con tratamientos especiales.',
  ['BOE · Convenio España–Estados Unidos, artículo 10','https://www.boe.es/buscar/act.php?id=BOE-A-1990-30940'],
  [dinero('Dividendo bruto en euros',1000,0.01),tasa('Retención realmente aplicada en EE. UU. (%)',15),dinero('Parte de base liquidable correspondiente a este dividendo (€)',1000),tasa('Tipo medio efectivo del ahorro español (%)',19)],
  (bruto,origen,base,tipoMedio) => {
    if(base>bruto) throw Error('La base atribuida a este dividendo no puede superar su importe bruto.');
    const americano=bruto*origen/100, convenio=bruto*0.15, espana=base*tipoMedio/100;
    return [['Deducción máxima estimada en España',Math.min(americano,convenio,espana),'dinero'],['Retención efectuada en Estados Unidos',americano,'dinero'],['Retención en origen por encima del convenio',Math.max(0,americano-convenio),'dinero']];
  },[['Para qué sirve el W-8BEN','La persona física que reúne los requisitos entrega el formulario al agente de retención o intermediario para documentar su condición de beneficiario extranjero y solicitar el trato del convenio. Comprueba en tu extracto el porcentaje efectivamente aplicado.'],
    ['Qué hacer con una retención superior al convenio','Con 100 € brutos y 30 € retenidos en origen, el techo general computable por el convenio sería 15 €. Una eventual devolución del exceso se tramita por la vía correspondiente en origen. El importe deducible en España también depende del límite español.']]);
paginas.at(-1).fuentesExtra=[dividendos,['IRS · Formulario W-8BEN e instrucciones','https://www.irs.gov/forms-pubs/about-form-w-8-ben'],irpf];

ficha(['I5','G22'],'ganancia-venta-acciones-fondos','Ganancia al vender acciones o fondos e IRPF estimado',fiscalidad,
  'Introduce el coste de los títulos vendidos, las comisiones y tus otras rentas del ahorro para estimar la tributación marginal de la venta.',
  'Al precio de venta le restamos los gastos de venta, el precio de adquisición y los gastos de compra del lote vendido. Para una ganancia positiva calculamos la diferencia de cuota de la escala conjunta del ahorro de 2026 antes y después de sumarla. Suponemos régimen común, mínimo personal ya cubierto y ausencia de pérdidas pendientes.',
  irpf,[dinero('Precio de compra de los títulos vendidos (€)',10000,0.01),dinero('Gastos de compra imputables (€)',10),dinero('Importe bruto de venta (€)',12500),dinero('Gastos de venta (€)',10),dinero('Otra base liquidable del ahorro previa (€)',5000)],
  (compra,gastoCompra,venta,gastoVenta,base) => {
    const ganancia=venta-gastoVenta-compra-gastoCompra;
    const impuesto=x=>Math.min(x,6000)*.19+Math.max(0,Math.min(x,50000)-6000)*.21+Math.max(0,Math.min(x,200000)-50000)*.23+Math.max(0,Math.min(x,300000)-200000)*.27+Math.max(0,x-300000)*.30;
    const incremento=impuesto(base+Math.max(ganancia,0))-impuesto(base);
    return [['Ganancia o pérdida',ganancia,'dinero'],['IRPF adicional estimado',incremento,'dinero'],['Resultado tras el IRPF estimado',ganancia-incremento,'dinero']];
  },[['Cómo seleccionar el lote de compra','Cuando vendes solo parte de valores homogéneos adquiridos en fechas distintas, la regla FIFO identifica primero los adquiridos antes. Reparte las comisiones atribuibles al lote. Una minusvalía puede quedar sujeta a reglas de compensación o recompra que no se modelan aquí.'],
    ['Qué sucede si traspasas entre fondos','Un traspaso entre fondos que cumplen los requisitos legales puede diferir el impuesto y conservar la fecha y el valor fiscal anteriores. Una venta cuyo dinero se pone a disposición del titular tiene otro tratamiento. Los ETF quedan fuera del régimen general de traspasos.']]);
paginas.at(-1).fuentesExtra=[fondos];

ficha(['F1'],'tramos-irpf-ahorro','Tramos del IRPF del ahorro en 2026',fiscalidad,
  'Estima la cuota sobre tu base liquidable del ahorro y distingue el tipo marginal del tipo medio.',
  'Aplicamos la suma de las escalas estatal y autonómica del ahorro del régimen común en 2026. El primer tramo llega a 6.000 € al 19 %, el siguiente a 50.000 € al 21 %, luego hasta 200.000 € al 23 %, hasta 300.000 € al 27 % y el exceso al 30 %. Se presupone el mínimo personal y familiar íntegramente aplicado en la base general. Introduce la base tras las compensaciones pertinentes.',
  irpf,[dinero('Base liquidable del ahorro (€)',12000)],
  base => {
    const rangos=[[6000,.19],[50000,.21],[200000,.23],[300000,.27],[Infinity,.30]];
    let cuotaTotal=0, inicio=0, marginal=0;
    for(const [fin,tipo] of rangos) {
      cuotaTotal+=Math.max(0,Math.min(base,fin)-inicio)*tipo;
      if(base<fin) {marginal=tipo; break;}
      inicio=fin;
    }
    return [['Cuota de la escala del ahorro',cuotaTotal,'dinero'],['Tipo medio sobre esa base',base?100*cuotaTotal/base:0,'%'],['Tipo marginal del siguiente euro',100*marginal,'%']];
  },[['Cómo leer los límites','Al pasar de 6.000 € a 6.001 €, el primer euro que excede el límite tributa al 21 %. Los primeros 6.000 € conservan su tipo. Navarra y las haciendas forales vascas tienen normativa propia. La cuota estimada precede a retenciones y deducciones.']]);

ficha(['T1','G16'],'sueldo-bruto-a-neto','Calculadora de sueldo neto desde el bruto anual',fiscalidad,
  'Pasa del salario bruto anual a un neto orientativo usando tu retención real y las cotizaciones a tu cargo.',
  'Restamos la retención anual de IRPF, las cotizaciones del trabajador y otras deducciones del bruto dinerario. El importe por paga es una media. Las pagas extraordinarias y la base sujeta a retención pueden diferir de una nómina ordinaria. Si hay retribución en especie o importes exentos, utiliza las bases e importes del certificado de tu empresa.',
  ['Agencia Tributaria · Servicio de cálculo de retenciones del trabajo','https://sede.agenciatributaria.gob.es/Sede/ayuda/consultas-informaticas/presentacion-declaraciones-ayuda-tecnica/modelo-111/servicio-calculo-retenciones.html'],
  [dinero('Salario bruto dinerario anual (€)',30000,0.01),dinero('Base anual sujeta a retención (€)',30000),tasa('Retención IRPF de tu nómina o simulación AEAT (%)',15),dinero('Cotizaciones anuales a cargo del trabajador (€)',1950),dinero('Otras deducciones anuales (€)',0),['Número de pagas al año',14,1,24,1]],
  (bruto,base,tipo,ss,otras,pagas) => {
    const retenido=base*tipo/100, neto=bruto-retenido-ss-otras;
    if(neto<0) throw Error('Las deducciones superan el sueldo bruto. Revisa las cifras anuales.');
    return [['Neto anual estimado',neto,'dinero'],['Neto medio por paga',neto/pagas,'dinero'],['Retención anual a cuenta del IRPF',retenido,'dinero']];
  },[['Dónde encontrar las cifras','El bruto anual incluye las pagas extraordinarias. Suma las cotizaciones del trabajador en todas tus nóminas o utiliza el certificado anual. La aportación empresarial corre a cargo de la empresa. Si desconoces el porcentaje de IRPF, el servicio de la AEAT lo estima según tu situación personal.']]);

// A23 · jubilación 2027. Escala de la LGSS, disposición transitoria novena (BOE-A-2015-11724): desde 2027, 180 meses = 50 %,
// meses 1–248 adicionales a 0,19 y los 16 siguientes a 0,18 (100 % con 444). Límite de 2027: 3.481,00 € al mes (Real
// Decreto-ley 46/2026, art. 1). La escala y el máximo de cada año van en UN solo bloque de datos dentro de la fórmula (la
// fórmula viaja a la página y no puede depender de nada externo).
ficha(['T3'],'pension-jubilacion-2026','Calculadora de pensión de jubilación ordinaria 2027',fiscalidad,
  'Estima la pensión bruta de una jubilación ordinaria que se cause en 2027, o en 2026, a partir de la base reguladora y los meses cotizados.',
  'En el régimen general, 180 meses cotizados dan un 50 % de la base reguladora. Si te jubilas en 2027, cada uno de los 248 meses siguientes suma 0,19 puntos y cada uno de los 16 posteriores, 0,18, hasta el 100 % con 444 meses (37 años); en 2026, los primeros 49 meses adicionales sumaban 0,21 puntos y los siguientes 0,19 (100 % con 438 meses). La pensión no puede superar el límite del año en que empieza: 3.481,00 € al mes para las que se causen en 2027 (Real Decreto-ley 46/2026, convalidado por el Congreso el 22-12-2026) y 3.359,60 € en 2026; quien ya cobraba la pensión máxima no pasa a 3.481 €, sino que la ve subir un 3,5 %. Quedan fuera complementos a mínimos, concurrencia de pensiones y ajustes por adelanto o demora. Las pensiones ya causadas no se recalculan así: se revalorizan (un 3,5 % en 2027). La herramienta no calcula la base reguladora: escríbela tal como figura en tu informe o simulación del INSS.',
  ['Seguridad Social · Cuantía de la pensión de jubilación','https://www.seg-social.es/wps/portal/wss/internet/Trabajadores/PrestacionesPensionesTrabajadores/10963/28393/28396/28475/6159?changeLanguage=es'],
  [dinero('Base reguladora mensual del INSS (€)',2200,0.01),['Meses cotizados reconocidos en total',420,180,750,1],['Año en que te jubilas',2027,2026,2027,1,['2026','2027']]],
  (base,meses,anio) => {
    const ESCALA = {2026: {tramos: [[49, 0.21], [209, 0.19]], maxima: 3359.60}, 2027: {tramos: [[248, 0.19], [16, 0.18]], maxima: 3481.00}};
    const datos = ESCALA[anio];
    if (!datos) throw new Error('Elige 2026 o 2027.');
    let restantes = meses - 180, porcentaje = 50;
    for (const [n, puntos] of datos.tramos) { const usados = Math.max(0, Math.min(n, restantes)); porcentaje += usados * puntos; restantes -= usados; }
    porcentaje = Math.min(100, Math.round(porcentaje * 100) / 100);
    const pension = Math.min(datos.maxima, base * porcentaje / 100);
    return [['Pensión bruta estimada por paga',pension,'dinero'],['Pensión bruta anual (14 pagas completas)',pension*14,'dinero'],['Porcentaje sobre la base reguladora',porcentaje,'%']];
  },[['Dónde conseguir la base reguladora','La base reguladora recoge el historial de bases de cotización y las reglas aplicables en la fecha de jubilación. Se obtiene del simulador o expediente del INSS. Sustituirla por el último sueldo produciría un resultado distinto.'],
    ['Qué cambia en 2027','La escala de 2027 es la definitiva de la reforma de 2011: hacen falta 37 años cotizados para el 100 % (en 2026 bastaban 36 años y medio), y el límite sube a 3.481,00 € al mes. Con la misma base y los mismos meses, el porcentaje de 2027 puede ser algo menor que el de 2026.'],
    ['Quién puede utilizar esta estimación','La herramienta supone que el INSS reconoce los requisitos de edad y cotización para la jubilación ordinaria española en el año elegido. Para otra fecha de acceso, periodos en el extranjero o regímenes especiales, utiliza la simulación individual de la Seguridad Social.']]);
paginas.at(-1).edicion='30 de diciembre de 2026';
paginas.at(-1).fuentesExtra=[['BOE · Real Decreto-ley 46/2026, límite de las pensiones de 2027 (art. 1; convalidado, BOE-A-2026-27038)','https://www.boe.es/buscar/act.php?id=BOE-A-2026-26373'],['BOE · Ley General de la Seguridad Social, disposición transitoria novena (escala)','https://www.boe.es/buscar/act.php?id=BOE-A-2015-11724#dtnovena'],['Seguridad Social · Simulador individual de jubilación','https://prestaciones.seg-social.es/simulador-servicio/simulador-pension-jubilacion.html']];

guia(['F4'],'limites-tae-credito-consumo','Cuándo entra en vigor el límite de TAE del crédito al consumo',deuda,
  'El Real Decreto-ley 44/2026 prevé un límite general transitorio del 22 % con fechas y excepciones distintas según el crédito.',
  'Lectura del texto publicado el 25 de noviembre de 2026. Situación comprobada el 14 de diciembre de 2026. Consulta la disposición final decimocuarta y las transitorias primera, segunda y tercera del texto consolidado para determinar el calendario y ámbito aplicables.',
  ['BOE · Real Decreto-ley 44/2026 de contratos de créditos al consumo','https://www.boe.es/buscar/act.php?id=BOE-A-2026-24702'],
  [['Cuándo empieza la limitación general','La disposición final decimocuarta, apartado 2.a, prevé la entrada en vigor de los artículos 70 a 72 a los tres meses de la publicación. El calendario aprobado sitúa ese hito el 25 de febrero de 2027. El 14 de diciembre de 2026 el límite aún no estaba vigente.'],
   ['Qué significa la cifra del 22 %','La disposición transitoria tercera prevé ese máximo general de TAE desde la entrada en vigor de la limitación y hasta su desarrollo reglamentario. Hay reglas específicas para ciertos créditos vinculados de hasta 1.500 € a menos de doce meses y para créditos de alto coste.'],
   ['Cómo revisar una tarjeta o un contrato anterior','Comprueba fecha de firma, novaciones, duración y forma de liquidación. La disposición transitoria segunda prevé reglas específicas para determinadas operaciones ya existentes, entre ellas un límite al interés nominal en los supuestos regulados. Para una reclamación, conserva contrato y extractos y consulta el texto vigente en la fecha relevante.']]);

ficha(['D1','G18'],'fondo-indexado-o-etf','Fondo indexado o ETF para invertir en un índice',inversion,
  'Compara el coste anual de dos vehículos que siguen el mismo índice y descubre qué cambia al comprar o traspasar.',
  'Estimamos los gastos corrientes sobre el saldo medio anual y añadimos los costes de compraventa y custodia que indiques. Si inviertes con aportaciones mensuales, utiliza el saldo medio previsto durante el año. Se excluyen rentabilidad de mercado, diferencias de seguimiento e impuestos de una venta futura.',
  fondos,[dinero('Saldo medio de la inversión (€)',15000,0.01),tasa('Gastos corrientes del fondo (%)',0.20),dinero('Gastos adicionales anuales del fondo (€)',0),tasa('Gastos corrientes del ETF (%)',0.12),['Número de operaciones en el ETF al año',12,0,5000,1],dinero('Gasto medio por operación del ETF (€)',1),dinero('Custodia y otros costes del ETF al año (€)',0)],
  (saldo,fondo,extras,etf,ordenes,comision,custodia) => {
    const costeF=saldo*fondo/100+extras, costeE=saldo*etf/100+ordenes*comision+custodia;
    return [['Coste anual estimado del fondo',costeF,'dinero'],['Coste anual estimado del ETF',costeE,'dinero'],['Diferencia (ETF menos fondo)',costeE-costeF,'dinero']];
  },[['Cómo se ejecuta la compra','El fondo tradicional se suscribe o reembolsa a valor liquidativo, sujeto a su hora de corte. El ETF cotiza en bolsa durante la sesión. En el ETF influyen el precio de ejecución, el diferencial entre compra y venta y las comisiones del intermediario.'],
    ['Qué pasa si cambias de inversión','Un traspaso entre fondos que reúnan los requisitos del régimen español puede diferir la tributación de la plusvalía. Los fondos cotizados están excluidos de este régimen general. Valora esta diferencia si esperas cambiar de estrategia varias veces.'],
    ['Qué datos comparar aparte del TER','Comprueba el índice exacto, su divisa, la cobertura de cambio, si reparte dividendos y la diferencia histórica frente al índice. Dos vehículos con el mismo nombre comercial pueden seguir versiones distintas de un índice.']]);
paginas.at(-1).fuentesExtra=[['CNMV · Suscripciones, reembolsos y traspasos','https://www.cnmv.es/portal/inversor/Fondos-Como-Invertir']];

ficha(['F5','D9'],'comparar-comisiones-brokers','Comparar comisiones de brókeres y carteras gestionadas',inversion,
  'Calcula lo que cuestan tus operaciones durante un año y contrasta tarifas reales de intermediarios disponibles en España.',
  'Suma los costes de cada orden, el cambio de divisa y la custodia. El mínimo y el máximo se aplican por orden idéntica. Si un plan incluye órdenes gratis, introduce solo las cobradas. Para una cartera gestionada, incorpora las comisiones de gestión, custodia y fondos sobre el saldo medio. Las referencias comerciales se comprobaron el 14 de diciembre de 2026.',
  ['CNMV · Tarifas y comisiones de servicios de inversión','https://cnmv.es/DocPortal/Publicaciones/Fichas/Ficha_Tarifas.pdf'],
  [dinero('Saldo medio anual (€)',15000,0.01),['Órdenes cobradas al año',12,0,5000,1],dinero('Importe medio por orden (€)',500),tasa('Tarifa variable por orden (%)',0.12),dinero('Mínimo por orden (€)',1),dinero('Máximo por orden (0 si no existe) (€)',25),dinero('Comisión fija adicional por orden (€)',0),dinero('Importe total convertido de divisa al año (€)',0),tasa('Coste de cambio (%)',0.3),tasa('Costes anuales sobre saldo medio (%)',0),dinero('Costes fijos anuales (€)',0)],
  (saldo,ordenes,importe,variable,minimo,maximo,fijo,divisa,fx,gestion,fijos) => {
    if(maximo>0 && maximo<minimo) throw Error('El máximo por orden debe ser igual o mayor que el mínimo.');
    const porOrden=fijo+Math.min(maximo||Infinity,Math.max(minimo,importe*variable/100));
    const total=ordenes*porOrden+divisa*fx/100+saldo*gestion/100+fijos;
    return [['Coste estimado en un año',total,'dinero'],['Coste por orden cobrada',porOrden,'dinero'],['Coste total sobre saldo medio',100*total/saldo,'%']];
  },[['MyInvestor y Trade Republic','MyInvestor publica un 0,12 % de compraventa, con mínimo estándar de 1 € en ETF y máximo de 25 € por orden, además del cambio de divisa cuando proceda. Trade Republic indica 1 € de liquidación por operación individual y condiciones distintas en planes periódicos. Comprueba el diferencial y el coste propio del producto.'],
    ['Indexa Capital y la gestión de cartera','Indexa cobra por gestionar una cartera. Para patrimonios entre 10.000 y 100.000 € publica una comisión de gestión del 0,38 % anual a la que se añaden custodia y costes de los fondos. Compara el conjunto del servicio con el coste de construir y mantener tú una cartera equivalente.'],
    ['DEGIRO e Interactive Brokers','DEGIRO publica 1 € de tramitación para su selección principal en Tradegate. Interactive Brokers publica para acciones españolas con tarifa fija y SmartRouting un 0,05 % con mínimo de 3 € por orden de acciones enteras. Identifica bolsa, servicio y divisa en cada comparación.'],
    ['ING y Revolut','ING publica un cargo de custodia de 4,84 € por clase de valor y trimestre en determinados supuestos de inactividad. Revolut indica un cargo de 1 € por orden que exceda la asignación del plan, con excepciones para determinados ETP. El coste fijo del plan puede cambiar el resultado anual.'],
    ['Fiscalidad y extractos','El tratamiento de las retenciones depende del activo, el país de origen y la entidad depositaria del contrato. Revisa la retención que aparece en tu certificado y conserva los justificantes de compraventa, comisiones y cambio de divisa.']]);
paginas.at(-1).fuentesExtra=[
  ['MyInvestor · Tarifas del bróker','https://myinvestor.es/inversion/broker/'],
  ['Trade Republic · Precios','https://traderepublic.com/es-es/support?openModal=pricing-scheme'],
  ['Indexa · Comisión de gestión','https://support.indexacapital.com/es/esp/calculo-comisiones'],
  ['DEGIRO · Tarifas','https://www.degiro.es/tarifas'],
  ['Interactive Brokers · Comisiones de acciones','https://www.interactivebrokers.ie/es/pricing/commissions-stocks.php'],
  ['ING · Bróker Naranja','https://www.ing.es/broker'],
  ['Revolut · Comisiones de trading','https://help.revolut.com/es-ES/help/wealth/stocks/trading-stocks/trading-fees/what-fees-will-i-be-charged-for-my-trading/']
];



const territorios=['Andalucía','Aragón','Asturias','Illes Balears','Canarias','Cantabria','Castilla y León','Castilla-La Mancha','Cataluña','Comunitat Valenciana','Extremadura','Galicia','Comunidad de Madrid','Región de Murcia','Navarra','País Vasco (Álava, Bizkaia y Gipuzkoa)','La Rioja','Ceuta','Melilla'];
ficha(['F3'],'itp-vivienda-usada-por-comunidad','Calculadora de ITP de vivienda usada por comunidad',fiscalidad,
  'Elige dónde está la vivienda para estimar la cuota de la tarifa general de ITP. Se aplican las reglas consultadas el 14 de diciembre de 2026.',
  'La simulación corresponde a la compra de una vivienda usada completa entre particulares, con pleno dominio y tarifa ordinaria. Introduce el valor fiscal aplicable al inmueble completo. Se excluyen inmuebles protegidos, anexos independientes, grandes tenedores, beneficios personales y correcciones especiales. Comprueba los requisitos de tu hacienda territorial si destinas la vivienda a residencia habitual.',
  comunidades,[['Comunidad o ciudad autónoma',12,0,territorios.length-1,1,territorios],dinero('Base fiscal de la vivienda completa (€)',220000,0.01)],
  (territorio,base) => {
    const fijos={0:7,4:6.5,5:9,7:9,11:8,12:6,13:7.75,14:6,15:4,16:7,17:3,18:3};
    const escalas={
      1:[[400000,8],[450000,8.5],[500000,9],[750000,9.5],[Infinity,10]],
      3:[[400000,8],[600000,9],[1000000,10],[2000000,12],[Infinity,13]],
      6:[[250000,8],[Infinity,10]],
      8:[[600000,10],[900000,11],[1500000,12],[Infinity,13]],
      10:[[360000,8],[600000,10],[Infinity,11]]
    };
    let tipo=fijos[territorio];
    if(territorio===2) tipo=base<=300000?8:base<=500000?9:10;
    if(territorio===9) tipo=base<=1000000?9:11;
    if(escalas[territorio]) {
      let inicio=0, cuotaTramos=0;
      for(const [limite,porcentaje] of escalas[territorio]) {
        cuotaTramos+=(Math.min(base,limite)-inicio)*porcentaje/100;
        if(base<=limite) break;
        inicio=limite;
      }
      tipo=cuotaTramos/base*100;
      if(territorio===3) {
        const milesimas=Math.floor(tipo*1000+1e-8);
        tipo=(Math.floor(milesimas/10)+(milesimas%10>5?1:0))/100;
      }
    }
    return [['ITP orientativo según la tarifa general',base*tipo/100,'dinero'],['Tipo efectivo estimado',tipo,'%']];
  },[['Cómo identificar la base', 'En régimen común, cuando el inmueble tiene valor de referencia, contrástalo con el precio pagado y el valor declarado. Como regla general prevalece el mayor. Los territorios forales tienen reglas propias. Consulta la base fiscal antes de presupuestar la compra.'],
    ['Por qué dos viviendas del mismo precio pagan distinto','Cada comunidad fija su tarifa para la vivienda usada. Aragón, Baleares, Castilla y León, Cataluña y Extremadura aplican escalas. En Asturias el valor íntegro determina el tipo aplicable a toda la base. En la Comunitat Valenciana se aplica el tipo general del 9 % desde el 1 de junio de 2026 y el 11 % al superar un millón.'],
    ['Vivienda habitual, territorios forales y ciudades autónomas','La compra de primera vivienda, edad, discapacidad, familia numerosa o ubicación pueden cambiar el resultado. En el País Vasco se supone una persona física que cumple los requisitos generales de titularidad para el 4 %. En Ceuta y Melilla se incorpora la bonificación territorial del 50 % sobre la tarifa estatal del 6 %.']]);
paginas.at(-1).tabla={cabeceras:['Territorio','Tipo general orientativo en diciembre de 2026'],filas:[
  ['Andalucía y La Rioja','7 %'],['Aragón','Escala del 8 % al 10 %'],['Asturias','8 %, 9 % o 10 % según el valor íntegro'],['Illes Balears','Escala del 8 % al 13 %'],['Canarias','6,5 %'],
  ['Cantabria y Castilla-La Mancha','9 %'],['Castilla y León','8 % hasta 250.000 € y 10 % sobre el exceso'],['Cataluña','Escala del 10 % al 13 %'],['Comunitat Valenciana','9 % hasta 1.000.000 € y 11 % al superarlo'],
  ['Extremadura','Escala del 8 % al 11 %'],['Galicia','8 %'],['Madrid y Navarra','6 %'],['Región de Murcia','7,75 %'],['País Vasco','4 % con los requisitos forales de vivienda'],['Ceuta y Melilla','3 % efectivo con la bonificación territorial']
]};
paginas.at(-1).relacionados=['H3','H4','H1'];
paginas.at(-1).fuentesExtra=[
  ['Gobierno de Aragón · Escala de transmisiones','https://www.aragon.es/-/transmisiones-patrimoniales-onerosas'],
  ['Principado de Asturias · Consulta 1/2018','https://www.asturias.es/Asturias/descargas/PDF_TEMAS/Economia/consultas_tributarias/consulta_1_2018.pdf'],
  ['ATIB · Tarifa de transmisiones','https://www.atib.es/TA/contenido.aspx?Id=16198&lang=es'],
  ['Agència Tributària de Catalunya · Tarifas TPO','https://atc.gencat.cat/es/tributs/itpajd/tpo/tarifes-tipus/'],
  ['Junta de Extremadura · Transmisiones onerosas','https://portaltributario.juntaex.es/PortalTributario/web/guest/transmisiones-patrimoniales-onerosas'],
  ['BOE · Tributos cedidos en Castilla y León','https://www.boe.es/buscar/act.php?id=BOCL-h-2013-90254'],
  ['Gobierno de Navarra · Normativa del ITP','https://www.navarra.es/es/web/normativa-hacienda/-/texto-refundido-del-impuesto-sobre-transmisiones-patrimoniales-y-actos-jur%C3%ADdicos-documentados-dfl-129/1999-de-26-de-abril-'],
  ['Hacienda Foral de Álava · ITP y AJD','https://web.araba.eus/es/hacienda/impuestos/preguntas-frecuentes-impuesto-transmisiones-y-actos-juridicos-documentados'],
  ['Hacienda Foral de Bizkaia · Modelo 600','https://www.bizkaia.eus/fitxategiak/05/ogasuna/ereduak/Argitaratu/600InstCasEUS.pdf'],
  ['Diputación Foral de Gipuzkoa · Norma Foral 18/1987','https://www.gipuzkoa.eus/documents/2456431/2854433/NF%2B18-1987%2B%282025%29.pdf/fd85880e-c8c0-641d-eead-3869889f88ad?t=1747374492563'],
  ['AEAT · ITP en Ceuta y Melilla','https://sede.agenciatributaria.gob.es/Sede/declaraciones-informativas-otros-impuestos-tasas/impuesto-sobre-transmisiones-patrimoniales-actos-juridicos/itp-ajd-transmisiones-derechos-reales-fianzas.html']
];


function comparativa(id, cabeceras, filas) {
  paginas.find(p=>p.ids.includes(id)).tabla={cabeceras,filas};
}
comparativa('D1',['Qué comparar','Fondo indexado tradicional','ETF'],[
  ['Precio','Valor liquidativo según la hora de corte','Cotización durante la sesión'],
  ['Operativa','Suscripciones y reembolsos','Órdenes de compraventa en bolsa'],
  ['Gastos','Gastos corrientes y posibles comisiones del distribuidor','Gastos corrientes, negociación, diferencial y posible custodia'],
  ['Cambios de producto','Posible diferimiento por traspaso entre fondos elegibles','El régimen general de traspasos excluye los ETF'],
  ['Qué documento leer','Documento de datos fundamentales y folleto','Documento de datos fundamentales y tarifas del intermediario']
]);
comparativa('D2',['Qué comparar','Letra','Depósito','Cuenta remunerada'],[
  ['Cómo rinde','Diferencia entre compra y reembolso','Interés pactado','Interés sobre el saldo elegible'],
  ['Quién paga','Tesoro Público','Entidad depositaria','Entidad depositaria'],
  ['Antes de plazo','Venta a precio de mercado','Según cancelación prevista','Según condiciones de disposición'],
  ['Importe','Títulos de 1.000 € nominales','Mínimo y máximo del contrato','Puede haber límite de saldo remunerado'],
  ['Qué comprobar','Precio, comisiones y fecha de vencimiento','TAE, vencimiento y renovación','TAE, duración de la promoción y vinculación']
]);
comparativa('D3',['Qué comparar','Amortizar','Invertir'],[
  ['Efecto inmediato','Disminuye el capital pendiente','Mantienes la deuda y compras un activo'],
  ['Flujo mensual modelado','La rebaja de cuota se invierte','Se mantiene la cuota original'],
  ['Tipo relevante','TIN y coste efectivo de la deuda','Rentabilidad anual después de gastos e impuestos'],
  ['Liquidez','Recuperar lo amortizado exige nueva financiación o vender','Depende del instrumento y su plazo'],
  ['Incertidumbre','En un préstamo fijo los pagos están pactados','El valor de la cartera puede bajar']
]);
comparativa('D4',['Qué comparar','Tipo fijo','Tipo variable'],[
  ['Tipo del préstamo','TIN pactado','Índice de referencia más diferencial'],
  ['Revisiones','Se mantiene mientras se cumplan las condiciones','Se recalcula en las fechas del contrato'],
  ['Cuota','Conocida bajo el calendario pactado','Depende del índice de cada revisión'],
  ['Si bajan los tipos','La cuota contractual se mantiene','Puede bajar en la próxima revisión'],
  ['Si suben los tipos','La cuota contractual se mantiene','Puede subir en la próxima revisión']
]);
comparativa('D5',['Qué comparar','Contado','Financiación'],[
  ['Primer desembolso','Precio completo','Entrada y gastos iniciales'],
  ['Pagos siguientes','Sin cuotas de compra','Cuotas periódicas y eventual pago final'],
  ['Precio anunciado','Precio al contado de esa versión','Puede incorporar descuento sujeto a condiciones'],
  ['Coste del dinero','Renuncias a invertir lo pagado hoy','Conservas parte del efectivo mientras pagas intereses'],
  ['Documento clave','Presupuesto final con impuestos','Oferta, cuadro de cuotas y condiciones de permanencia']
]);
comparativa('D6',['Qué comparar','Alquilar','Comprar'],[
  ['Desembolso inicial','Fianza y gastos asociados','Entrada y gastos de adquisición'],
  ['Gasto habitual','Renta y gastos pactados','Intereses, mantenimiento, seguros y tributos'],
  ['Capital devuelto','La renta remunera el uso','La parte de principal aumenta el patrimonio propio'],
  ['Salida','Condiciones de desistimiento del contrato','Precio de reventa, plazo de venta y gastos'],
  ['Qué probar','Una renta mayor o menor','Menos años de estancia y menor precio de venta']
]);
comparativa('D7',['Qué comparar','Renting','Compra'],[
  ['Propiedad','Uso durante el contrato','Vehículo a tu nombre'],
  ['Precio','Entrada, mensualidades y extras','Pago de compra y gastos de propiedad'],
  ['Mantenimiento','Según los servicios incluidos','A cargo del propietario'],
  ['Kilometraje','Sujeto a los límites firmados','Afecta al uso, desgaste y reventa'],
  ['Final','Devolución y posibles cargos','Conservación o venta por su valor residual']
]);
comparativa('D8',['Qué comparar','Eléctrico','Combustión'],[
  ['Precio de compra','Incluye el punto de carga si procede','Incluye matriculación y extras equivalentes'],
  ['Energía','kWh/100 km multiplicados por €/kWh','Litros/100 km multiplicados por €/litro'],
  ['Tipo de uso','Precio medio de carga en casa y fuera','Consumo medio real urbano y en carretera'],
  ['Gastos de propiedad','Seguro, revisiones y otros costes previstos','Seguro, revisiones y otros costes previstos'],
  ['Reventa','Precio esperado al mismo año y kilometraje','Precio esperado al mismo año y kilometraje']
]);
comparativa('D9',['Qué comparar','Compra directa en bróker','Cartera gestionada'],[
  ['Servicio','Eliges títulos y ejecutas las órdenes','Delegas la gestión bajo un mandato'],
  ['Coste principal','Por orden, con posibles mínimos','Porcentaje anual sobre el saldo gestionado'],
  ['Costes adicionales','Custodia, divisa y gastos propios del instrumento','Custodia y gastos de los fondos subyacentes'],
  ['Importe que condiciona el coste','Tamaño de cada orden y volumen negociado','Saldo medio y tramo tarifario de la cartera'],
  ['Control al cierre de año','Informe de costes y operaciones','Informe de costes, gestión y evolución de cartera']
]);
comparativa('D15',['Qué comparar','Bola de nieve','Avalancha'],[
  ['Primera prioridad','Menor saldo','Mayor TIN'],
  ['Pagos mínimos','Se mantienen en todas las deudas','Se mantienen en todas las deudas'],
  ['Pago extra','Se dirige al menor saldo restante','Se dirige al crédito de mayor coste'],
  ['Al cancelar una deuda','Se reutiliza su cuota en la siguiente','Se reutiliza su cuota en la siguiente'],
  ['Motivo para compararlas','Puede cerrar antes la primera cuenta','Puede reducir los intereses totales']
]);

export default paginas;
