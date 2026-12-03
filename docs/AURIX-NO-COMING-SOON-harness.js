'use strict';
// AURIX-NO-COMING-SOON-harness — v876 · P1-12 (D-10): lo que no tiene fecha no se anuncia.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-NO-COMING-SOON — v876 · P1-12\n');
ok('a Exportar e Importar ocultos y aún desactivados', /id="settingsExportBtn" disabled hidden>/.test(html) && /id="settingsImportBtn" disabled hidden>/.test(html));
ok('b «Otros activos · Próximamente» oculto en ¿Qué quieres añadir?', /data-pick="other" disabled aria-disabled="true" aria-label="Otros activos \(próximamente\)" hidden>/.test(html));
ok('c el aviso «Próximamente» de Notificaciones oculto (queda «No tienes notificaciones»)', /<span class="ac-soon" data-i18n="acSoon" hidden>/.test(html));
ok('d ningún display del componente lo hace reaparecer', /\.settings-action\[hidden\], \.add-v2-card\[hidden\], \.ac-soon\[hidden\] \{ display: none !important; \}/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
