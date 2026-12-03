'use strict';
// AURIX-TEXT-CONTRAST-harness — v876 · P2-01: el texto secundario legible (≥ 4,5:1) en todos los planos reales.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x !== undefined ? '  →  ' + JSON.stringify(x) : '')); } };
console.log('AURIX-TEXT-CONTRAST — v876 · P2-01\n');
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const lum = c => { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const mix = (f, b, a) => f.map((v, i) => v * a + b[i] * (1 - a));
const cr = (f, b) => { const L1 = lum(f), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
const PLANES = { canvas: '#040507', elev1: '#191E27', elev2: '#252C39', elev3: '#2E3748', modal: '#1a2642' };
// La ÚLTIMA definición de --text-dim es la que gana la cascada.
const dims = [...css.matchAll(/--text-dim:\s*(#[0-9A-Fa-f]{6});/g)].map(m => m[1]);
const dim = dims[dims.length - 1];
const low = Object.entries(PLANES).filter(([, b]) => cr(hex(dim), hex(b)) < 4.5).map(([k, b]) => k + ' ' + cr(hex(dim), hex(b)).toFixed(2));
ok('1 --text-dim (terciario) ≥ 4,5:1 en lienzo, elev-1/2/3 y modal', dim && !low.length, { dim, low });
ok('2 no vuelve el gris antiguo #7C8393 como valor final', dim.toUpperCase() !== '#7C8393');
const muted = hex((css.match(/--text-muted:\s*(#[0-9A-Fa-f]{6});/) || [])[1]);
const op = Number((css.match(/\.wsb-disclaimer \{[^}]*opacity: ([\d.]+);/) || [])[1]);
ok('3 pie «Simulación orientativa…» ≥ 4,5:1 en elev-1/2/3', ['#191E27', '#252C39', '#2E3748'].every(b => cr(mix(muted, hex(b), op), hex(b)) >= 4.5), op);
ok('4 «+ Añadir» de la ficha usa el azul de enlace legible, no el de marca', /\.btn-add-tx-detail \{[^}]*color: var\(--text-link, #8db4ff\);/.test(css));
ok('5 nota de Reset legible', /\.reset-keep \{[^}]*color: rgba\(180, 200, 240, 0\.72\);/.test(css));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
