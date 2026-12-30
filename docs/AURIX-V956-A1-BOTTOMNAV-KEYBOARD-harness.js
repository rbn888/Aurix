// v956 · A1 — la barra inferior se alcanza y se usa con el teclado: rol de botón, en el orden de Tab, Intro y
// Espacio como el toque, aria-current en la actual y foco visible sólo con :focus-visible. Navegador: cierre-a1-a3-a4.mjs.
const fs = require('fs'); const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
const blk = (app.match(/v956 · A1 — la barra inferior se alcanza con el teclado[\s\S]{0,700}/) || [''])[0];
ok('las pestañas reciben rol de botón y entran en el orden de Tab', /setAttribute\('role', 'button'\)/.test(blk) && /tabIndex = 0/.test(blk));
ok('Intro y Espacio hacen lo mismo que el toque', /e\.key !== 'Enter' && e\.key !== ' '/.test(blk) && /preventDefault\(\)/.test(blk) && /el\.click\(\)/.test(blk));
ok('aria-current="page" en la pestaña actual', /setAttribute\('aria-current', 'page'\)/.test(app));
ok('foco visible sólo con teclado (:focus-visible)', /\.bottom-nav \.item:focus-visible \{ outline: 2px solid var\(--border-focus\)/.test(css));
ok('mismo marcado: las pestañas siguen siendo los cuatro <div class="item"> de index.html', (html.match(/<div class="item[^"]*" data-tab="(home|market|intelligence|workspace)"/g) || []).length === 4);
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
