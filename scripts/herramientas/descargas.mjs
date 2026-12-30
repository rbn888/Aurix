// Org. 10 · Descargas de la Intervención 10: hojas de ejemplo del solapamiento y cierre anual de 12 meses.
// Se escriben con xlsx.mjs (sin macros, identificadores como TEXTO). Uso: node scripts/herramientas/descargas.mjs
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {libro} from './xlsx.mjs';

const destino = fileURLToPath(new URL('../../landing/herramientas/descargas/', import.meta.url));
const B = t => ({t, s: 1});

// ── Solapamiento: dos hojas con el ejemplo ficticio del encargo (45 %) y comprobación del total ──────────────────────
export const FONDO_A = [['ALFA', 40], ['BETA', 35], ['GAMMA', 25]];
export const FONDO_B = [['ALFA', 15], ['BETA', 30], ['DELTA', 55]];
function hojaFondo(nombre, filas, otra) {
  const n = filas.length, fin = n + 1;
  const cuerpo = filas.map(([id, peso], i) => {
    const r = i + 2;
    return [{t: id}, {v: peso, s: 2},
      {f: `IFERROR(VLOOKUP(A${r},'${otra}'!$A$2:$B$1000,2,FALSE),0)`, s: 2},
      {f: `MIN(B${r},C${r})`, s: 2}];
  });
  return {nombre, anchos: [22, 12, 16, 14, 34], filas: [
    [B('Identificador (ISIN o símbolo)'), B('Peso (%)'), B('Peso en el otro fondo (%)'), B('Coincide (%)'), B('Comprobación')],
    ...cuerpo,
    [B('Total'), {f: `SUM(B2:B${fin})`, s: 3}, null, {f: `SUM(D2:D${fin})`, s: 3}, {f: `IF(ROUND(B${fin + 1},4)=100,"Los pesos suman 100 %","Revisa: los pesos no suman 100 %")`}],
    [],
    ['Pega la composición completa del fondo, de la misma fecha que la del otro fondo. Sin filas «Otros» ni «Resto».'],
    ['«Coincide» es el menor de los dos pesos; su total es el solapamiento por peso. Datos ficticios.'],
  ]};
}

// ── Cierre anual: 12 meses encadenados (el saldo inicial de cada mes es el final del anterior) ─────────────────────
export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const EJEMPLO_CIERRE = {inicial: 8200, entradas: 400, retiradas: 100, final: 8620};
function hojaCierre() {
  const e = EJEMPLO_CIERRE;
  const filas = MESES.map((mes, i) => {
    const r = i + 2;
    const inicial = i === 0 ? {v: e.inicial, s: 2} : {f: `IF(E${r - 1}="","",E${r - 1})`, s: 2};
    const [ent, ret, fin] = i === 0 ? [{v: e.entradas, s: 2}, {v: e.retiradas, s: 2}, {v: e.final, s: 2}] : [null, null, null];
    return [mes, inicial, ent, ret, fin,
      {f: `IF(OR(B${r}="",E${r}=""),"",E${r}-B${r})`, s: 2},
      {f: `IF(OR(B${r}="",E${r}=""),"",C${r}-D${r})`, s: 2},
      {f: `IF(OR(B${r}="",E${r}=""),"",F${r}-G${r})`, s: 2}];
  });
  return {nombre: 'Cierre anual', anchos: [12, 15, 19, 19, 15, 17, 19, 24], filas: [
    [B('Mes'), B('Saldo inicial'), B('Entradas externas'), B('Retiradas externas'), B('Saldo final'), B('Cambio del saldo'), B('Flujo neto externo'), B('Variación sin flujos')],
    ...filas,
    [B('Año'), null, {f: 'SUM(C2:C13)', s: 3}, {f: 'SUM(D2:D13)', s: 3}, null, {f: 'SUM(F2:F13)', s: 3}, {f: 'SUM(G2:G13)', s: 3}, {f: 'SUM(H2:H13)', s: 3}],
    [],
    ['Escribe el saldo de las mismas cuentas al acabar cada mes. El saldo inicial se copia del mes anterior.'],
    ['Entradas y retiradas: solo dinero que entra o sale de tu patrimonio. Un traspaso entre tus propias cuentas no se anota.'],
    ['Variación sin flujos = cambio del saldo − flujo neto externo. Es una variación en dinero, no una rentabilidad porcentual.'],
  ]};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(destino + 'solapamiento-fondos-ejemplo.xlsx', libro([hojaFondo('Fondo A', FONDO_A, 'Fondo B'), hojaFondo('Fondo B', FONDO_B, 'Fondo A')]));
  writeFileSync(destino + 'cierre-mensual-cartera.xlsx', libro([hojaCierre()]));
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const csv = [['Mes', 'Saldo inicial', 'Entradas externas', 'Retiradas externas', 'Saldo final'].map(q).join(','),
    ...MESES.map((m, i) => [m, ...(i === 0 ? [EJEMPLO_CIERRE.inicial, EJEMPLO_CIERRE.entradas, EJEMPLO_CIERRE.retiradas, EJEMPLO_CIERRE.final] : ['', '', '', ''])].map(q).join(','))].join('\r\n') + '\r\n';
  writeFileSync(destino + 'cierre-mensual-cartera.csv', '﻿' + csv);
  console.log('Descargas de la Intervención 10 escritas.');
}

