'use strict';
// AURIX-STABLE-WIDTH-TABS-harness — v917 · L6: cambiar de pestaña no mueve cabecera ni cuadrícula. Con barras de
// desplazamiento siempre visibles la barra aparecía/desaparecía según el largo de la pestaña (~15 px de salto);
// se reserva su hueco en escritorio. (Medido con barras reales: cabecera 945 px en pestaña corta y larga.)
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-STABLE-WIDTH-TABS\n');
ok('hueco de la barra reservado en escritorio', /@media \(min-width: 769px\) \{ html \{ scrollbar-gutter: stable; \} \}/.test(css));
ok('no en móvil (barras superpuestas; el recorte iOS de ≤560px sigue intacto)', !/@media \(max-width[^)]*\)[^{]*\{[^}]*scrollbar-gutter: stable/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
