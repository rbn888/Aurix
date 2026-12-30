// D4 (30-12, decisión de Plataform por encargo de Rubén) — con «Ocultar cantidades», la base TECLEADA a mano en
// Escenarios se tapa igual que la del Panel: campo vacío con la máscara. Se guarda, vuelve al mostrar y un vacío
// puesto por la máscara no borra nada; el que pone el usuario, sí. Prueba de navegador: cierre-privacy P01.c.
const fs = require('fs'); const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
const m = app.match(/function _wsbBaseMasked\(params\) \{[\s\S]*?\n\}/); const body = m ? m[0] : '';
ok('la máscara no depende del ORIGEN de la base (manual o del Panel)', !!body && !/baseFrom === 'portfolio'/.test(body) && /baseManual/.test(body) && /_aurixPrivOn\(\)/.test(body));
ok('sin base no hay nada que tapar (campo vacío normal)', /String\(p\.baseManual\)\.trim\(\) !== ''/.test(body));
ok('al salir del campo con el ojo cerrado vuelve la máscara (después de la canonización)', /matches\('\[data-wsb-param="baseManual"\]'\)[\s\S]{0,200}setTimeout\([\s\S]{0,200}_AURIX_PRIV_MASK[\s\S]{0,80}data-wsb-masked/.test(app));
ok('el campo enmascarado al pintar lleva la marca data-wsb-masked', /placeholder="\$\{esc\(_AURIX_PRIV_MASK\)\}" data-wsb-masked/.test(app));
ok('sólo el vacío de la máscara no es un borrado', /el\.value === '' && _wsbBaseMasked\(\) && el\.hasAttribute\('data-wsb-masked'\)\) return;/.test(app));
ok('teclear una cifra anula la revelación de la base del Panel', /patch\.baseFromUser = null; _wsbBaseRevealed = false;/.test(app));
ok('activar «Ocultar cantidades» sigue anulando la revelación (P01)', /if \(on\) \{ try \{ _wsbBaseRevealed = false; \} catch \(_\) \{\} \}/.test(app));
console.log(`\n${fail ? '✗ FAIL' : '✓ PASS'}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
