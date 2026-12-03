'use strict';
// AURIX-RESIZE-REPAINT-harness — v876 · P0-12: al cruzar de móvil a escritorio se repinta el gráfico y el
// donut de escritorio (antes quedaban en blanco hasta cambiar de pestaña). El camino móvil no cambia.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-RESIZE-REPAINT — v876 · P0-12\n');
const i = app.indexOf('const _onAurixViewportChange = () => {'), blk = app.slice(i, app.indexOf("window.addEventListener('orientationchange', _onAurixViewportChange", i));
ok('a móvil: igual que antes (initMobileCharts + updateChart + updateDonut)', /if \(window\.innerWidth <= 768\) \{\n        try \{ initMobileCharts\(\); \} catch \(_\) \{\}\n        try \{ if \(typeof updateChart === 'function'\) updateChart\(true\); \} catch \(_\) \{\}\n        try \{ if \(typeof updateDonut === 'function'\) updateDonut\(\);     \} catch \(_\) \{\}/.test(blk));
ok('b escritorio: repinta SÓLO al cruzar desde móvil', /if \(_aurixViewportWasMobile\) \{\n          try \{ if \(typeof updateChart === 'function'\) updateChart\(true\); \} catch \(_\) \{\}/.test(blk));
ok('c el estado del cruce se actualiza tras cada cambio', /_aurixViewportWasMobile = window\.innerWidth <= 768;\n    \}, 200\);/.test(blk) && /let _aurixViewportWasMobile = window\.innerWidth <= 768;/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
