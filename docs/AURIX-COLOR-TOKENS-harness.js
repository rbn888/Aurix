'use strict';
// AURIX-COLOR-TOKENS-harness — v876 · P2-09: verdes/rojos/azules sueltos a tokens (mismo valor, diff
// visual cero), la paleta de categorías nunca como color de texto y ningún verde ajeno en los lienzos.
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = R('styles.css'), app = R('app.js'), orb = R('orb.js'), aur = R('aurora-bg.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-COLOR-TOKENS — v876 · P2-09\n');
const TOK = { '--status-positive-text': '#7ef0b8', '--status-negative-text': '#f0897f', '--status-positive-fill': '#2fd98e', '--accent-primary-light': '#5c9cff' };
ok('1 los cuatro tokens existen con el valor que ya se veía', Object.entries(TOK).every(([k, v]) => new RegExp(k + ':\\s*' + v + ';', 'i').test(css)));
const strayOf = h => (css.match(new RegExp(h + '\\b', 'gi')) || []).length;
ok('2 ningún literal suelto de esa familia fuera de su token', Object.values(TOK).every(h => strayOf(h) === 1 + (h === '#5c9cff' ? 1 : 0)),
  Object.fromEntries(Object.values(TOK).map(h => [h, strayOf(h)])));
const cssCode = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/var\(--accent,#4d8dff\)/gi, '');
ok('3 el azul #4D8DFF (3° fuera del de marca) ya no se pinta: sólo queda como reserva inerte de var(--accent)',
  !/#4d8dff\b/i.test(cssCode));
ok('4 el nombre de la categoría ya no usa su color de marca como texto', !/filterNameEl\.style\.color = m\.color/.test(app) && /filterNameEl\.style\.setProperty\('--cat-color', m\.color\)/.test(app));
ok('5 …el color de la categoría vive en un punto', /\.section-filter-name::before \{[^}]*background: var\(--cat-color, transparent\);/.test(css));
ok('6 orbe y aurora sin el verde ajeno a la marca', !/34,\s*197,\s*94|r: 34, g: 197/.test(orb) && !/0,255,180/.test(aur));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
