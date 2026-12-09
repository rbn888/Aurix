'use strict';
// AURIX-SEARCH-EMPTY-INFLOW-harness — v916 · M6/M13: «Sin resultados» ya no tapa «Buscar por ISIN». En móvil la
// hoja es baja y el panel absoluto quedaba recortado encima del botón; el estado vacío va EN EL FLUJO.
// El «activo propio» se retiró de esta versión: su marca no sobrevive a la persistencia y la captura de servidor
// cotiza por símbolo (revisión financiera v916). Vuelve cuando ambos lo respeten.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-SEARCH-EMPTY-INFLOW\n');
const rs = app.slice(app.indexOf('function renderSuggestions('), app.indexOf('function closeSuggestions('));
ok('vacío en el flujo; con resultados vuelve a flotar', /classList\.toggle\('is-empty', !loadingHtml\)/.test(rs) && /classList\.remove\('is-empty'\)/.test(rs));
ok('CSS: estático, sin altura máxima ni sombra flotante', /\.asset-suggestions\.open\.is-empty \{ position: static; margin-top: 8px; max-height: none; box-shadow: none; \}/.test(css));
ok('sin vía de «activo propio» a medias', !/data-sugg-act|_aurixManualCustom|priceSource/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
