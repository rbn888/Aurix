// A100-01 §7 · Plantilla gratuita «Control multibróker» (Excel sin macros + CSV), con ejemplo ficticio y versión vacía.
// Sigue el CONTRATO REAL del importador de Aurix (app.js · _impFieldOf / _impBuildPositions), no uno supuesto:
//   · reconoce por NOMBRE las columnas Nombre, ISIN, Ticker, Cantidad, Precio de compra (o Precio), Moneda, Fecha y Tipo
//     (Compra / Venta); «Coste total» se lee como importe total si falta el precio. El resto de columnas se ignora.
//   · desde v970 la columna «Cuenta» SÍ se lee: con varias cuentas en el mismo archivo, Aurix lo avisa y deja importar
//     UNA cada vez (se vuelve a subir el archivo y se elige la siguiente), sin sumar en silencio el mismo fondo de dos
//     brókeres. Por eso la cabecera es exactamente «Cuenta» (antes «Cuenta (bróker o banco)», que no se reconoce).
//   · comisiones, dividendos y traspasos no se importan como tales (una fila de traspaso deja el grupo «incompleto»).
//   · decimales con coma o punto (se decide por columna), fechas AAAA-MM-DD, dd/mm/aaaa o fecha real de Excel.
// Los totales nunca suman monedas distintas sin convertir: la hoja pide el tipo de cambio y, si falta, lo dice.
// Uso: node scripts/herramientas/multibroker.mjs
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {libro} from './xlsx.mjs';

const destino = fileURLToPath(new URL('../../landing/herramientas/descargas/', import.meta.url));
const B = t => ({t, s: 1});
const N = 100;                 // filas de posiciones y de operaciones
const MONEDAS = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'SEK', 'DKK', 'NOK'];

// Ejemplo FICTICIO: tres cuentas, dos monedas, cantidades fraccionadas y el mismo fondo en dos cuentas.
export const POSICIONES_MB = [
  ['Bróker A', 'iShares Core MSCI World UCITS ETF', 'IE00B4L5Y983', '', 12.5, 98.40, 'EUR', '2026-03-02', 104.20],
  ['Bróker A', 'iShares Core S&P 500 UCITS ETF', 'IE00B5BMR087', '', 3, 540.10, 'EUR', '2026-06-15', 562.30],
  ['Bróker B', 'Apple Inc.', 'US0378331005', 'AAPL', 4, 190.25, 'USD', '2026-02-10', 201.80],
  ['Bróker B', 'Vanguard FTSE All-World UCITS ETF', 'IE00BK5BQT80', '', 20, 118.60, 'EUR', '2026-05-20', 121.40],
  ['Bróker C', 'iShares Core MSCI World UCITS ETF', 'IE00B4L5Y983', '', 5.25, 101.10, 'EUR', '2026-09-01', 104.20],
];
export const OPERACIONES_MB = [
  ['Bróker B', '2026-02-10', 'Compra', 'Apple Inc.', 'US0378331005', 'AAPL', 5, 190.25, 'USD', 1.00],
  ['Bróker B', '2026-08-04', 'Venta', 'Apple Inc.', 'US0378331005', 'AAPL', 1, 214.70, 'USD', 1.00],
  ['Bróker B', '2026-05-20', 'Compra', 'Vanguard FTSE All-World UCITS ETF', 'IE00BK5BQT80', '', 20, 118.60, 'EUR', 2.00],
];
export const CUENTAS_MB = ['Bróker A', 'Bróker B', 'Bróker C'];
export const CAMBIOS_MB = [['EUR', 1], ['USD', 0.92]];   // «1 unidad = X EUR». El de USD es de EJEMPLO.

const HDR_POS = ['Cuenta', 'Nombre', 'ISIN', 'Ticker', 'Cantidad', 'Precio de compra', 'Moneda', 'Fecha de compra',
  'Precio actual', 'Coste total', 'Valor actual', 'Ganancia o pérdida', '% sobre el coste', 'Valor actual en EUR', 'Aviso'];
const HDR_OPS = ['Cuenta', 'Fecha', 'Tipo (elige en la lista)', 'Nombre', 'ISIN', 'Ticker', 'Cantidad', 'Precio', 'Moneda', 'Comisión', 'Nota'];

// Rango de tipos de cambio en «Resumen» (A17:B26): moneda y cuántos EUR vale 1 unidad.
const FX = 'Resumen!$A$17:$B$26';

