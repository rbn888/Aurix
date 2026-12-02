'use strict';
// AURIX-CHART-TITLE-TODAY-harness — v875 · P0-02 (PAN-W-02, PAN-M-04): en 24H el título del gráfico
// es la cifra de hoy del Panel; los demás periodos se nombran.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function fn(name) { const s = 'function ' + name + '('; const i = src.indexOf(s); if (i < 0) throw new Error('missing ' + name);
  let k = src.indexOf('{', i), d = 0; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return src.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, info) { if (c) { pass++; console.log('  ✓ ' + n + (info ? '  [' + info + ']' : '')); } else { fail++; console.log('  ✗ ' + n + (info ? '  [' + info + ']' : '')); } }
console.log('AURIX-CHART-TITLE-TODAY — v875 · P0-02\n');
let R24 = { pct: -0.4231, money: -4.23 };
const T = { chartRet24Label: 'Rentabilidad 24 h', chartValueChange: 'Variación del valor', range1y: '1A', rangeAll: 'TOTAL', chartReturnSince: d => 'desde ' + d };
const sb = { activePerfMode: 'pct', t: k => T[k], _aurixPanelRet24: () => R24, Number, String, Math, Date,
  _intv21Pct: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2).replace('.', ',') + '%',
  _dshFmtMoney2: v => (v > 0 ? '+' : v < 0 ? '-' : '') + Math.abs(v).toFixed(2).replace('.', ',') + ' €',
  _dshFmtPct: v => ({ text: (v >= 0 ? '+' : '') + v.toFixed(2).replace('.', ',') + '%' }), lang: 'es' };
vm.createContext(sb);
['_aurixChartValueChange', '_aurixBadgeRet24', '_aurixBadgeRangeTag', '_aurixEmergencyBadgeText', '_aurixEmergencyBadgeHtml', '_aurixEmergencyBadgeTone', '_aurixReturnSinceDate', '_aurixReturnSinceSuffix']
  .forEach(n => vm.runInContext(fn(n), sb));
const H = e => vm.runInContext('_aurixEmergencyBadgeHtml(' + JSON.stringify(e) + ')', sb);
const TO = e => vm.runInContext('_aurixEmergencyBadgeTone(' + JSON.stringify(e) + ', "up")', sb);
const e24 = { range: '24h', firstTs: 0, baselineTs: 0, currentTs: 864e5, baselineValue: 1000, currentValue: 1001, returnPct: 0.1 };
ok('a 24H ⇒ «Rentabilidad 24 h» y la cifra del Panel', /Rentabilidad 24 h<\/span><span class="wsc-metric-val">−0,42%</.test(H(e24)), H(e24));
ok('b 24H ⇒ el color del Panel (rojo aunque la variación bruta suba)', TO(e24) === 'down');
sb.activePerfMode = 'curr';
ok('c 24H en € ⇒ el importe del Panel', /−?-?4,23 €/.test(H(e24)));
sb.activePerfMode = 'pct';
R24 = null;
ok('d sin cifra del Panel ⇒ el título de siempre, nombrado', /24H · Variación del valor/.test(H(e24)) && TO(e24) === 'up');
const e30 = { range: '30d', firstTs: 0, baselineTs: 0, currentTs: 30 * 864e5, baselineValue: 1000, currentValue: 1020, returnPct: 2 };
ok('e 30D ⇒ «30D · Variación del valor»', /30D · Variación del valor/.test(H(e30)));
ok('f 1A ⇒ «1A · …» con su «desde»', /1A · Variación del valor/.test(H(Object.assign({}, e30, { range: '1y', returnSinceTs: 0 }))));
ok('g la línea del Panel repinta el título 24H sólo cuando su cifra CAMBIA', /_prev !== String\(r\.pct\) && typeof activeRange !== 'undefined' && String\(activeRange\)\.toLowerCase\(\) === '24h'/.test(src));
ok('h textos es/en', /chartRet24Label: 'Rentabilidad 24 h'/.test(src) && /chartRet24Label: '24 h return'/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
