'use strict';
// AURIX-LANDING-FRAME-MARGIN-harness — lp-commercial-12
// CONTRATO: las capturas de Posiciones, Mercados y Espacio llevan el mismo aire negro dentro de su
// marco que el hero e Intelligence; el relleno va en la figura y la imagen conserva sus esquinas.
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'landing', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'landing', 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(n, c) { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } }
const i = css.indexOf('lp-commercial-12 · MARGEN DE MARCO COMÚN'), blk = i < 0 ? '' : css.slice(i);
console.log('AURIX-LANDING-FRAME-MARGIN\n');
ok('1 · la figura lleva relleno negro #040507', /\.section \.shot-fig:not\(\.hero-visual\)\{ padding:clamp\(8px, 2\.4vw, 12px\); background:#040507; \}/.test(blk));
ok('2 · la imagen no repite relleno y redondea sus esquinas', /img,\s*\n\.section \.shot-fig:not\(\.hero-visual\):hover img\{ padding:0;[^}]*border-radius:calc\(var\(--radius-lg\) - clamp\(8px, 2\.4vw, 12px\)\)/.test(blk));
ok('3 · la regla es la última del fichero (gana a la de móvil)', i > css.lastIndexOf('INTEL-V2-LAYERS:END'));
ok('4 · cubre las tres capturas (Posiciones, Mercados, Espacio)', (html.match(/<figure class="shot-fig(?! hero-visual)[^"]*">/g) || []).length === 3);
ok('5 · Mercados sin rótulo debajo de la captura', !/lp\.mkt\.note|Interface shown in Spanish/.test(html) && !/lp\.mkt\.note/.test(fs.readFileSync(path.join(__dirname, '..', 'landing', 'app.js'), 'utf8')));
ok('6 · Explora móvil cerrada sin franja negra (marco al borde de la tarjeta: 443 de 454 filas)', /\.iv2-m-explore:not\(\[data-open\]\)\{ aspect-ratio:756 \/ 443; \}/.test(css) && /\.iv2-m-explore:not\(\[data-open\]\) > \.iv2-m-card\{ position:absolute;/.test(css));
{ // 7 — hero móvil: mismo negro arriba y abajo de la tarjeta (16 px en la imagen de 764 px)
  const { execFileSync } = require('child_process');
  let same = true;
  for (const l of ['en', 'es']) {
    const out = execFileSync('python3', ['-c', "from PIL import Image\nim=Image.open(r'" + path.join(__dirname, '..', 'landing', 'assets', 'hero-dashboard-v4-base-m-' + l + '.jpg') + "').convert('RGB');w,h=im.size\nc=[sum(im.getpixel((w//2,y))) for y in range(h)]\nb=[y for y in range(h) if c[y]>120]\nprint(b[0], h-1-b[-1], h)"]).toString().trim().split(' ').map(Number);
    if (!(out[0] === out[1] && out[2] === 1088)) same = false;
  }
  ok('7 · hero móvil: margen negro igual arriba y abajo (16/16) y alto 1088 declarado', same && /hero-dashboard-v4-base-m-\{lang\}\.jpg" width="764" height="1088"/.test(html));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
