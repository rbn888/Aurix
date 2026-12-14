'use strict';
// AURIX-EVO-RETURN-SPLIT-harness — v875 · P0-10 (INT-08): «Valor» separa lo aportado de lo ganado.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-EVO-RETURN-SPLIT — v875 · P0-10 + v876 · P0-04\n');
ok('a el cambio de valor dice que incluye aportaciones (es/en)', /intv6_k_val_chg: 'Cambio de valor \(con aportaciones\)'/.test(src) && /intv6_k_val_chg: 'Value change \(incl\. contributions\)'/.test(src));
ok('b la rentabilidad sale del MISMO owner que la pestaña «Rentabilidad» (TWR, misma ventana)', /_intv21EvoSeries\('return', sel\.win\)/.test(src));
ok('c con la historia sin confirmar no se publica (misma retención que «Rentabilidad»)', /rs = \(!held && typeof _intv21EvoSeries === 'function'\)/.test(src));
ok('d sin cifra fiable: «No disponible», nunca un cero', /intv875_ret_na: 'No disponible'/.test(src) && /intv875_ret_na: 'Not available'/.test(src) && /Number\.isFinite\(rv\) \? _intv21Pct\(rv, 2, true\) : _intv4T\('intv875_ret_na'\)/.test(src));
ok('e cuatro cifras en 2×2', /\.intv22-stats:has\(> div:nth-child\(4\)\) \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/.test(css) && /:has\(> div:nth-child\(4\)\) > div:last-child \{ grid-column: auto; \}/.test(css));
// v876 · P0-04 — el titular nunca deja «subió» solo con aportaciones dentro.
ok('f v876 titular con rentabilidad: la MISMA cifra que el KPI (rv)', /_intv4T\('intv876_h_value_' \+ dir \+ '_ret', _lead, _intv21Pct\(rv, 2, true\)\)/.test(src));
// F1 (14-12) re-decide g: sin rentabilidad separable el titular NO dice «subió/bajó» (se leía como ganancia).
ok('g v876 sin rentabilidad calculable: lo dice, no afirma ganancia', /_intv4T\('intv876_h_value_' \+ dir \+ '_nort', _lead\)/.test(src)
  && /intv876_h_value_(up|down)_nort: l => `\$\{l\}, el valor registrado de tu cartera cambió con aportaciones y retiradas incluidas\. Aún no hay datos suficientes para saber qué parte fue rentabilidad\.`/.test(src)
  && /intv876_h_value_(up|down)_nort: l => `\$\{l\}, your recorded portfolio value changed with contributions and withdrawals included\. There is not enough data yet to tell how much was return\.`/.test(src)
  && !/intv876_h_value_(up|down)_nort: l => `[^`]*(subió|bajó| rose| fell)/.test(src));
ok('h v876 sólo con dirección (subió/bajó); «se mantuvo» y demás quedan igual', /if \(dir === 'up' \|\| dir === 'down'\) \{\n      const _lead = _intv22WinLead\(sel\.win, st\.a\.ts\);/.test(src));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
