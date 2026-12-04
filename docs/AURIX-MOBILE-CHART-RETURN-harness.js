'use strict';
// AURIX-MOBILE-CHART-RETURN-harness — v879
// CONTRATO: al volver al Panel en móvil, el gráfico se repinta desde el estado actual (se olvida la firma
// visual que hacía saltarse el repintado). Sólo móvil; sin tocar datos ni motor; escritorio intacto.
const fs = require('fs'), vm = require('vm'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
const i = app.indexOf('function _applyTab'), home = app.slice(app.indexOf("if (tab === 'home') {", i), app.indexOf("} else if (tab === 'workspace') {", i));
const blk = home.slice(home.indexOf('v879 · GRÁFICO MÓVIL AL VOLVER'), home.indexOf('AURIX-MOBILE-CATEGORY-POLISH-1'));
console.log('AURIX-MOBILE-CHART-RETURN\n');
ok('1 · el bloque vive en la rama home de _applyTab, después de render()', !!blk && home.indexOf('render();') < home.indexOf('v879 · GRÁFICO MÓVIL AL VOLVER'));
const code = blk.slice(blk.indexOf('if (typeof window'));
function run(mobile) {
  const cx = { window: { AURIX_MOBILE_SAFE: mobile }, _aurixLastVisualSig: { mobile: 'sig-viejo', desktop: 'd' }, activeRange: '30d', calls: [] };
  cx.scheduleAurixMobileLite = r => cx.calls.push(r);
  vm.createContext(cx); vm.runInContext(code, cx); return cx;
}
const m = run(true);
ok('2 · móvil: se olvida la firma y se programa un repintado del rango activo', m._aurixLastVisualSig.mobile === null && m.calls.length === 1 && m.calls[0] === '30d');
ok('3 · móvil: la firma de escritorio no se toca', m._aurixLastVisualSig.desktop === 'd');
const d = run(false);
ok('4 · escritorio: nada cambia', d._aurixLastVisualSig.mobile === 'sig-viejo' && d.calls.length === 0);
ok('5 · el pintor móvil sigue saltándose repintados idénticos (la deduplicación no se ha quitado)', /if \(_hasLine && _aurixLastVisualSig\.mobile === _sig\) \{ st\.rendered = true; return; \}/.test(app));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
