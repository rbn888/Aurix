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
` + ['_impNorm', '_impParseCsv', '_impFieldOf', '_impFindHeader', '_impDecimalFor', '_impAmbiguousCol', '_impNum', '_impDateOrder', '_impDate', '_impSide', '_impBuildPositions'].map(fnSrc).join('\n'), cx);
const csv = txt => vm.runInContext(`_impBuildPositions(_impParseCsv(${JSON.stringify(txt.replace(/^﻿/, ''))}))`, cx);
const field = h => vm.runInContext(`_impFieldOf(${JSON.stringify(h)})`, cx);
console.log('AURIX-A100-MULTIBROKER\n');

const pos = dl('control-multibroker-posiciones.csv');
const hdr = pos.replace(/^﻿/, '').split(/\r?\n/)[0].split(';');
ok('1 · la cabecera del CSV es la que lee el importador (Cuenta se ignora)',
  JSON.stringify(hdr.map(field)) === JSON.stringify([null, 'name', 'isin', 'ticker', 'qty', 'price', 'ccy', 'date']), JSON.stringify(hdr.map(field)));
let r = csv(pos);
const world = r.items && r.items.find(x => x.isin === 'IE00B4L5Y983');
ok('2 · posiciones: fracciones con coma (12,5 + 5,25 en un solo archivo = 17,75), fecha ISO y coste medio',
  world && Math.abs(world.qty - 17.75) < 1e-9 && world.date === '2026-03-02' && Math.abs(world.price - (12.5 * 98.4 + 5.25 * 101.1) / 17.75) < 1e-9, JSON.stringify(world));
const aapl = r.items && r.items.find(x => x.isin === 'US0378331005');
ok('3 · posiciones: una fila en USD conserva su moneda y su precio', aapl && aapl.ccy === 'USD' && aapl.price === 190.25 && aapl.qty === 4, JSON.stringify(aapl));
ok('4 · posiciones: ninguna fila del ejemplo se descarta', r.skipped && !r.skipped.bad.length && !r.skipped.zero.length && !r.skipped.other, JSON.stringify(r.skipped));

r = csv(dl('control-multibroker-operaciones.csv'));
const ap2 = r.items && r.items.find(x => x.isin === 'US0378331005');
ok('5 · operaciones: compra 5 y venta 1 ⇒ quedan 4 al precio medio de compra (la comisión no se importa)',
  ap2 && ap2.qty === 4 && Math.abs(ap2.price - 190.25) < 1e-9 && !ap2.incomplete, JSON.stringify(ap2));
ok('6 · versión vacía: el importador dice «sin posiciones», no inventa nada', csv(dl('control-multibroker-vacia.csv')).error === 'empty');
ok('7 · el Excel de ejemplo y el vacío existen', ['control-multibroker.xlsx', 'control-multibroker-vacia.xlsx']
  .every(f => fs.statSync(path.join(root, 'landing', 'herramientas', 'descargas', f)).size > 1000));

console.log(`\n${fail ? 'FAIL' : 'PASS'} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
