'use strict';
// AURIX-IMPORT-CSV-XLSX-harness — v927 · importar desde Excel o CSV (founder 15-12, gratis).
// CONTRATO: columnas por SIGNIFICADO (es/en), «precio de cierre/actual» nunca es precio de compra, compras y
// ventas ⇒ lo que queda con su coste medio (por fecha), lo cerrado no entra, dividendos/comisiones fuera, coma o
// punto decimal por columna, fechas d/m/a o m/d/a por columna y serial de Excel; el alta es la MISMA que la
// manual (ts = ahora, execDate sólo se enseña, _ledgerTrade) y lo que ya tienes sale desmarcado.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { let i = app.indexOf('function ' + n + '('); if (i < 0) i = app.indexOf('async function ' + n + '('); if (i < 0) throw new Error('missing ' + n); if (app.slice(i - 6, i) === 'async ') i -= 6; return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const cx = { console, TextDecoder, Math, Number, String, JSON, Date, Map, Set };
vm.createContext(cx);
const consts = app.match(/const _IMP_MAX_BYTES = [^\n]+\n/)[0] + app.match(/const _IMP_MKT_WORDS = [^\n]+\n/)[0];
vm.runInContext(consts + `
  function _aurixIsIsin(s) { return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(String(s || '').toUpperCase().trim()); }
  function _aurixValidExecDate(v) { return /^\\d{4}-\\d{2}-\\d{2}$/.test(v) && v <= '2026-12-31' ? v : null; }
  var baseCurrency = 'EUR', FX = { USD: 0.9, EUR: 1 }, LIVE = true;
  function _aurixFxLiveBetween(a, b) { return a === b || LIVE; }
  function toBase(v, c) { return v * FX[c]; }
` + ['_impNorm', '_impAcctNorm', '_impDecodeText', '_impParseCsv', '_impFieldOf', '_impFindHeader', '_impDecimalFor', '_impAmbiguousCol', '_impNum', '_impDateAmbiguous', '_impDateOrder', '_impDate', '_impSide', '_impBuildPositions', '_impPriceToNative'].map(fnSrc).join('\n'), cx);
const csv = txt => vm.runInContext(`_impBuildPositions(_impParseCsv(${JSON.stringify(txt)}))`, cx);
console.log('AURIX-IMPORT-CSV-XLSX\n');

const degiro = [
  'Fecha,Hora,Producto,ISIN,Bolsa de,Centro de ejecución,Número,Precio,,Valor local,,Valor,,Tipo de cambio,Costes de transacción,,Total,,ID Orden',
  '15-09-2025,10:01,APPLE INC,US0378331005,NDQ,XNAS,-3,"220,00",USD,"660,00",USD,"590,00",EUR,"1,1",,EUR,"589,00",EUR,o3',
  '02-06-2025,10:01,APPLE INC,US0378331005,NDQ,XNAS,5,"190,00",USD,"-950,00",USD,"-835,00",EUR,"1,1",,EUR,"-836,00",EUR,o2',
  '10-03-2025,15:31,APPLE INC,US0378331005,NDQ,XNAS,10,"170,50",USD,"-1705,00",USD,"-1580,12",EUR,"1,1",,EUR,"-1581,12",EUR,o1',
  '06-08-2025,09:10,TESLA INC,US88160R1014,NDQ,XNAS,-4,"300,00",USD,"1200,00",USD,"1050,00",EUR,"1,1",,EUR,"1049,00",EUR,o6',
  '05-04-2025,09:10,TESLA INC,US88160R1014,NDQ,XNAS,4,"250,00",USD,"-1000,00",USD,"-900,00",EUR,"1,1",,EUR,"-901,00",EUR,o5'].join('\n');
let r = csv(degiro);
const aapl = r.items.find(x => x.isin === 'US0378331005');
ok('1 · Degiro: ventas en NEGATIVO, orden inverso, coma decimal ⇒ 12 acciones a 177 (coste medio)', aapl && aapl.qty === 12 && Math.abs(aapl.price - 177) < 1e-9, JSON.stringify(aapl));
ok('2 · moneda de la columna SIN nombre tras el precio (USD) y fecha de la primera compra', aapl && aapl.ccy === 'USD' && aapl.date === '2025-03-10' && aapl.ops === 3);
ok('3 · posición cerrada (todo vendido) no entra y se cuenta', r.closed === 1 && !r.items.some(x => x.isin === 'US88160R1014'));

