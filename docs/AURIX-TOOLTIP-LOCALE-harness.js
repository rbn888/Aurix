'use strict';
// AURIX-TOOLTIP-LOCALE-harness — v911 · M12 · el % del tooltip con el convenio del idioma («+0,59 %»)
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const core = fs.readFileSync(path.join(root, 'services', 'aurix-chart-core.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (extra ? '  →  ' + extra : '')); } };
console.log('AURIX-TOOLTIP-LOCALE — % del tooltip\n');
const m = /const _abs = Math\.abs\(pct\)\.toFixed\(2\), _neg = pct < 0 && Number\(_abs\) > 0;\s*_ttPctEl\.textContent = _isLangEs\(\)\s*\? (`[^`]+`)\s*: (`[^`]+`);/.exec(core);
ok('el % se compone con el idioma', !!m);
if (m) {
  const fmt = (pct, es) => { const c = { Math, Number, pct, es }; vm.createContext(c); return vm.runInContext('const _abs = Math.abs(pct).toFixed(2), _neg = pct < 0 && Number(_abs) > 0; es ? ' + m[1] + ' : ' + m[2], c); };
  ok('español: +0,59 % (coma y espacio fino)', fmt(0.59, true) === '+0,59 %', JSON.stringify(fmt(0.59, true)));
  ok('español: −1,20 % (menos tipográfico)', fmt(-1.2, true) === '−1,20 %');
  ok('inglés: +0.59%', fmt(0.59, false) === '+0.59%');
  ok('un −0,001 % redondeado a 0 no lleva signo menos', fmt(-0.001, true) === '+0,00 %');
}
ok('ningún toFixed(2)}% crudo en el tooltip', !/_ttPctEl\.textContent = `\$\{sign\}\$\{pct\.toFixed\(2\)\}%`/.test(core));
ok('cache-bust del núcleo de gráficos subido', /services\/aurix-chart-core\.js\?v=(25|26)/.test(html));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
