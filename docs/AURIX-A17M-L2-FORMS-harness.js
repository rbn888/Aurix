'use strict';
// AURIX-A17M-L2-FORMS — Bloque 17M · Lote 2 · formularios de liquidez, transacción, aumento y reducción (`.modal--sm`).
// Antes, en escritorio (≥ 901 px) la regla de ADD-V4.2 pensada para el alta de activo en dos columnas
// (`.modal-overlay.open .modal { max-width: 980px; min-height: 640px }`) se aplicaba también a estos cuatro modales:
// un formulario de tres campos medía 980 × 640 px y su confirmación se estiraba 930 px, con media pantalla vacía.
// Ahora vuelven a su ancho compacto, con la altura de su contenido; el alta de activo conserva sus 980 px.
// Objetivos táctiles: la confirmación mide al menos 44 px y moneda, origen y tipo ganan un área de toque de 44 px
// sin cambiar su dibujo (mismo patrón que los cierres de modal). Colores, textos y orden de campos no cambian.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(process.env.AURIX_CSS || path.join(__dirname, '..', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A17M-L2-FORMS\n');
const sm = [...html.matchAll(/<div class="modal modal--sm[^"]*">/g)].length;
ok('los cuatro formularios siguen siendo .modal--sm (reducir, aumentar, liquidez, transacción)', sm === 4, sm);
const desk = /@media \(min-width: 901px\)\s*\{\s*\.modal-overlay\.open \.modal\.modal--sm\s*\{([^}]*)\}/.exec(css);
ok('escritorio: .modal--sm recupera un ancho compacto (≤ 480 px)', desk && /max-width:\s*(4[0-7]\d|480)px/.test(desk[1]), desk && desk[1]);
ok('escritorio: .modal--sm toma la altura de su contenido (sin los 640 px del alta)', desk && /min-height:\s*0/.test(desk[1]));
ok('el alta de activo conserva su hoja de 980 px (regla ADD-V4.2 intacta)', /\.modal-overlay\.open \.modal \{\s*max-width: 980px;\s*width: 100%;\s*min-height: 640px;/.test(css));
ok('confirmación de los formularios (y del alta de activo): al menos 44 px de alto', /\.modal--sm \.btn-submit, #btnSubmitAsset\s*\{[^}]*min-height:\s*44px/.test(css));
const hit = /\.modal--sm :is\(\.liq-btn, \.liq-source-pill, \.type-btn\)::after\s*\{([^}]*)\}/.exec(css);
ok('moneda, origen y tipo: área de toque de 44 px sin cambiar su dibujo', hit && /height:\s*max\(100%, 44px\)/.test(hit[1]) && /pointer-events:\s*inherit/.test(hit[1]));
ok('…y son contenedor de esa área (position: relative)', /\.modal--sm :is\(\.liq-btn, \.liq-source-pill, \.type-btn\)\s*\{\s*position:\s*relative/.test(css));
ok('en táctil, las filas de origen se separan lo justo para que las áreas no se pisen', /@media \(pointer: coarse\)\s*\{\s*\.liq-source-row\s*\{\s*row-gap:\s*1[4-9]px/.test(css));
ok('una sola acción primaria por formulario (un único .btn-submit en cada uno)', ['reduceForm', 'addForm', 'liquidityForm', 'txForm'].every(id => {
  const i = html.indexOf('id="' + id + '"'), j = html.indexOf('</form>', i); return (html.slice(i, j).match(/class="btn-submit/g) || []).length === 1; }));
// Cierre 17M §4 — secundarios compactos: las dos monedas de liquidez ya no se reparten todo el ancho (comparativa A/B/C);
// el segmentado Compra/Venta conserva su carril completo y la acción principal no se estrecha.
const cur = /\.modal--sm \.type-toggle:has\(\.liq-btn\)\s*\{([^}]*)\}\s*\.modal--sm \.liq-btn\s*\{([^}]*)\}/.exec(css);
ok('monedas de liquidez compactas (sin flex: 1 a todo el ancho)', cur && /justify-content:\s*flex-start/.test(cur[1]) && /flex:\s*0 0 auto/.test(cur[2]) && /min-width:\s*\d+px/.test(cur[2]));
ok('el segmentado Compra/Venta y la acción principal no se estrechan', !/#txTypeToggle \.type-btn\s*\{[^}]*flex:\s*0 0 auto/.test(css) && !/\.modal--sm \.btn-submit[^{]*\{[^}]*width:\s*auto/.test(css));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
