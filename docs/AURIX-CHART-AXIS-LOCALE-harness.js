'use strict';
// AURIX-CHART-AXIS-LOCALE-harness — v876 · P2-02: eje y tooltip del gráfico en el idioma de la app,
// sin tocar la línea ni ninguna medida (mismo número de caracteres), y fechas del eje legibles.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-CHART-AXIS-LOCALE — v876 · P2-02\n');
function C(lang, range) { const c = { lang, activeRange: range || '30d', Date, Math, Number, String }; vm.createContext(c);
  vm.runInContext(['_wscFmtAxisVal', '_wscFmtAxisValStep', '_wscXTicks', '_wscFmtTs'].map(fnSrc).join('\n'), c); return c; }
const es = C('es'), en = C('en');
const t0 = new Date(2026, 10, 3).getTime(), t1 = new Date(2026, 11, 3).getTime();
const xe = en._wscXTicks(t0, t1, '30d').map(x => x.label), xs = es._wscXTicks(t0, t1, '30d').map(x => x.label);
ok('1 en: meses en inglés en el eje (Nov/Dec)', xe.some(l => /Nov|Dec/.test(l)) && !xe.some(l => /nov|dic/.test(l)), xe);
ok('2 es: meses en español (nov/dic)', xs.some(l => /nov|dic/.test(l)), xs);
ok('3 en: días de la semana en inglés en 7D', en._wscXTicks(t0, t0 + 6 * 864e5, '7d').every(x => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(x.label)), en._wscXTicks(t0, t0 + 6 * 864e5, '7d').map(x => x.label));
ok('4 tooltip en: fecha del punto en inglés', /Dec/.test(en._wscFmtTs(t1)) && /dic/.test(es._wscFmtTs(t1)), [en._wscFmtTs(t1), es._wscFmtTs(t1)]);
ok('5 cifras del eje: es «20,2k» / en «20.2k»', es._wscFmtAxisValStep(20200, 200) === '20,2k' && en._wscFmtAxisValStep(20200, 200) === '20.2k', [es._wscFmtAxisValStep(20200, 200), en._wscFmtAxisValStep(20200, 200)]);
ok('6 cifras del eje: es «1.550» / en «1,550» (dominio estrecho)', es._wscFmtAxisValStep(1550, 50) === '1.550' && en._wscFmtAxisValStep(1550, 50) === '1,550', [es._wscFmtAxisValStep(1550, 50), en._wscFmtAxisValStep(1550, 50)]);
ok('7 misma anchura en los dos idiomas (ninguna medida del gráfico cambia)', [20200, 1550, 137200, 1.84e6].every(v => es._wscFmtAxisVal(v).length === en._wscFmtAxisVal(v).length));
ok('8 tooltip de escritorio sin «es-ES» fijo', !/toLocale(Date|Time)String\('es-ES'/.test(fnSrc('_wscAttachTooltip')));
ok('9 fechas del eje con el mismo contraste que las cifras', /\.wsc-xlab \{ color: #b7c3d8; opacity: \.72; \}/.test(css) && /\.wsc-ylab \{ color: #b7c3d8; \}/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
