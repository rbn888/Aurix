'use strict';
// AURIX-MOBILE-MENU-harness — v876 · P1-04: menú móvil con velo, scroll propio y salida confirmada.
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-MOBILE-MENU — v876 · P1-04\n');
ok('a velo atenuado al abrir y se retira al cerrar', /backdrop\.className = 'menu-backdrop'/.test(app) && /backdrop\.classList\.add\('open'\)/.test(app) && /if \(backdrop\) backdrop\.classList\.remove\('open'\)/.test(app));
ok('b el velo queda BAJO la cabecera que contiene el menú (z 59 < 60): no tapa las opciones', /\.menu-backdrop \{ display: block; position: fixed; inset: 0; z-index: 59;/.test(css));
ok('c el menú tiene scroll propio y no llega a la barra inferior', /\.menu-panel \{ max-height: calc\(100dvh - 150px - env\(safe-area-inset-bottom, 0px\)\); overflow-y: auto;/.test(css));
ok('d «Cerrar sesión» pide confirmación estándar, no la hoja de opciones (es/en · v886)', /const ok = await _aurixConfirm\(\{ title: t\('menuLogout'\), message: t\('menuLogoutConfirm'\), confirmLabel: t\('menuLogout'\), cancelLabel: t\('wsmodal_cancel'\), danger: true \}\);\s*if \(ok\) signOut\(\);/.test(app) && /menuLogoutConfirm:        '¿Cerrar sesión en este dispositivo\?'/.test(app) && /menuLogoutConfirm:        'Sign out on this device\?'/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
