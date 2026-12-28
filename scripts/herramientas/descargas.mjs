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
