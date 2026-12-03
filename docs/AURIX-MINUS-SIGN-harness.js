'use strict';
// AURIX-MINUS-SIGN-harness — v876 · P2-06: un solo convenio de signo y porcentaje en Mercado, ficha y Panel.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function braceSlice(s, i) { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return s.slice(i, k + 1); } } return null; }
function fnSrc(n) { const i = app.search(new RegExp('\\nfunction ' + n + '\\(')); return braceSlice(app, i + 1); }
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-MINUS-SIGN — v876 · P2-06\n');
const c = { lang: 'es', Intl, Number, Math };
vm.createContext(c);
vm.runInContext(fnSrc('_aurixPctDigits') + fnSrc('_dshFmtPct') + fnSrc('safeChange') + '; this.s = safeChange; this.f = _dshFmtPct;', c);
ok('1 Mercado es: «−1,87 %» con menos tipográfico y espacio fino', c.s(-1.87) === '−1,87 %', c.s(-1.87));
ok('2 Mercado es: igual que el Panel para el mismo valor', c.s(-1.87) === c.f(-1.87).text && c.s(0.06) === c.f(0.06).text, [c.s(0.06), c.f(0.06).text]);
ok('3 el cero real sigue siendo «+0,00 %»', c.s(0) === '+0,00 %', c.s(0));
c.lang = 'en';
ok('4 Mercado en: «−1.87%»', c.s(-1.87) === '−1.87%', c.s(-1.87));
ok('5 ficha del activo: el % de la plusvalía usa el formateador del Panel', /pnlEl\.textContent = `\$\{sign\}\$\{formatBase\(pnl\.abs\)\} \(\$\{\(typeof _dshFmtPct === 'function'\) \? _dshFmtPct\(pnl\.pct\)\.raw/.test(app));
ok('6 cifra compacta del Panel: negativo con «−»', /const a = Math\.abs\(n\), sign = n < 0 \? '−' : '';/.test(fnSrc('_dshMoneyCompact')));
ok('7 ningún formateador de % visible vuelve a «-» + «%» pegado', !/\$\{val >= 0 \? '\+' : '-'\}/.test(app) && !/pnl\.pct < 0 \? '-' : sign/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
