'use strict';
// AURIX-RECURRING-CONTRIBUTIONS-harness — v881
// CONTRATO (revisión financiera previa, diseño D): Aurix PROPONE cada aportación periódica y el usuario la
// CONFIRMA; ninguna unidad entra sola. Confirmar = la ruta de compra existente con ts = ahora; la fecha del
// bróker va aparte (execDate). Identidad determinista id:fecha ⇒ nunca dos veces. Editar vale desde hoy.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const near = (a, b) => Math.abs(a - b) < 1e-9;

const cx = { Date, Math, Number, String, Array, Object, Set, JSON, flows: [], ready: true, fxLive: true, EURUSD: 1.0873 };
vm.createContext(cx);
vm.runInContext(`
  const _AURIX_TX_PRICE_CONTRACT = 2; let assets = [];
  function assetNativeValue(a) { return (Number(a.qty) || 0) * (Number(a.price) || 0); }
  function _ledgerTrade(a, type, qty, price, ts) { flows.push({ id: a.id, type, qty, price, ts }); }
  function _aurixPersistenceReady() { return ready; }
  const _REC_TYPES = new Set(['stock', 'etf', 'fund', 'crypto', 'other']); const _REC_MAX_PENDING = 24;
  let baseCurrency = 'EUR';
  function toBase(v, c) { c = String(c).toUpperCase(); if (c === 'EUR') return v; if (c === 'USD') return v / EURUSD; return NaN; }
  function _aurixFxLiveBetween() { return fxLive; }
` + ['_aurixRecCcy', '_aurixRecSupported', '_aurixRecYmd', '_aurixRecDueDates', '_aurixRecOccId', '_aurixRecHandled', 'aurixRecPending',
     '_aurixRecEstimate', 'aurixRecConfirm', 'aurixRecDismiss', '_aurixRecHasPending', 'aurixRecSave', 'aurixRecRemove', '_aurixRecClosedUntil'].map(fnSrc).join('\n')
  + '; this.setAssets = v => { assets = v; };', cx);
const G = n => vm.runInContext(n, cx);
const D = s => new Date(s + 'T23:59:59');

console.log('AURIX-RECURRING-CONTRIBUTIONS\n');
// v910 · M10 — el importe es TU dinero (moneda base); el de antes sigue en la moneda del activo.
{
  const T = G('_aurixRecYmd')(new Date());
  const usdEtf = r => ({ id: 'u1', type: 'etf', assetCurrency: 'USD', qty: 1, price: 600, recurring: r });
  const a = usdEtf({ id: 'r9', amount: 100, ccy: 'EUR', freq: 'monthly', day: 1, start: '2026-01-01' });
  const e = G('_aurixRecEstimate')(a, a.recurring, T);
  ok('M10.1 · 100 € a un ETF en US$: 100 × 1,0873 / 600 participaciones', near(e.qty, 100 * 1.0873 / 600) && e.price === 600, String(e.qty));
  const legacy = usdEtf({ id: 'r8', amount: 100, freq: 'monthly', day: 1, start: '2026-01-01' });
  ok('M10.2 · calendario antiguo (sin moneda) sigue en la del activo: 100 US$ / 600', near(G('_aurixRecEstimate')(legacy, legacy.recurring, T).qty, 100 / 600));
  cx.fxLive = false;
  const e2 = G('_aurixRecEstimate')(a, a.recurring, T);
  ok('M10.3 · sin tipo de cambio real no se propone cantidad (se pide), el precio sí', e2.qty === null && e2.price === 600);
  cx.fxLive = true;
  ok('M10.4 · la moneda del calendario: la guardada; si no hay, la del activo', G('_aurixRecCcy')(a, a.recurring) === 'EUR' && G('_aurixRecCcy')(legacy, legacy.recurring) === 'USD');
  const b = { id: 'u2', type: 'etf', assetCurrency: 'USD', qty: 1, price: 600, transactions: [] }; cx.setAssets([b]);
  ok('M10.5 · guardar uno nuevo con la moneda que vio el usuario', G('aurixRecSave')('u2', { amount: 50, ccy: 'EUR', freq: 'monthly', day: 3, start: '2026-12-01' }) === true && b.recurring.ccy === 'EUR');
  const c = usdEtf({ id: 'r7', amount: 80, freq: 'monthly', day: 1, start: '2099-01-01' }); c.id = 'u3'; c.transactions = []; cx.setAssets([c]);
  ok('M10.6 · editar uno antiguo sin moneda en el formulario conserva la suya (USD)', G('aurixRecSave')('u3', { amount: 90, freq: 'monthly', day: 2, start: '2027-01-01' }) === true && c.recurring.ccy === 'USD');
  cx.setAssets([]);
}

