'use strict';
// AURIX-IMPORT-MULTIACCT-harness — A100-02 · 01. Un archivo con VARIAS CUENTAS (columna Cuenta / Bróker / Entidad…)
// ya no se suma en silencio: el importador REAL (parser + _impBuildPositions) devuelve la lista de cuentas, y con una
// cuenta elegida sólo entran sus filas. Sin columna de cuenta, o con una sola, exactamente igual que antes.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const i0 = app.indexOf('const _IMP_MAX_BYTES'), iC = app.indexOf('function _impCommit()');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
const cx = { console, Math, Number, String, Object, Array, Map, Set, JSON, Date, RegExp, isFinite, parseFloat, parseInt, TextDecoder, Uint8Array,
  _aurixIsIsin: v => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(String(v || '').toUpperCase()), t: k => k, lang: 'es', assets: [], _aurixAcctBalances: a => new Map((a.accts || []).map(x => [x, 1])), document: { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } }, window: { addEventListener() {} } };
vm.createContext(cx);
vm.runInContext(app.slice(i0, iC), cx);
const csv = txt => cx._impBuildPositions(cx._impParseCsv(txt));
const qtyOf = (b, k) => { const it = (b.items || []).find(x => (x.isin || x.ticker || x.name) === k || x.isin === k || x.ticker === k); return it ? it.qty : null; };
console.log('AURIX-IMPORT-MULTIACCT\n');
const MULTI = 'Cuenta;ISIN;Nombre;Cantidad;Precio;Moneda\nBróker A;IE00B4L5Y983;MSCI World;10;90;EUR\nBróker B;IE00B4L5Y983;MSCI World;5;95;EUR\nBróker A;US0378331005;Apple;2;150;USD\n';
const b1 = csv(MULTI);
ok('1 · dos cuentas ⇒ se avisa, no se importa nada todavía', b1.error === 'multiacct', b1.error);
ok('1b · con la lista de cuentas y sus filas', b1.accounts && b1.accounts.length === 2 && b1.accounts.find(a => a.label === 'Bróker A').n === 2 && b1.accounts.find(a => a.label === 'Bróker B').n === 1, b1.accounts);
const pA = Object.assign(cx._impParseCsv(MULTI), { onlyAcct: cx._impNorm('Bróker A') });
const bA = cx._impBuildPositions(pA);
ok('2 · sólo «Bróker A»: el MSCI World con 10, no 15', !bA.error && bA.items.length === 2 && bA.items.some(it => it.qty === 10) && !bA.items.some(it => it.qty === 15), bA.items && bA.items.map(i => i.qty));
const bB = cx._impBuildPositions(Object.assign(cx._impParseCsv(MULTI), { onlyAcct: cx._impNorm('Bróker B') }));
ok('3 · sólo «Bróker B»: una posición de 5', !bB.error && bB.items.length === 1 && bB.items[0].qty === 5, bB.items && bB.items.map(i => i.qty));
const bAll = cx._impBuildPositions(Object.assign(cx._impParseCsv(MULTI), { allAccts: true }));
ok('4 · «juntas» a sabiendas: se suman como antes (15)', !bAll.error && bAll.items.some(it => it.qty === 15), bAll.items && bAll.items.map(i => i.qty));
const b5 = csv('Cuenta;ISIN;Cantidad;Precio\nBróker A;IE00B4L5Y983;10;90\nbróker a ;US0378331005;2;150\n');
ok('5 · la misma cuenta escrita distinto (mayúsculas, espacios) es UNA cuenta', !b5.error && b5.items.length === 2, b5.error || b5.items.length);
const b6 = csv('ISIN;Cantidad;Precio\nIE00B4L5Y983;10;90\nIE00B4L5Y983;5;95\n');
ok('6 · sin columna de cuenta: igual que antes (un grupo)', !b6.error && b6.items.length === 1, b6.error || b6.items.length);
const b7 = csv('Broker;Ticker;Shares;Price\nIBKR;AAPL;3;190\n;MSFT;1;400\n');
ok('7 · una fila sin cuenta junto a otra con cuenta: se avisa («sin cuenta» aparte)', b7.error === 'multiacct' && b7.accounts.some(a => a.key === ''), b7.accounts);
const b8 = csv('Account;Ticker;Quantity;Price\nMain;AAPL;3;190\nMain;MSFT;1;400\n');
ok('8 · en inglés, una sola cuenta: se importa sin preguntar', !b8.error && b8.items.length === 2, b8.error);
['cuenta', 'Bróker', 'Account', 'Broker', 'Banco', 'Custodian'].forEach(h =>
  ok('9 · «' + h + '» es la columna de cuenta', cx._impFieldOf(h) === 'acct', cx._impFieldOf(h)));
['Tipo de cuenta', 'Account currency', 'Número de cuenta bancaria'].forEach(h =>
  ok('10 · «' + h + '» NO es la columna de cuenta', cx._impFieldOf(h) !== 'acct', cx._impFieldOf(h)));
