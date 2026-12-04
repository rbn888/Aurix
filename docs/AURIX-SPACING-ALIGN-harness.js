'use strict';
// AURIX-SPACING-ALIGN-harness — v876 · P2-08: espaciado y alineación premium, sólo presentación.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-SPACING-ALIGN — v876 · P2-08\n');
// v884 · el bloque termina en la siguiente cabecera de versión: antes llegaba al FINAL del fichero y la
// prueba 8 se tragaba bloques posteriores que no son suyos (p. ej. el estado vacío del gráfico de v884).
const _blkStart = css.indexOf('v876 · P2-08 — ESPACIADO Y ALINEACIÓN');
const _blkEnd = css.slice(_blkStart + 10).search(/\n\/\* v8\d\d /);
const blk = _blkEnd < 0 ? css.slice(_blkStart) : css.slice(_blkStart, _blkStart + 10 + _blkEnd);
const alpha = (re) => Number((blk.match(re) || [])[1]);
ok('1 asa de arrastre visible en reposo (≥ 0,5) y más aún en táctil', alpha(/\.dash-grip \{ width: 18px; color: rgba\(170,194,236,([\d.]+)\); \}/) >= 0.5
  && alpha(/@media \(hover: none\) \{ \.dash-grip \{ color: rgba\(170,194,236,([\d.]+)\); \} \}/) > alpha(/\.dash-grip \{ width: 18px; color: rgba\(170,194,236,([\d.]+)\); \}/));
ok('2 pie de categoría con la altura de la fila de logos (el % no baja sin logos)', /@media \(min-width: 769px\) \{ \.cat-card \.cat-card-foot \{ min-height: 46px; \} \}/.test(blk));
ok('3 acciones del patrimonio: 36 px, las dos iguales', /\.summary-footer \.btn-summary-action \{ min-height: 36px; padding: 0 16px; border-radius: 10px; \}/.test(blk));
ok('4 Comparador en Espacio con superficie propia (no texto suelto sobre el lienzo)', /\.wsh-cmp-view \.intv14-cmp \{\s*padding: 18px 20px; border-radius: 18px;\s*border: 1px solid rgba\(74,130,240,0\.16\);/.test(blk));
ok('5 la superficie gana a la regla antigua que la quitaba (va después en la cascada)', css.lastIndexOf('.wsh-cmp-view .intv14-cmp {') > css.indexOf('background: transparent;\n  border: none;\n  box-shadow: none;\n  padding-top: 0;'));
ok('6 Interés compuesto: la curva ocupa su columna y compensa texto y trazo', /\.aurix-wsh\.wsh-cmpd-view \.wstool-chart svg \{ max-width: none; max-height: 260px; \}/.test(blk)
  && /\.aurix-wsh\.wsh-cmpd-view \.wsp-axis-x \{ font-size: 7px; \}/.test(blk));
ok('7 meta del patrimonio en móvil: grupos enteros, sin columnas descuadradas', /\.summary-meta \{ flex-wrap: wrap;[^}]*\}\s*\.summary-meta > #assetCount, \.summary-meta > \.update-indicator \{ white-space: nowrap; \}\s*\.summary-meta > \.summary-divider \{ display: none; \}/.test(blk));
ok('8 nada de este bloque toca el gráfico del Panel ni el carrusel móvil', !/wsc-|mobile-slide|portfolio-mobile-slider|chart-wrap|wealthCurve/.test(blk));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