// fechas
{
  const due = G('_aurixRecDueDates')({ amount: 200, freq: 'monthly', day: 31, start: '2026-01-15' }, D('2026-04-30'));
  ok('1 · mensual día 31: enero 31, febrero 28, marzo 31, abril 30', due.join(',') === '2026-01-31,2026-02-28,2026-03-31,2026-04-30', due.join(','));
  const w = G('_aurixRecDueDates')({ amount: 50, freq: 'weekly', day: 1, start: '2026-12-01' }, D('2026-12-21'));
  ok('2 · semanal los lunes desde el 1-dic: 7, 14 y 21', w.join(',') === '2026-12-07,2026-12-14,2026-12-21', w.join(','));
  const many = G('_aurixRecDueDates')({ amount: 1, freq: 'monthly', day: 1, start: '2020-01-01' }, D('2026-12-04'));
  ok('3 · como mucho las 24 más recientes', many.length === 24 && many[23] === '2026-12-01');
  ok('4 · sin importe, pausada o sin fecha ⇒ nada', G('_aurixRecDueDates')({ amount: 0, freq: 'monthly', day: 5, start: '2026-01-01' }, D('2026-12-01')).length === 0
    && G('_aurixRecDueDates')({ amount: 9, paused: true, freq: 'monthly', day: 5, start: '2026-01-01' }, D('2026-12-01')).length === 0);
}
// confirmar
const fund = () => ({ id: 'f1', type: 'etf', qty: 10, price: 100, costBasis: 900, transactions: [{ type: 'buy', qty: 10, price: 90, ts: 1 }],
  recurring: { id: 'r1', amount: 200, freq: 'monthly', day: 5, start: '2026-09-01', dismissed: {} } });
{
  const a = fund(); cx.setAssets([a]); cx.flows.length = 0; cx.ready = true;
  ok('5 · tres fechas vencidas (sep, oct, nov) a 4-dic', G('aurixRecPending')(D('2026-12-04')).map(o => o.date).join(',') === '2026-09-05,2026-10-05,2026-11-05');
  const est = G('_aurixRecEstimate')(a, a.recurring, G('_aurixRecYmd')(new Date()));
  const old = G('_aurixRecEstimate')(a, a.recurring, '2026-09-05');
  ok('6 · sólo la de HOY se precarga (importe / precio); una fecha pasada llega vacía, sin inventar', near(est.qty, 2) && est.price === 100 && old.qty === null && old.price === null);
  const r = G('aurixRecConfirm')('f1', '2026-09-05', 1.52, 131.4);
  const tx = a.transactions[a.transactions.length - 1];
  ok('7 · confirmar: +participaciones y coste = participaciones × precio confirmado', r === true && near(a.qty, 11.52) && near(a.costBasis, 900 + 1.52 * 131.4));
  ok('8 · la transacción guarda fecha del bróker aparte y ts = ahora (no la fecha antigua)', tx.execDate === '2026-09-05' && tx.rec === 'r1:2026-09-05' && tx.ts > new Date('2026-12-01').getTime() - 864e5 * 400 && tx.ts >= Date.now() - 5000);
  ok('9 · el flujo de capital pasa por _ledgerTrade con el mismo ts', cx.flows.length === 1 && cx.flows[0].ts === tx.ts && near(cx.flows[0].qty, 1.52));
  ok('10 · la misma fecha no se confirma dos veces (otro dispositivo incluido)', G('aurixRecConfirm')('f1', '2026-09-05', 1, 1) === false && cx.flows.length === 1);
  ok('11 · cantidad o precio ≤ 0 ⇒ no se registra', G('aurixRecConfirm')('f1', '2026-10-05', 0, 100) === false && G('aurixRecConfirm')('f1', '2026-10-05', 1, -1) === false);
  cx.ready = false;
  ok('12 · con la barrera de escritura cerrada, nada', G('aurixRecConfirm')('f1', '2026-10-05', 1, 100) === false && near(a.qty, 11.52));
  cx.ready = true;
  ok('13 · descartar quita la fecha de las pendientes', G('aurixRecDismiss')('f1', '2026-10-05') === true && G('aurixRecPending')(D('2026-12-04')).map(o => o.date).join(',') === '2026-11-05');
}
// editar, quitar, alcance
{
  const a = fund(); a.recurring.start = G('_aurixRecYmd')(new Date(Date.now() + 864e5)); cx.setAssets([a]);   // sin pendientes
  G('aurixRecSave')('f1', { amount: 300, freq: 'monthly', day: 5, start: '2026-01-01' });
  ok('14 · editar vale DESDE HOY: las fechas pasadas no reaparecen', a.recurring.start >= G('_aurixRecYmd')(new Date()) && a.recurring.id === 'r1' && a.recurring.amount === 300);
  const p = fund(); cx.setAssets([p]);
  ok('14b · con pendientes no se puede editar ni quitar (no desaparecen en silencio)', G('aurixRecSave')('f1', { amount: 300, freq: 'monthly', day: 5, start: '2026-01-01' }) === 'pending'
    && G('aurixRecRemove')('f1') === 'pending' && p.recurring.amount === 200);
  cx.ready = false;
  ok('14c · guardar y quitar respetan la barrera de escritura', G('aurixRecSave')('f1', { amount: 300, freq: 'monthly', day: 5, start: '2026-01-01' }) === 'busy' && G('aurixRecRemove')('f1') === 'busy');
  cx.ready = true;
  const b = fund(); delete b.recurring; cx.setAssets([b]);
  ok('15 · guardar valida importe, día y fecha', G('aurixRecSave')('f1', { amount: 0, freq: 'monthly', day: 5, start: '2026-01-01' }) === false
    && G('aurixRecSave')('f1', { amount: 10, freq: 'monthly', day: 40, start: '2026-01-01' }) === false
    && G('aurixRecSave')('f1', { amount: 10, freq: 'weekly', day: 3, start: '2026-01-01' }) === true);
  const c = fund(); cx.setAssets([c]); G('aurixRecConfirm')('f1', '2026-09-05', 1, 100);
  G('aurixRecDismiss')('f1', '2026-10-05'); G('aurixRecDismiss')('f1', '2026-11-05');
  // v885 · sin depender del día en que corre: se descartan también las que hayan vencido después (el 5-12…).
  G('aurixRecPending')().forEach(p => { if (p && p.date) G('aurixRecDismiss')('f1', p.date); });
  G('aurixRecRemove')('f1');
  ok('16 · quitar el calendario no toca las compras confirmadas', !c.recurring && c.transactions.some(t => t.rec === 'r1:2026-09-05'));
  ok('17 · liquidez, inmuebles, metales y posiciones cerradas fuera', ['cash', 'real_estate', 'metal'].every(tp => !G('_aurixRecSupported')({ type: tp }))
    && !G('_aurixRecSupported')({ type: 'etf', lifecycleStatus: 'closed' }));
}
{
  const z = fund(); z.transactions.push({ type: 'sell', qty: 10, price: 120, ts: new Date('2026-10-20T10:00:00').getTime() });
  z.transactions.push({ type: 'buy', qty: 1, price: 120, ts: new Date('2026-11-01T10:00:00').getTime() }); cx.setAssets([z]);
  ok('17b · reabierta tras vender todo: no se proponen las fechas de hasta el cierre', G('aurixRecPending')(D('2026-12-04')).map(o => o.date).join(',') === '2026-11-05');
}
// persistencia y superficie
ok('18 · el calendario viaja con la posición (ida y vuelta por holdings)', /\.\.\.\(a\.recurring \? \{ recurring: a\.recurring \} : \{\}\)/.test(fnSrc('convertToNewModel')) && /\.\.\.\(h\.recurring \? \{ recurring: h\.recurring \} : \{\}\)/.test(fnSrc('convertFromNewToFlat')));
ok('19 · opción en «Gestionar» y aviso en el Panel', /data-mng-act="rec"/.test(idx) && /else if \(act === 'rec'\)/.test(app) && /_aurixRecRenderBanner\(\); \} catch/.test(app));
ok('19b · antes de listar, lo último de la nube (otro dispositivo ya confirmó)', /async function aurixRecOpenPending\(skipSync\) \{[\s\S]{0,500}await _aurixResyncFromRemote\('rec-pending'\)/.test(app));
ok('20 · el texto dice «te propone», nunca «hemos registrado» por su cuenta', /rec_pend_note:\s*'Aurix te propone tus aportaciones: no está conectado a tu bróker/.test(app) && /rec_pend_note:\s*'Aurix proposes your contributions/.test(app));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
