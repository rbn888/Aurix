'use strict';
// AURIX-SETTINGS-TITLE-harness — v876 · P1-10: el modal se titula como la sección abierta.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-SETTINGS-TITLE — v876 · P1-10\n');
ok('a cada sección con su título (las mismas claves que el menú)', /const _TITLE_KEY = \{ account: 'acProfile', notifications: 'acNotifications', prefs: 'acPreferences', plan: 'settingsPlanTitle', data: 'acSecurity', help: 'acHelp' \};/.test(app));
ok('b la clave i18n se reasigna (cambiar de idioma lo conserva)', /tEl\.setAttribute\('data-i18n', k\); tEl\.textContent = t\(k\);/.test(app));
ok('c abrir una sección desde el menú retira también el velo móvil', /document\.querySelectorAll\('\.menu-backdrop\.open'\)\.forEach\(b => b\.classList\.remove\('open'\)\)/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
