// Cierre 17M · P09 — el esqueleto de la variación de una fila de Mercado se anuncia en el idioma activo
// («Cargando…» / «Loading…», clave existente bootLoading), no con un «Loading» fijo en inglés.
const fs = require('fs'); const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
ok('sin aria-label="Loading" fijo en la fila de Mercado', !/col-change-skeleton" aria-label="Loading"/.test(app));
ok('el esqueleto de la variación usa t(\'bootLoading\')', /col-change-skeleton" aria-label="\$\{[^}]*t\('bootLoading'\)[^}]*\}"/.test(app));
ok('bootLoading existe en ES y EN', /bootLoading:\s+'Cargando…'/.test(app) && /bootLoading:\s+'Loading…'/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
