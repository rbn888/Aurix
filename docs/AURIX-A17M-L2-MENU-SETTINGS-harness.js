'use strict';
// AURIX-A17M-L2-MENU-SETTINGS — Bloque 17M · Lote 2 · P14: menú y pestañas de Configuración en la MISMA secuencia, y la
// versión en un solo sitio (Ayuda y soporte), dicha como lo que es.
// Antes: el menú iba Cuenta · Notificaciones · Preferencias · Membresía · Datos y seguridad · Ayuda y soporte, y el
// carril Cuenta · Preferencias · Membresía · Notificaciones · Ayuda y soporte · Datos y seguridad. El orden del menú es
// el contrato de ACCOUNT CENTER V1 (Membresía tras Preferencias, decisión del fundador), así que el carril se alinea
// con él. «BUILD v954» se pintaba debajo de CADA sección; ahora vive sólo en Ayuda y soporte como «Versión de la app».
// El acceso mostraba «Aurix • v1.0», una numeración distinta que nadie mantenía: se retira.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const login = fs.readFileSync(path.join(root, 'login.html'), 'utf8');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A17M-L2-MENU-SETTINGS\n');
const menu = [...html.matchAll(/data-account-section="([a-z]+)"/g)].map(m => m[1]);
const rail = [...html.matchAll(/class="settings-nav-item[^"]*" role="tab" data-settings-pane="([a-z]+)"/g)].map(m => m[1]);
ok('el menú conserva su contrato (ACCOUNT CENTER V1 + Membresía tras Preferencias)', JSON.stringify(menu) === JSON.stringify(['account', 'notifications', 'prefs', 'plan', 'data', 'help']), menu.join(','));
ok('el carril de Configuración sigue la MISMA secuencia que el menú', JSON.stringify(rail) === JSON.stringify(menu), rail.join(','));
const help = (() => { const i = html.indexOf('id="settingsSectionHelp"'); return html.slice(i, html.indexOf('</section>', i)); })();
ok('la versión vive dentro de Ayuda y soporte', /id="settingsBuildVersion"/.test(help));
ok('…y en ningún otro sitio de Configuración (no se repite bajo cada sección)', (html.match(/id="settingsBuildVersion"/g) || []).length === 1 && (html.match(/class="settings-techinfo"/g) || []).length === 1);
const ti = app.indexOf('const T = {'); const cx = {}; vm.createContext(cx); vm.runInContext('var T = ' + braceSlice(app, ti + 'const T = '.length - 1) + ';', cx);
ok('se dice qué es: «Versión de la app» / «App version» (no «BUILD»)', cx.T.es.settingsBuild === 'Versión de la app' && cx.T.en.settingsBuild === 'App version', cx.T.es.settingsBuild + ' / ' + cx.T.en.settingsBuild);
ok('el valor sigue siendo el identificador real publicado (AURIX_BUILD), no un literal', /_sbv\.textContent=String\(window\.AURIX_BUILD\)\.split\('-'\)\[0\]/.test(html));
ok('el acceso ya no enseña otra numeración («v1.0»)', !/Aurix &bull; v1\.0/.test(login) && !/beta-version">[^<]*v\d/.test(login));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
