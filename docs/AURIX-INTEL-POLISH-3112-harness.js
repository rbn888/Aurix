'use strict';
// AURIX-INTEL-POLISH-3112-harness — lista de pulido de Rubén (31-12) para Intelligence y la ventana de composición.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(process.env.AURIX_APP || path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-INTEL-POLISH-3112 — pulido de Intelligence\n');
ok('Composición: superficie azul de Aurix, no gris', /#compositionOverlay \.modal--composition \{\s+background: radial-gradient\(140% 120% at 12% 0%, rgba\(74,130,240,0\.12\)[^}]*#17213a/.test(css) && /#compositionOverlay \.modal--composition > \.modal-header \{ background: #17213a; \}/.test(css));
ok('Salud: título en cápsula (escritorio y móvil), sin el icono cuadrado', /\.intcc-hero-score > \.intcc-hero-health-label,\s+\.aurix-intcc > \.intcc-card\.intcc-m-health:not\(\.intcc-m-hero\):not\(\.intcc-hero\) > \.intcc-card-title \{[^}]*border-radius: 999px/.test(css)
  && /\.intcc-card\.intcc-m-health:not\(\.intcc-m-hero\):not\(\.intcc-hero\) > \.intcc-card-title::before \{ display: none; content: none; \}/.test(css));
ok('Salud: explicación más ancha y sin la reserva de tres líneas', /\.intcc-hero-score \.intcc-hero-health-why \{ max-width: 236px; min-height: 0;/.test(css));
ok('Otras medidas: «ETF S&P 500» y iconos a color en SVG', /intv10_spy_u: 'ETF S&P 500'/.test(app) && /intv10_spy_u: 'S&P 500 ETF'/.test(app) && /function _intv10Icon\(id\)/.test(app) && /ico: _intv10Icon\('spy'\)/.test(app) && /\.intv10-tile \{ padding-right: 78px; \}/.test(css));
ok('Entrada: nuestra esfera (sin dial)', !/_intv30DialHtml/.test(app) && /<div class="intcc-hero-orb-wrap">\$\{_intccOrbHtml\(\)\}<\/div>/.test(app));
console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
