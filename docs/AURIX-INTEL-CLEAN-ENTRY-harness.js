'use strict';
// AURIX-INTEL-CLEAN-ENTRY-harness — v879 (decisión del founder)
// CONTRATO: Intelligence entra limpia y rápida: sin destello dorado en los bordes, entrada de ≤ 0,4 s
// (280 ms + escalón máximo 120 ms, 6 px de subida). Con reduced-motion, sin entrada (regla existente).
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
console.log('AURIX-INTEL-CLEAN-ENTRY\n');
ok('1 · destello dorado apagado en origen (no se encola)', /const _INTV9_GOLD_OFF = true;/.test(app) && /function _intv9GoldEnqueue\(el\) \{[\s\S]{0,400}if \(_INTV9_GOLD_OFF\) return;/.test(app));
const blk = css.slice(css.indexOf('v879 · INTELLIGENCE MÁS LIMPIA'));
ok('2 · y en CSS, por si una clase vieja quedara puesta', /\.aurix-intv21 > \.is-gold-in::before \{ animation: none; opacity: 0; \}/.test(blk));
ok('3 · entrada corta: 280 ms y 6 px', /\.aurix-intcc > \* \{ transform: translateY\(6px\); transition: opacity \.28s[^;]*, transform \.28s/.test(blk));
ok('4 · escalón con tope de 120 ms (todo en < 0,4 s)', /nth-child\(n\+5\) \{ transition-delay: \.12s; \}/.test(blk));
ok('5 · reduced-motion sigue sin entrada', /\.aurix-intcc > \* \{ opacity: 1 !important; transform: none !important; transition: none !important; \}/.test(css));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
