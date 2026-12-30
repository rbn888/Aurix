import {herramienta as ficha, dinero, plazo, tasa, fuentes} from './modelo.mjs';
import {futuro} from '../../landing/herramientas/assets/calculo.mjs';
import {simuladorHtml} from './simulador.mjs';

const inflacion = ['Banco de España · Tipos nominales y reales','https://www.bde.es/wbe/es/areas-actuacion/politica-monetaria/preguntas-frecuentes/papel-tipos-interes/tipos-de-interes-nominales-y-reales.html'];
const reserva = ['Finanzas para Todos · Fondo de emergencia','https://www.finanzasparatodos.es/la-importancia-de-contar-con-un-fondo-de-emergencia'];
const reparto = ['Investor.gov · Asignación y diversificación','https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset'];
const indice = ['Investor.gov · Fondos indexados','https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-4'];
const ahorro = 'Ahorro';
const inversion = 'Inversión';
const cartera = 'Patrimonio';
export default [
  ficha(['E15','G31'],'patrimonio-neto','Calculadora de patrimonio neto',cartera,
    'Conoce cuánto te pertenece después de descontar las deudas del valor actual de tus bienes, inversiones y cuentas.',
    'Suma los activos a su valor actual y resta el capital que queda por devolver. Para una vivienda hipotecada, incluye el valor completo de tu parte de la casa y tu parte de la deuda pendiente. Usa la misma fecha y moneda en ambos campos.',
    fuentes.patrimonio,[dinero('Activos totales',180000),dinero('Deudas pendientes',95000)],
    (activos,deudas)=>[['Patrimonio neto',activos-deudas,'dinero']]),
  // A22 · simulador propio (seis preguntas, tasa efectiva o nominal, cada mes, comparación, CSV): ver simulador.mjs.
  Object.assign(ficha(['A1'],'interes-compuesto','Calculadora de interés compuesto con aportaciones mensuales',ahorro,
    'Compara el dinero que aportas con los intereses acumulados al reinvertir cada mes durante el plazo que elijas.',
    'Una tasa efectiva anual se convierte a mensual mediante (1 + tasa anual) elevado a 1/12 menos 1. Una tasa nominal anual se divide entre 12 y se capitaliza cada mes, así que rinde algo más: con 12.000 durante un año, un 12 % efectivo da 13.440 y un 12 % nominal da 13.521,90. Comprueba qué tipo de tasa usa cada simulador antes de comparar sus cifras. Cada aportación o retirada entra al final del mes, salvo que elijas el principio: entonces cada una rinde un mes más (saldo de las aportaciones × (1 + tasa mensual)). El interés simple se aplica solo al principal original; en la capitalización compuesta también participa el interés acumulado. Para la aportación, el plazo, la tasa o el capital inicial necesarios se busca el valor que alcanza la meta: las aportaciones y el capital se redondean hacia arriba y las retiradas hacia abajo, a la unidad mínima de la moneda. El escenario mantiene la tasa constante y excluye impuestos, comisiones e inflación.',
    fuentes.ahorro,[],null),
    {tipo: 'calculadoras', interactiva: {html: simuladorHtml, modulo: 'simulador.mjs'}}),
  ficha(['A11'],'ahorro-mensual-para-una-meta','Cuánto ahorrar al mes para alcanzar una meta',ahorro,
    'Calcula la aportación mensual necesaria para alcanzar un importe concreto desde el ahorro que ya tienes.',
    'Proyectamos el ahorro actual hasta la fecha objetivo y dividimos lo que falta entre el valor futuro de aportar una unidad al final de cada mes. La aportación se redondea hacia arriba a la unidad mínima de tu moneda. Si el capital proyectado ya cubre la meta, la aportación es cero. Ejemplo: con 1.000 ahorrados y una meta de 7.000 en 24 meses, sin intereses (tasa 0) necesitas 250 al mes; con un 3 % efectivo anual, 240,52 al mes.',
    fuentes.ahorro,[dinero('Meta de ahorro',20000),dinero('Ahorro actual',3000),plazo('Meses disponibles',60,600),tasa('Tasa efectiva anual (%)',0,-95)],
    (meta,inicial,meses,tipo)=>[['Aportación mensual necesaria',Math.max(0,meta-futuro(inicial,0,tipo/100,meses))/futuro(0,1,tipo/100,meses),'dinero-minimo']]),
  ficha(['I1','E10'],'coste-comision-fondo','Cuánto cuesta la comisión anual de un fondo',inversion,
    'Estima la diferencia de capital final entre dos escenarios con iguales aportaciones y rentabilidad bruta, uno de ellos con gastos recurrentes.',
    'El TER expresa gastos corrientes como porcentaje anual del patrimonio del fondo. Aquí modelamos el gasto como una deducción anual proporcional sobre el saldo tras el rendimiento bruto y convertimos esa tasa neta a mensual. La diferencia incluye el rendimiento que dejan de generar los costes. Si partes de una rentabilidad ya neta de gastos, volver a aplicar el TER los contaría dos veces.',
    fuentes.costes,[dinero('Inversión inicial',10000),dinero('Aportación mensual',100),tasa('Rentabilidad bruta anual supuesta (%)',5,-95),tasa('Gasto anual (%)',1,0,20),plazo('Años',10)],
    (capital,aporte,bruto,gasto,anos)=>{
      const sin=futuro(capital,aporte,bruto/100,anos*12);
      const con=futuro(capital,aporte,bruto/100-(1+bruto/100)*(gasto/100),anos*12);
      return [['Impacto acumulado de los gastos',sin-con,'dinero'],['Saldo con gastos',con,'dinero'],['Saldo sin gastos',sin,'dinero']];
    }),
  ficha(['I6','E9'],'rentabilidad-real','Rentabilidad real después de inflación',inversion,
    'Descubre cómo cambia tu capacidad de compra al comparar el rendimiento de una inversión con los precios durante el mismo periodo.',
    'Dividimos el factor de rentabilidad nominal entre el factor de inflación y restamos uno. Con un rendimiento del 10 % y precios que suben un 10 %, el poder de compra queda igual. Introduce porcentajes de la misma moneda y del mismo intervalo.',
    inflacion,[tasa('Rentabilidad nominal del periodo (%)',5,-99,1000),tasa('Inflación del periodo (%)',3,-99,1000)],
    (r,i)=>[['Rentabilidad en poder de compra',100*((1+r/100)/(1+i/100)-1),'%']]),
  ficha(['A3','E13'],'dinero-parado-inflacion','Cuánto poder adquisitivo pierde tu ahorro',ahorro,
    'Expresa el saldo futuro de una cuenta en dinero de hoy y compara lo que podrás comprar con lo que compras ahora.',
    'Capitalizamos el saldo al interés elegido y lo dividimos entre el crecimiento acumulado de los precios. Una variación negativa significa que el saldo compra menos que al inicio. No se suponen ingresos, retiradas ni impuestos.',
    inflacion,[dinero('Saldo actual',10000),tasa('Interés efectivo anual (%)',0,-95),tasa('Inflación anual supuesta (%)',3,-95),plazo('Años',5)],
    (saldo,r,i,n)=>{
      const poder=saldo*((1+r/100)/(1+i/100))**n;
      return [['Poder adquisitivo en dinero de hoy',poder,'dinero'],['Variación frente a hoy',poder-saldo,'dinero']];
    }),
  ficha(['I7'],'rentabilidad-anualizada','Calculadora de rentabilidad anualizada (CAGR)',inversion,
    'Convierte el cambio entre el valor inicial y final de una inversión en una tasa anual compuesta comparable.',
    'Divide el valor final entre el inicial, eleva el cociente a uno dividido entre los años y resta uno. Este cálculo presupone que todo el dinero estuvo invertido desde el principio. Con compras o retiradas intermedias, los dos saldos solos no permiten aislar el rendimiento.',
    fuentes.ahorro,[dinero('Valor inicial',10000,0.01),dinero('Valor final',12500),['Tiempo transcurrido (años)',3,0.01,100,0.01]],
    (a,b,n)=>{
      if (b === 0) return [['Rentabilidad anualizada',-100,'%'],['Variación total',-100,'%']];
      const exponente = Math.log(b/a) / n;
      // A partir de 10^12 %, una mantisa y un exponente son legibles incluso fuera del rango de Number.
      const anualizada = exponente > Math.log(1e10)
        ? ['Rentabilidad anualizada',2+(exponente+Math.log1p(-Math.exp(-exponente)))/Math.LN10,'log10-porcentaje']
        : ['Rentabilidad anualizada',100*Math.expm1(exponente),'%'];
      return [anualizada,['Variación total',100*(b/a-1),'%']];
    }),
  ficha(['A12'],'regla-del-72','Regla del 72: tiempo para duplicar un capital',ahorro,
    'Compara la estimación rápida de los años necesarios para duplicar tu dinero con el cálculo compuesto exacto.',
    'Divide 72 entre el porcentaje anual para obtener una aproximación. El tiempo matemático resulta de dividir el logaritmo de 2 entre el logaritmo de 1 más la tasa. El escenario supone capitalización compuesta, tasa constante y ausencia de nuevas aportaciones.',
    fuentes.ahorro,[tasa('Tasa efectiva anual (%)',6,0.01,100)],
    r=>[['Tiempo según capitalización compuesta',Math.log(2)/Math.log1p(r/100),'años'],['Estimación con la regla del 72',72/r,'años']]),
  ficha(['E12'],'fondo-de-emergencia','Calculadora de fondo de emergencia',ahorro,
    'Elige cuántos meses de gastos esenciales quieres cubrir y calcula cuánto te queda por reservar.',
    'Multiplica vivienda, alimentación, suministros y demás gastos imprescindibles de un mes por los meses que elijas cubrir. Resta el ahorro líquido ya reservado para imprevistos. Evita contar dinero comprometido para otros pagos.',
    reserva,[dinero('Gastos esenciales al mes',1250,0.01),plazo('Meses que quieres cubrir',4,60),dinero('Reserva disponible',2000)],
    (g,m,r)=>[['Reserva objetivo',g*m,'dinero'],['Pendiente de reservar',Math.max(0,g*m-r),'dinero'],['Cobertura actual',r/g,'meses']]),
  ficha(['E16'],'tasa-de-ahorro','Calculadora de tasa de ahorro',ahorro,
    'Mide qué parte de tus ingresos netos conservas después de los gastos de un mismo mes.',
    'Resta gastos a ingresos y divide la diferencia entre los ingresos. Un porcentaje negativo indica que en ese periodo gastaste más de lo ingresado. Excluye transferencias entre tus propias cuentas para no contar el mismo dinero dos veces.',
    fuentes.presupuesto,[dinero('Ingresos netos del mes',2300,0.01),dinero('Gastos del mes',1850)],
    (i,g)=>[['Tasa de ahorro',100*(i-g)/i,'%'],['Ahorro del mes',i-g,'dinero']]),
  ficha(['E14'],'ratio-endeudamiento','Qué porcentaje de tus ingresos se va en cuotas',cartera,
    'Suma tus pagos mensuales de deuda y calcula qué parte de tu ingreso neto representan.',
    'Incluye la cuota completa de hipoteca, préstamos y tarjetas del mismo mes. Mantén fuera el alquiler y otros gastos ordinarios al calcular este ratio de servicio de deuda. El resto del ingreso también tendrá que cubrir tus gastos de vida.',
    fuentes.presupuesto,[dinero('Ingresos netos del mes',2400,0.01),dinero('Cuota hipotecaria',550),dinero('Otras cuotas de deuda',150)],
    (i,h,p)=>[['Ingresos destinados a cuotas',100*(h+p)/i,'%'],['Ingreso tras pagar cuotas',i-h-p,'dinero']]),
  ficha(['I8'],'precio-medio-compra','Precio medio de compra de una inversión',inversion,
    'Calcula el coste medio ponderado de hasta cinco compras del mismo activo, con unidades fraccionarias y comisiones.',
    'Para cada compra indica las unidades y el precio pagado por una unidad. Deja en cero las compras sin utilizar. Suma las comisiones de las operaciones en el último campo. Dividimos el coste conjunto, incluidas las comisiones, entre las unidades totales. Usa una sola moneda. Esta media sirve para seguimiento y no determina el coste fiscal de una venta.',
    fuentes.costes,[...Array.from({length:5},(_,i)=>[
      ['Unidades de la compra '+(i+1),[10,5,0,0,0][i],i===0?0.000001:0,1e9,0.000001],
      ['Precio por unidad de la compra '+(i+1),[50,62,0,0,0][i],0,1e12,0.000001]
    ]).flat(),dinero('Comisiones totales de las compras',1)],
    (...valores)=>{
      let unidades = 0;
      let coste = valores.at(-1);
      for (let i=0; i<valores.length-1; i+=2) {
        unidades += valores[i];
        coste += valores[i]*valores[i+1];
      }
      return [['Coste medio por unidad',coste/unidades,'precio-unitario'],['Coste total',coste,'dinero']];
    }),
  // A08-05 · dos modos en la misma URL: «Redistribuir lo que tengo» (el original, total constante) y «Solo aportar»
  // (sin vender: cómo repartir una aportación y cuánto haría falta para llegar al peso elegido). La persona elige el
  // objetivo; Aurix no recomienda porcentajes ni operaciones. Sin cotizaciones, fracciones de compra, gastos ni impuestos.
  ficha(['I9'],'rebalanceo-dos-activos','Rebalancear una cartera con aportaciones o sin ellas',inversion,
    'Compara el reparto de dos posiciones con el peso que tú elijas: cuánto mover si redistribuyes lo que tienes, o cómo repartir una aportación para acercarte sin vender.',
    'Redistribuir lo que tengo: el valor objetivo de la primera posición es el total multiplicado por el peso elegido y la segunda recibe el resto; el total no cambia. Solo aportar: la aportación va primero a la posición que se queda corta, hasta el peso elegido, y el resto se reparte para mantenerlo; no se vende nada. La aportación mínima para llegar sin vender es la mayor de A ÷ peso de A − total y B ÷ peso de B − total (con el total antes de aportar). Ejemplo: 6.500 y 3.500 con un objetivo 60/40. Con 500 todo va a B y A queda en el 61,90 %; harían falta 833,34 en total para alcanzar o cruzar el umbral. Con 1.000, 100 a A y 900 a B dan exactamente 60/40. El reparto se hace a céntimos, así que puede quedar una desviación pequeña que se muestra tal cual. Con un objetivo del 0 % o del 100 % no se puede llegar solo aportando si la otra posición tiene valor. No incluye cotizaciones, compras mínimas, gastos ni impuestos.',
    // Los tres primeros campos conservan su orden (y las pruebas del modo original); el modo y la aportación van detrás.
    reparto,[dinero('Valor de la posición A',6500),dinero('Valor de la posición B',3500),tasa('Peso objetivo de A (%)',60),['Modo',1,0,1,1,['Redistribuir lo que tengo','Solo aportar']],dinero('Aportación disponible',500)],
    (a,b,p,modo=0,c=0)=>{
      if (!modo) return [['Valor objetivo de A',(a+b)*p/100,'dinero'],['Ajuste de A',(a+b)*p/100-a,'dinero'],['Ajuste de B',a-(a+b)*p/100,'dinero']];
      const t = p/100, base = a+b, total = base+c;
      if (!(total > 0)) throw new Error('Escribe el valor de las posiciones o la aportación.');
      // Mínimo continuo para alcanzar el peso sin vender; infinito si el objetivo es 0 % o 100 % y la otra posición tiene valor.
      const minimo = t === 0 ? (a ? Infinity : 0) : t === 1 ? (b ? Infinity : 0) : Math.max(0, a/t - base, b/(1-t) - base);
      if (!Number.isFinite(minimo)) throw new Error('No se puede alcanzar solo aportando: con un objetivo del 0 % o del 100 % habría que vender la otra posición.');
      // Reparto de la aportación en céntimos: lo más cerca posible del objetivo sin vender.
      const repartir = k => { const cent = Math.round(k*100), tot = base+k, ideal = Math.min(cent, Math.max(0, Math.round((tot*t - a)*100))); return [ideal/100, (cent-ideal)/100, 100*(a+ideal/100)/tot]; };
      const [aA, aB, peso] = repartir(c), desvio = peso - p;
      // Org. 10 · comparación sin aportar, con tu aportación y con el doble, con el mismo reparto (se recalcula al editar).
      const cifra = k => new Intl.NumberFormat('es', {maximumFractionDigits: 2, useGrouping: 'always'}).format(k);
      const comparar = c > 0 && base > 0 ? [['Peso de A aportando ' + cifra(c), peso, 'pct2'], ['Peso de A aportando ' + cifra(2*c) + ' (el doble)', repartir(2*c)[2], 'pct2']] : [];
      // La primera fila es la cifra destacada: dónde queda A con tu aportación, sin vender.
      return [['Peso de A tras aportar',peso,'pct2'],
        ['Aportar a A',aA,'dinero'],['Aportar a B',aB,'dinero'],['Peso de B tras aportar',100-peso,'pct2'],
        // La pantalla redondea a 2 decimales: una desviación real nunca se muestra como 0.
        ['Desviación frente a tu objetivo',Math.abs(desvio) < 1e-9 ? 0 : Math.sign(desvio)*Math.max(0.01, Math.round(Math.abs(desvio)*100)/100),'puntos porcentuales'],
        ['Aportación total mínima para llegar sin vender',minimo,'dinero-minimo'],
        ['Faltaría además de tu aportación',Math.max(0, minimo - c),'dinero-minimo'],
        ...(base > 0 ? [['Peso actual de A (sin aportar)',100*a/base,'pct2']] : []),
        ...comparar];
    }),
  // AUR-031 · Intervención 6 · bloque 02. Primer recorrido: «¿Cuánto de mi dinero depende de una inversión?» → Aurix.
  ficha(['I21'],'peso-inversion-cartera','Peso de una inversión en tu cartera',inversion,
    'Calcula qué porcentaje de tu cartera representa una inversión y cuánto cambiaría el total si solo esa inversión subiera o bajara.',
    'El peso es el valor actual de la inversión dividido por el valor actual de la cartera completa, que ya la incluye; los dos importes van en la misma moneda. El cambio del supuesto es el valor de la inversión multiplicado por la variación elegida y dividido por 100; el resto de la cartera se mantiene igual. Ejemplo: 4.620 € de 12.486,50 € son el 37 % redondeado. Con un +10 % aislado la cartera suma 462 € y queda en 12.948,50 €; con un −10 %, queda en 12.024,50 €. Es una comparación, no una previsión: no incluye costes, impuestos ni cambios de divisa, y supone una cartera sin apalancamiento ni posiciones cortas.',
    reparto,[dinero('Valor actual de la cartera completa',12486.5,0.01),dinero('Valor actual de la inversión',4620),tasa('Variación hipotética de la inversión (%)',10,-100,1000)],
    (total,posicion,variacion)=>{
      if (posicion > total) throw new Error('La inversión no puede valer más que la cartera completa, que ya la incluye.');
      const cambio = posicion*variacion/100;
      return [['Peso de la inversión en la cartera',100*posicion/total,'%'],['Cambio de la cartera en el supuesto',cambio,'dinero'],['Cambio de la cartera en el supuesto (%)',100*cambio/total,'%'],['Total de la cartera en el supuesto',total+cambio,'dinero']];
    }),
  // AUR-033 · Intervención 6 · bloque 03. Segundo recorrido: dos préstamos con el mismo importe recibido.
  ficha(['D20'],'coste-total-dos-prestamos','Qué préstamo cuesta menos en total','Préstamos y deudas',
    'Compara dos ofertas con el mismo importe recibido: suma cuotas, pago final y gastos pagados aparte, y mira cuál cuesta menos en dinero aunque tenga la cuota más baja.',
    'Total pagado de cada oferta = cuota × número de cuotas + pago final + gastos pagados aparte (comisiones, seguros obligatorios u otros cargos que no estén ya dentro de la cuota; cada gasto se cuenta una sola vez). Coste en dinero = total pagado − importe que recibes. Ejemplo: 10.000 € en 36 cuotas de 320 € más 200 € de gastos cuestan 1.720 €; los mismos 10.000 € en 48 cuotas de 260 € más 100 € cuestan 2.580 €: la cuota más baja cuesta 860 € más al final. Solo compara ofertas con el mismo importe recibido; si son distintos, no hay un ganador directo. Es un coste nominal: no descuenta el valor del dinero en el tiempo y no es una tasa anual, así que no sustituye a la TAE, el CAT, la TCEA o la CAE que debe darte la entidad. No cubre cuotas variables.',
    // Por parejas (A a la izquierda, B a la derecha en la rejilla de dos columnas).
    fuentes.tae,[dinero('Importe que recibes con la oferta A',10000,0.01),dinero('Importe que recibes con la oferta B',10000,0.01),
      dinero('Cuota de A',320,0.01),dinero('Cuota de B',260,0.01),plazo('Número de cuotas de A',36,600),plazo('Número de cuotas de B',48,600),
      dinero('Gastos de A pagados aparte',200),dinero('Gastos de B pagados aparte',100),dinero('Pago final de A',0),dinero('Pago final de B',0)],
    (ra,rb,ca,cb,na,nb,ga,gb,fa,fb)=>{
      if (Math.round(ra*100) !== Math.round(rb*100)) throw new Error('Las dos ofertas no te dan el mismo importe, así que su coste en dinero no se puede comparar directamente: pagar más por recibir más puede ser lo esperable. Iguala el importe recibido o compara la TAE, el CAT, la TCEA o la CAE de cada oferta.');
      const ta=Math.round((ca*na+fa+ga)*100)/100, tb=Math.round((cb*nb+fb+gb)*100)/100;
      return [['Coste en dinero de A',ta-ra,'dinero'],['Coste en dinero de B',tb-rb,'dinero'],['Total pagado con A',ta,'dinero'],['Total pagado con B',tb,'dinero'],['Diferencia de coste entre las dos',Math.abs(ta-tb),'dinero']];
    }),
  ficha(['T2'],'capital-jubilacion','Capital para cubrir un gasto anual en jubilación',cartera,
    'Estima el capital inicial que equivale al gasto que quieres cubrir con tu ahorro, para una tasa de retirada elegida por ti.',
    'Divide el gasto anual que queda tras tus otros ingresos por la tasa de retirada del primer año. Con una tasa del 4 %, el capital equivale a 25 veces ese gasto. Es una relación aritmética. La duración real depende de los rendimientos, su orden, los precios y las retiradas posteriores.',
    fuentes.presupuesto,[dinero('Gasto anual que cubrirá tu ahorro',12000),tasa('Retirada inicial anual (%)',4,0.01,100)],
    (g,r)=>[['Capital inicial estimado',g/(r/100),'dinero']]),
  ficha(['I4'],'aportacion-mensual-fondo-indexado','Aportaciones mensuales a un fondo indexado',inversion,
    'Proyecta el valor de tus aportaciones periódicas bajo una hipótesis de rentabilidad y un coste anual elegidos por ti.',
    'Aplica la tasa neta anual (1 + rendimiento bruto) × (1 − coste) − 1 y convierte a su equivalente mensual. El S&P 500 agrupa grandes empresas estadounidenses y MSCI World sigue empresas de mercados desarrollados. Un fondo intenta seguir su índice; el resultado del simulador depende exclusivamente de tus supuestos. Por ejemplo, aportar 50 más al mes durante 10 años son 6.000 más aportados; lo que lleguen a valer depende de la rentabilidad y del coste que supongas.',
    indice,[dinero('Aportación mensual',200),plazo('Años',15),tasa('Rendimiento bruto anual supuesto (%)',4,-95),tasa('Coste anual supuesto (%)',0.3,0,20)],
    (a,n,r,c)=>[['Capital proyectado',futuro(0,a,r/100-(1+r/100)*(c/100),n*12),'dinero'],['Total aportado',a*n*12,'dinero']])
];
