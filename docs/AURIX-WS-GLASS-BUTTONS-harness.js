'use strict';
// AURIX-WS-GLASS-BUTTONS-harness — v915 · botones de cristal con relieve en Espacio (petición del founder).
// Sólo una capa visual: brillo por background-image (el color de cada estado se conserva), relieve por
// box-shadow, sube al pasar, se hunde al pulsar, sin movimiento con «reducir movimiento».
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-WS-GLASS-BUTTONS\n');
const i = css.indexOf('/* v915 · BOTONES DE CRISTAL CON RELIEVE');
const blk = i >= 0 ? css.slice(i) : '';
ok('receta presente', i >= 0);
ok('cubre los botones de las herramientas', ['.wsh-cta', '.wsh-bar-back', '.wsh-bar-actions > button', '.wsbud-add', '.wsbud-empty-cta', '.wsh-tool-go'].every(s => blk.includes('.aurix-wsh ' + s)));
ok('brillo por background-image, no por background (conserva el color de cada estado)', /background-image: linear-gradient\(180deg, var\(--glass-hi\)/.test(blk) && !/\n  background: /.test(blk.split('@media')[0]));
ok('relieve: filo de luz arriba y sombra abajo', /inset 0 1px 0 rgba\(255,255,255,0\.18\)/.test(blk) && /inset 0 -1px 0 rgba\(0,0,0,0\.38\)/.test(blk));
ok('al pasar sube 1 px sólo con ratón; los deshabilitados no', /@media \(hover: hover\)[\s\S]*?:not\(\[disabled\]\):hover[\s\S]*?transform: translateY\(-1px\)/.test(blk));
ok('al pulsar se hunde', /:active[\s\S]*?box-shadow: inset 0 2px 6px/.test(blk));
ok('reducir movimiento: sin transición ni desplazamiento', /prefers-reduced-motion: reduce[\s\S]*?transition: none; transform: none !important;/.test(blk));
const g = css.slice(css.indexOf('/* v916 · CRISTAL CON RELIEVE EN TODA LA APP'));
ok('v916 · la misma receta en toda la app (Panel, ficha, modales, ¿Y si…?)', ['.dar-manage', '.btn-submit:not(.btn-submit--disabled)', '.btn-secondary', '.intv9-preset', '.assets-back-btn', '#btnAddContext', '.ad2-back'].every(x => g.includes(x)));
ok('v916 · en los grupos de selección sólo la opción ELEGIDA va en relieve', ['.range-btn.active', '.type-btn.active', '.market-tab.active', '.filter-btn.active', '.perf-btn.active', '.mkt-filter-pill.is-active', '.intv21-chip.is-on'].every(x => g.includes(x)) && !/\n\.range-btn,/.test(g));
ok('v916 · onboarding, landing y pagos fuera', !/onb-|aurix-premium-cta|wo-cta/.test(g));
ok('móvil: «otras medidas» con orden propio y el aviso al final', /\.intv10-units \{ order: 16; \}/.test(css) && /\.intcc-disclaimer \{ order: 20; \}/.test(css) /* 17M · re-decidido: Moneda 17, Récords 18, Radar 19, aviso 20 */);
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
