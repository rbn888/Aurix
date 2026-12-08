'use strict';
// AURIX-PANEL-RETURN-ALL-RANGES-harness — v899 · el % del Panel es rentabilidad (TWR sin aportaciones)
// en 7D/30D/1A/TOTAL, con el MISMO owner y las mismas puertas que 24H e Inteligencia.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-PANEL-RETURN-ALL-RANGES — v899\n');
const NOW = 1.8e12;
const ctx = { _aurixNow: () => NOW, baseCurrency: 'EUR', lastRefreshAt: 1, P: null, calls: [], Date, Number, String, Math };
ctx._aurixInvestablePerformance = (r) => { ctx.calls.push(r); return ctx.P; };
ctx._aurixPanelRet24 = () => 'R24';
vm.createContext(ctx);
vm.runInContext('const _aurixPanelRetMemo = {};' + fnSrc('_aurixPanelRetRange') + '; this.r = (x) => { for (const k in _aurixPanelRetMemo) delete _aurixPanelRetMemo[k]; return _aurixPanelRetRange(x); };', ctx);
const base = { valid: true, returnPct: -50, coversNominal: true, endAt: NOW - 6e4, startValue: 1000, endValue: 11500, flowCount: 1, externalFlowCount: 1, tradeFlowCount: 0, unmatchedFlows: 0 };
ctx.P = Object.assign({}, base);
const a = ctx.r('30d');
ok('a aportación grande en cartera a −50 %: 30D publica −50 % (TWR), no la variación del valor', a && a.pct === -50 && ctx.calls.pop() === '30d', a);
ok('b con flujos no se inventa importe en €', a && a.money === null);
ctx.P = Object.assign({}, base, { returnPct: 0.4, startValue: 1000, endValue: 1004, flowCount: 0, externalFlowCount: 0 });
ok('c sin flujos el importe es el del periodo', Math.abs(ctx.r('7d').money - 4) < 1e-9);
ok('d 24H delega en su owner de siempre', ctx.r('24h') === 'R24');
ctx.P = Object.assign({}, base, { coversNominal: false });
ok('e historia que no cubre el rango: no se publica', ctx.r('1y') === null);
ctx.P = Object.assign({}, base, { endAt: NOW - 7 * 3600e3 });
ok('f dato de hace más de 6 h: no se publica', ctx.r('30d') === null);
ctx.P = Object.assign({}, base, { valid: false });
ok('g TWR no válido: no se publica', ctx.r('all') === null);
ok('h rango desconocido: nada', ctx.r('5y') === null);
ok('i el badge ya no usa la variación del valor', !/_aurixChartValueChange\(emg\)/.test(fnSrc('_aurixEmergencyBadgeText') + fnSrc('_aurixEmergencyBadgeHtml') + fnSrc('_aurixEmergencyBadgeTone')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