function hojaPosiciones(conEjemplo) {
  // Q1 · cuántas cuentas distintas hay. Con más de una, explica cómo las importa Aurix: una cada vez (el importador
  // no lee la columna Cuenta y fundiría el mismo fondo de dos brókeres). Va en la fila de títulos, columna Q: el
  // importador ignora un título que no reconoce, así que no se lee como una fila de datos.
  const cuentas = `SUMPRODUCT(($A$2:$A$${N + 1}<>"")/COUNTIF($A$2:$A$${N + 1},$A$2:$A$${N + 1}&""))`;
  const filas = [[...HDR_POS.map(B), null,
    {f: `IF(${cuentas}>1,"Este archivo tiene "&ROUND(${cuentas},0)&" cuentas: al importarlo, Aurix te deja elegir una cada vez","")`, s: 1}]];
  for (let i = 0; i < N; i++) {
    const r = i + 2, e = conEjemplo ? POSICIONES_MB[i] : null;
    filas.push([
      e ? {t: e[0]} : null, e ? {t: e[1]} : null, e ? {t: e[2]} : null, e && e[3] ? {t: e[3]} : null,
      e ? {v: e[4], s: 2} : {s: 2}, e ? {v: e[5], s: 2} : {s: 2}, e ? {t: e[6]} : null, e ? {d: e[7], s: 4} : {s: 4}, e ? {v: e[8], s: 2} : {s: 2},
      {f: `IF(OR(E${r}="",F${r}=""),"",E${r}*F${r})`, s: 2},
      {f: `IF(OR(E${r}="",I${r}=""),"",E${r}*I${r})`, s: 2},
      {f: `IF(OR(J${r}="",K${r}=""),"",K${r}-J${r})`, s: 2},
      {f: `IF(OR(L${r}="",J${r}=0),"",L${r}/J${r}*100)`, s: 2},
      // Un tipo de cambio EN BLANCO no es 0: VLOOKUP devolvería 0 y la fila contaría 0 € sin avisar (Fiabilidad, A100).
      {f: `IF(K${r}="","",IFERROR(IF(VLOOKUP(G${r},${FX},2,FALSE)>0,K${r}*VLOOKUP(G${r},${FX},2,FALSE),""),""))`, s: 2},
      // Repetido por ISIN o, sin ISIN, por ticker, dentro de la MISMA cuenta.
      {f: `IF(OR(AND(C${r}<>"",COUNTIFS($A$2:$A$${N + 1},A${r},$C$2:$C$${N + 1},C${r})>1),AND(C${r}="",D${r}<>"",COUNTIFS($A$2:$A$${N + 1},A${r},$D$2:$D$${N + 1},D${r})>1)),"Repetido en esta cuenta",` +
          `IF(AND(OR(B${r}<>"",C${r}<>"",D${r}<>""),E${r}=""),"Falta la cantidad",` +
          `IF(AND(K${r}<>"",G${r}=""),"Falta la moneda",` +
          `IF(AND(K${r}<>"",N${r}=""),"Falta el tipo de cambio de "&G${r},""))))`},
    ]);
  }
  // Sin notas al pie: Aurix lee esta hoja tal cual (es la PRIMERA del libro) y una nota se leería como una fila.
  return {nombre: 'Posiciones', anchos: [22, 34, 15, 9, 11, 15, 9, 14, 13, 13, 13, 17, 15, 18, 30, 3, 70],
    validaciones: [{rango: `H2:H${N + 1}`, fecha: true}], filas};
}

function hojaOperaciones(conEjemplo) {
  const filas = [HDR_OPS.map(B)];
  for (let i = 0; i < N; i++) {
    const e = conEjemplo ? OPERACIONES_MB[i] : null;
    filas.push(e
      ? [{t: e[0]}, {d: e[1], s: 4}, {t: e[2]}, {t: e[3]}, {t: e[4]}, e[5] ? {t: e[5]} : null, {v: e[6], s: 2}, {v: e[7], s: 2}, {t: e[8]}, {v: e[9], s: 2}, null]
      : [null, {s: 4}, null, null, null, null, {s: 2}, {s: 2}, null, {s: 2}, null]);
  }
  return {nombre: 'Operaciones', anchos: [22, 13, 20, 34, 15, 9, 11, 12, 9, 11, 30],
    validaciones: [{rango: `B2:B${N + 1}`, fecha: true}, {rango: `C2:C${N + 1}`, lista: ['Compra', 'Venta']}], filas};
}