r = csv('Symbol,Description,Quantity,Cost Price,Close Price,Currency\nAAPL,APPLE INC,5,150.25,230.10,USD\nVOO,VANGUARD,3,"1,400.50",560.00,USD');
ok('4 · «Close Price» NO es precio de compra; se usa «Cost Price» (punto decimal y miles con coma)', r.items[0].price === 150.25 && r.items[1].price === 1400.5, JSON.stringify(r.items.map(x => x.price)));
ok('5 · sin compras/ventas: cada fila es una posición, sin fecha', r.items.length === 2 && r.items[0].qty === 5 && r.items[0].date === null);

r = csv('Nombre;Ticker;Cantidad;Precio de cierre;Moneda\nBitcoin;BTC;0,15;45000;EUR');
ok('6 · sólo «precio de cierre» ⇒ sin precio de compra (se usará el del momento), nunca el de cierre', r.items[0].price === null && r.items[0].qty === 0.15);

r = csv('Fecha;Tipo;Activo;Cantidad;Precio;Moneda\n01/02/2025;Compra;ETH;2;2000;EUR\n03/02/2025;Dividendo;ETH;1;0;EUR\n04/02/2025;Compra;ETH;2;3000;EUR\n05/02/2025;Venta;ETH;1;3500;EUR');
const eth = r.items[0];
ok('7 · «Dividendo» no es compra ni venta: fuera; compras y venta ⇒ 3 a 2.500 (coste medio)', eth.qty === 3 && Math.abs(eth.price - 2500) < 1e-9 && eth.ops === 3, JSON.stringify(eth));

r = csv('Date,Symbol,Quantity,Price\n12/25/2024,MSFT,1,400\n01/02/2025,MSFT,1,420');
ok('8 · fechas m/d/a reconocidas por columna (12/25 ⇒ diciembre)', r.items[0].date === '2024-12-25', r.items[0].date);
ok('9 · serial de Excel ⇒ fecha (45689 = 2025-02-01)', vm.runInContext(`_impDate('45689', 'dmy', true)`, cx) === '2025-02-01');
r = csv('Fecha;Activo;Cantidad;Precio;Moneda\n01/02/2025;X;1;10;USD\n02/02/2025;X;1;10;EUR');
// A16 · sin ISIN, el mismo símbolo en dos monedas son DOS candidatos (otro mercado u otra clase posible), cada uno con
// su precio y su moneda, desmarcados: nunca un precio medio que mezcle monedas ni una consolidación automática.
ok('10 · el mismo símbolo sin ISIN en DOS monedas ⇒ dos candidatos separados, sin mezclar monedas', r.items.length === 2 && r.items.every(x => x.ambId && x.price === 10 && x.qty === 1) && r.items[0].ccy !== r.items[1].ccy, JSON.stringify(r.items));
ok('11 · sin columnas de activo y cantidad ⇒ error explicable', csv('a;b\n1;2').error === 'columns');
ok('12 · precio en otra moneda: UNA conversión con tipo real (100 USD → 90 EUR)', Math.abs(vm.runInContext(`_impPriceToNative(100, 'USD', 'EUR').v`, cx) - 90) < 1e-9);
vm.runInContext('LIVE = false', cx);
ok('13 · sin tipo REAL: no se convierte (fxPending), nunca un tipo aproximado', vm.runInContext(`JSON.stringify(_impPriceToNative(100, 'USD', 'EUR'))`, cx) === '{"v":null,"fxPending":true}');
vm.runInContext('LIVE = true', cx);
ok('14 · Windows-1252 (Excel en español) se decodifica: «Número»', vm.runInContext(`_impDecodeText(new Uint8Array([78,250,109,101,114,111]).buffer)`, cx) === 'Número');

