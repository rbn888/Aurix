'use strict';
// AURIX-EVO-RETURN-SPLIT-harness — v875 · P0-10 (INT-08): «Valor» separa lo aportado de lo ganado.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-EVO-RETURN-SPLIT — v875 · P0-10\n');
ok('a el cambio de valor dice que incluye aportaciones (es/en)', /intv6_k_val_chg: 'Cambio de valor \(con aportaciones\)'/.test(src) && /intv6_k_val_chg: 'Value change \(incl\. contributions\)'/.test(src));
ok('b la rentabilidad sale del MISMO owner que la pestaña «Rentabilidad» (TWR, misma ventana)', /_intv21EvoSeries\('return', sel\.win\)/.test(src));
ok('c con la historia sin confirmar no se publica (misma retención que «Rentabilidad»)', /rs = \(!held && typeof _intv21EvoSeries === 'function'\)/.test(src));
ok('d sin cifra fiable: «No disponible», nunca un cero', /intv875_ret_na: 'No disponible'/.test(src) && /intv875_ret_na: 'Not available'/.test(src) && /Number\.isFinite\(rv\) \? _intv21Pct\(rv, 2, true\) : _intv4T\('intv875_ret_na'\)/.test(src));
ok('e cuatro cifras en 2×2', /\.intv22-stats:has\(> div:nth-child\(4\)\) \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/.test(css) && /:has\(> div:nth-child\(4\)\) > div:last-child \{ grid-column: auto; \}/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