// ── Diario de decisiones de inversión (plantilla sin macros) ────────────────────────────────────────────────────────
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cab = ['Fecha', 'Decisión', 'Activo', 'Importe', 'Por qué', 'Qué espero', 'Qué me haría cambiar de opinión', 'Revisar el', 'Días hasta revisar', 'Qué pasó', 'Qué aprendí'];
  const ej = ['2026-12-28', 'Aportar', 'Fondo global (ejemplo)', 500, 'Acercarme al 60 % en acciones sin vender', 'Mantener el reparto a 5 años', 'Si necesito el dinero antes de 3 años', '2027-06-28'];
  const filas = [cab.map(B), [...ej.slice(0, 3).map(t => ({t})), {v: ej[3], s: 2}, ...ej.slice(4, 7).map(t => ({t})), {t: ej[7]}, {f: 'IF(H2="","",DATEVALUE(H2)-TODAY())'}, null, null]];
  for (let r = 3; r <= 101; r++) filas.push([null, null, null, null, null, null, null, null, {f: `IF(H${r}="","",DATEVALUE(H${r})-TODAY())`}, null, null]);
  filas.push([], ['Decisión: comprar, vender, aportar, retirar o mantener. Escribe las fechas como AAAA-MM-DD. Datos de la fila 2: ficticios.'],
    ['Al revisar, completa «Qué pasó» y «Qué aprendí» sin cambiar lo que escribiste el primer día.']);
  writeFileSync(destino + 'diario-decisiones-inversion.xlsx', libro([{nombre: 'Diario', anchos: [12, 12, 24, 12, 34, 28, 34, 12, 12, 28, 28], filas}]));
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  writeFileSync(destino + 'diario-decisiones-inversion.csv', '﻿' + [cab.filter(c => c !== 'Días hasta revisar').map(q).join(','), [...ej, '', ''].map(q).join(',')].join('\r\n') + '\r\n');
}

