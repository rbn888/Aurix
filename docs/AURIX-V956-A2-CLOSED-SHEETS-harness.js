// v956 · A2 — un formulario cerrado (`.modal-overlay` sin `.open`) no recibe el foco con el teclado: queda con
// `visibility: hidden` tras el fundido de cierre, y al abrir pasa a visible en el acto. Prueba de navegador
// (Chromium y WebKit, 390 y 1440): cierre-a2-foco.mjs.
const fs = require('fs'); const path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
const closed = (css.match(/\.modal-overlay:not\(\.open\) \{[^}]*\}/) || [''])[0];
const open = (css.match(/\.modal-overlay\.open \{ visibility: visible;[^}]*\}/) || [''])[0];
ok('las hojas cerradas quedan fuera del foco (visibility: hidden)', /visibility: hidden/.test(closed));
ok('el fundido de cierre se conserva: visibility cambia tras .32 s', /visibility 0s linear \.32s/.test(closed) && /opacity \.28s/.test(closed));
ok('al abrir, visible en el acto (sin retardo)', /visibility: visible/.test(open) && /visibility 0s;/.test(open));
ok('sin tocar el dibujo: opacidad, puntero y fondo de la hoja como antes', /\.modal-overlay \{[\s\S]*?opacity: 0;[\s\S]*?pointer-events: none;/.test(css) && /\.modal-overlay\.open \{\s*opacity: 1;\s*pointer-events: all;/.test(css));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
