'use strict';
// AURIX-PANEL-RETURN-ALL-RANGES-harness — v899 · el % del Panel es RENTABILIDAD (sin aportaciones) en
// 7D/30D/1A/TOTAL, de UNA sola fuente: la del motor del gráfico (la que colorea la línea y viaja en el frame).
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1) + '\n'; }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-PANEL-RETURN-ALL-RANGES — v899\n');
const ctx = { Number, String }; vm.createContext(ctx);
vm.runInContext(fnSrc('_aurixBadgeRangeRet'), ctx);
const f = (o) => ctx._aurixBadgeRangeRet(Object.assign({ range: '30d', state: 'ready', returnState: 'ok', returnPct: -50, returnValue: -500, baselineValue: 1000, currentValue: 11500 }, o));
ok('a aportación grande en cartera que cae: −50 %, no la variación del valor (+1050 %)', f({}).pct === -50 && f({}).color === 'down');
ok('b el importe en € es el resultado sin aportaciones', f({}).value === -500);
ok('c sin rentabilidad certificada por el motor: nada (nunca variación del valor)', f({ returnState: 'insufficient_return_history' }) === null && f({ returnPct: null }) === null);
ok('d 24H no se toca (tiene su owner)', f({ range: '24h' }) === null);
ok('e frame no listo: nada', f({ state: 'pending' }) === null);
const LKG = f({ _aurixLkgRestored: true, returnPct: 3.2 });
ok('f un frame LKG restaurado publica SU propia cifra', LKG.pct === 3.2);
ok('g una sola fuente: ni TWR ni variación del valor en el badge', !/_aurixInvestablePerformance|_aurixChartValueChange/.test(fnSrc('_aurixBadgeRangeRet') + fnSrc('_aurixEmergencyBadgeText') + fnSrc('_aurixEmergencyBadgeHtml') + fnSrc('_aurixEmergencyBadgeTone')));
ok('h la línea se colorea con la misma cifra (umbral ±0,05 igual)', /emg\.returnPct > 0\.05 \? 'up' : \(emg\.returnPct < -0\.05 \? 'down' : 'flat'\)/.test(fnSrc('_aurixBadgeRangeRet')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
