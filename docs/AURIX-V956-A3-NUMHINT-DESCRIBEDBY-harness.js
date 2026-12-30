// v956 · A3 — el aviso de un importe no válido («Debe ser mayor que 0.») queda ASOCIADO a su campo por
// aria-describedby, añadiéndose a los que ya tuviera. Navegador: cierre-a1-a3-a4.mjs (A3).
const fs = require('fs'); const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
const fn = (app.match(/function _aurixNumHint\(el, msg, warn\) \{[\s\S]*?\n\}/) || [''])[0];
ok('el aviso tiene id propio', /h\.id = 'numHint-'/.test(fn));
ok('se añade al aria-describedby del campo sin quitar los que ya tuviera', /getAttribute\('aria-describedby'\)/.test(fn) && /ids\.concat\(h\.id\)/.test(fn) && /!ids\.includes\(h\.id\)/.test(fn));
ok('el aviso sigue siendo una región viva (se anuncia al aparecer)', /setAttribute\('aria-live', 'polite'\)/.test(fn));
ok('el envío vacío sigue mostrando «Debe ser mayor que 0.»', /function _aurixNumSubmitReject[\s\S]{0,200}numHintPositive/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