// ── Revisión financiera v927 ──
ok('R1 · notación científica de Excel: «5E-5» es 0,00005, no 55', vm.runInContext(`_impNum('5E-5', '.')`, cx) === 0.00005 && vm.runInContext(`_impNum('1.2345E-4', '.')`, cx) === 0.00012345);
r = csv('Fecha;Tipo;Activo;Cantidad;Precio\n01/02/2025;Venta;AAPL;50;200\n01/03/2025;Compra;AAPL;10;170');
ok('R3 · historial parcial (vende más de lo comprado) ⇒ incompleto, nunca una cantidad adivinada', r.items[0].incomplete === true, JSON.stringify(r.items[0]));
r = csv('Fecha;Tipo;Activo;Cantidad;Precio\n01/02/2025;Compra;NVDA;1;900\n01/03/2025;STOCK SPLIT;NVDA;9;0');
ok('R4 · un split (u otro movimiento de cantidad) ⇒ incompleto, no se descarta en silencio', r.items[0].incomplete === true, JSON.stringify(r.items[0]));
r = csv('Activo;Cantidad;Precio\nETH;1.250;2000\nSOL;2.500;150');
ok('R5 · «1.250» con «;» y sin pistas ⇒ cantidad ambigua, se pide revisar', r.items.every(x => x.ambQty === true), JSON.stringify(r.items));
r = csv('Activo;Cantidad;Precio\nETH;1,25;2000\nSOL;2.500;150');
ok('R5b · con una pista en la columna (coma decimal) ya no es ambigua', r.items.every(x => !x.ambQty));
r = csv('Fecha;Tipo;Activo;Cantidad;Precio\n01/02/2025;Compra;X;10;100\n;Venta;X;10;120\n01/04/2025;Compra;X;5;200');
ok('R7 · con una fecha vacía se respeta el orden del archivo: tras el cierre el coste se reinicia (5 a 200)', r.items[0].qty === 5 && Math.abs(r.items[0].price - 200) < 1e-9, JSON.stringify(r.items[0]));
const commit = fnSrc('_impCommit'), resolve = fnSrc('_impResolveAll');
ok('15 · el alta es la MANUAL: ts = ahora, fecha del archivo sólo como execDate, _ledgerTrade y autoseguir',
  /const ts = t0 \+ i;/.test(commit) && /tx\.execDate = it\.date/.test(commit) && /_ledgerTrade\(na, 'buy', qty, buyPx, ts\)/.test(commit) && /_ledgerTrade\(existing, 'buy', qty, buyPx, ts\)/.test(commit) && /_aurixWlAutoFollow\(na\)/.test(commit));
ok('16 · con la cartera sin cargar no se añade nada', /_aurixPersistenceReady\(\)\) \{ try \{ _aurixShowToast\(t\('imp_busy'\)/.test(commit));
ok('17 · sin tipo de cambio real al confirmar ⇒ espera; nunca guarda el precio de hoy como de compra', /if \(waitFx\) \{/.test(commit));
ok('18 · lo que ya tienes y los precios sospechosos (×20) salen DESMARCADOS', /it\.on = !it\.owned && !it\.warnPx/.test(resolve) && /_aurixSameAssetIdentity\(a, sel\)/.test(resolve));
ok('19 · oro físico, liquidez e inmuebles no se importan (se añaden a mano)', /cls === 'metal' \|\| cls === 'cash' \|\| cls === 'real_estate'\) \{ it\.status = 'unsupported'/.test(resolve));
ok('R2 · cierre de moneda del alta manual: sin par ⇒ no se importa; sin tipo aún ⇒ se espera al confirmar',
  /it\.status = 'ccy'/.test(resolve) && /_aurixFxRate\(qc\)\) > 0\)\) waitFx = true/.test(commit));
ok('R6 · el aviso de precio ×20 se recalcula tras convertir en el commit y vuelve a la revisión', /x\.warnPx = true; x\.on = false; newWarn = true;/.test(commit) && /if \(newWarn\)/.test(commit));
ok('R8 · incompleto, ambiguo o ya en cartera ⇒ desmarcado por defecto', /it\.on = !it\.owned && !it\.warnPx && !it\.incomplete && !it\.ambQty/.test(resolve));
ok('20 · el archivo no sale del dispositivo: la importación no hace fetch propio', !/fetch\(/.test(fnSrc('_impReadFile') + fnSrc('_impParseXlsx') + fnSrc('_impBuildPositions')));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
