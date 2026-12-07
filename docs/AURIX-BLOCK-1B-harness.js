'use strict';
// AURIX-BLOCK-1B-harness — v891 (feedback del founder 07-12 sobre v889)
// CONTRATO: «+ Añadir» con texto en el Patrimonio móvil; barra inferior de 4 secciones (sin «Buscar»); en Mercado
// móvil fuera «En tu patrimonio»/«Cotiza en» (se cortaban); icono de la ficha de Mercado en disco; más aire entre
// el % y su rótulo y entre los puntos de arrastre y la cifra.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-BLOCK-1B — v891\n');
ok('1 · «+ Añadir» con texto traducido', /<button class="fab-trigger" id="portfolioFab"><span class="fab-plus" aria-hidden="true">\+<\/span><span class="fab-label" data-i18n="fabAdd">Añadir<\/span><\/button>/.test(html) && /fabAdd:          'Añadir'/.test(app) && /fabAdd:          'Add'/.test(app));
const nav = html.slice(html.indexOf('<nav class="bottom-nav" id="bottomNav">'), html.indexOf('</nav>', html.indexOf('id="bottomNav"')));
ok('2 · barra inferior: Panel, Mercado, Inteligencia y Espacio (sin «Buscar»)', !/data-tab="search"/.test(nav) && (nav.match(/data-tab="/g) || []).length === 4 && /const NAV_ORDER = \['home', 'market', 'intelligence', 'workspace'\];/.test(app));
const i = css.indexOf('v891 · BLOQUE 1b'); const blk = i >= 0 ? css.slice(i) : '';
ok('3 · Mercado móvil sin las etiquetas que se cortaban', /#marketList \.mkt-id-owned, #marketList \.mkt-id-quote \{ display: none; \}/.test(blk) && /class="mkt-id-quote"/.test(app));
ok('4 · ficha de Mercado: icono en disco', /#marketPreviewOverlay \.mkt-prv-icon \{ border-radius: 50%; box-shadow: none; \}/.test(blk));
ok('5 · aire: % ↔ rótulo y agarre ↔ cifra', /\.cat-card \.cat-card-return \{ gap: 5px; \}/.test(blk) && /\.cat-card \.cat-card-content \{ margin-left: 8px; \}/.test(blk));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