function hojaResumen(conEjemplo) {
  const P = c => `Posiciones!$${c}$2:$${c}$${N + 1}`;
  const filas = [[B('Cuenta'), B('Valor en EUR'), B('Peso (%)'), B('Reparto')]];
  for (let i = 0; i < 8; i++) {   // filas 2–9
    const r = i + 2, c = conEjemplo ? CUENTAS_MB[i] : null;
    filas.push([c ? {t: c} : null,
      {f: `IF(A${r}="","",SUMIF(${P('A')},A${r},${P('N')}))`, s: 2},
      {f: `IF(OR(B${r}="",$B$11=0),"",B${r}/$B$11*100)`, s: 2},
      {f: `IF(C${r}="","",REPT("■",ROUND(C${r}/5,0)))`}]);
  }
  filas.push([]);
  // El total es el de las cuentas de la lista (así los pesos suman 100 %); las que falten se cuentan en la fila 12.
  filas.push([B('Total en EUR'), {f: 'SUM(B2:B9)', s: 3}]);   // fila 11
  filas.push([B('Cuentas sin incluir'), {f: `ROUND(SUMPRODUCT((${P('A')}<>"")*(COUNTIF($A$2:$A$9,${P('A')})=0)/COUNTIF(${P('A')},${P('A')}&"")),0)`},
    {t: 'cuentas de Posiciones que no están en esta lista (no cuentan en el total)'}]);   // fila 12
  filas.push([B('Pendiente'), {f: `COUNTIF(Posiciones!$O$2:$O$${N + 1},"?*")`}, {t: 'avisos en Posiciones (repetidos, o cantidad, moneda o tipo de cambio que faltan)'}]);   // fila 13
  filas.push([]);
  filas.push([B('Tipos de cambio'), null, {t: 'Escribe cuántos euros vale 1 unidad de cada moneda. Consulta el de hoy.'}]);   // fila 15
  filas.push([B('Moneda'), B('1 unidad = … EUR'), B('Valor en su moneda'), B('Valor en EUR')]);   // fila 16
  for (let i = 0; i < 10; i++) {   // filas 17–26 (rango FX)
    const r = i + 17, m = MONEDAS[i], fx = conEjemplo ? CAMBIOS_MB.find(x => x[0] === m) : (m === 'EUR' ? ['EUR', 1] : null);
    filas.push([{t: m}, fx ? {v: fx[1], s: 2} : {s: 2},
      {f: `IF(SUMIF(${P('G')},A${r},${P('K')})=0,"",SUMIF(${P('G')},A${r},${P('K')}))`, s: 2},
      {f: `IF(OR(C${r}="",B${r}=""),"",C${r}*B${r})`, s: 2}]);
  }
  filas.push([]);
  filas.push(['Escribe en la columna A los nombres de tus cuentas, tal y como aparecen en Posiciones.']);
  filas.push([B('Para pasarlo a Aurix: sube el archivo entero. Si tiene varias cuentas, Aurix te lo dice y importas una cada vez.')]);
  filas.push(['Los importes de monedas distintas solo se suman después de pasarlos a euros con el tipo de cambio que escribas. Si falta, esa fila no cuenta y Posiciones lo avisa.']);
  if (conEjemplo) filas.push(['El tipo de cambio de USD (0,92) es de ejemplo: pon el de hoy. Las instrucciones están en la última hoja.']);
  else filas.push(['Las instrucciones están en la última hoja.']);
  return {nombre: 'Resumen', anchos: [22, 18, 20, 22], filas};
}

