'use strict';
// ════════════════════════════════════════════════════════════════════════════
// AURIX-CHART-LOADING-SWEEP-harness — v877 · CARGA DEL GRÁFICO
// ════════════════════════════════════════════════════════════════════════════
// CONTRATO: mientras el gráfico del Panel espera sus datos, en ESCRITORIO una franja de luz
// recorre la superficie (no un marco vacío). Sólo CSS: sin curva (la línea fantasma sigue
// plana), sin datos, sin cifras. El móvil no se toca. Sin barrido si la historia falla o con
// reduced-motion, y desaparece con el skin cuando la serie está lista.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const i = css.indexOf('v877 · CARGA DEL GRÁFICO');
const blk = i < 0 ? '' : css.slice(i, css.indexOf('@keyframes chart-skin-sweep', i) + 400);
const desk = (blk.match(/@media \(min-width: 769px\) \{[\s\S]*?\n\}/) || [''])[0];

console.log('AURIX-CHART-LOADING-SWEEP — estado de carga del gráfico\n');
ok('1 · existe el barrido de carga', !!blk && /\.chart-loading-skin::after \{[\s\S]*animation: chart-skin-sweep/.test(desk));
ok('2 · sólo en escritorio (dentro de min-width: 769px)', /animation: chart-skin-sweep/.test(desk) && (css.match(/animation: chart-skin-sweep/g) || []).length === 1);
ok('3 · el móvil sigue estático', /\.mobile-chart-wrap \.chart-loading-skin__line \{ animation: none !important; \}/.test(css));
ok('4 · sin barrido si la historia falla', /\.wsc-hold\.is-failed::after \{ display: none; \}/.test(desk));
ok('5 · reduced-motion lo apaga', /@media \(prefers-reduced-motion: reduce\) \{\s*\.chart-loading-skin::after \{ animation: none; display: none; \}/.test(blk));
ok('6 · se va con el skin cuando la serie está lista', /\.chart-wrap\[data-chart-state="ready"\] \.chart-loading-skin \{ opacity: 0; \}/.test(css));
ok('7 · la línea fantasma sigue plana (no simula datos)', /M0,24 L100,24/.test(app) && /M0,24 L100,24/.test(idx));
ok('8 · no atrapa clics', /\.chart-loading-skin::after \{[^}]*pointer-events: none/.test(desk));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
