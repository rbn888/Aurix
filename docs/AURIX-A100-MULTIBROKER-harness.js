'use strict';
// AURIX-A100-MULTIBROKER-harness — A100-01 §7 · la plantilla «Control multibróker» sigue el contrato REAL del importador.
// Lee los CSV publicados en landing/herramientas/descargas y los pasa por las MISMAS funciones de app.js que usa la app
// (_impParseCsv → _impBuildPositions). Si el importador cambia de nombres de columna o de formato, esto falla antes de
// que la página pública prometa algo que la app ya no lee.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const dl = f => fs.readFileSync(path.join(root, 'landing', 'herramientas', 'descargas', f), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const cx = { console, TextDecoder, Math, Number, String, JSON, Date, Map, Set };
vm.createContext(cx);
const consts = app.match(/const _IMP_MAX_BYTES = [^\n]+\n/)[0] + app.match(/const _IMP_MKT_WORDS = [^\n]+\n/)[0];
vm.runInContext(consts + `
  function _aurixIsIsin(s) { return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(String(s || '').toUpperCase().trim()); }
  function _aurixValidExecDate(v) { return /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? v : null; }
` + ['_impNorm', '_impAcctNorm', '_impParseCsv', '_impFieldOf', '_impFindHeader', '_impDecimalFor', '_impAmbiguousCol', '_impNum', '_impDateAmbiguous', '_impDateOrder', '_impDate', '_impSide', '_impBuildPositions'].map(fnSrc).join('\n'), cx);
const csv = txt => vm.runInContext(`_impBuildPositions(_impParseCsv(${JSON.stringify(txt.replace(/^﻿/, ''))}))`, cx);
const field = h => vm.runInContext(`_impFieldOf(${JSON.stringify(h)})`, cx);
console.log('AURIX-A100-MULTIBROKER\n');

const pos = dl('control-multibroker-broker-a.csv');
const hdr = pos.replace(/^﻿/, '').split(/\r?\n/)[0].split(';');
// A100-02 · la columna Cuenta ya la lee el importador: un archivo con varias cuentas avisa en vez de sumarlas.
ok('1 · la cabecera del CSV es la que lee el importador (Cuenta = cuenta de la fila)',
  JSON.stringify(hdr.map(field)) === JSON.stringify(['acct', 'name', 'isin', 'ticker', 'qty', 'price', 'ccy', 'date']), JSON.stringify(hdr.map(field)));
let r = csv(pos);
const world = r.items && r.items.find(x => x.isin === 'IE00B4L5Y983');
// UN CSV POR CUENTA: el mismo fondo en Bróker A (12,5) y Bróker C (5,25) NO se funde (Fiabilidad, A100).
const worldC = (csv(dl('control-multibroker-broker-c.csv')).items || []).find(x => x.isin === 'IE00B4L5Y983');
ok('2 · un CSV por cuenta: el mismo fondo queda 12,5 en Bróker A y 5,25 en Bróker C (fracción con coma, fecha ISO)',
  world && world.qty === 12.5 && world.price === 98.4 && world.date === '2026-03-02' && worldC && worldC.qty === 5.25, JSON.stringify([world, worldC]));
ok('2b · no queda ningún CSV de ejemplo con varias cuentas', !fs.existsSync(path.join(root, 'landing', 'herramientas', 'descargas', 'control-multibroker-posiciones.csv')));
// v970 · VARIAS CUENTAS EN UN ARCHIVO: se avisa (multiacct) y se importa UNA cada vez, sin fundir el mismo fondo.
const both = pos.replace(/^\ufeff/, '').trimEnd() + '\r\n' + dl('control-multibroker-broker-c.csv').replace(/^\ufeff/, '').split(/\r?\n/).slice(1).join('\r\n');
const multi = csv(both);
ok('2c · un archivo con dos cuentas ⇒ aviso con las dos, sin importar nada aún', multi.error === 'multiacct' && multi.accounts.length === 2, JSON.stringify(multi));
const onlyA = vm.runInContext(`(function(){ var p=_impParseCsv(${JSON.stringify(both)}); p.onlyAcct=_impAcctNorm('Bróker A'); return _impBuildPositions(p); })()`, cx);
const wA = (onlyA.items || []).find(x => x.isin === 'IE00B4L5Y983');
ok('2d · eligiendo «Bróker A» entra solo lo suyo (MSCI World 12,5, no 17,75)', wA && wA.qty === 12.5 && onlyA.items.length === 2, JSON.stringify(onlyA.items && onlyA.items.map(x => [x.isin, x.qty])));
r = csv(dl('control-multibroker-broker-b.csv'));
const aapl = r.items && r.items.find(x => x.isin === 'US0378331005');
ok('3 · posiciones: una fila en USD conserva su moneda y su precio', aapl && aapl.ccy === 'USD' && aapl.price === 190.25 && aapl.qty === 4, JSON.stringify(aapl));
ok('4 · posiciones: ninguna fila del ejemplo se descarta', r.skipped && !r.skipped.bad.length && !r.skipped.zero.length && !r.skipped.other, JSON.stringify(r.skipped));

r = csv(dl('control-multibroker-operaciones.csv'));
const ap2 = r.items && r.items.find(x => x.isin === 'US0378331005');
ok('5 · operaciones: compra 5 y venta 1 ⇒ quedan 4 al precio medio de compra (la comisión no se importa)',
  ap2 && ap2.qty === 4 && Math.abs(ap2.price - 190.25) < 1e-9 && !ap2.incomplete, JSON.stringify(ap2));
ok('6 · versión vacía: el importador dice «sin posiciones», no inventa nada', csv(dl('control-multibroker-vacia.csv')).error === 'empty');
// Fórmulas del Excel (el zip no comprime: el XML se lee tal cual).
const xl = fs.readFileSync(path.join(root, 'landing', 'herramientas', 'descargas', 'control-multibroker.xlsx'), 'latin1');
ok('8 · tipo de cambio en blanco ⇒ "" (no 0 €) y el aviso lo dice', /IF\(VLOOKUP\(G2,Resumen!\$A\$17:\$B\$26,2,FALSE\)&gt;0,/.test(xl) && xl.includes('Falta el tipo de cambio de'));
ok('9 · el total es la suma de las cuentas de la lista y las que faltan se cuentan', xl.includes('<f>SUM(B2:B9)</f>') && xl.includes('Cuentas sin incluir'));
ok('10 · la hoja 1 explica cómo importa Aurix varias cuentas y «Falta la moneda» existe', xl.includes('Aurix te deja elegir una cada vez') && xl.includes('Falta la moneda'));
ok('11 · la cabecera del Excel es exactamente «Cuenta» (la que reconoce el importador)', /<t xml:space="preserve">Cuenta<\/t>/.test(xl) && !xl.includes('Cuenta (bróker o banco)'));
ok('7 · el Excel de ejemplo y el vacío existen', ['control-multibroker.xlsx', 'control-multibroker-vacia.xlsx']
  .every(f => fs.statSync(path.join(root, 'landing', 'herramientas', 'descargas', f)).size > 1000));

console.log(`\n${fail ? 'FAIL' : 'PASS'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
