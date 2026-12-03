'use strict';
// AURIX-RET24-ASOF-harness — v876 · P0-01: la línea «Rentabilidad 24 h» dice de qué hora es.
// La cifra está anclada al último registro compartido (semántica 24H certificada) y el total del
// Panel es en vivo: sin la hora, la cifra parecía «rezagada». No se recalcula nada.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('function ' + n + '\\(')); if (i < 0) throw new Error('missing fn ' + n); return braceSlice(app, i); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
console.log('AURIX-RET24-ASOF — v876 · P0-01\n');
const end = new Date(2026, 11, 3, 11, 15, 0).getTime();
function run(lng, perf) {
  const el = { textContent: '', title: '', className: '', style: { display: '' }, _a: {},
    setAttribute(k, v) { this._a[k] = v; }, getAttribute(k) { return this._a[k] ?? null; }, removeAttribute(k) { delete this._a[k]; } };
  const ES = { dshRet24: p => `Rentabilidad 24 h: ${p}`, dshRet24Money: (p, m) => `Rentabilidad 24 h: ${p} · ${m}`, dshRet24Help: 'help', dshRet24At: hm => `a las ${hm}`, dshRet24AtHelp: hm => `(${hm})` };
  const EN = { dshRet24: p => `24 h return: ${p}`, dshRet24Money: (p, m) => `24 h return: ${p} · ${m}`, dshRet24Help: 'help', dshRet24At: hm => `as of ${hm}`, dshRet24AtHelp: hm => `(${hm})` };
  const ctx = { lang: lng, t: k => (lng === 'en' ? EN : ES)[k], summaryPerfEl: el, baseCurrency: 'EUR', lastRefreshAt: 1,
    _aurixNow: () => end + 600e3, _aurixInvestablePerformance: () => perf,
    _intv21Pct: (v) => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2) + ' %', _dshFmtMoney2: v => v.toFixed(2) + ' €',
    activeRange: '30d', Number, Math, Date, String, Object };
  vm.createContext(ctx);
  vm.runInContext('let _aurixPanelRet24Memo = null;' + fnSrc('_aurixPanelRet24') + fnSrc('_aurixRet24HM') + fnSrc('updatePerformance') + '; updatePerformance();', ctx);
  return el;
}
const perf = { valid: true, returnPct: -1.87, coversNominal: true, endAt: end, flowCount: 0, externalFlowCount: 0, tradeFlowCount: 0, unmatchedFlows: 0, startValue: 1000, endValue: 981.3 };
const es = run('es', perf);
ok('a es: la línea lleva «a las 11:15» (hora del último registro)', /· a las 11:15$/.test(es.textContent), es.textContent);
ok('b es: la cifra y el importe no cambian', es.textContent.startsWith('Rentabilidad 24 h: −1.87 % · '), es.textContent);
ok('c el título explica por qué la hora', /\(11:15\)/.test(es.title), es.title);
const en = run('en', perf);
ok('d en: «as of 11:15» en 24 h', /· as of 11:15$/.test(en.textContent), en.textContent);
const none = run('es', null);
ok('e sin cifra certificada no se pinta nada (ni la hora)', none.style.display === 'none' && none.textContent === '');
const old = run('es', Object.assign({}, perf, { endAt: end - 7 * 3600e3 }));
ok('f un último registro de >6 h sigue sin publicarse (puerta intacta)', old.style.display === 'none');
ok('g el owner no se recalcula con el total en vivo: sigue leyendo _aurixInvestablePerformance(\'24h\')', /_aurixInvestablePerformance\('24h'\)/.test(fnSrc('_aurixPanelRet24')));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
