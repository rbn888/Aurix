// v956 · A4 — una clave de Seguimiento guardada sin normalizar («VG-WLD») equivale a la normalizada («VGWLD»):
// estrella llena, quitarla la quita y no se duplica. Sólo se ignoran guiones y barras: el sufijo de bolsa
// distingue (MSFT.TO ≠ MSFT). La lista guardada no se reescribe. Navegador: cierre-a1-a3-a4.mjs (A4).
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } };
const m = app.match(/  function _wlSameKey\(a, b\) \{[^\n]*\}/);
ok('existe la equivalencia de claves _wlSameKey', !!m);
let same = null; try { same = vm.runInNewContext('(' + m[0].trim().replace(/^function _wlSameKey/, 'function') + ')'); } catch (e) {}
ok('VG-WLD = VGWLD y vg-wld = VGWLD', !!same && same('VG-WLD', 'VGWLD') && same('vg-wld', 'VGWLD'));
ok('el sufijo de bolsa distingue: MSFT.TO ≠ MSFT; AAPL ≠ MSFT; vacío nunca coincide', !!same && !same('MSFT.TO', 'MSFT') && !same('AAPL', 'MSFT') && !same('', '') && !same(null, 'X'));
ok('includes, add y remove usan la equivalencia', /includes:\s+key => _list\.includes\(key\) \|\| _list\.some\(k => _wlSameKey\(k, key\)\)/.test(app) && /add\(key\)\s+\{ if \(!_list\.includes\(key\) && !_list\.some\(k => _wlSameKey\(k, key\)\)\)/.test(app) && /remove\(key\)\s+\{ _list = _list\.filter\(k => k !== key && !_wlSameKey\(k, key\)\)/.test(app));
ok('la hidratación remota no se toca (la lista guardada no se reescribe)', /_hydrate\(list\)\s+\{ _list = Array\.isArray\(list\) \? \[\.\.\.list\] : \[\]; _persist\(\); _notify\(\); \}/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