// ── A24 · Seguimiento de inversiones (posiciones, aportaciones y evolución). Las columnas A–F de «Posiciones» y el CSV
// tienen EXACTAMENTE la cabecera que lee el importador de Aurix (como ejemplo-importacion-aurix.csv): ISIN, Nombre,
// Cantidad, Precio de compra, Moneda, Fecha. Datos de ejemplo ficticios (los mismos ETF del ejemplo de importación).
export const POSICIONES_EJEMPLO = [
  ['IE00B4L5Y983', 'iShares Core MSCI World UCITS ETF', 12.5, 98.40, 'EUR', '2026-03-02', 104.20],
  ['IE00B5BMR087', 'iShares Core S&P 500 UCITS ETF', 3, 540.10, 'EUR', '2026-06-15', 562.30],
];
export const APORTACIONES_EJEMPLO = [['2026-03-02', 'Aportación', 1230, 'Compra del ETF MSCI World'], ['2026-06-15', 'Aportación', 1620.30, 'Compra del ETF S&P 500']];
export function hojasSeguimiento() {
  const N = 50, tot = N + 3;   // filas 2–51 para posiciones, total en la 53
  const pos = [];
  for (let i = 0; i < N; i++) {
    const r = i + 2, e = POSICIONES_EJEMPLO[i];
    pos.push([e ? {t: e[0]} : null, e ? {t: e[1]} : null, e ? {v: e[2], s: 2} : null, e ? {v: e[3], s: 2} : null, e ? {t: e[4]} : null, e ? {d: e[5], s: 4} : {s: 4}, e ? {v: e[6], s: 2} : null,
      {f: `IF(OR(C${r}="",D${r}=""),"",C${r}*D${r})`, s: 2},
      {f: `IF(OR(C${r}="",G${r}=""),"",C${r}*G${r})`, s: 2},
      {f: `IF(OR(H${r}="",I${r}=""),"",I${r}-H${r})`, s: 2},
      {f: `IF(OR(J${r}="",H${r}=0),"",J${r}/H${r}*100)`, s: 2},
      {f: `IF(OR(I${r}="",$I$${tot}=0),"",I${r}/$I$${tot}*100)`, s: 2}]);
  }
  const posiciones = {nombre: 'Posiciones', anchos: [16, 34, 11, 15, 9, 12, 14, 14, 14, 17, 15, 17], validaciones: [{rango: `F2:F${N + 1}`, fecha: true}], filas: [
    [B('ISIN'), B('Nombre'), B('Cantidad'), B('Precio de compra'), B('Moneda'), B('Fecha'), B('Precio actual'), B('Coste'), B('Valor actual'), B('Ganancia o pérdida'), B('% sobre el coste'), B('Peso en la cartera (%)')],
    ...pos, [],
    [B('Total'), null, null, null, null, null, null, {f: `SUM(H2:H${N + 1})`, s: 3}, {f: `SUM(I2:I${N + 1})`, s: 3}, {f: `SUM(J2:J${N + 1})`, s: 3}, {f: `IF(H${tot}=0,"",J${tot}/H${tot}*100)`, s: 3}, null],
    [],
    ['Escribe todas las posiciones en la misma moneda, o conviértelas antes: los totales suman importes y no convierten divisas.'],
    ['Precio actual: el último precio o valor liquidativo que consultes. La hoja no se actualiza sola.'],
    ['Para pasar tus posiciones a Aurix: guarda esta hoja como CSV y súbela en la app (Añadir → Añadir activo → «¿Tienes muchos? Impórtalos desde Excel o CSV»). Aurix lee las columnas ISIN, Nombre, Cantidad, Precio de compra, Moneda y Fecha.'],
    ['Datos de las filas 2 y 3: ficticios.'],
  ]};
  const NA = 100, apo = [];
  for (let i = 0; i < NA; i++) { const e = APORTACIONES_EJEMPLO[i]; apo.push(e ? [{d: e[0], s: 4}, {t: e[1]}, {v: e[2], s: 2}, {t: e[3]}] : [{s: 4}, null, {s: 2}, null]); }
  const aportaciones = {nombre: 'Aportaciones', anchos: [14, 16, 14, 40], validaciones: [{rango: `A2:A${NA + 1}`, fecha: true}, {rango: `B2:B${NA + 1}`, lista: ['Aportación', 'Retirada']}], filas: [
    [B('Fecha'), B('Tipo (elige en la lista)'), B('Importe'), B('Nota')], ...apo, [],
    [B('Aportado'), null, {f: `SUMIF(B2:B${NA + 1},"Aportación",C2:C${NA + 1})`, s: 3}],
    [B('Retirado'), null, {f: `SUMIF(B2:B${NA + 1},"Retirada",C2:C${NA + 1})`, s: 3}],
    [B('Neto aportado'), null, {f: `C${NA + 3}-C${NA + 4}`, s: 3}],
    [],
    ['Anota solo el dinero que entra o sale de tus inversiones desde fuera. Un traspaso entre tus propias cuentas no se anota.'],
    ['Escribe la fecha como 15/01/2027 y elige el tipo en la lista: así cuenta en el mes correcto de «Evolución».'],
  ]};
  // Meses como FECHA real (día 1, se ve mm/aaaa) y comparación por YEAR/MONTH: vale para fechas tecleadas (que Excel y
  // Numbers guardan como número), sin depender del idioma de la hoja (no se usa TEXT con «yyyy-mm»).
  const meses = Array.from({length: 12}, (_, i) => '2027-' + String(i + 1).padStart(2, '0') + '-01');
  const R = `Aportaciones!$A$2:$A$${NA + 1}`, T = `Aportaciones!$B$2:$B$${NA + 1}`, I = `Aportaciones!$C$2:$C$${NA + 1}`;
  const mes = r => `(YEAR(${R})=YEAR(A${r}))*(MONTH(${R})=MONTH(A${r}))`;
  const evo = meses.map((m, i) => {
    const r = i + 3;
    return [{d: m, s: 5}, null,
      {f: `SUMPRODUCT(${mes(r)}*(${T}="Aportación")*${I})-SUMPRODUCT(${mes(r)}*(${T}="Retirada")*${I})`, s: 2},
      {f: `IF(OR(B${r}="",B${r - 1}=""),"",B${r}-B${r - 1}-C${r})`, s: 2}];
  });
  const evolucion = {nombre: 'Evolución', anchos: [22, 22, 26, 28], filas: [
    [B('Mes'), B('Valor de la cartera al final del mes'), B('Aportaciones netas del mes'), B('Cambio sin contar aportaciones')],
    [{t: 'Valor inicial (31-12-2026)'}, null, null, null],
    ...evo, [],
    [B('Año'), null, {f: 'SUM(C3:C14)', s: 3}, {f: 'SUM(D3:D14)', s: 3}],
    [],
    ['Escribe el valor de la cartera al acabar cada mes (el de «Valor actual» de Posiciones, ese día). Las aportaciones netas salen de la hoja Aportaciones por el mes de su fecha.'],
    ['Cambio sin contar aportaciones = valor del mes − valor del mes anterior − aportaciones netas del mes. Es una variación en dinero, no una rentabilidad porcentual.'],
  ]};
  return [posiciones, aportaciones, evolucion];
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(destino + 'seguimiento-inversiones-excel.xlsx', libro(hojasSeguimiento()));
  const n = v => typeof v === 'number' ? String(v).replace('.', ',') : v;
  writeFileSync(destino + 'seguimiento-inversiones-excel.csv', '﻿' + ['ISIN;Nombre;Cantidad;Precio de compra;Moneda;Fecha', ...POSICIONES_EJEMPLO.map(e => e.slice(0, 6).map(n).join(';'))].join('\r\n') + '\r\n');
  console.log('Seguimiento de inversiones escrito.');
}
