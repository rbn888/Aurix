'use strict';
// AURIX-A17M-L2-SEARCH-FOCUS — Bloque 17M · Lote 2 · un ÚNICO indicador de foco en el buscador global.
// Antes: la regla global de foco (`html body :is(…input…):focus-visible { outline … !important }`) pintaba un contorno de
// 2 px con radio 0 en el <input> DENTRO de `.gs-input-wrap` (radio 12-14 px) que ya tiene su propio anillo: dos
// indicadores, uno de ellos recortado en ángulo recto. Ahora el indicador vive en el contenedor y el del <input> se
// suprime SÓLO cuando el del contenedor está activo (`:has`); sin `:has` sigue el contorno de siempre (nunca sin foco).
// En colores forzados el contorno del contenedor se conserva (el box-shadow desaparece en ese modo).
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(process.env.AURIX_CSS || path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? '  →  ' + x : '')); } }
console.log('AURIX-A17M-L2-SEARCH-FOCUS\n');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), body: m[2] }));
const wrapOn = rules.filter(r => /\.gs-input-wrap:has\(>\s*#globalSearchInput:focus-visible\)\s*$/.test(r.sel.split('\n').pop().trim()) || /^html body \.gs-input-wrap:has\(> #globalSearchInput:focus-visible\)$/.test(r.sel));
ok('el contenedor pinta el indicador cuando el campo tiene foco de teclado (outline 2 px, color de foco)',
  wrapOn.some(r => /outline:\s*2px solid var\(--border-focus\)/.test(r.body)), JSON.stringify(wrapOn.map(r => r.sel)));
const inner = rules.find(r => /\.gs-input-wrap:has\(> #globalSearchInput:focus-visible\) > #globalSearchInput:focus-visible/.test(r.sel));
ok('el contorno interior se suprime SÓLO bajo el contenedor activo (misma condición :has)', inner && /outline:\s*none\s*!important/.test(inner.body));
ok('ninguna supresión incondicional del foco del campo (no hay `#globalSearchInput:focus-visible { outline: none }` suelto)',
  !rules.some(r => /^(html body )?#globalSearchInput:focus(-visible)?$/.test(r.sel) && /outline:\s*none/.test(r.body)));
ok('la regla global de foco sigue intacta para el resto de controles',
  /html body :is\(button, a\[href\], \[role="button"\], \[role="tab"\], input, select, textarea, summary, \[tabindex\]:not\(\[tabindex="-1"\]\)\):focus-visible \{\s*outline: 2px solid var\(--border-focus\) !important;/.test(css));
ok('colores forzados: el contenedor conserva un contorno de sistema', /@media \(forced-colors: active\)\s*\{[^}]*\.gs-input-wrap:focus-within\s*\{[^}]*outline:\s*2px solid (CanvasText|Highlight)/.test(css));
ok('no se desactiva el foco de forma global', !/\*:focus\s*\{\s*outline:\s*none/.test(css) && !/:focus-visible\s*\{\s*outline:\s*none\s*!important;?\s*\}/.test(css.replace(/\.gs-input-wrap:has\(> #globalSearchInput:focus-visible\) > #globalSearchInput:focus-visible\s*\{[^}]*\}/, '')));
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