function hojaInstrucciones(conEjemplo) {
  const L = t => [{t}];
  return {nombre: 'Instrucciones', anchos: [110], filas: [
    [B('Control multibróker · plantilla gratuita de Aurix')],
    L('Para ver en un solo sitio lo que tienes en cada bróker o banco. Sin macros y sin registro.'),
    [],
    [B('1. Posiciones')],
    L('Una fila por activo y cuenta: cuenta, nombre, ISIN (o ticker), cantidad, precio de compra, moneda y fecha de compra.'),
    L('Añade el precio actual para ver el valor y la ganancia. Los números pueden llevar decimales (12,5 participaciones).'),
    L('Si tienes el mismo fondo en dos cuentas, escribe una fila por cuenta. Coste, valor y ganancia salen en la moneda de cada fila.'),
    L('Precio actual: el último precio o valor liquidativo que consultes. La hoja no se actualiza sola.'),
    L('Fechas como 15/03/2026. Si guardas un CSV a mano, escríbelas como 2026-03-15: así no se confunden día y mes.'),
    [],
    [B('2. Resumen')],
    L('Escribe los nombres de tus cuentas y el tipo de cambio de cada moneda. Verás el valor de cada cuenta en euros y su peso.'),
    L('La columna «Aviso» de Posiciones te dice si una fila está repetida en la misma cuenta o si falta un dato.'),
    [],
    [B('3. Operaciones (opcional)')],
    L('Si prefieres llevar cada compra y venta, anótalas en Operaciones: Aurix calcula lo que te queda y tu precio medio.'),
    L('De una misma cuenta importa Posiciones u Operaciones, no las dos: si no, esas compras contarían dos veces.'),
    L('La comisión y la nota son para ti: Aurix no las importa.'),
    [],
    [B('4. Pasarlo a Aurix')],
    L('En Aurix: Añadir → Añadir activo → «¿Tienes muchos? Impórtalos desde Excel o CSV», y sube este mismo Excel: Aurix lee la primera hoja (Posiciones).'),
    [B('Con varias cuentas, Aurix lee la columna Cuenta, te avisa y eliges cuál importar. Después vuelves a subir el archivo y eliges la siguiente.')],
    L('Así el mismo fondo en dos brókeres queda en su cuenta y no se suma. Si prefieres, también puedes subir un CSV por cuenta.'),
    L('Aurix lee Nombre, ISIN, Ticker, Cantidad, Precio de compra, Moneda y Fecha (y Tipo en Operaciones). El resto de columnas se ignora.'),
    L('Antes de añadir nada, Aurix te enseña lo que ha reconocido para que lo revises. El archivo se lee en tu dispositivo.'),
    [],
    [B('Lo que esta plantilla no hace')],
    L('No se actualiza sola, no convierte monedas por su cuenta y no calcula impuestos. Aurix no importa comisiones, dividendos ni traspasos.'),
  ].concat(conEjemplo ? [[], L('Los datos de ejemplo (cuentas, posiciones, operaciones y el tipo de cambio de USD) son ficticios.')] : [])};
}

const q = v => (typeof v === 'number' ? String(v).replace('.', ',') : String(v));
const csv = filas => '﻿' + filas.map(f => f.map(v => {
  const s = q(v);
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}).join(';')).join('\r\n') + '\r\n';
export const CSV_POS_HDR = ['Cuenta', 'Nombre', 'ISIN', 'Ticker', 'Cantidad', 'Precio de compra', 'Moneda', 'Fecha de compra'];
export const CSV_OPS_HDR = ['Cuenta', 'Fecha', 'Tipo', 'Nombre', 'ISIN', 'Ticker', 'Cantidad', 'Precio', 'Moneda', 'Comisión'];

export function escribirMultibroker(dir = destino) {
  writeFileSync(dir + 'control-multibroker.xlsx', libro([hojaPosiciones(true), hojaResumen(true), hojaOperaciones(true), hojaInstrucciones(true)]));
  writeFileSync(dir + 'control-multibroker-vacia.xlsx', libro([hojaPosiciones(false), hojaResumen(false), hojaOperaciones(false), hojaInstrucciones(false)]));
  // UN CSV POR CUENTA, como pide el importador: el ejemplo enseña la regla, no lo contrario (Fiabilidad, A100).
  CUENTAS_MB.forEach(c => writeFileSync(dir + 'control-multibroker-' + c.toLowerCase().replace(/ó/g, 'o').replace(/\s+/g, '-') + '.csv',
    csv([CSV_POS_HDR, ...POSICIONES_MB.filter(e => e[0] === c).map(e => e.slice(0, 8))])));
  writeFileSync(dir + 'control-multibroker-operaciones.csv', csv([CSV_OPS_HDR, ...OPERACIONES_MB]));
  writeFileSync(dir + 'control-multibroker-vacia.csv', csv([CSV_POS_HDR]));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  escribirMultibroker();
  console.log('Control multibróker escrito.');
}
