'use strict';
// AURIX-A17M-L2-IMPORT-FOCUS — Bloque 17M · Lote 2 · P13: importar con foco y vuelta al origen, y la zona destructiva aparte.
// Antes: al abrir Importar desde Configuración el foco se quedaba en el botón del menú (detrás de la hoja); al cancelar
// (✕, Escape o fondo) no se volvía a ningún sitio; y «Resetear cartera» compartía grupo con Importar y Diagnóstico.
// Ahora: la hoja tiene nombre (su título) y el foco entra en él; al CANCELAR se vuelve al origen —Configuración ›
// Datos y seguridad con el foco en «Importar datos», o el botón «Añadir» que abrió el alta—; tras un alta correcta
// NO se reabre nada (manda el aviso del alta). El acceso desde «Añadir» ya existía y se conserva tal cual.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function braceSlice(s, i) { let k = s.indexOf('{', i), d = 0; for (; k < s.length; k++) { const c = s[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) { k++; break; } } } return s.slice(i, k); }
function fnSrc(n) { const i = app.indexOf('function ' + n + '('); if (i < 0) return ''; return braceSlice(app, i); }
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A17M-L2-IMPORT-FOCUS\n');
const open = fnSrc('aurixOpenImport'), back = fnSrc('_aurixImpReturn'), rec = fnSrc('_aurixRecClose');
ok('la hoja de importar se nombra con su título (aria-labelledby)', /aria-labelledby', 'impTitle'/.test(open) && /<h3 class="imp-title" id="impTitle" tabindex="-1">/.test(fnSrc('_impRenderPick')));
ok('al abrir, el foco entra en el título de la hoja', /getElementById\('impTitle'\);\s*if \(_h\) _h\.focus\(/.test(open));
ok('Configuración abre la importación diciendo su origen', /closeSettingsPanel\(\); \} catch \(_\) \{\}\s*aurixOpenImport\('settings'\);/.test(app));
ok('«¿Tienes muchos? Impórtalos…» abre la importación con origen «Añadir» (enlace intacto)', /closest\('#addImportLink'\)[\s\S]{0,160}aurixOpenImport\('add'\);/.test(app) && /imp_add_link:\s+'¿Tienes muchos\? Impórtalos desde Excel o CSV'/.test(app));
ok('cancelar (✕, Escape o fondo) pasa por un único punto que devuelve al origen', /if \(id === 'importOverlay'\) _aurixImpReturn\(\);/.test(rec));
ok('origen Configuración ⇒ reabre Datos y seguridad con el foco en «Importar datos»', /openSettingsPanel\('data'\)/.test(back) && /settingsImportBtn/.test(back));
ok('origen Añadir ⇒ el foco vuelve al botón «Añadir» visible', /btnAdd/.test(back) && /portfolioFab/.test(back));
ok('tras un alta correcta no se vuelve a ningún origen', /_aurixImpOrigin = null;[^\n]*\n  save\(\);\n  render\(true\);\n  _aurixImpClose\(\);\s*try \{ _flashAssetCard/.test(app));
ok('el origen se consume una sola vez', /const o = _aurixImpOrigin; _aurixImpOrigin = null;/.test(back));
const data = (() => { const i = html.indexOf('id="settingsSectionData"'); return html.slice(i, html.indexOf('</section>', i)); })();
const groups = [...data.matchAll(/<div class="settings-actions[^"]*">([\s\S]*?)\n        <\/div>/g)].map(m => m[0]);
ok('«Resetear cartera» va en su propio grupo, separado de Importar y Diagnóstico', groups.length === 2 && /settingsResetBtn/.test(groups[1]) && !/settingsImportBtn|settingsDiagBtn/.test(groups[1]) && /settingsImportBtn/.test(groups[0]), groups.length);
ok('…sigue en rojo y sin título «Zona peligrosa»', /settings-action settings-action--danger" id="settingsResetBtn"/.test(data) && !/Zona peligrosa/.test(data.replace(/<!--[\s\S]*?-->/g, '')));
ok('el texto «Importar datos» no cambia', /data-i18n="settingsImport">Importar datos</.test(html));
// Cierre 17M · P13 — tras leer el archivo el contenido de la hoja se sustituye y el foco caía en <body>; y con el
// teclado abierto el pie fijo (.imp-actions, sticky) tapaba el último campo de cantidad.
const review = fnSrc('_impRenderReview');
ok('la revisión se nombra con su propio título y el foco entra en él tras leer el archivo', /<h3 class="imp-title" id="impTitle" tabindex="-1">\$\{escHtml\(t\('imp_review_title'\)\)\}<\/h3>/.test(review) && /getElementById\('impTitle'\)[^;]*;\s*if \(_h\) _h\.focus\(/.test(review));
const cssAll = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
ok('el pie fijo no tapa el campo enfocado: la hoja reserva su alto al desplazar (scroll-padding-bottom)', /\.rec-sheet\.imp-sheet\s*\{[^}]*scroll-padding-bottom:\s*\d+px/.test(cssAll));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
