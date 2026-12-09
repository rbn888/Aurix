'use strict';
// AURIX-SEARCH-EMPTY-CUSTOM-harness — v916 · M6/M13: «Sin resultados» deja de ser un callejón y deja de tapar
// «Buscar por ISIN». El estado vacío va en el flujo (la hoja crece) y ofrece añadir lo buscado como ACTIVO
// PROPIO por el alta manual existente, con precio OBLIGATORIO (sin él, su valor sería un 1 inventado).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-SEARCH-EMPTY-CUSTOM\n');
const rs = app.slice(app.indexOf('function renderSuggestions('), app.indexOf('function closeSuggestions('));
ok('vacío: botón «Añadir … como activo propio» y nota de que no cotiza', /data-sugg-act="custom"/.test(rs) && /searchEmptyNote/.test(rs));
ok('mientras carga, no se ofrece (no es «no existe» todavía)', /if \(!loadingHtml && _q\)/.test(rs));
ok('entra por el alta manual existente con el nombre, el tipo de la categoría y la moneda del usuario', /enterManualMode\('', \{ name: _q\.slice\(0, 60\), type, custom: true, currency: \(typeof baseCurrency/.test(rs));
ok('sin categoría clara (metales, «todos») → «otros», nunca «acción» inventada', /\[String\(f\)\.toLowerCase\(\)\] \|\| 'other';/.test(rs));
ok('se guarda marcado como precio del usuario', /\.\.\.\(_aurixManualCustom \? \{ priceSource: 'manual' \} : \{\}\)/.test(app));
ok('…y NINGUNA ruta le pone cotización: migración, sobrescritura, gráfico, mercado, diagnóstico',
  /&& a\.ticker && a\.priceSource !== 'manual'\) \{\s*a\.marketSymbol = a\.ticker\.toUpperCase\(\)/.test(app)
  && /a\.marketSymbol && marketPrices\[a\.marketSymbol\] && a\.priceSource !== 'manual'/.test(app)
  && /if \(a\.priceSource === 'manual'\) return null;   \/\/ v916 · activo propio: no hay serie/.test(app)
  && /if \(asset\.priceSource === 'manual'\) return null;   \/\/ v916 · activo propio: no cotiza/.test(app)
  && /a\.priceSource !== 'manual' && \(a\.marketSymbol \|\| a\.ticker\)/.test(app));
ok('vacío EN EL FLUJO (no tapa nada); con resultados vuelve a flotar', /classList\.toggle\('is-empty', !loadingHtml\)/.test(rs) && /classList\.remove\('is-empty'\)/.test(rs) && /\.asset-suggestions\.open\.is-empty \{ position: static;/.test(css));
ok('activo propio: precio obligatorio (sin él no se guarda)', /if \(_aurixManualCustom && !\(price > 0\)\) \{[\s\S]{0,200}return;/.test(app));
ok('el rótulo dice «obligatorio» y vuelve a «opcional» al salir', /_aurixManualPriceLabel\(_aurixManualCustom\)/.test(app) && /_aurixManualCustom  = false;\s*_aurixManualPriceLabel\(false\);/.test(app));
ok('textos en los dos idiomas', (app.match(/searchEmptyCustom: q =>/g) || []).length === 2 && (app.match(/manualPriceRequired:/g) || []).length === 2);
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
