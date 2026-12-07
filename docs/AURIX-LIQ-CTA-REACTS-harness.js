'use strict';
// AURIX-LIQ-CTA-REACTS-harness — v892 (founder 07-12)
// CONTRATO: con «sí, tengo liquidez sin registrar», registrar liquidez (desde la tarjeta o desde cualquier entrada)
// da la petición por atendida con el MISMO acuse que «Ahora no», lo confirma al usuario y repinta Inteligencia.
// No cambia la respuesta ni ninguna cifra; sin respuesta «sí» (o ya atendida) no hace nada.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('missing ' + n); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } }
console.log('AURIX-LIQ-CTA-REACTS — v892\n');
let ctx, acks = [], toasts = [], renders = 0;
const cx = { currentTab: 'intelligence', t: k => k,
  _aurixIntelContext: () => ctx, _aurixIntelAcknowledge: (id) => { acks.push(id); return true; }, _aurixShowToast: m => toasts.push(m),
  renderIntelligenceTab: () => { renders++; return '<x>'; }, _initIntelligenceCommandCenter: () => {},
  document: { getElementById: () => ({ innerHTML: '' }), querySelector: () => null } };
vm.createContext(cx); vm.runInContext(fnSrc('_aurixLiqCtaResolveOnDeposit'), cx);
ctx = { fields: { unregistered_liquidity: { value: 'yes' } }, ack: {} };
ok('1 · con «sí» pendiente: se atiende, se confirma y se repinta Inteligencia', cx._aurixLiqCtaResolveOnDeposit() === true && acks[0] === 'ctx:unregistered_liquidity' && toasts[0] === 'intel_liq_done' && renders === 1);
acks = []; toasts = []; renders = 0;
ctx = { fields: { unregistered_liquidity: { value: 'yes' } }, ack: { 'ctx:unregistered_liquidity': { state: 'acknowledged' } } };
ok('2 · ya atendida: nada', cx._aurixLiqCtaResolveOnDeposit() === false && !acks.length && !toasts.length);
ctx = { fields: { unregistered_liquidity: { value: 'no' } }, ack: {} };
ok('3 · respuesta «no»: nada', cx._aurixLiqCtaResolveOnDeposit() === false && !acks.length);
ctx = { fields: { unregistered_liquidity: { value: 'yes', superseded: true } }, ack: {} };
ok('4 · respuesta sustituida por otra más reciente: nada', cx._aurixLiqCtaResolveOnDeposit() === false && !acks.length);
ok('5 · el alta de liquidez lo llama tras guardar (sólo si el depósito fue bien)', /if \(!_liqRes\.ok\) \{ liquidityQtyInput\.focus\(\); return; \}[\s\S]{0,900}onPortfolioChange\(true\);\n  try \{ _aurixLiqCtaResolveOnDeposit\(\); \} catch \(_\) \{\}/.test(app));
ok('6 · textos en los dos idiomas', /intel_liq_done:      'Liquidez registrada\./.test(app) && /intel_liq_done:      'Cash recorded\./.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