// La pantalla: avisa, ofrece una por vez o juntas, y la elegida queda como cuenta de la importación.
ok('11 · la pantalla de varias cuentas existe y se abre desde el error', /built\.error === 'multiacct'[\s\S]{0,160}_impRenderMultiAcct\(/.test(app));
ok('12 · la cuenta elegida pasa a ser la cuenta de la importación', /if \(acctLabel\) \{ st\.acct = _impAcctCanon\(acctLabel\); if \(st\.acct\) _impApplyAcct\(st\); \}/.test(app));
ok('13 · textos en ES y EN', (app.match(/imp_multi_title:/g) || []).length === 2 && (app.match(/imp_multi_all:/g) || []).length === 2);
// Decimales y fechas (A100-02 · 01).
const d1 = csv('ISIN;Cantidad;Precio\nIE00B4L5Y983;0,005;90\n');
ok('14 · «0,005» es un decimal (0,005), no 5 ni ambiguo', !d1.error && Math.abs(d1.items[0].qty - 0.005) < 1e-12 && !d1.items[0].ambQty, d1.items && [d1.items[0].qty, d1.items[0].ambQty]);
const d2 = csv('ISIN;Cantidad;Precio\nIE00B4L5Y983;1.250;90\n');
ok('15 · «1.250» suelto sigue marcado como ambiguo', !d2.error && d2.items[0].ambQty === true, d2.items && d2.items[0].ambQty);
const d3 = csv('ISIN;Cantidad;Precio;Fecha\nIE00B4L5Y983;1;90;03/04/2026\nUS0378331005;1;150;05/06/2026\n');
ok('16 · fechas que no deciden el orden (03/04, 05/06) ⇒ aviso', !d3.error && d3.dateAmb === true, d3.dateAmb);
const d4 = csv('ISIN;Cantidad;Precio;Fecha\nIE00B4L5Y983;1;90;03/04/2026\nUS0378331005;1;150;25/06/2026\n');
ok('17 · una fecha con día > 12 decide el orden ⇒ sin aviso', !d4.error && d4.dateAmb === false, d4.dateAmb);
const d5 = csv('ISIN;Cantidad;Precio;Fecha\nIE00B4L5Y983;1;90;2026-04-03\n');
ok('18 · fechas ISO ⇒ sin aviso', !d5.error && d5.dateAmb === false, d5.dateAmb);
const d6 = csv('ISIN;Cantidad;Precio;Fecha\nIE00B4L5Y983;1;90;05/05/2026\n');
ok('19 · 05/05 se lee igual en los dos órdenes ⇒ sin aviso', !d6.error && d6.dateAmb === false, d6.dateAmb);
ok('20 · el aviso de fechas se pinta en la revisión, ES y EN', /st\.dateAmb \? `<p class="imp-note is-warn">\$\{escHtml\(t\('imp_date_amb'\)\)\}/.test(app) && (app.match(/imp_date_amb:/g) || []).length === 2);
// Revisión independiente de Ingeniería (02-01): misma normalización para agrupar y para la cuenta de la importación.
cx._aurixAcctKnown = () => ['Bróker A', 'Degiro'];   // las cuentas que ya tiene la cartera (la real lee los saldos de `assets`)
ok('21 · «DEGIRO» reutiliza la cuenta «Degiro» que ya existe (antes quedaban dos: 10 + 10 = 20)', cx._impAcctCanon('DEGIRO') === 'Degiro', cx._impAcctCanon('DEGIRO'));
ok('22 · «broker a» reutiliza «Bróker A» (acentos y mayúsculas)', cx._impAcctCanon('  broker   a ') === 'Bróker A', cx._impAcctCanon('  broker   a '));
ok('23 · una cuenta nueva se queda con su nombre', cx._impAcctCanon('IBKR') === 'IBKR');
ok('24 · la cuenta tecleada a mano en la revisión pasa por la misma normalización', /st\.acct = _impAcctCanon\(ac\.value\)/.test(app) && /st\.acct = _impAcctCanon\(acctLabel\)/.test(app));
const m1 = csv('Cuenta;ISIN;Cantidad\nCuenta €;IE00B4L5Y983;10\nCuenta $;IE00B4L5Y983;5\n');
ok('25 · «Cuenta €» y «Cuenta $» son dos cuentas (antes se fundían)', m1.error === 'multiacct' && m1.accounts.length === 2, m1.error || m1.accounts);
const m2 = csv('Cuenta;ISIN;Cantidad\nБрокер;IE00B4L5Y983;10\n;IE00B4L5Y983;5\n');
ok('26 · un nombre en otro alfabeto no es «sin cuenta»', m2.error === 'multiacct' && m2.accounts.length === 2 && m2.accounts.some(a => a.key === 'брокер'), m2.accounts);
const MX = 'Cuenta;ISIN;Cantidad\nDEGIRO;IE00B4L5Y983;10\nIBKR;US0378331005;0\nIBKR;US0378331005;3\n';
const z = cx._impBuildPositions(Object.assign(cx._impParseCsv(MX), { onlyAcct: cx._impAcctNorm('DEGIRO') }));
ok('27 · la revisión de DEGIRO no anuncia la fila con cantidad 0 de IBKR', !z.error && z.skipped.zero.length === 0, z.skipped);
['Account ID', 'Nº cuenta', 'Cuenta de valores', 'Broker name', 'Compte', 'Konto', 'Conto', 'Depot'].forEach(h =>
  ok('28 · «' + h + '» es la columna de cuenta', cx._impFieldOf(h) === 'acct', cx._impFieldOf(h)));
// Segunda revisión de Ingeniería (02-01)
cx._aurixAcctKnown = () => ['DEGIRO', 'Degiro'];   // dos cuentas que ya colisionan (tecleadas en versiones anteriores)
ok('29 · con «Degiro» y «DEGIRO» ya en la cartera, «Degiro» se queda en «Degiro» (el nombre exacto gana)', cx._impAcctCanon('Degiro') === 'Degiro', cx._impAcctCanon('Degiro'));
ok('30 · … y «degiro» (sin exacto y con dos coincidencias) se deja tal cual: nunca se elige una al azar', cx._impAcctCanon('degiro') === 'degiro', cx._impAcctCanon('degiro'));
cx._aurixAcctKnown = () => ['Degiro'];
ok('31 · con una sola coincidencia, «DEGIRO» reutiliza «Degiro»', cx._impAcctCanon('DEGIRO') === 'Degiro');
['Entidad', 'Plataforma', 'Cartera', 'Portfolio', 'Institution'].forEach(h =>
  ok('32 · «' + h + '» es un encabezado AMBIGUO (puede ser la gestora)', cx._impFieldOf(h) === 'acctSoft', cx._impFieldOf(h)));
const sf = csv('Entidad;ISIN;Cantidad\nVanguard;IE00B4L5Y983;10\niShares;US0378331005;5\n');
ok('33 · columna «Entidad» con dos valores: se avisa con «juntas» como opción principal (soft)', sf.error === 'multiacct' && sf.soft === true, { e: sf.error, soft: sf.soft });
const hd = csv('Cuenta;ISIN;Cantidad\nA;IE00B4L5Y983;10\nB;US0378331005;5\n');
ok('34 · columna «Cuenta»: se avisa sin soft (separar es la opción principal)', hd.error === 'multiacct' && hd.soft === false);
const both = csv('Cuenta;Entidad;ISIN;Cantidad\nA;Vanguard;IE00B4L5Y983;10\nA;iShares;US0378331005;5\n');
ok('35 · «Cuenta» y «Entidad» a la vez: manda «Cuenta» (una sola cuenta ⇒ sin preguntar)', !both.error && both.items.length === 2, both.error);
ok('36 · la pantalla con encabezado ambiguo pone «Importarlas juntas» como botón principal', /soft \? `[\s\S]{0,400}class="imp-cta" data-imp-acct-all/.test(app) && (app.match(/imp_multi_soft:/g) || []).length === 2);
// Tercera revisión de Ingeniería (02-01): la CUENTA GEMELA se decide en la posición, no en la etiqueta.
{ const keep = { t: cx._impTargetOf, b: cx._aurixAcctBalances, e: cx._impAcctEqual, o: cx._impAcctOn };
  const pos = { id: 'W' };
  cx._impTargetOf = () => pos;
  cx._aurixAcctBalances = () => new Map([['Degiro', 10], ['DEGIRO', 0]]);
  const mk = acct => { const st = { acct, items: [{ status: 'ok', qty: 10, on: true, ops: 1, seq: [] }] }; cx._impApplyAcct(st); return st.items[0]; };
  let it = mk('DEGIRO');
  ok('37 · W en «Degiro», cuenta elegida «DEGIRO»: la fila sale DESMARCADA y sin modo (antes sumar ⇒ 20)', it.on === false && it.mode === null && JSON.stringify(it.acctTwin) === '["Degiro"]', { on: it.on, mode: it.mode, tw: it.acctTwin });
  it = mk('degiro');
  ok('38 · … igual con «degiro» (ninguna exacta)', it.on === false && it.mode === null && !!it.acctTwin, { on: it.on, mode: it.mode });
  it = mk('Degiro');
  ok('39 · con la cuenta exacta «Degiro»: actualizar el saldo (10, no 20)', it.mode === 'saldo' && !it.acctTwin, { mode: it.mode });
  it = mk('IBKR');
  ok('40 · una cuenta de verdad distinta (IBKR): sumar, como antes', it.mode === 'sumar' && !it.acctTwin, { mode: it.mode });
  ok('41 · el aviso de cuenta gemela existe en ES y EN y se pinta en la revisión', (app.match(/imp_acct_twin:/g) || []).length === 2 && /if \(it\.acctTwin\) notes\.push\(t\('imp_acct_twin'\)/.test(app));
  Object.assign(cx, { _impTargetOf: keep.t, _aurixAcctBalances: keep.b }); }
const same = csv('Entidad;ISIN;Cantidad\nVanguard;IE00B4L5Y983;10\niShares;IE00B4L5Y983;5\n');
ok('42 · «Entidad» con el MISMO ISIN en dos valores: son cuentas, no gestoras ⇒ separar es lo principal', same.error === 'multiacct' && same.soft === false, { e: same.error, soft: same.soft });
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
