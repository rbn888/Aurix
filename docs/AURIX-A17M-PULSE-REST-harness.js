'use strict';
// AURIX-A17M-PULSE-REST-harness — 17M · lote 3: el pulso de Inteligencia en reposo. Con nada pendiente
// (`data-review-pending="0"`) el latido no compite con los avisos: el trazo se oculta y el halo deja de
// palpitar; con avisos vuelve. Con movimiento reducido no se anima nada del titular.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-A17M-PULSE-REST — pulso en reposo y movimiento reducido\n');
const rest = css.slice(css.indexOf('17M · PULSO EN REPOSO'));
ok('en reposo el latido (trazo) no se pinta ni se anima', /\.intcc-hero\[data-review-pending="0"\] \.intcc-orb-ecg path \{ animation: none; opacity: 0; \}/.test(rest));
ok('en reposo el halo y el núcleo dejan de palpitar', /\.intcc-hero\[data-review-pending="0"\] \.intcc-orb-glow,\s*\.intcc-hero\[data-review-pending="0"\] \.intcc-orb-core \{ animation: none; \}/.test(rest));
ok('con avisos pendientes no se toca (la regla sólo mira el 0)', !/data-review-pending="[1-9]/.test(rest));
ok('movimiento reducido: ni orbe, ni latido, ni barrido dorado, ni puntos de los títulos',
  /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.intcc-orb-glow, \.intcc-orb-ring, \.intcc-orb-core, \.intcc-orb-ecg path,[^}]*\.aurix-intv21 \.intcc-hero::after, \.aurix-intv21 \.intcc-m-hero::after, \.aurix-intv21 \.intcc-m-health::after,[^}]*\.aurix-intv21 \.intcc-card-title::before \{ animation: none !important; \}/.test(rest));
console.log('\n' + (fail ? '✗ FAIL' : '✓ PASS') + '  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
